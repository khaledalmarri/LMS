/**
 * Summarizes a document that is usually far longer than a small model's
 * 4,096-token window: take notes on each part (map), merge notes if needed
 * (reduce), then write one summary from the notes. Short documents skip
 * straight to the summary.
 */
import type { ChatMessage } from "./protocol";
import type { StudyDoc } from "./documents";
import { AbortedError, EngineError, type GenerateOptions, type GenerateResult } from "./llm";
import { citation, clipTokens, estimateTokens, formatSection, rangeLabel, splitText } from "./text";

export type Generate = (messages: ChatMessage[], options: GenerateOptions) => Promise<GenerateResult>;

export type SummaryProgress =
  | { step: "reading"; done: number; total: number; label: string }
  | { step: "combining" }
  | { step: "writing" };

/** Estimated-token budgets that keep every request inside the context window. */
export const SUMMARY_BUDGET = { chunk: 2900, notes: 2800, noteOutput: 320, mergeOutput: 420, summaryOutput: 700 };

export type Chunk = { from: number; to: number; text: string };

/** Group whole pages/slides into chunks; split only a page that is too long on its own. */
export function chunkDoc(doc: StudyDoc, maxTokens = SUMMARY_BUDGET.chunk): Chunk[] {
  const chunks: Chunk[] = [];
  let parts: string[] = [];
  let from = 0, to = 0, tokens = 0;
  const flush = () => {
    if (parts.length) chunks.push({ from, to, text: parts.join("\n\n") });
    parts = []; tokens = 0;
  };
  for (const section of doc.sections) {
    const block = formatSection(doc, section);
    const size = estimateTokens(block) + 2;
    if (size > maxTokens) {
      flush();
      splitText(section.text, maxTokens - 24).forEach((piece, i) => {
        chunks.push({ from: section.n, to: section.n, text: formatSection(doc, { n: section.n, text: piece }, i > 0) });
      });
      continue;
    }
    if (parts.length && tokens + size > maxTokens) flush();
    if (!parts.length) from = section.n;
    parts.push(block);
    to = section.n;
    tokens += size;
  }
  flush();
  return chunks;
}

const NOTES_SYSTEM = "You take careful study notes. Use only the text you are given and never add facts that are not in it.";
const SUMMARY_SYSTEM = "You are Fenn, a friendly study assistant. You write accurate, well-organised summaries for students, using only the material you are given.";

export function notePrompt(doc: StudyDoc, chunk: Chunk, index: number, count: number): ChatMessage[] {
  return [
    { role: "system", content: NOTES_SYSTEM },
    {
      role: "user",
      content: `Document: "${doc.name}"\nPart ${index + 1} of ${count} (${rangeLabel(doc, chunk.from, chunk.to)})\n\n${chunk.text}\n\n` +
        `Write 3 to 6 short bullet points with the main ideas, definitions, numbers and conclusions in this part. ` +
        `End each bullet with its ${doc.unit} reference, like ${citation(doc, chunk.from)}. ` +
        `Use the same language as the text. Reply with the bullet points only.`,
    },
  ];
}

export function mergePrompt(doc: StudyDoc, notes: string): ChatMessage[] {
  return [
    { role: "system", content: NOTES_SYSTEM },
    {
      role: "user",
      content: `Here are study notes from "${doc.name}":\n\n${notes}\n\n` +
        `Merge them into at most 8 bullet points that keep the most important ideas. ` +
        `Keep the ${doc.unit} references in brackets. Reply with the bullet points only.`,
    },
  ];
}

export function summaryPrompt(doc: StudyDoc, material: string, source: "text" | "notes"): ChatMessage[] {
  const unit = doc.unit;
  const intro = source === "text"
    ? `Here is the text of "${doc.name}":`
    : `Here are notes taken from each part of "${doc.name}" (${doc.total} ${unit}s):`;
  return [
    { role: "system", content: SUMMARY_SYSTEM },
    {
      role: "user",
      content: `${intro}\n\n${material}\n\n` +
        `Summarize it for a student using exactly this format:\n\n` +
        `**In short:** two or three sentences on what it is about.\n\n` +
        `**Key points:**\n- five to eight bullet points, each ending with its ${unit} reference like ${citation(doc, doc.sections[0].n)}\n\n` +
        `**Remember:** the one or two most important takeaways.\n\n` +
        `Use the same language as the ${source}. Only use information from the ${source}.`,
    },
  ];
}

/** Keep just the bullet lines a small model wrote, dropping chatter like "Here are the notes:". */
export function cleanNotes(text: string) {
  const lines = text.split("\n").map((line) => line.trim()).filter(Boolean);
  const bullet = /^([-*•‣]|\d+[.)])\s+/;
  const bullets = lines.filter((line) => bullet.test(line)).map((line) => `- ${line.replace(bullet, "")}`);
  return (bullets.length >= 2 ? bullets : lines).join("\n");
}

function groupByBudget(items: string[], maxTokens: number): string[][] {
  const groups: string[][] = [];
  let group: string[] = [], tokens = 0;
  for (const item of items) {
    const size = estimateTokens(item) + 1;
    if (group.length && tokens + size > maxTokens) { groups.push(group); group = []; tokens = 0; }
    group.push(item); tokens += size;
  }
  if (group.length) groups.push(group);
  return groups;
}

export type SummarizeDeps = {
  generate: Generate;
  signal: AbortSignal;
  onProgress: (progress: SummaryProgress) => void;
  onDelta: (text: string) => void;
};

export async function summarize(doc: StudyDoc, { generate, signal, onProgress, onDelta }: SummarizeDeps): Promise<string> {
  const check = () => { if (signal.aborted) throw new AbortedError(); };
  const run = async (messages: ChatMessage[], maxTokens: number, temperature: number, stream?: (text: string) => void) => {
    check();
    const result = await generate(messages, { maxTokens, temperature, onDelta: stream });
    check();
    return result.text.trim();
  };

  /** Notes for one chunk; if the model says it is too long after all, halve it. */
  const takeNotes = async (chunk: Chunk, index: number, count: number, depth = 0): Promise<string[]> => {
    try {
      return [cleanNotes(await run(notePrompt(doc, chunk, index, count), SUMMARY_BUDGET.noteOutput, 0.2))];
    } catch (error) {
      if (!(error instanceof EngineError && error.kind === "context") || depth >= 2) throw error;
      const halves = splitText(chunk.text, Math.ceil(estimateTokens(chunk.text) / 2) + 20);
      const notes: string[] = [];
      for (const half of halves) notes.push(...await takeNotes({ ...chunk, text: half }, index, count, depth + 1));
      return notes;
    }
  };

  const chunks = chunkDoc(doc);
  if (chunks.length === 1) {
    onProgress({ step: "writing" });
    return run(summaryPrompt(doc, chunks[0].text, "text"), SUMMARY_BUDGET.summaryOutput, 0.3, onDelta);
  }

  let notes: string[] = [];
  for (let i = 0; i < chunks.length; i++) {
    onProgress({ step: "reading", done: i, total: chunks.length, label: rangeLabel(doc, chunks[i].from, chunks[i].to) });
    notes.push(...(await takeNotes(chunks[i], i, chunks.length)).filter(Boolean));
  }

  while (notes.length > 1 && estimateTokens(notes.join("\n")) > SUMMARY_BUDGET.notes) {
    onProgress({ step: "combining" });
    const groups = groupByBudget(notes, SUMMARY_BUDGET.notes);
    if (groups.length === notes.length) break; // nothing left to merge pairwise; clipped below
    const merged: string[] = [];
    for (const group of groups) {
      merged.push(group.length === 1 ? group[0] : cleanNotes(await run(mergePrompt(doc, group.join("\n")), SUMMARY_BUDGET.mergeOutput, 0.2)));
    }
    notes = merged;
  }

  onProgress({ step: "writing" });
  return run(summaryPrompt(doc, clipTokens(notes.join("\n"), SUMMARY_BUDGET.notes), "notes"), SUMMARY_BUDGET.summaryOutput, 0.3, onDelta);
}
