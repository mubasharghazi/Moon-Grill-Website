import { Router, type IRouter } from "express";
import healthRouter from "./health";
import storageRouter from "./storage";
import branchesRouter from "./branches";
import menuRouter from "./menu";
import ordersRouter from "./orders";
import operationsRouter from "./operations";

const router: IRouter = Router();

router.use(healthRouter);
router.use(storageRouter);
router.use(branchesRouter);
router.use(menuRouter);
router.use(ordersRouter);
router.use(operationsRouter);

export default router;
