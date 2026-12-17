import { NextFunction, Request, RequestHandler, Response, Router } from 'express';
import { requireAuth } from '../middleware/auth'; // ⚠ Check: use the path where your requireAuth file lives
import * as svc from '../services/checkoutService';

const wrap =
  (fn: (req: Request, res: Response) => Promise<unknown>): RequestHandler =>
  (req: Request, res: Response, next: NextFunction) => {
    fn(req, res).catch((err) => {
      if (err instanceof svc.HttpError) return res.status(err.status).json({ error: err.message });
      next(err);
    });
  };

export const bagRouter = Router();
bagRouter.use(requireAuth);
bagRouter.get('/', wrap(async (req, res) => res.json(await svc.getBag(req.user!.id))));
bagRouter.post('/items', wrap(async (req, res) => {
  await svc.addToBag(req.user!.id, req.body.variantId, Number(req.body.quantity ?? 1));
  res.status(201).json(await svc.getBag(req.user!.id));
}));
bagRouter.patch('/items/:variantId', wrap(async (req, res) => {
  await svc.setBagQuantity(req.user!.id, req.params.variantId, Number(req.body.quantity));
  res.json(await svc.getBag(req.user!.id));
}));
bagRouter.delete('/items/:variantId', wrap(async (req, res) => {
  await svc.removeFromBag(req.user!.id, req.params.variantId);
  res.json(await svc.getBag(req.user!.id));
}));

export const checkoutRouter = Router();
checkoutRouter.use(requireAuth);
checkoutRouter.post('/create-order', wrap(async (req, res) =>
  res.json(await svc.createCheckout(req.user!.id, req.body))));
checkoutRouter.post('/verify', wrap(async (req, res) =>
  res.json(await svc.verifyPayment(req.user!.id, req.body))));
checkoutRouter.get('/orders/:orderNo', wrap(async (req, res) =>
  res.json(await svc.getOrderStatus(req.user!.id, req.params.orderNo))));

/** Razorpay webhook. Mounted with express.raw() so the signature can be verified. */
export async function razorpayWebhook(req: Request, res: Response) {
  try {
    const raw = req.body as Buffer;
    const signature = req.headers['x-razorpay-signature'] as string;
    if (!Buffer.isBuffer(raw) || !svc.verifyWebhookSignature(raw, signature))
      return res.status(400).json({ error: 'Invalid signature' });

    const eventId = req.headers['x-razorpay-event-id'] as string | undefined;
    const event = JSON.parse(raw.toString('utf8'));
    const { getSupabaseAdmin } = await import('../lib/supabase');
    const db = getSupabaseAdmin();

    if (eventId) {
      const { data: seen } = await db.from('payment_events').select('event_id').eq('event_id', eventId).maybeSingle();
      if (seen) return res.json({ ok: true, duplicate: true });
    }

    const payment = event?.payload?.payment?.entity;
    if ((event.event === 'payment.captured' || event.event === 'order.paid') && payment) {
      await svc.finalizeOrder(payment.order_id, payment.id, Number(payment.amount)); // idempotent
    } else if (event.event === 'payment.failed' && payment) {
      await db.from('orders').update({ payment_status: 'failed' })
        .eq('razorpay_order_id', payment.order_id).neq('payment_status', 'paid');
    }

    if (eventId) await db.from('payment_events').upsert({ event_id: eventId, event_type: event.event });
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Webhook processing failed' }); // Razorpay will retry
  }
}