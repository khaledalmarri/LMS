/**
 * Logic checks for the on-device assistant (no browser, model or network needed).
 * Run from the workspace root:
 *   pnpm --filter @workspace/scripts exec tsx ../artifacts/skillx/src/lib/assistant/assistant.test.ts
 */
import assert from "node:assert/strict";
import type { ChatMessage } from "./protocol";
import type { StudyDoc } from "./documents";
import { AbortedError, CONTEXT_TOKENS, EngineError, readProgress } from "./llm";
import { chunkDoc, cleanNotes, summarize, SUMMARY_BUDGET, type SummaryProgress } from "./summarize";
import { buildChat, CHAT_BUDGET, referencedSections, retrieve, terms } from "./chat";
import { clipTokens, estimateTokens, splitText } from "./text";
import { CARD_BUDGET, cardPrompt, deckAsText, isCardsRequest, isDuplicate, makeFlashcards, outputBudget, parseCards } from "./flashcards";
import { terms as termsOf } from "./chat";

const EN = "The French Revolution (1789–1799) was a period of political and societal change in France that began with the Estates General of 1789. Bread prices rose 88% in 1788. ";
const AR = "الثورة الفرنسية هي فترة من الاضطرابات الاجتماعية والسياسية في فرنسا امتدت من عام 1789 حتى 1799. ";
const TEMPLATE_OVERHEAD = 8; // Qwen chat markers per message, generous

function makeDoc(unit: "page" | "slide", count: number, perSection: number, base: string, special: Record<number, string> = {}): StudyDoc {
  const sections = Array.from({ length: count }, (_, i) => {
    let text = "";
    while (text.length < perSection) text += base;
    return { n: i + 1, text: `${special[i + 1] ?? ""} ${text.slice(0, perSection)}`.trim() };
  });
  const chars = sections.reduce((n, s) => n + s.text.length, 0);
  return { name: `notes.${unit === "page" ? "pdf" : "pptx"}`, kind: unit === "page" ? "pdf" : "pptx", unit, sections, total: count, empty: [], chars, words: Math.round(chars / 6) };
}

const promptTokens = (messages: ChatMessage[]) => messages.reduce((n, m) => n + estimateTokens(m.content) + TEMPLATE_OVERHEAD, 0);

type Call = { messages: ChatMessage[]; maxTokens: number };
function fakeModel(calls: Call[], failContextOn?: number) {
  return async (messages: ChatMessage[], options: { maxTokens: number; onDelta?: (t: string) => void }) => {
    calls.push({ messages, maxTokens: options.maxTokens });
    if (calls.length - 1 === failContextOn) throw new EngineError("context", "too long");
    const text = "- One idea (p. 1)\n- Another idea (p. 2)";
    options.onDelta?.(text);
    return { text, finishReason: "stop" };
  };
}

const tests: [string, () => unknown][] = [
  ["Word sections are retrieved and cited without inventing page numbers", async () => {
    const doc: StudyDoc = { ...makeDoc("page", 3, 300, EN), kind: "docx", unit: "section", name: "notes.docx" };
    assert.deepEqual(referencedSections("Explain section 2", doc), [2]);
    const calls: Call[] = [];
    await summarize(doc, { generate: fakeModel(calls), signal: new AbortController().signal, onProgress: () => {}, onDelta: () => {} });
    assert.match(calls[0].messages[1].content, /\(section 1\)/);
    assert.match(buildChat({ question: "Explain section 2", history: [], doc, summary: null })[0].content, /section/);
  }],
  ["clipTokens and splitText stay within budget", () => {
    const long = EN.repeat(200);
    assert.ok(estimateTokens(clipTokens(long, 500)) <= 501);
    for (const piece of splitText(long, 800)) assert.ok(estimateTokens(piece) <= 800);
  }],
  ["chunks keep order and budget; long pages are split and labelled", () => {
    const doc = makeDoc("page", 12, 3000, EN);
    doc.sections[4].text = EN.repeat(120);
    const chunks = chunkDoc(doc);
    for (const c of chunks) assert.ok(estimateTokens(c.text) <= SUMMARY_BUDGET.chunk);
    assert.ok(chunks.some((c) => c.text.includes("[Page 5, continued]")));
    assert.deepEqual(chunks.map((c) => c.from), [...chunks.map((c) => c.from)].sort((a, b) => a - b));
  }],
  ["short documents are summarized in one request", async () => {
    const calls: Call[] = [];
    await summarize(makeDoc("slide", 3, 300, EN), { generate: fakeModel(calls), signal: new AbortController().signal, onProgress: () => {}, onDelta: () => {} });
    assert.equal(calls.length, 1);
    assert.match(calls[0].messages[1].content, /\(slide 1\)/);
  }],
  ...(["English", "Arabic"] as const).map((language): [string, () => unknown] => [`long ${language} documents: every request fits the context window`, async () => {
    const calls: Call[] = [];
    const steps: SummaryProgress["step"][] = [];
    await summarize(makeDoc("page", 40, 2500, language === "English" ? EN : AR), { generate: fakeModel(calls), signal: new AbortController().signal, onProgress: (p) => steps.push(p.step), onDelta: () => {} });
    for (const call of calls) assert.ok(promptTokens(call.messages) + call.maxTokens <= CONTEXT_TOKENS);
    assert.equal(steps[0], "reading");
    assert.equal(steps[steps.length - 1], "writing");
  }]),
  ["a part that overflows is split and retried", async () => {
    const calls: Call[] = [];
    const doc = makeDoc("page", 10, 3000, EN);
    await summarize(doc, { generate: fakeModel(calls, 1), signal: new AbortController().signal, onProgress: () => {}, onDelta: () => {} });
    assert.ok(calls.length >= chunkDoc(doc).length + 2);
  }],
  ["stopping makes no further requests", async () => {
    const calls: Call[] = [];
    const controller = new AbortController();
    const model = fakeModel(calls);
    await assert.rejects(summarize(makeDoc("page", 20, 3000, EN), {
      generate: async (m, o) => { const r = await model(m, o); if (calls.length === 2) controller.abort(); return r; },
      signal: controller.signal, onProgress: () => {}, onDelta: () => {},
    }), (e) => e instanceof AbortedError);
    assert.equal(calls.length, 2);
  }],
  ["notes keep bullets and drop chatter", () => {
    assert.equal(cleanNotes("Here are the notes:\n* One (p. 1)\n2. Two (p. 2)\nThanks!"), "- One (p. 1)\n- Two (p. 2)");
  }],
  ["page and slide references", () => {
    assert.deepEqual(referencedSections("slides 3-5", { unit: "slide" }), [3, 4, 5]);
    assert.deepEqual(referencedSections("compare page 2 and 6", { unit: "page" }), [2, 6]);
    assert.deepEqual(referencedSections("see p. 12", { unit: "page" }), [12]);
    assert.deepEqual(referencedSections("a landslide 3 times", { unit: "slide" }), []);
  }],
  ["retrieval by keyword, by number, and in Arabic", () => {
    const doc = makeDoc("page", 30, 2000, EN, { 17: "Mitochondria produce ATP.", 4: "ثورة فرنسا الكبرى" });
    assert.equal(retrieve(doc, "What does it say about mitochondria?")[0]?.n, 17);
    assert.deepEqual(retrieve(doc, "Explain page 3").map((s) => s.n), [3]);
    assert.ok(terms("الثورة").includes("ثورة"));
    assert.equal(retrieve(doc, "ما هي الثورة؟")[0]?.n, 4);
  }],
  ["chat requests fit with a long summary, history and excerpts", () => {
    for (const base of [EN, AR]) {
      const doc = makeDoc("slide", 30, 2500, base);
      const history = Array.from({ length: 12 }, (_, i) => ({ role: i % 2 ? "assistant" as const : "user" as const, content: base.repeat(6) }));
      const messages = buildChat({ question: `${base.repeat(3)} slide 9`, history, doc, summary: base.repeat(30) });
      assert.ok(promptTokens(messages) + CHAT_BUDGET.output <= CONTEXT_TOKENS);
      assert.equal(messages[0].role, "system");
      assert.equal(messages[messages.length - 1].role, "user");
      for (let i = 2; i < messages.length; i++) assert.notEqual(messages[i].role, messages[i - 1].role);
    }
  }],
  ["flash cards: parse Q/A with markdown, numbering, wrapping and page references", () => {
    const reply = "Here are your flash cards:\n\n1. **Q:** What is photosynthesis?\n**A:** The process plants use to turn light into\nchemical energy (p. 3)\n\n" +
      "Q2: When did the Revolution begin?\nA: In 1789 (page 9)\n\nQ: Orphan question with no answer\n\nQuestion: What is ATP? Answer: The cell's energy currency.";
    const cards = parseCards(reply, { from: 2, to: 4 });
    assert.equal(cards.length, 3);
    assert.deepEqual(cards[0], { front: "What is photosynthesis?", back: "The process plants use to turn light into chemical energy", from: 3, to: 3 });
    assert.equal(cards[1].back, "In 1789");
    assert.deepEqual([cards[1].from, cards[1].to], [2, 4], "a page outside the part falls back to the part's range");
    assert.equal(cards[2].back, "The cell's energy currency.");
  }],
  ["flash cards: Arabic labels and slide references", () => {
    const cards = parseCards("س: ما هي الثورة الفرنسية؟\nج: فترة تغيير سياسي في فرنسا (slide 5)", { from: 5, to: 6 });
    assert.equal(cards.length, 1);
    assert.equal(cards[0].from, 5);
    assert.ok(!cards[0].back.includes("slide"));
  }],
  ["flash cards: duplicates by wording and card requests", () => {
    assert.ok(isDuplicate("What is photosynthesis?", [termsOf("What's photosynthesis")]));
    assert.ok(!isDuplicate("What is ATP?", [termsOf("What is photosynthesis?")]));
    assert.ok(isCardsRequest("make me flashcards"));
    assert.ok(isCardsRequest("Flash cards please"));
    assert.ok(isCardsRequest("اصنع بطاقات"));
    assert.ok(!isCardsRequest("summarize this"));
  }],
  ...(["English", "Arabic"] as const).map((language): [string, () => unknown] => [`flash cards for long ${language} documents fit the context window and stay in page order`, async () => {
    const calls: Call[] = [];
    const doc = makeDoc("page", 40, 2500, language === "English" ? EN : AR);
    let n = 0;
    const cards = await makeFlashcards(doc, {
      signal: new AbortController().signal,
      onProgress: () => {},
      generate: async (messages, options) => {
        calls.push({ messages, maxTokens: options.maxTokens });
        const page = Number(/\((?:page|pages) (\d+)/.exec(messages[1].content)?.[1] ?? 1);
        const text = [1, 2, 3].map(() => { n++; return `Q: Question number ${"abcdefghijklmnopqrstuvwxyz"[n % 26]}${n} about topic ${n}?\nA: Answer ${n} (p. ${page})`; }).join("\n\n");
        return { text, finishReason: "stop" };
      },
    });
    for (const call of calls) assert.ok(promptTokens(call.messages) + call.maxTokens <= CONTEXT_TOKENS);
    assert.ok(cards.length > 0 && cards.length <= CARD_BUDGET.maxCards);
    assert.deepEqual(cards.map((c) => c.from), [...cards.map((c) => c.from)].sort((a, b) => a - b));
    assert.deepEqual(cards.map((c) => c.id), cards.map((_, i) => i + 1));
  }]),
  ["flash cards: stopping keeps the cards made so far", async () => {
    const controller = new AbortController();
    let kept: unknown[] = [];
    let calls = 0;
    await assert.rejects(makeFlashcards(makeDoc("page", 20, 3000, EN), {
      signal: controller.signal,
      onProgress: () => {},
      onCards: (cards) => { kept = cards; },
      generate: async () => { calls++; if (calls === 2) controller.abort(); return { text: `Q: Distinct question ${calls}x?\nA: Answer.`, finishReason: "stop" }; },
    }), (e) => e instanceof AbortedError);
    assert.equal(calls, 2);
    assert.equal(kept.length, 1);
  }],
  ["flash cards: a part that overflows is split and retried", async () => {
    let calls = 0;
    const cards = await makeFlashcards(makeDoc("slide", 3, 400, EN), {
      signal: new AbortController().signal,
      onProgress: () => {},
      generate: async () => { calls++; if (calls === 1) throw new EngineError("context", "too long"); return { text: `Q: Distinct q${calls}${"xyz"[calls % 3]}?\nA: A.`, finishReason: "stop" }; },
    });
    assert.ok(calls >= 2);
    assert.ok(cards.length >= 1);
  }],
  ["flash cards: prompt budget and export format", () => {
    assert.ok(outputBudget(8) <= CARD_BUDGET.maxOutput);
    const doc = makeDoc("slide", 2, 200, EN);
    assert.match(cardPrompt(doc, { from: 1, to: 2, text: "x" }, 4)[1].content, /\(slide 1\)/);
    assert.equal(deckAsText({ name: "d", unit: "slide", complete: true, cards: [{ id: 1, front: "Q\tone", back: "A\ntwo", from: 2, to: 2 }] }), "Q one\tA two (slide 2)");
  }],
  ["download progress is read from WebLLM reports", () => {
    assert.equal(readProgress(0.4, "Fetching param cache[3/9]: 412MB fetched. 40% completed").phase, "download");
    assert.equal(readProgress(0.5, "Loading model from cache[3/9]: 400MB loaded.").phase, "cache");
    assert.equal(readProgress(0.2, "Loading GPU shader modules[5/40]: 12% completed").phase, "gpu");
  }],
];

let failed = 0;
for (const [name, fn] of tests) {
  try { await fn(); console.log(`ok - ${name}`); }
  catch (error) { failed++; console.error(`not ok - ${name}\n`, error); }
}
console.log(`\n${tests.length - failed}/${tests.length} passed`);
process.exit(failed ? 1 : 0);
