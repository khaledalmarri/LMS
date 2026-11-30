/**
 * Turns an attached study file into study flash cards, on the device.
 * Each part of the document (same chunks as summarizing) gets a few
 * question/answer cards that cite their page, slide or section. Cards are parsed from a
 * simple "Q: / A:" text format, which small models follow far more reliably
 * than JSON, then cleaned and de-duplicated. Workspace decks are saved separately.
 */
import type { ChatMessage } from "./protocol";
import type { StudyDoc } from "./documents";
import { AbortedError, EngineError } from "./llm";
import { chunkDoc, type Chunk, type Generate } from "./summarize";
import { terms } from "./chat";
import { citation, estimateTokens, rangeLabel, splitText } from "./text";

export type Flashcard = {
  id: number;
  /** Question or prompt shown first. */
  front: string;
  /** Answer shown when the card is flipped. */
  back: string;
  /** Page/slide the answer comes from (a range when the model gave none). */
  from: number;
  to: number;
};

export type Deck = {
  name: string;
  unit: StudyDoc["unit"];
  cards: Flashcard[];
  /** False when the visitor stopped before every part was read. */
  complete: boolean;
};

export type CardsProgress = { done: number; total: number; label: string; cards: number };

/**
 * Estimated-token budgets. Chunk + prompt (about 250) + output stays well inside
 * the 4,096-token window; the tests check this for English and Arabic.
 */
export const CARD_BUDGET = { chunk: 2600, perCard: 90, maxOutput: 760, target: 24, maxCards: 40 };

const SYSTEM = "You write study flash cards for students. Use only the text you are given and never add facts that are not in it.";

const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));

/** How many cards to ask for from each chunk: more for short files, fewer per part for long ones. */
export function cardsPerChunk(chunks: Chunk[]): number {
  if (chunks.length === 1) return clamp(Math.round(estimateTokens(chunks[0].text) / 220), 4, 8);
  return clamp(Math.ceil(CARD_BUDGET.target / chunks.length), 2, 6);
}

export const outputBudget = (count: number) => Math.min(CARD_BUDGET.maxOutput, count * CARD_BUDGET.perCard + 40);

export function cardPrompt(doc: StudyDoc, chunk: Chunk, count: number): ChatMessage[] {
  return [
    { role: "system", content: SYSTEM },
    {
      role: "user",
      content: `Document: "${doc.name}" (${rangeLabel(doc, chunk.from, chunk.to)})\n\n${chunk.text}\n\n` +
        `Write ${count} flash cards that together summarize the most important ideas, definitions, facts, numbers and conclusions in this text. ` +
        `Each question must make sense on its own. Each answer must be one or two short sentences and end with its ${doc.unit} reference, like ${citation(doc, chunk.from)}.\n\n` +
        `Use exactly this format, with a blank line between cards:\n\nQ: question\nA: answer ${citation(doc, chunk.from)}\n\n` +
        `Write the questions and answers in the same language as the text, but keep the labels Q: and A:. Reply with the cards only.`,
    },
  ];
}

// "Q:", "**Q1:**", "1. Question:", "- Front:", "س:" … and the answer equivalents.
const LABEL = /^\s*(?:[-*•]\s*)?(?:\d+[.)]\s*)?(?:\*\*|__)?\s*(q|question|front|term|a|answer|back|definition|س|سؤال|السؤال|ج|جواب|الجواب)\s*\d*\s*(?:\*\*|__)?\s*[:：]\s*(?:\*\*|__)?\s*(.*)$/iu;
const FRONT_LABELS = new Set(["q", "question", "front", "term", "س", "سؤال", "السؤال"]);
const INLINE_ANSWER = /\s+(?:\*\*|__)?(?:a|answer|ج)\s*(?:\*\*|__)?\s*[:：]\s*(?:\*\*|__)?\s*/iu;
const REF = /\s*[([]\s*(?:p{1,2}\.?|pages?|slides?|sections?|ص\.?|صفحة|الصفحة|شريحة|الشريحة)\s*(\d{1,4})(?:\s*(?:-|–|to)\s*(\d{1,4}))?\s*[)\]]\.?/giu;

function tidy(text: string, max: number) {
  let t = text.replace(/\*\*|__|`/g, "").replace(/\s+/g, " ").trim().replace(/^["“'«]+|["”'»]+$/g, "").trim();
  if (t.length > max) {
    const cut = t.slice(0, max);
    const space = cut.lastIndexOf(" ");
    t = `${(space > max * 0.6 ? cut.slice(0, space) : cut).replace(/[\s,;:]+$/, "")}…`;
  }
  return t;
}

/** Read cards from the model's reply. Page references outside the chunk fall back to the chunk's range. */
export function parseCards(text: string, chunk: Pick<Chunk, "from" | "to">): Omit<Flashcard, "id">[] {
  const raw: { front: string; back: string | null }[] = [];
  let current: { front: string; back: string | null } | null = null;
  for (const line of text.split("\n")) {
    if (!line.trim()) continue;
    const match = LABEL.exec(line);
    if (match) {
      const isFront = FRONT_LABELS.has(match[1].toLowerCase());
      if (isFront) {
        current = { front: match[2], back: null };
        raw.push(current);
        // "Q: … A: …" on one line.
        const inline = INLINE_ANSWER.exec(current.front);
        if (inline) { current.back = current.front.slice(inline.index + inline[0].length); current.front = current.front.slice(0, inline.index); }
      } else if (current) {
        current.back = current.back === null ? match[2] : `${current.back} ${match[2]}`;
      }
    } else if (current) {
      // Continuation of a wrapped question or answer.
      if (current.back === null) current.front += ` ${line}`;
      else current.back += ` ${line}`;
    }
  }

  const cards: Omit<Flashcard, "id">[] = [];
  for (const card of raw) {
    if (card.back === null) continue;
    let from = chunk.from, to = chunk.to;
    const refs = [...`${card.front} ${card.back}`.matchAll(REF)];
    const ref = refs.find((m) => Number(m[1]) >= chunk.from && Number(m[1]) <= chunk.to);
    if (ref) {
      from = Number(ref[1]);
      to = clamp(Number(ref[2] ?? ref[1]), from, chunk.to);
    }
    const front = tidy(card.front.replace(REF, ""), 220);
    const back = tidy(card.back.replace(REF, ""), 480);
    if (front.replace(/[^\p{L}\p{N}]/gu, "").length < 3 || !back || front.toLowerCase() === back.toLowerCase()) continue;
    cards.push({ front, back, from, to });
  }
  return cards;
}

/** Same question asked twice, by wording rather than exact text. */
export function isDuplicate(front: string, seen: string[][]): boolean {
  const mine = new Set(terms(front));
  if (!mine.size) return false;
  return seen.some((other) => {
    if (!other.length) return false;
    const shared = other.filter((t) => mine.has(t)).length;
    return shared / (mine.size + other.length - shared) >= 0.8;
  });
}

export type FlashcardDeps = {
  generate: Generate;
  signal: AbortSignal;
  onProgress: (progress: CardsProgress) => void;
  /** Called with every card made so far, so a stopped run can keep them. */
  onCards?: (cards: Flashcard[]) => void;
};

export async function makeFlashcards(doc: StudyDoc, { generate, signal, onProgress, onCards }: FlashcardDeps): Promise<Flashcard[]> {
  const check = () => { if (signal.aborted) throw new AbortedError(); };
  const cards: Flashcard[] = [];
  const seen: string[][] = [];

  const ask = async (chunk: Chunk, count: number, depth = 0): Promise<Omit<Flashcard, "id">[]> => {
    check();
    try {
      const result = await generate(cardPrompt(doc, chunk, count), { maxTokens: outputBudget(count), temperature: 0.3 });
      check();
      return parseCards(result.text, chunk);
    } catch (error) {
      // The model says this part is too long after all: halve it.
      if (!(error instanceof EngineError && error.kind === "context") || depth >= 2) throw error;
      const halves = splitText(chunk.text, Math.ceil(estimateTokens(chunk.text) / 2) + 20);
      const found: Omit<Flashcard, "id">[] = [];
      for (const half of halves) found.push(...await ask({ ...chunk, text: half }, Math.max(1, Math.ceil(count / halves.length)), depth + 1));
      return found;
    }
  };

  const chunks = chunkDoc(doc, CARD_BUDGET.chunk);
  const perChunk = cardsPerChunk(chunks);
  for (let i = 0; i < chunks.length && cards.length < CARD_BUDGET.maxCards; i++) {
    onProgress({ done: i, total: chunks.length, label: rangeLabel(doc, chunks[i].from, chunks[i].to), cards: cards.length });
    for (const card of await ask(chunks[i], perChunk)) {
      if (cards.length >= CARD_BUDGET.maxCards) break;
      if (isDuplicate(card.front, seen)) continue;
      seen.push(terms(card.front));
      cards.push({ ...card, id: cards.length + 1 });
    }
    onCards?.([...cards]);
  }
  return cards;
}

/** Tab-separated "question<TAB>answer" lines: pastes straight into Quizlet or Anki imports. */
export function deckAsText(deck: Deck): string {
  const flat = (text: string) => text.replace(/[\t\r\n]+/g, " ");
  return deck.cards.map((c) => `${flat(c.front)}\t${flat(c.back)} ${citation(deck, c.from)}`).join("\n");
}

export const isCardsRequest = (text: string) => /\b(flash\s*-?\s*cards?|study\s+cards?|revision\s+cards?)\b|بطاقات/iu.test(text);
