import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
const base = "http://localhost:80/api";
const headers = { "Content-Type": "application/json" };
const admin = { "X-Admin-Key": process.env.ADMIN_KEY };
if (!admin["X-Admin-Key"]) throw new Error("ADMIN_KEY must be configured");
const visitorId = randomUUID();
const id = randomUUID();
const email = `channel-api-${visitorId}@example.com`;
const read = () => fetch(`${base}/admin/channels`, { headers: admin }).then(r => r.json());
const before = (await read()).find(r => r.source === "test") ?? { visitors: 0, signups: 0 };
let entryId;
try {
  const send = (path, body) => fetch(base + path, { method: "POST", headers, body: JSON.stringify(body) });
  const event = { id, visitorId, source: "test", device: "desktop" };
  assert.equal((await send("/visits", event)).status, 204);
  assert.equal((await send("/visits", event)).status, 204);
  assert.equal((await send("/visits", { ...event, id: randomUUID(), source: "direct" })).status, 204);
  const input = { fullName: "Channel API Test", email, careerGoal: "AI Engineer", consent: true, visitorId, source: "wrong-channel" };
  assert.equal((await (await send("/register", input)).json()).status, "registered");
  assert.equal((await (await send("/register", input)).json()).status, "duplicate");
  const row = (await read()).find(r => r.source === "test");
  assert.equal(row.visitors, before.visitors + 1);
  assert.equal(row.signups, before.signups + 1);
  assert.equal(row.rate, Math.round(row.signups / row.visitors * 10000) / 100);
  assert.equal((await fetch(base + "/admin/channels")).status, 401);
  assert.equal((await fetch(base + "/admin/channels/export")).status, 401);
  const csv = await fetch(base + "/admin/channels/export", { headers: admin }).then(r => r.text());
  assert.ok(csv.includes('"signup_rate_percent"'));
  assert.ok(csv.includes('"test"'));
  console.log(JSON.stringify({ passed: true, cleanupVisitorId: visitorId }));
} finally {
  const report = await fetch(base + "/admin/entries", { headers: admin }).then(r => r.json());
  entryId = report.entries?.find(e => e.email === email)?.id;
  if (entryId) assert.equal((await fetch(base + `/admin/entries/${entryId}`, { method: "DELETE", headers: admin })).status, 204);
  // Visit cleanup is intentionally done through the development database tool.
  console.log(JSON.stringify({ cleanupVisitorId: visitorId }));
}
