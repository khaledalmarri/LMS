import { Router, type RequestHandler } from "express";
import { createHash, timingSafeEqual } from "node:crypto";
import { db, waitlistTable, visitsTable } from "@workspace/db";
import { desc, eq, asc } from "drizzle-orm";
import { RegisterWaitlistBody } from "@workspace/api-zod";

const router = Router();
// Bounded, short-lived IP counters. Limits reset on process restart.
const attempts = new Map<string, { count: number; expires: number }>();
const limit: RequestHandler = (req, res, next) => {
  const now = Date.now();
  for (const [ip, entry] of attempts) if (entry.expires <= now) attempts.delete(ip);
  const key = `${req.path}:${req.ip ?? req.socket.remoteAddress}`;
  const entry = attempts.get(key) ?? { count: 0, expires: now + 15 * 60_000 };
  if (attempts.size >= 20_000 && !attempts.has(key)) {
    res.status(429).json({ error: "We're a little busy. Please try again shortly." }); return;
  }
  entry.count++;
  attempts.set(key, entry);
  if (entry.count > 20) {
    res.setHeader("Retry-After", String(Math.ceil((entry.expires - now) / 1000)));
    res.status(429).json({ error: "Please take a short break and try again in 15 minutes." }); return;
  }
  next();
};
export const protect: RequestHandler = (req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("X-Robots-Tag", "noindex, nofollow");
  const expected = process.env.ADMIN_KEY;
  const supplied = req.get("X-Admin-Key");
  if (!expected) {
    res.status(503).json({ error: "Admin access hasn't been configured yet." }); return;
  }
  if (!supplied || !timingSafeEqual(createHash("sha256").update(supplied).digest(), createHash("sha256").update(expected).digest())) {
    limit(req, res, () => { res.status(401).json({ error: "Access denied" }); }); return;
  }
  next();
};

router.post("/register", limit, async (req, res): Promise<void> => {
  if (process.env.MIGRATION_WRITE_PAUSED === "true") {
    res.setHeader("Retry-After", "60");
    res.status(503).json({ error: "Registration is briefly paused for maintenance. Please retry in a minute." }); return;
  }
  if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
    res.status(400).json({ error: "Please fill in the registration form." }); return;
  }
  const input = Object.fromEntries(Object.entries(req.body).map(([key, value]) => [key, typeof value === "string" ? value.trim() : value]));
  if (typeof input.website === "string" && input.website) {
    res.status(400).json({ error: "We couldn't accept this submission. Please try again." }); return;
  }
  if (typeof input.email === "string") input.email = input.email.toLowerCase();
  const parsed = RegisterWaitlistBody.safeParse(input);
  if (!parsed.success) {
    const fields = Object.fromEntries(parsed.error.issues.map((issue: { path: PropertyKey[] }) => [String(issue.path[0]), "Please check this field."]));
    res.status(400).json({ error: "A few details need a little attention.", fields }); return;
  }
  const { website: _honeypot, ...data } = parsed.data;
  if (!data.consent || (data.careerGoal === "Other" && (!data.otherGoal || data.otherGoal.length < 2))) {
    res.status(400).json({ error: !data.consent ? "Please agree to be contacted about SkillX." : "Tell us the career you'd like to explore." }); return;
  }
  if (data.phone && !/^\+?[\d\s().-]{7,30}$/.test(data.phone)) {
    res.status(400).json({ error: "Please check your phone number.", fields: { phone: "Use a valid phone number, including your country code." } }); return;
  }
  const userAgent = /Mobile|Android|iPhone|iPad|iPod/i.test(req.get("user-agent") || "") ? "Mobile" : "Desktop";
  if (data.visitorId) {
    const [visit] = await db.select({ source: visitsTable.source }).from(visitsTable)
      .where(eq(visitsTable.visitorId, data.visitorId)).orderBy(asc(visitsTable.createdAt)).limit(1);
    if (!visit) { res.status(400).json({ error: "Visit could not be recorded. Please try again." }); return; }
    data.source = visit.source;
  }
  const result = await db.insert(waitlistTable).values({ ...data, userAgent, otherGoal: data.careerGoal === "Other" ? data.otherGoal : "" }).onConflictDoNothing({ target: waitlistTable.email }).returning({ id: waitlistTable.id });
  const careerGoal = data.careerGoal === "Other" ? data.otherGoal! : data.careerGoal;
  res.json({
    status: result.length ? "registered" : "duplicate",
    message: result.length ? `You're on the list! Your X: ${careerGoal}. We'll be in touch soon.` : "Looks like you're already on the list.",
    careerGoal,
  });
});

const dubaiDay = (date: Date) => date.toLocaleDateString("en-CA", { timeZone: "Asia/Dubai" });
router.get("/admin/entries", protect, async (_req, res): Promise<void> => {
  const entries = await db.select().from(waitlistTable).orderBy(desc(waitlistTable.createdAt));
  const group = (values: string[]) => {
    const counts = new Map<string, number>();
    for (const value of values) counts.set(value || "Not specified", (counts.get(value || "Not specified") ?? 0) + 1);
    return [...counts].map(([label, count]) => ({ label, count }));
  };
  res.json({ total: entries.length, today: entries.filter(e => dubaiDay(e.createdAt) === dubaiDay(new Date())).length,
    byGoal: group(entries.map(e => e.careerGoal === "Other" ? e.otherGoal : e.careerGoal)),
    byHours: group(entries.map(e => e.studyHours)), byFeature: group(entries.map(e => e.preferredFeature)),
    byPilot: group(entries.map(e => e.pilot)), byDevice: group(entries.map(e => e.userAgent)),
    bySource: group(entries.map(e => e.source || "Direct")), entries });
});

router.delete("/admin/entries/:id", protect, async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id <= 0) { res.status(400).json({ error: "Invalid entry." }); return; }
  const deleted = await db.delete(waitlistTable).where(eq(waitlistTable.id, id)).returning({ id: waitlistTable.id });
  if (!deleted.length) { res.status(404).json({ error: "Entry not found." }); return; }
  res.status(204).end();
});

router.get("/admin/export", protect, async (_req, res): Promise<void> => {
  const entries = await db.select().from(waitlistTable).orderBy(desc(waitlistTable.createdAt));
  const columns = ["id", "fullName", "email", "phone", "careerGoal", "otherGoal", "situation", "studyHours", "preferredFeature", "pilot", "country", "note", "consent", "userAgent", "source", "createdAt"] as const;
  const cell = (value: unknown) => {
    let text = value instanceof Date ? value.toLocaleString("en-GB", { timeZone: "Asia/Dubai", hour12: false }) + " GST (UTC+4)" : String(value ?? "");
    // Prevent spreadsheet formula execution in user-provided fields.
    if (/^[\s]*[=+\-@]/.test(text) || /^[\t\r\n]/.test(text)) text = "'" + text;
    return `"${text.replace(/"/g, '""')}"`;
  };
  const csv = "\uFEFF" + [columns.map(cell).join(","), ...entries.map(entry => columns.map(key => cell(entry[key])).join(","))].join("\r\n");
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", 'attachment; filename="skillx-waitlist.csv"');
  res.send(csv);
});
export default router;
