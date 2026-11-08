import { Router, type IRouter } from "express";
import healthRouter from "./health";
import waitlistRouter from "./waitlist";
import channelsRouter from "./channels";
import studyRouter from "./study";

const router: IRouter = Router();

router.use(healthRouter);
router.use(studyRouter);
router.use(waitlistRouter);
router.use(channelsRouter);

export default router;
