export const MAX_BYTES = 10 * 1024 * 1024;
export const MAX_PAGES = 20;
export const MAX_PAGE_CHARS = 16000;
export const MAX_TOTAL_CHARS = 60000;
const MIN_PAGE_CHARS = 20;

export type ExtractedPage = { page: number; text: string };

export class PdfError extends Error {
  constructor(public kind: "type" | "size" | "pages" | "scanned" | "locked" | "corrupt" | "pageLong" | "totalLong" | "empty", message: string) {
    super(message);
  }
}

export async function extractPdf(file: File): Promise<ExtractedPage[]> {
  if (file.size === 0) throw new PdfError("empty", "This file is empty. Choose a PDF that contains text.");
  if (!/\.pdf$/i.test(file.name) && file.type !== "application/pdf") throw new PdfError("type", "That is not a PDF. Choose a .pdf file.");
  if (file.size > MAX_BYTES) throw new PdfError("size", `This PDF is ${(file.size / 1048576).toFixed(1)} MB. The limit is 10 MB. Try splitting it or exporting fewer pages.`);

  const pdfjs = await import("pdfjs-dist");
  const workerUrl = (await import("pdfjs-dist/build/pdf.worker.min.mjs?url")).default;
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

  const data = new Uint8Array(await file.arrayBuffer());
  const loading = pdfjs.getDocument({ data });
  let doc;
  try {
    doc = await loading.promise;
  } catch (e) {
    await loading.destroy();
    const name = (e as { name?: string })?.name;
    if (name === "PasswordException") throw new PdfError("locked", "This PDF is password protected. Remove the password, save a copy and try again.");
    throw new PdfError("corrupt", "We could not read this PDF. It may be damaged. Try re-exporting it and choose it again.");
  }
  try {
    if (doc.numPages > MAX_PAGES) throw new PdfError("pages", `This PDF has ${doc.numPages} pages. The limit is ${MAX_PAGES}. Export just the pages you want to study.`);
    const pages: ExtractedPage[] = [];
    const blank: number[] = [];
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i);
      const content = await page.getTextContent();
      let text = "";
      for (const item of content.items) {
        if ("str" in item) { text += item.str; text += item.hasEOL ? "\n" : " "; }
      }
      text = text.replace(/[ \t]+/g, " ").replace(/ *\n */g, "\n").replace(/\n{3,}/g, "\n\n").trim();
      if (text.replace(/\s/g, "").length < MIN_PAGE_CHARS) blank.push(i);
      if (text.length > MAX_PAGE_CHARS) throw new PdfError("pageLong", `Page ${i} has ${text.length.toLocaleString()} characters. The limit is ${MAX_PAGE_CHARS.toLocaleString()} per page. Nothing was cut; export a shorter section instead.`);
      pages.push({ page: i, text });
    }
    if (blank.length === pages.length) throw new PdfError("scanned", "We found no selectable text. This looks like a scanned or image-only PDF. Use a PDF where you can highlight the text.");
    if (blank.length) throw new PdfError("scanned", `Page${blank.length > 1 ? "s" : ""} ${blank.join(", ")} ha${blank.length > 1 ? "ve" : "s"} no selectable text (blank or scanned). We will not skip pages silently. Remove ${blank.length > 1 ? "them" : "it"} or use a text-based PDF.`);
    const total = pages.reduce((n, p) => n + p.text.length, 0);
    if (total < 200) throw new PdfError("empty", "This lesson has too little text for five questions. Choose a lesson with at least 200 characters.");
    if (total > MAX_TOTAL_CHARS) throw new PdfError("totalLong", `This PDF has ${total.toLocaleString()} characters of text. The limit is ${MAX_TOTAL_CHARS.toLocaleString()}. Nothing was cut; export fewer pages and try again.`);
    return pages;
  } finally {
    await loading.destroy();
  }
}
