import { Router } from "express";
import { db, visitsTable, waitlistTable } from "@workspace/db";
import { sql, eq, asc } from "drizzle-orm";
import { RecordVisitBody, GetChannelsResponse } from "@workspace/api-zod";
import { protect } from "./waitlist";

const router = Router();
router.post("/visits", async (req, res): Promise<void> => {
  if (process.env.MIGRATION_WRITE_PAUSED === "true") { res.setHeader("Retry-After", "60"); res.status(503).json({ error: "Please retry shortly." }); return; }
  const parsed = RecordVisitBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Invalid visit" }); return; }
  const v = parsed.data;
  const [first] = await db.select({ source: visitsTable.source }).from(visitsTable)
    .where(eq(visitsTable.visitorId, v.visitorId)).orderBy(asc(visitsTable.createdAt)).limit(1);
  await db.insert(visitsTable).values({ ...v, source: first?.source ?? v.source }).onConflictDoNothing();
  res.status(204).end();
});

async function channels() {
  const result = await db.execute(sql`
    WITH v AS (
      SELECT utm_source AS source, count(DISTINCT visitor_id)::int AS visitors FROM visits GROUP BY utm_source
    ), s AS (
      SELECT source, count(*)::int AS signups FROM ${waitlistTable}
      WHERE visitor_id IS NOT NULL GROUP BY source
    ), sources AS (
      SELECT 'direct' AS source UNION SELECT source FROM v UNION SELECT source FROM s
    )
    SELECT sources.source, coalesce(v.visitors,0)::int AS visitors, coalesce(s.signups,0)::int AS signups,
      CASE WHEN coalesce(v.visitors,0) = 0 THEN 0
        ELSE round(100.0 * coalesce(s.signups,0) / v.visitors, 2)::float END AS rate
    FROM sources LEFT JOIN v USING(source) LEFT JOIN s USING(source) ORDER BY sources.source
  `);
  return GetChannelsResponse.parse(result.rows);
}
router.get("/admin/channels", protect, async (_req, res): Promise<void> => { res.json(await channels()); });
router.get("/admin/channels/export", protect, async (_req, res): Promise<void> => {
  const rows = await channels();
  const cell = (v: unknown) => `"${String(v).replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", 'attachment; filename="skillx-channels.csv"');
  res.send("\uFEFF" + [["utm_source", "unique_visitors", "signups", "signup_rate_percent"],
    ...rows.map(r => [r.source, r.visitors, r.signups, r.rate])].map(r => r.map(cell).join(",")).join("\r\n"));
});
export default router;
