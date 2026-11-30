import { createServer } from "node:http";
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { resolve, extname, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("./dist/public/", import.meta.url));
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".mjs": "text/javascript", ".pdf": "application/pdf", ".css": "text/css",
  ".json": "application/json", ".png": "image/png", ".webp": "image/webp", ".svg": "image/svg+xml",
  ".jpg": "image/jpeg", ".ico": "image/x-icon", ".mp4": "video/mp4", ".webm": "video/webm",
  ".woff2": "font/woff2", ".txt": "text/plain", ".xml": "application/xml" };
const known = new Set(["/", "/admin", "/admin/", "/study", "/study/"]);
const learningPage = /^\/(?:login|app(?:\/(?:settings|(?:paths|courses|workspaces)(?:\/[^/]+)?))?)\/?$/;

export const server = createServer(async (req, res) => {
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.writeHead(405, { Allow: "GET, HEAD" }); res.end(); return;
  }
  let pathname;
  try { pathname = decodeURIComponent(new URL(req.url, "http://localhost").pathname); }
  catch { res.writeHead(400); res.end(); return; }
  let file = resolve(root, `.${pathname}`);
  if (!file.startsWith(resolve(root) + sep) && file !== resolve(root)) {
    res.writeHead(400); res.end(); return;
  }
  let status = 200;
  let info = await stat(file).catch(() => null);
  if (!info?.isFile()) {
    status = known.has(pathname) || learningPage.test(pathname) ? 200 : 404;
    // The SPA renders its friendly NotFound component at the original URL.
    file = resolve(root, "index.html");
    info = await stat(file).catch(() => null);
  }
  if (!info) { res.writeHead(503); res.end("Site build unavailable"); return; }
  const headers = {
    "Content-Type": types[extname(file)] || "application/octet-stream",
    "Cache-Control": extname(file) === ".html" ? "no-cache" : "public, max-age=3600",
    "X-Content-Type-Options": "nosniff",
    "Accept-Ranges": "bytes",
  };
  if (status === 404) headers["X-Robots-Tag"] = "noindex";
  let start = 0, end = info.size - 1;
  if (req.headers.range && status === 200) {
    const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range);
    if (range && (range[1] || range[2])) {
      start = range[1] ? Number(range[1]) : Math.max(0, info.size - Number(range[2]));
      end = range[1] && range[2] ? Math.min(Number(range[2]), end) : end;
    } else start = info.size;
    if (start > end || start >= info.size) {
      res.writeHead(416, { "Content-Range": `bytes */${info.size}` }); res.end(); return;
    }
    status = 206;
    headers["Content-Range"] = `bytes ${start}-${end}/${info.size}`;
  }
  res.writeHead(status, { ...headers, "Content-Length": end - start + 1 });
  if (req.method === "HEAD") { res.end(); return; }
  const stream = createReadStream(file, { start, end });
  stream.on("error", () => res.destroy());
  stream.pipe(res);
});
server.listen(Number(process.env.PORT || 25742), "0.0.0.0", () => console.log("SkillX production server ready"));
