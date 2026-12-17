// at the top with other imports
import express from 'express';
import { bagRouter, checkoutRouter, razorpayWebhook } from './routes/shop';

// MUST come BEFORE app.use(express.json())
app.post('/api/webhooks/razorpay', express.raw({ type: 'application/json' }), razorpayWebhook);

// ...your existing app.use(express.json()) stays as is...

// AFTER express.json(), next to your other routers
app.use('/api/bag', bagRouter);
app.use('/api/checkout', checkoutRouter);