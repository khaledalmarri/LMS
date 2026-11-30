/** Small text helpers shared by summarizing and chat. */
import type { Section, StudyDoc } from "./documents";

/**
 * Rough Qwen2.5 token count without loading the tokenizer, weighted by script
 * and deliberately on the high side so prompts stay inside the 4,096-token
 * window. Measured against the real tokenizer: English ≈ 4.5 characters per
 * token, Arabic ≈ 2.7, Russian ≈ 3, Chinese ≈ 1.5, Hindi ≈ 1.1, and every
 * digit is its own token.
 */
export function estimateTokens(text: string) {
  let total = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    if (c < 0x80) {
      if (c >= 0x61 && c <= 0x7a) total += 0.26; // a–z
      else if (c >= 0x41 && c <= 0x5a) total += 0.4; // A–Z (acronyms split into pieces)
      else if (c >= 0x30 && c <= 0x39) total += 1; // digits
      else if (c === 0x20 || c === 0x0a || c === 0x09 || c === 0x0d) {
        const next = text.charCodeAt(i + 1);
        total += next >= 0x30 && next <= 0x39 ? 1 : 0.12; // a space before a digit is its own token
      }
      else total += 0.9; // punctuation and symbols
    }
    else if (c < 0x0370) total += 0.5; // accented Latin, combining accents
    else if (c < 0x0900) total += 0.42; // Greek, Cyrillic, Armenian, Hebrew, Arabic
    else if (c < 0x1100) total += 1.15; // Indic scripts, Thai, Lao, Tibetan, Myanmar, Georgian
    else if (c < 0x1200) total += 1; // Hangul jamo
    else if (c < 0x1e00) total += 1.15; // Ethiopic, Khmer and others
    else if (c < 0x2000) total += 0.75; // Vietnamese and extended Latin/Greek
    else if (c < 0x3000) total += 0.9; // general punctuation, arrows, symbols
    else if (c >= 0xac00 && c < 0xd800) total += 1.05; // Hangul syllables
    else if (c < 0xa000 || (c >= 0xf900 && c < 0xfb00)) total += 0.8; // CJK and kana
    else if (c >= 0xd800 && c < 0xe000) total += 1; // each half of an emoji or rare character
    else if (c >= 0xfb50 && c < 0xff00) total += 0.42; // Arabic presentation forms
    else total += 0.9;
  }
  return Math.ceil(total);
}

/** Trim text to about `maxTokens`, ending on a word boundary. */
export function clipTokens(text: string, maxTokens: number) {
  if (estimateTokens(text) <= maxTokens) return text;
  let lo = 0, hi = text.length;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (estimateTokens(text.slice(0, mid)) <= maxTokens) lo = mid; else hi = mid - 1;
  }
  const cut = text.slice(0, lo);
  const space = cut.search(/\s\S*$/);
  return `${(space > lo * 0.6 ? cut.slice(0, space) : cut).trimEnd()}…`;
}

export const sectionLabel = (doc: Pick<StudyDoc, "unit">, n: number) => `${doc.unit === "page" ? "Page" : doc.unit === "slide" ? "Slide" : "Section"} ${n}`;
export const citation = (doc: Pick<StudyDoc, "unit">, n: number) => (doc.unit === "page" ? `(p. ${n})` : `(${doc.unit} ${n})`);

export function rangeLabel(doc: Pick<StudyDoc, "unit">, from: number, to: number) {
  const unit = doc.unit;
  return from === to ? `${unit} ${from}` : `${unit}s ${from}–${to}`;
}

export function formatSection(doc: Pick<StudyDoc, "unit">, section: Section, continued = false) {
  return `[${sectionLabel(doc, section.n)}${continued ? ", continued" : ""}]\n${section.text}`;
}

/** Split long text into pieces of at most `maxTokens`, preferring paragraph, then sentence, breaks. */
export function splitText(text: string, maxTokens: number): string[] {
  if (estimateTokens(text) <= maxTokens) return [text];
  const pieces: string[] = [];
  let rest = text;
  while (rest && estimateTokens(rest) > maxTokens) {
    const window = clipTokens(rest, maxTokens).replace(/…$/, "");
    let sentenceEnd = -1;
    for (const match of window.matchAll(/[.!?。؟]\s/g)) sentenceEnd = match.index + 1;
    const breakAt = Math.max(window.lastIndexOf("\n"), sentenceEnd);
    const cut = Math.max(1, breakAt > window.length * 0.5 ? breakAt : window.length);
    const piece = rest.slice(0, cut).trim();
    if (piece) pieces.push(piece);
    rest = rest.slice(cut).trim();
  }
  if (rest) pieces.push(rest);
  return pieces;
}
