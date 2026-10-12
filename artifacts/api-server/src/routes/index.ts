import { Router, type IRouter } from "express";
import fraudRouter from "./fraud";
import healthRouter from "./health";

const router: IRouter = Router();

router.use(healthRouter);
router.use(fraudRouter);

export default router;
