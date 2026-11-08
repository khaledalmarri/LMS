// Generates public/samples/water-cycle-lesson.pdf (selectable text, 2 pages).
// Run: node scripts/make-sample-pdf.mjs
import { writeFileSync, mkdirSync } from "node:fs";

const pages = [
  ["The Water Cycle: A Short Lesson",
    "Water on Earth moves in a continuous loop called the water cycle.",
    "The Sun provides the energy that drives it.",
    "Evaporation: heat turns liquid water from oceans, lakes and rivers into water vapour.",
    "Plants also release water vapour through their leaves. This is called transpiration.",
    "Condensation: as water vapour rises, the air cools and the vapour turns into tiny droplets.",
    "These droplets gather around dust particles and form clouds."],
  ["Precipitation and Collection",
    "Precipitation: when cloud droplets join and grow heavy, they fall as rain, snow, sleet or hail.",
    "Collection: water gathers in oceans, lakes and rivers, or soaks into the ground.",
    "Water that soaks into the ground is called groundwater and can stay there for thousands of years.",
    "Runoff is water that flows over the land surface into streams and rivers.",
    "The total amount of water on Earth stays almost the same. It only changes form and place."],
];
const esc = (s) => s.replace(/[\\()]/g, (c) => "\\" + c);
const objs = [];
objs[1] = "<< /Type /Catalog /Pages 2 0 R >>";
objs[3] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>";
objs[4] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>";
const kids = [];
pages.forEach((lines, i) => {
  const pageId = 5 + i * 2, contentId = pageId + 1;
  kids.push(`${pageId} 0 R`);
  let s = `BT /F2 20 Tf 60 760 Td (${esc(lines[0])}) Tj ET\n`;
  lines.slice(1).forEach((l, j) => { s += `BT /F1 11 Tf 60 ${720 - j * 26} Td (${esc(l)}) Tj ET\n`; });
  objs[pageId] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentId} 0 R >>`;
  objs[contentId] = `<< /Length ${Buffer.byteLength(s)} >>\nstream\n${s}endstream`;
});
objs[2] = `<< /Type /Pages /Kids [${kids.join(" ")}] /Count ${pages.length} >>`;
let out = "%PDF-1.4\n";
const offsets = [];
for (let i = 1; i < objs.length; i++) { offsets[i] = Buffer.byteLength(out); out += `${i} 0 obj\n${objs[i]}\nendobj\n`; }
const xref = Buffer.byteLength(out);
out += `xref\n0 ${objs.length}\n0000000000 65535 f \n`;
for (let i = 1; i < objs.length; i++) out += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
out += `trailer\n<< /Size ${objs.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
mkdirSync("public/samples", { recursive: true });
writeFileSync("public/samples/water-cycle-lesson.pdf", out);
console.log("ok");
