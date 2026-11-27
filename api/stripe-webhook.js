// Stripe sends checkout results here. Add this URL in Stripe > Developers > Webhooks:
//   https://manifesttexas.com/api/stripe-webhook
// Events: checkout.session.completed, checkout.session.async_payment_succeeded, checkout.session.expired
import { configured, env, json, fail, verifyStripe, settleSession } from '../lib/server.js';

export async function POST(req) {
  if (!configured()) return fail('Not set up', 503);
  const raw = await req.text();
  if (!verifyStripe(raw, req.headers.get('stripe-signature'), env('STRIPE_WEBHOOK_SECRET'))) return fail('Bad signature', 400);
  let event; try { event = JSON.parse(raw) } catch { return fail('Bad payload') }
  const type = event && event.type;
  try {
    if (['checkout.session.completed', 'checkout.session.async_payment_succeeded', 'checkout.session.expired'].includes(type)) {
      await settleSession(event.data && event.data.object);
    }
    return json({ received: true });
  } catch (err) {
    console.error('webhook', type, err.message);
    return fail('Retry later', 500);
  }
}
