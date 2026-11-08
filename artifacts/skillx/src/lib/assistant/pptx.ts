/**
 * Reads the text of a PowerPoint (.pptx) file in the browser: slide text in
 * presentation order plus speaker notes. Images and media are never unpacked.
 */
import { unzipSync, strFromU8 } from "fflate";

const NS = {
  a: "http://schemas.openxmlformats.org/drawingml/2006/main",
  p: "http://schemas.openxmlformats.org/presentationml/2006/main",
  r: "http://schemas.openxmlformats.org/officeDocument/2006/relationships",
  rel: "http://schemas.openxmlformats.org/package/2006/relationships",
};
/** Footer, date and slide-number boxes repeat on every slide; skip them. */
const SKIP_PLACEHOLDERS = new Set(["sldNum", "dt", "ftr", "hdr", "sldImg"]);
const WANTED = /^ppt\/(presentation\.xml|_rels\/presentation\.xml\.rels|slides\/slide\d+\.xml|slides\/_rels\/slide\d+\.xml\.rels|notesSlides\/notesSlide\d+\.xml)$/;

export type SlideText = { n: number; text: string };

export class PptxError extends Error {}

function parse(xml: string): Document {
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  if (doc.getElementsByTagName("parsererror").length) throw new PptxError("damaged");
  return doc;
}

/** Resolve a relationship target such as "../notesSlides/notesSlide1.xml" against its folder. */
function resolvePath(folder: string, target: string) {
  if (target.startsWith("/")) return target.slice(1);
  const parts = folder.split("/").filter(Boolean);
  for (const piece of target.split("/")) {
    if (piece === "..") parts.pop();
    else if (piece !== ".") parts.push(piece);
  }
  return parts.join("/");
}

function relationships(files: Record<string, Uint8Array>, relsPath: string, folder: string) {
  const map = new Map<string, { type: string; path: string }>();
  const raw = files[relsPath];
  if (!raw) return map;
  for (const rel of Array.from(parse(strFromU8(raw)).getElementsByTagNameNS(NS.rel, "Relationship"))) {
    const id = rel.getAttribute("Id");
    const target = rel.getAttribute("Target");
    if (id && target && rel.getAttribute("TargetMode") !== "External") {
      map.set(id, { type: rel.getAttribute("Type") ?? "", path: resolvePath(folder, target) });
    }
  }
  return map;
}

/** Slide files in the order the presentation shows them. */
function slideOrder(files: Record<string, Uint8Array>): string[] {
  const numeric = Object.keys(files)
    .filter((name) => /^ppt\/slides\/slide\d+\.xml$/.test(name))
    .sort((x, y) => Number(/(\d+)\.xml$/.exec(x)![1]) - Number(/(\d+)\.xml$/.exec(y)![1]));
  const presentation = files["ppt/presentation.xml"];
  if (!presentation) return numeric;
  try {
    const rels = relationships(files, "ppt/_rels/presentation.xml.rels", "ppt");
    const ordered = Array.from(parse(strFromU8(presentation)).getElementsByTagNameNS(NS.p, "sldId"))
      .map((el) => rels.get(el.getAttributeNS(NS.r, "id") ?? "")?.path)
      .filter((path): path is string => !!path && path in files);
    return ordered.length ? ordered : numeric;
  } catch {
    return numeric;
  }
}

function placeholderType(shape: Element): string | null {
  const ph = shape.getElementsByTagNameNS(NS.p, "ph")[0];
  if (!ph) return null;
  return ph.getAttribute("type") ?? "body";
}

/** Text of one DrawingML paragraph: runs, line breaks and fields (except slide numbers). */
function paragraphText(paragraph: Element): string {
  let text = "";
  for (const node of Array.from(paragraph.children)) {
    if (node.namespaceURI !== NS.a) continue;
    if (node.localName === "r") text += node.getElementsByTagNameNS(NS.a, "t")[0]?.textContent ?? "";
    else if (node.localName === "br") text += "\n";
    else if (node.localName === "fld" && node.getAttribute("type") !== "slidenum") text += node.getElementsByTagNameNS(NS.a, "t")[0]?.textContent ?? "";
  }
  return text.replace(/[ \t ]+/g, " ").trim();
}

function shapeLines(shape: Element): string[] {
  return Array.from(shape.getElementsByTagNameNS(NS.a, "p")).map(paragraphText).filter(Boolean);
}

/** Visible text on a slide: titles first-class, tables row by row, boilerplate skipped. */
function slideText(doc: Document): string {
  const lines: string[] = [];
  const tree = doc.getElementsByTagNameNS(NS.p, "spTree")[0];
  if (!tree) return "";
  const visit = (parent: Element) => {
    for (const el of Array.from(parent.children)) {
      if (el.localName === "AlternateContent") {
        // Newer features ship a fallback made of ordinary shapes; read that.
        const branch = Array.from(el.children).find((c) => c.localName === "Fallback") ?? el.children[0];
        if (branch) visit(branch);
        continue;
      }
      if (el.namespaceURI !== NS.p) continue;
      if (el.localName === "grpSp") { visit(el); continue; }
      if (el.localName === "sp") {
        const type = placeholderType(el);
        if (type && SKIP_PLACEHOLDERS.has(type)) continue;
        const text = shapeLines(el);
        if (!text.length) continue;
        if (type === "title" || type === "ctrTitle") lines.push(`Title: ${text.join(" ")}`);
        else lines.push(...text);
        continue;
      }
      if (el.localName === "graphicFrame") {
        for (const row of Array.from(el.getElementsByTagNameNS(NS.a, "tr"))) {
          const cells = Array.from(row.getElementsByTagNameNS(NS.a, "tc")).map((cell) => shapeLines(cell).join(" ")).filter(Boolean);
          if (cells.length) lines.push(cells.join(" | "));
        }
      }
    }
  };
  visit(tree);
  return lines.join("\n");
}

/** Speaker notes live in the notes page's body placeholder. */
function notesText(doc: Document): string {
  const lines: string[] = [];
  for (const shape of Array.from(doc.getElementsByTagNameNS(NS.p, "sp"))) {
    if (placeholderType(shape) === "body") lines.push(...shapeLines(shape));
  }
  return lines.join("\n");
}

export function readPptx(data: Uint8Array): SlideText[] {
  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(data, { filter: (file) => WANTED.test(file.name) });
  } catch {
    throw new PptxError("damaged");
  }
  const order = slideOrder(files);
  if (!order.length) throw new PptxError("no-slides");
  return order.map((path, index) => {
    let text = "";
    try {
      text = slideText(parse(strFromU8(files[path])));
      const folder = path.slice(0, path.lastIndexOf("/"));
      const file = path.slice(path.lastIndexOf("/") + 1);
      const rels = relationships(files, `${folder}/_rels/${file}.rels`, folder);
      const notesPath = Array.from(rels.values()).find((rel) => rel.type.endsWith("/notesSlide"))?.path;
      const notes = notesPath && files[notesPath] ? notesText(parse(strFromU8(files[notesPath]))) : "";
      if (notes) text += `${text ? "\n" : ""}Speaker notes: ${notes}`;
    } catch {
      // One unreadable slide should not stop the rest of the deck.
    }
    return { n: index + 1, text };
  });
}
