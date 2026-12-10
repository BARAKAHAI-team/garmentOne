import { Router } from 'express';
import { healthRouter } from './health.routes';

export const apiRouter = Router();

apiRouter.use('/health', healthRouter);

// Feature routers get mounted here as modules are built, e.g.:
// apiRouter.use('/questions', questionsRouter);
// apiRouter.use('/designs', designsRouter);
