/**
 * Builds each chat request within the 4,096-token window: persona and site
 * facts, the document summary, recent turns, and the pages/slides most
 * relevant to the question (simple keyword retrieval, all on-device).
 */
import type { ChatMessage } from "./protocol";
import type { Section, StudyDoc } from "./documents";
import { PERSONA, SITE_FACTS } from "./knowledge";
import { clipTokens, estimateTokens, sectionLabel } from "./text";

export type Turn = { role: "user" | "assistant"; content: string };

/** Estimated-token budgets; persona + facts take about 750. */
export const CHAT_BUDGET = { summary: 500, history: 700, excerpts: 1200, question: 250, output: 450 };

const STOP = new Set(("a an the and or but of to in on for with is are was were be been being it its this that these those what which who whom whose how why when where " +
  "does do did done can could should would will shall may might must about from by as at into than then there their they them you your yours i me my we our us he she his her " +
  "not no yes so if also just more most some any all each other such only own same very too please tell explain say says said mean means meaning give show slide slides page pages " +
  "document file pdf deck presentation summary summarize summarise").split(/\s+/));

function normalize(token: string) {
  let t = token.toLowerCase();
  if (/^ال[\p{L}]{3,}/u.test(t)) t = t.slice(2); // Arabic definite article
  if (t.length > 4 && t.endsWith("ies")) t = `${t.slice(0, -3)}y`;
  else if (t.length > 4 && t.endsWith("es")) t = t.slice(0, -2);
  else if (t.length > 3 && t.endsWith("s") && !t.endsWith("ss")) t = t.slice(0, -1);
  return t;
}

export function terms(text: string): string[] {
  return (text.normalize("NFKC").match(/[\p{L}\p{N}]+/gu) ?? [])
    .map((t) => t.toLowerCase())
    .filter((t) => (t.length > 1 || /\p{N}/u.test(t)) && !STOP.has(t))
    .map(normalize);
}

/** "page 4", "p. 4", "pp. 3-5", "slide 2", "slides 2 and 6" → section numbers mentioned. */
export function referencedSections(question: string, doc: Pick<StudyDoc, "unit">): number[] {
  const unit = doc.unit === "page" ? "(?:pages?|pp?\\.)" : doc.unit === "slide" ? "(?:slides?)" : "(?:sections?)";
  const found = new Set<number>();
  const re = new RegExp(`(?<![\\p{L}\\p{N}])${unit}\\s*(\\d{1,4})((?:\\s*(?:-|–|to|and|,|&)\\s*\\d{1,4})*)`, "giu");
  for (const match of question.matchAll(re)) {
    let previous = Number(match[1]);
    found.add(previous);
    for (const [, separator, value] of match[2].matchAll(/\s*(-|–|to|and|,|&)\s*(\d{1,4})/gi)) {
      const n = Number(value);
      if (/^(-|–|to)$/i.test(separator)) {
        for (let k = Math.min(previous, n); k <= Math.max(previous, n) && found.size < 12; k++) found.add(k);
      } else found.add(n);
      previous = n;
    }
  }
  return [...found];
}

/** Best-matching window of a long section around its first strong match. */
function excerpt(text: string, queryTerms: Set<string>, maxTokens: number) {
  if (estimateTokens(text) <= maxTokens) return text;
  const lower = text.toLowerCase();
  let at = -1;
  for (const term of queryTerms) {
    const i = lower.indexOf(term);
    if (i >= 0 && (at < 0 || i < at)) at = i;
  }
  const approxChars = Math.floor(maxTokens * 3.2);
  const start = Math.max(0, at < 0 ? 0 : at - Math.floor(approxChars / 3));
  const piece = clipTokens(text.slice(start), maxTokens);
  return `${start > 0 ? "…" : ""}${piece}`;
}

/** Pick the sections most relevant to the question, within a token budget, in document order. */
export function retrieve(doc: StudyDoc, question: string, maxTokens = CHAT_BUDGET.excerpts): Section[] {
  const wanted = referencedSections(question, doc);
  // "slide 3" should fetch slide 3, not every slide that happens to contain a 3.
  const queryTerms = new Set(terms(question).filter((t) => !wanted.includes(Number(t))));
  const sectionTerms = doc.sections.map((s) => terms(s.text));
  const docFreq = new Map<string, number>();
  for (const list of sectionTerms) for (const t of new Set(list)) docFreq.set(t, (docFreq.get(t) ?? 0) + 1);

  const scored = doc.sections.map((section, i) => {
    let score = wanted.includes(section.n) ? 1000 : 0;
    if (queryTerms.size) {
      const counts = new Map<string, number>();
      for (const t of sectionTerms[i]) if (queryTerms.has(t)) counts.set(t, (counts.get(t) ?? 0) + 1);
      for (const [t, count] of counts) {
        const idf = Math.log(1 + doc.sections.length / (docFreq.get(t) ?? 1));
        score += (1 + Math.log(count)) * idf;
      }
      score /= Math.sqrt(1 + sectionTerms[i].length / 200); // do not favour long pages just for length
    }
    return { section, score };
  }).filter((x) => x.score > 0).sort((a, b) => b.score - a.score);

  const picked: Section[] = [];
  let used = 0;
  for (const { section } of scored) {
    if (used >= maxTokens - 40) break;
    const text = excerpt(section.text, queryTerms, Math.min(maxTokens - used, Math.floor(maxTokens * 0.7)));
    picked.push({ n: section.n, text });
    used += estimateTokens(text) + 8;
    if (picked.length >= 4) break;
  }
  return picked.sort((a, b) => a.n - b.n);
}

/** Recent turns, newest kept first, merged so roles alternate. */
function recentHistory(history: Turn[], maxTokens: number): Turn[] {
  const kept: Turn[] = [];
  let used = 0;
  for (let i = history.length - 1; i >= 0; i--) {
    const turn = { ...history[i], content: clipTokens(history[i].content, 220) };
    const size = estimateTokens(turn.content) + 6;
    if (used + size > maxTokens) break;
    kept.unshift(turn);
    used += size;
  }
  while (kept.length && kept[0].role !== "user") kept.shift();
  const merged: Turn[] = [];
  for (const turn of kept) {
    const last = merged[merged.length - 1];
    if (last && last.role === turn.role) last.content += `\n\n${turn.content}`;
    else merged.push({ ...turn });
  }
  return merged;
}

export function buildChat(input: { question: string; history: Turn[]; doc: StudyDoc | null; summary: string | null; shrink?: number }): ChatMessage[] {
  const { question, history, doc, summary } = input;
  const k = input.shrink ?? 1; // retry with smaller budgets if the model reports overflow
  let system = `${PERSONA}\n\n${SITE_FACTS}`;
  if (doc) {
    const unit = doc.unit;
    system += `\n\nThe user attached "${doc.name}" (${doc.total} ${unit}${doc.total === 1 ? "" : "s"}). ` +
      `Answer questions about it from the summary and excerpts provided. Cite ${unit}s like ${unit === "page" ? "(p. 4)" : `(${unit} 4)`}. ` +
      `If they do not contain the answer, say so rather than guessing.`;
    if (summary) system += `\n\nSummary of the document:\n${clipTokens(summary, Math.floor(CHAT_BUDGET.summary * k))}`;
  }

  const turns = recentHistory(history, Math.floor((doc ? CHAT_BUDGET.history : CHAT_BUDGET.history * 3) * k));
  const asked = clipTokens(question.trim(), CHAT_BUDGET.question);
  let last = asked;
  if (doc) {
    const found = retrieve(doc, question, Math.floor(CHAT_BUDGET.excerpts * k));
    if (found.length) {
      last = `Excerpts from "${doc.name}":\n\n${found.map((s) => `[${sectionLabel(doc, s.n)}]\n${s.text}`).join("\n\n")}\n\nQuestion: ${asked}`;
    }
  }
  return [{ role: "system", content: system }, ...turns, { role: "user", content: last }];
}
