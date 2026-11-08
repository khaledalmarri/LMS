import { pgTable, serial, text, boolean, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";

export const waitlistTable = pgTable("waitlist", {
  id: serial("id").primaryKey(),
  fullName: text("full_name").notNull(),
  email: text("email").notNull().unique(),
  careerGoal: text("career_goal").notNull(),
  otherGoal: text("career_goal_other").notNull().default(""),
  phone: text("phone").notNull().default(""),
  userAgent: text("user_agent").notNull().default(""),
  source: text("source").notNull().default(""),
  visitorId: text("visitor_id"),
  situation: text("situation").notNull().default(""),
  studyHours: text("weekly_hours").notNull().default(""),
  preferredFeature: text("top_feature").notNull().default(""),
  pilot: text("pilot_interest").notNull().default(""),
  country: text("country").notNull().default(""),
  note: text("note").notNull().default(""),
  consent: boolean("consent").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
export const insertWaitlistSchema = createInsertSchema(waitlistTable).omit({ id: true, createdAt: true });
export type WaitlistEntry = typeof waitlistTable.$inferSelect;
