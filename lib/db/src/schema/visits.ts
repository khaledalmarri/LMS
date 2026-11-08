import { pgTable, uuid, text, timestamp, index } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";

export const visitsTable = pgTable("visits", {
  id: uuid("id").primaryKey(),
  visitorId: uuid("visitor_id").notNull(),
  source: text("utm_source").notNull(),
  device: text("device").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, t => [index("visits_channel_visitor_idx").on(t.source, t.visitorId)]);
export const insertVisitSchema = createInsertSchema(visitsTable).omit({ createdAt: true });
export type Visit = typeof visitsTable.$inferSelect;
