import { Router } from 'express';
import { createCalculatorRouter } from '../calculator/router';
import { createAdminCalculatorRouter } from '../calculator/routerAdmin';
import { adminRouter } from './admin.routes';
import { authRouter } from './auth.routes';
import { checkoutRouter } from './checkout.routes';
import { downloadsRouter } from './downloads.routes';
import { healthRouter } from './health.routes';
import { journalRouter } from './journal.routes';
import { jobsRouter } from './jobs.routes';
import { shippingRouter } from './shipping.routes';
import { storageRouter } from './storage.routes';

export const apiRouter = Router();

apiRouter.use('/health', healthRouter);
apiRouter.use('/auth', authRouter);
apiRouter.use('/v1/calculator', createCalculatorRouter());
apiRouter.use('/v1/admin/calculator', createAdminCalculatorRouter());
apiRouter.use('/checkout', checkoutRouter);
apiRouter.use('/storage', storageRouter);
apiRouter.use('/downloads', downloadsRouter);
apiRouter.use('/jobs', jobsRouter);
apiRouter.use('/journal', journalRouter);
apiRouter.use('/admin', adminRouter);
apiRouter.use('/shipping', shippingRouter);