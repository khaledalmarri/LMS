// Local benchmark only; not a production server or hosting configuration.
// Build first: pnpm --filter @workspace/skillx build
// Serve: node scripts/performance-server.mjs
// Measure: CHROME_PATH=/repl/tools/bin/chromium pnpm dlx lighthouse@13.6.0 \
// http://127.0.0.1:4175/ --chrome-flags='--headless --no-sandbox' \
// --output=json --output-path=generated-artifacts/mobile.json --quiet --no-enable-error-reporting
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

const root = path.resolve("artifacts/skillx/dist/public");
const mime = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".woff2": "font/woff2", ".webp": "image/webp", ".png": "image/png", ".webm": "video/webm", ".mp4": "video/mp4" };
http.createServer((req, res) => {
  const file = path.resolve(root, "." + new URL(req.url, "http://localhost").pathname);
  if (!file.startsWith(root + "/") && file !== root) { res.writeHead(403).end(); return; }
  const target = file === root ? path.join(root, "index.html") : file;
  if (!fs.existsSync(target) || !fs.statSync(target).isFile()) { res.writeHead(404).end(); return; }
  const ext = path.extname(target);
  let bytes = fs.readFileSync(target);
  res.setHeader("Content-Type", mime[ext] || "application/octet-stream");
  if ([".html", ".js", ".css"].includes(ext) && req.headers["accept-encoding"]?.includes("gzip")) {
    bytes = zlib.gzipSync(bytes);
    res.setHeader("Content-Encoding", "gzip");
    res.setHeader("Vary", "Accept-Encoding");
  }
  res.end(bytes);
}).listen(4175, "127.0.0.1", () => console.log("Local gzip benchmark: http://127.0.0.1:4175/"));
