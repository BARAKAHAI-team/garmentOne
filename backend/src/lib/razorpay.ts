import Razorpay from 'razorpay';

let client: Razorpay | null = null;

export function getRazorpay() {
  if (!client) {
    const key_id = process.env.RAZORPAY_KEY_ID;
    const key_secret = process.env.RAZORPAY_KEY_SECRET;
    if (!key_id || !key_secret) throw new Error('Razorpay keys are not configured');
    client = new Razorpay({ key_id, key_secret });
  }
  return client;
}