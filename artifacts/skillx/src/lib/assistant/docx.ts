import { unzipSync, strFromU8 } from "fflate";

const WORD_NS = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
const MAX_XML_BYTES = 8 * 1024 * 1024;

/** Read only Word's main document text; never load external relationships or images. */
export function readDocx(bytes: Uint8Array): { n: number; text: string }[] {
  const files = unzipSync(bytes, { filter: (entry) => {
    if (entry.name !== "word/document.xml") return false;
    if (entry.originalSize > MAX_XML_BYTES) throw new Error("Word document text is too large.");
    return true;
  } });
  const raw = files["word/document.xml"];
  if (!raw || raw.length > MAX_XML_BYTES) throw new Error("Missing or oversized Word document text.");
  const xml = new DOMParser().parseFromString(strFromU8(raw), "application/xml");
  if (xml.getElementsByTagName("parsererror").length) throw new Error("Invalid Word document.");
  const sections: { n: number; text: string }[] = [];
  let text = "";
  for (const paragraph of Array.from(xml.getElementsByTagNameNS(WORD_NS, "p"))) {
    let line = "";
    for (const node of Array.from(paragraph.getElementsByTagNameNS(WORD_NS, "*"))) {
      if (node.localName === "t") line += node.textContent || "";
      else if (node.localName === "tab") line += "\t";
      else if (node.localName === "br") line += "\n";
    }
    if (!line.trim()) continue;
    if (text && text.length + line.length > 3000) {
      sections.push({ n: sections.length + 1, text }); text = "";
    }
    text += line + "\n";
  }
  if (text.trim()) sections.push({ n: sections.length + 1, text });
  return sections;
}
