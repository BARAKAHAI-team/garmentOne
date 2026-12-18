import { NextFunction, Request, RequestHandler, Response, Router } from 'express';
import { getSupabaseAdmin } from '../lib/supabase';
import { verifyWebhookSignature } from '../lib/razorpay';
import { requireAuth } from '../middleware/auth';
import * as checkoutService from '../services/checkoutService';

const wrap =
  (fn: (req: Request, res: Response) => Promise<unknown>): RequestHandler =>
  (req: Request, res: Response, next: NextFunction) => {
    fn(req, res).catch((err) => {
      if (err instanceof checkoutService.HttpError) {
        return res.status(err.status).json({ error: err.message });
      }
      return next(err);
    });
  };

export const checkoutRouter = Router();

checkoutRouter.use(requireAuth);

checkoutRouter.post(
  '/create-order',
  wrap(async (req, res) => {
    const result = await checkoutService.createCheckout(req.user!.id, req.body);
    return res.status(201).json(result);
  })
);

checkoutRouter.post(
  '/verify',
  wrap(async (req, res) => {
    const result = await checkoutService.verifyPayment(req.user!.id, req.body);
    return res.json(result);
  })
);

checkoutRouter.get(
  '/orders/:orderNumber',
  wrap(async (req, res) => {
    const result = await checkoutService.getOrderStatus(
      req.user!.id,
      String(req.params.orderNumber)
    );
    return res.json(result);
  })
);

/** Razorpay webhook handler. Must be mounted with express.raw({ type: 'application/json' }). */
export async function razorpayWebhookHandler(req: Request, res: Response) {
  try {
    const raw = req.body as Buffer;
    const signature = String(req.headers['x-razorpay-signature'] ?? '');
    if (!Buffer.isBuffer(raw) || !verifyWebhookSignature(raw, signature)) {
      return res.status(400).json({ error: 'Invalid webhook signature' });
    }

    const event = JSON.parse(raw.toString('utf8')) as {
      event?: string;
      payload?: {
        payment?: {
          entity?: {
            id?: string;
            order_id?: string;
          };
        };
      };
    };

    const payment = event.payload?.payment?.entity;
    if (!payment?.order_id) {
      return res.json({ ok: true });
    }

    if ((event.event === 'payment.captured' || event.event === 'order.paid') && payment.id) {
      await checkoutService.finalizeOrderByRazorpayOrderId(
        payment.order_id,
        payment.id,
        signature || null
      );
    } else if (event.event === 'payment.failed') {
      await getSupabaseAdmin()
        .from('orders')
        .update({ payment_status: 'failed' })
        .eq('razorpay_order_id', payment.order_id)
        .neq('payment_status', 'paid');
    }

    return res.json({ ok: true });
  } catch (err) {
    console.error('[webhooks/razorpay]', err);
    return res.status(500).json({ error: 'Webhook processing error' });
  }
}
