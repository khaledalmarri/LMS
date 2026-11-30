import assert from "node:assert/strict";
import { once } from "node:events";
import test from "node:test";
import { readdir } from "node:fs/promises";

test("production routes return real status codes and video ranges", async () => {
  process.env.PORT = "0";
  const { server } = await import("./server.mjs");
  if (!server.listening) await once(server, "listening");
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    for (const path of ["/", "/admin", "/study", "/study/", "/login", "/app", "/app/paths", "/app/paths/test-id", "/app/courses/test-id", "/app/workspaces", "/app/workspaces/test-id", "/app/settings"]) {
      const res = await fetch(base + path);
      assert.equal(res.status, 200);
      assert.match(await res.text(), /id="root"/);
    }
    for (const path of ["/does-not-exist", "/missing/nested/page", "/app/missing", "/app/paths/id/missing"]) {
      const res = await fetch(base + path);
      assert.equal(res.status, 404);
      assert.equal(res.headers.get("x-robots-tag"), "noindex");
      assert.match(await res.text(), /id="root"/);
    }
    const share = await fetch(base + "/share.png");
    assert.equal(share.status, 200);
    assert.equal(share.headers.get("content-type"), "image/png");
    const pdf = await fetch(base + "/samples/water-cycle-lesson.pdf");
    assert.equal(pdf.status, 200);
    assert.equal(pdf.headers.get("content-type"), "application/pdf");
    const files = await readdir(new URL("./dist/public/assets/", import.meta.url));
    const worker = files.find(name => name.startsWith("pdf.worker") && name.endsWith(".mjs"));
    assert(worker, "PDF worker must be part of the production build");
    const script = await fetch(`${base}/assets/${worker}`);
    assert.equal(script.headers.get("content-type"), "text/javascript");
    const video = await fetch(base + "/fenn/idle-cutout.mp4", { headers: { Range: "bytes=0-99" } });
    assert.equal(video.status, 206);
    assert.equal((await video.arrayBuffer()).byteLength, 100);
    const invalid = await fetch(base + "/fenn/idle-cutout.mp4", { headers: { Range: "bytes=999999999-" } });
    assert.equal(invalid.status, 416);
    assert.equal((await fetch(base + "/", { method: "POST" })).status, 405);
  } finally {
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  }
});
