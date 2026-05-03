import { Router, type IRouter } from "express";
import healthRouter from "./health";
import syrRouter from "./syr";

const router: IRouter = Router();

router.use(healthRouter);
router.use(syrRouter);

export default router;
