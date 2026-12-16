import { Router } from 'express';
import { createCalculatorRouter } from '../calculator/router';
import { createAdminCalculatorRouter } from '../calculator/routerAdmin';
import { healthRouter } from './health.routes';

export const apiRouter = Router();

apiRouter.use('/health', healthRouter);
apiRouter.use('/v1/calculator', createCalculatorRouter());
apiRouter.use('/v1/admin/calculator', createAdminCalculatorRouter());
