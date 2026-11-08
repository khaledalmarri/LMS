import { test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import app from "./app";
import { db, pool, waitlistTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { GetWaitlistResponse, RegisterWaitlistResponse } from "@workspace/api-zod";

test("waitlist persistence, validation, admin export/deletion and failure handling", async () => {
  // Secrets are used by the request at runtime only; never print credentials.
  assert.ok(process.env.ADMIN_KEY, "Admin access must be configured");
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const base = `http://127.0.0.1:${address.port}/api`;
  const emails = ["audit-api-mobile@example.com", "audit-api-other@example.com", "audit-api-arabic@example.com"];
  const adminHeaders = { "X-Admin-Key": process.env.ADMIN_KEY! };
  const submit = (body: unknown, ua = "Desktop") => fetch(`${base}/register`, {
    method: "POST", headers: { "Content-Type": "application/json", "User-Agent": ua },
    body: JSON.stringify(body),
  });
  const input = { fullName: "Audit Test", email: emails[0], careerGoal: "Data Analyst", consent: true };
  try {
    assert.equal((await fetch(`${base}/admin/entries`)).status, 401);
    assert.equal((await fetch(`${base}/admin/entries`, { headers: { "X-Admin-Key": "invalid-audit-key" } })).status, 401);
    let res = await submit({ ...input, email: " AUDIT-API-MOBILE@EXAMPLE.COM ", phone: "+971 50 123 4567", source: "whatsapp" }, "Mozilla iPhone Mobile");
    assert.equal(res.status, 200); assert.equal(RegisterWaitlistResponse.parse(await res.json()).status, "registered");
    res = await submit(input);
    assert.equal(RegisterWaitlistResponse.parse(await res.json()).status, "duplicate");
    assert.equal((await submit({ ...input, fullName: "" })).status, 400);
    assert.equal((await submit({ ...input, email: "not-an-email" })).status, 400);
    assert.equal((await submit({ ...input, consent: false })).status, 400);
    assert.equal((await submit({ ...input, careerGoal: "Other", otherGoal: "" })).status, 400);
    assert.equal((await submit({ ...input, phone: "abcdefg" })).status, 400);
    assert.equal((await submit({ ...input, website: "spam" })).status, 400);
    assert.equal((await submit({ ...input, note: "x".repeat(2001) })).status, 400);
    assert.equal((await submit({ ...input, email: emails[1], careerGoal: "Other", otherGoal: "UX Researcher" })).status, 200);
    assert.equal((await submit({ ...input, email: emails[2], fullName: "اختبار عربي", note: "=1+1" })).status, 200);
    const report = GetWaitlistResponse.parse(await (await fetch(`${base}/admin/entries`, { headers: adminHeaders })).json());
    const created = report.entries.filter((e: { email: string }) => emails.includes(e.email));
    assert.equal(created.length, 3);
    const firstCreated = created.find((e: { email: string }) => e.email === emails[0]);
    assert.ok(firstCreated);
    assert.equal(firstCreated.userAgent, "Mobile");
    assert.equal(firstCreated.source, "whatsapp");
    assert.ok(report.byDevice && report.bySource && report.byFeature && report.byPilot);
    assert.ok(report.today >= 3);
    const csvResponse = await fetch(`${base}/admin/export`, { headers: adminHeaders });
    const csv = Buffer.from(await csvResponse.arrayBuffer());
    assert.deepEqual([...csv.subarray(0, 3)], [239, 187, 191]);
    const text = csv.toString("utf8");
    assert.ok(text.includes("اختبار عربي") && text.includes("GST (UTC+4)"));
    assert.ok(text.includes("'=1+1"), "CSV formulas must be neutralized");
    const insert = db.insert;
    try {
      db.insert = () => { throw new Error("Simulated database outage"); };
      const failure = await submit({ ...input, email: "audit-outage@example.com" });
      assert.equal(failure.status, 500);
      assert.equal((await failure.json() as { error: string }).error, "Something went wrong, please try again");
    } finally { db.insert = insert; }
    for (const entry of created) {
      assert.equal((await fetch(`${base}/admin/entries/${entry.id}`, { method: "DELETE", headers: adminHeaders })).status, 204);
    }
    const after = GetWaitlistResponse.parse(await (await fetch(`${base}/admin/entries`, { headers: adminHeaders })).json());
    assert.equal(after.entries.filter((e: { email: string }) => emails.includes(e.email)).length, 0);
  } finally {
    for (const email of emails) await db.delete(waitlistTable).where(eq(waitlistTable.email, email));
    server.close();
    await pool.end();
  }
});
