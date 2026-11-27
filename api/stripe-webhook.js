// Stripe sends checkout results here. Add this URL in Stripe > Developers > Webhooks:
//   https://manifesttexas.com/api/stripe-webhook
// Events: checkout.session.completed, checkout.session.async_payment_succeeded, checkout.session.expired, charge.refunded
import { configured, env, json, fail, verifyStripe, settleSession, db, enc } from '../lib/server.js';

export async function POST(req) {
  if (!configured()) return fail('Not set up', 503);
  const raw = await req.text();
  if (!verifyStripe(raw, req.headers.get('stripe-signature'), env('STRIPE_WEBHOOK_SECRET'))) return fail('Bad signature', 400);
  let event; try { event = JSON.parse(raw) } catch { return fail('Bad payload') }
  const type = event && event.type;
  try {
    if (['checkout.session.completed', 'checkout.session.async_payment_succeeded', 'checkout.session.expired'].includes(type)) {
      await settleSession(event.data && event.data.object);
    } else if (type === 'charge.refunded') {
      // A full refund made in the Stripe Dashboard: mark that payment's tickets refunded on the site too.
      const charge = event.data && event.data.object;
      if (charge && charge.refunded && charge.payment_intent) {
        const rows = await db(`orders?payment_intent=eq.${enc(charge.payment_intent)}&select=id,data`) || [];
        for (const r of rows) {
          if ((r.data || {}).status === 'refunded') continue;
          await db(`orders?id=eq.${enc(r.id)}`, { method: 'PATCH', body: { data: { ...r.data, status: 'refunded', refundedAt: new Date().toISOString() } }, prefer: 'return=minimal' });
        }
      }
    }
    return json({ received: true });
  } catch (err) {
    console.error('webhook', type, err.message);
    return fail('Retry later', 500);
  }
}
