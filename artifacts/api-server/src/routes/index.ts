import { Router, type IRouter } from "express";
import healthRouter from "./health";
import waitlistRouter from "./waitlist";
import channelsRouter from "./channels";
import studyRouter from "./study";
import publicConfigRouter from "./public-config";

const router: IRouter = Router();

router.use(healthRouter);
router.use(studyRouter);
router.use(publicConfigRouter);
router.use(waitlistRouter);
router.use(channelsRouter);

export default router;
