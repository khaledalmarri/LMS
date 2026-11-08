import { Router } from "express";
import { generateStudy, saveStudyActivity, checkStudyLimit, StudyError } from "../lib/study";

const router = Router();
function clientIp(req: import("express").Request) {
  // Vercel overwrites x-vercel-forwarded-for; do not trust client x-forwarded-for there.
  return process.env.VERCEL ? (req.get("x-vercel-forwarded-for")?.split(",")[0]?.trim() || "unknown")
    : req.ip || req.socket.remoteAddress || "unknown";
}
function fail(res: import("express").Response, error: unknown) {
  const status = error instanceof StudyError ? error.status : 500;
  if (status === 429) res.setHeader("Retry-After", "3600");
  res.status(status).json({ error: error instanceof StudyError ? error.message : "Study service failed. Please try again." });
}
router.post("/study", async (req, res) => {
  try { res.json(await generateStudy(req.body, clientIp(req))); }
  catch (error) { fail(res, error); }
});
router.post("/study/activity", async (req, res) => {
  try {
    await checkStudyLimit(clientIp(req), "activity");
    await saveStudyActivity(req.body);
    res.status(204).end();
  } catch (error) { fail(res, error); }
});
export default router;
