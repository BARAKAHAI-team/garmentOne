import { NextFunction, Request, RequestHandler, Response, Router } from 'express';
import rateLimit from 'express-rate-limit';
import { ShadowfaxConfigError } from '../config/shadowfax';
import { ShadowfaxApiError } from '../lib/shadowfax';
import { requireAdmin, requireAuth } from '../middleware/auth';
import * as shipping from '../services/shippingService';

const wrap =
  (fn: (req: Request, res: Response) => Promise<unknown>): RequestHandler =>
  (req: Request, res: Response, next: NextFunction) => {
    fn(req, res).catch((err) => {
      if (err instanceof shipping.ShippingError) {
        return res.status(err.status).json({ error: err.message });
      }
      if (err instanceof ShadowfaxConfigError) {
        return res.status(503).json({ error: err.message });
      }
      if (err instanceof ShadowfaxApiError) {
        console.error('[shadowfax]', err.message);
        return res.status(502).json({ error: err.message });
      }
      return next(err);
    });
  };

const orderId = (req: Request) => String(req.params.orderId);

export const shippingRouter = Router();

shippingRouter.get(
  '/serviceability',
  rateLimit({ windowMs: 60_000, limit: 30 }),
  wrap(async (req, res) =>
    res.json(await shipping.checkServiceability(String(req.query.pincode ?? '')))
  )
);

shippingRouter.post(
  '/webhooks/shadowfax',
  wrap(async (req, res) => {
    if (!shipping.isValidWebhookAuth(String(req.headers.authorization ?? ''))) {
      return res.status(401).json({ error: 'Unauthorized' });
    }
    await shipping.handleWebhook((req.body ?? {}) as Record<string, unknown>);
    return res.json({ ok: true });
  })
);

shippingRouter.get(
  '/orders/:orderId/tracking',
  requireAuth,
  wrap(async (req, res) =>
    res.json(await shipping.getCustomerTracking(req.user!.id, orderId(req)))
  )
);

const admin = '/admin/orders/:orderId';

shippingRouter.post(
  `${admin}/shipment`,
  requireAdmin,
  wrap(async (req, res) => res.status(201).json(await shipping.createShipment(orderId(req))))
);
shippingRouter.post(
  `${admin}/label`,
  requireAdmin,
  wrap(async (req, res) => res.json(await shipping.generateLabel(orderId(req))))
);
shippingRouter.post(
  `${admin}/track`,
  requireAdmin,
  wrap(async (req, res) => res.json(await shipping.trackShipment(orderId(req))))
);
shippingRouter.post(
  `${admin}/cancel`,
  requireAdmin,
  wrap(async (req, res) => res.json(await shipping.cancelShipment(orderId(req))))
);
shippingRouter.post(
  `${admin}/return`,
  requireAdmin,
  wrap(async (req, res) => {
    const reason = String(req.body?.reason ?? '').trim() || 'Customer return';
    return res.status(201).json(await shipping.createReturn(orderId(req), reason));
  })
);
shippingRouter.get(
  `${admin}/return`,
  requireAdmin,
  wrap(async (req, res) => res.json(await shipping.trackReturn(orderId(req))))
);