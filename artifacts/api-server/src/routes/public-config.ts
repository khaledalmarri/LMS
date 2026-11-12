import { Router, type IRouter } from "express";

const router: IRouter = Router();

router.get("/public-config", (_req, res) => {
  const supabaseUrl = (process.env.SUPABASE_URL || "").trim().replace(/\/$/, "");
  const supabasePublishableKey = (process.env.SUPABASE_PUBLISHABLE_KEY || "").trim();
  if (!supabaseUrl || !supabasePublishableKey) {
    return res.status(503).json({ error: "Sign-in is being configured. Please try again later." });
  }
  return res.json({ supabaseUrl, supabasePublishableKey });
});

export default router;
