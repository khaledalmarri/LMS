/**
 * Reads an attached PDF, Word, PowerPoint or text file in the browser.
 * This reader never uploads or stores the extracted text.
 */
import { readDocx } from "./docx";
import { PptxError, readPptx } from "./pptx";

export type Section = { n: number; text: string };
export type StudyDoc = {
  name: string;
  kind: "pdf" | "pptx" | "docx" | "text";
  unit: "page" | "slide" | "section";
  /** Sections with text, in order. */
  sections: Section[];
  /** Pages/slides in the file. */
  total: number;
  /** Pages/slides with no readable text. */
  empty: number[];
  /** Set when the file was longer than we read: the last section included. */
  stoppedAt?: number;
  chars: number;
  words: number;
};

/** About 25–35 dense pages. Past this, summarizing on-device takes too long. */
export const MAX_DOC_CHARS = 100_000;
const MAX_PDF_BYTES = 50 * 1024 * 1024;
const MAX_PPTX_BYTES = 100 * 1024 * 1024;
const MIN_SECTION_CHARS = 3;

export class DocError extends Error {}

export function fileKind(file: File): "pdf" | "pptx" | "ppt" | "docx" | "doc" | "text" | "other" {
  const name = file.name.toLowerCase();
  if (name.endsWith(".pdf") || file.type === "application/pdf") return "pdf";
  if (/\.(pptx|ppsx|potx|pptm|ppsm)$/.test(name) || file.type.includes("presentationml")) return "pptx";
  if (/\.(ppt|pps|pot)$/.test(name) || file.type === "application/vnd.ms-powerpoint") return "ppt";
  if (name.endsWith(".docx")) return "docx";
  if (name.endsWith(".doc")) return "doc";
  if (/\.(txt|md)$/.test(name)) return "text";
  return "other";
}

export const ACCEPT = ".docx,.txt,.md,.pdf,.pptx,.ppsx,.potx,.pptm,.ppsm,application/pdf,application/vnd.openxmlformats-officedocument.presentationml.presentation";

function clean(text: string) {
  return text.replace(/[ \t ]+/g, " ").replace(/ *\n */g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}

function finish(name: string, kind: StudyDoc["kind"], raw: Section[], total: number): StudyDoc {
  const unit = kind === "pdf" ? "page" : kind === "pptx" ? "slide" : "section";
  const empty: number[] = [];
  const sections: Section[] = [];
  let chars = 0;
  let stoppedAt: number | undefined;
  for (const section of raw) {
    const text = clean(section.text);
    if (text.replace(/\s/g, "").length < MIN_SECTION_CHARS) { empty.push(section.n); continue; }
    if (chars + text.length > MAX_DOC_CHARS) {
      // Keep whole pages: stop before the one that would cross the limit (but always keep one).
      if (!sections.length) { sections.push({ n: section.n, text: text.slice(0, MAX_DOC_CHARS) }); chars = MAX_DOC_CHARS; }
      stoppedAt = sections[sections.length - 1].n;
      break;
    }
    sections.push({ n: section.n, text });
    chars += text.length;
  }
  if (!sections.length) {
    throw new DocError(kind === "pdf"
      ? "I couldn't find any selectable text in this PDF. It may be scanned or made of images. Try a PDF where you can highlight the text."
      : kind !== "pptx" ? "I couldn't find readable text in this document." : "I couldn't find any text in these slides. They may be images only. Try exporting the deck to PDF with text, or a .pptx with text boxes.");
  }
  const words = sections.reduce((n, s) => n + (s.text.match(/\S+/g)?.length ?? 0), 0);
  return { name, kind, unit, sections, total, empty, stoppedAt, chars, words };
}

async function readPdf(file: File): Promise<StudyDoc> {
  if (file.size > MAX_PDF_BYTES) throw new DocError(`This PDF is ${(file.size / 1048576).toFixed(0)} MB. I can read PDFs up to 50 MB.`);
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = (await import("pdfjs-dist/build/pdf.worker.min.mjs?url")).default;
  const loading = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  try {
    let doc;
    try {
      doc = await loading.promise;
    } catch (error) {
      if ((error as { name?: string })?.name === "PasswordException") throw new DocError("This PDF is password protected. Remove the password, save a copy and attach it again.");
      throw new DocError("I couldn't open this PDF. It may be damaged. Try exporting it again.");
    }
    const raw: Section[] = [];
    let chars = 0;
    for (let i = 1; i <= doc.numPages && chars <= MAX_DOC_CHARS; i++) {
      const content = await (await doc.getPage(i)).getTextContent();
      let text = "";
      for (const item of content.items) {
        if ("str" in item) text += item.str + (item.hasEOL ? "\n" : " ");
      }
      raw.push({ n: i, text });
      chars += text.length;
    }
    const result = finish(file.name, "pdf", raw, doc.numPages);
    // Pages after the limit were not read at all; report where we stopped.
    if (!result.stoppedAt && raw.length < doc.numPages) result.stoppedAt = result.sections[result.sections.length - 1].n;
    return result;
  } finally {
    await loading.destroy();
  }
}

async function readSlides(file: File): Promise<StudyDoc> {
  if (file.size > MAX_PPTX_BYTES) throw new DocError(`This presentation is ${(file.size / 1048576).toFixed(0)} MB. I can read PowerPoint files up to 100 MB.`);
  try {
    const slides = readPptx(new Uint8Array(await file.arrayBuffer()));
    return finish(file.name, "pptx", slides, slides.length);
  } catch (error) {
    if (error instanceof DocError) throw error;
    if (error instanceof PptxError && error.message === "no-slides") throw new DocError("I couldn't find any slides in this file.");
    throw new DocError("I couldn't open this PowerPoint file. It may be damaged. Try saving it again as .pptx.");
  }
}

export async function readDocument(file: File): Promise<StudyDoc> {
  if (file.size === 0) throw new DocError("This file is empty.");
  switch (fileKind(file)) {
    case "pdf": return readPdf(file);
    case "pptx": return readSlides(file);
    case "docx": {
      if (file.size > MAX_PDF_BYTES) throw new DocError("Word documents must be 50 MB or smaller.");
      try {
        const sections = readDocx(new Uint8Array(await file.arrayBuffer()));
        return finish(file.name, "docx", sections, sections.length);
      } catch (error) {
        if (error instanceof DocError) throw error;
        throw new DocError("I couldn't read this Word document. Save it again as .docx, or export a text-based PDF.");
      }
    }
    case "text": {
      if (file.size > MAX_PDF_BYTES) throw new DocError("Text files must be 50 MB or smaller.");
      const text = await file.text();
      const sections = Array.from({ length: Math.ceil(text.length / 3000) }, (_, i) => ({ n: i + 1, text: text.slice(i * 3000, (i + 1) * 3000) }));
      return finish(file.name, "text", sections, sections.length);
    }
    case "doc": throw new DocError("Save older .doc files as Word Document (.docx) or PDF, then attach the new file.");
    case "ppt": throw new DocError("Older .ppt files can't be read here. In PowerPoint, choose File › Save As and pick PowerPoint Presentation (.pptx), then attach that file.");
    default: throw new DocError("I can read PDF, Word (.docx), PowerPoint (.pptx), and text files. For other formats, save or export the file as a PDF first.");
  }
}

export function describeDoc(doc: StudyDoc) {
  const unit = doc.unit;
  return `${doc.total} ${unit}${doc.total === 1 ? "" : "s"} · ${doc.words.toLocaleString()} words`;
}
