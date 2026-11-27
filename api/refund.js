// Admins refund a paid order (money goes back through Stripe) or cancel a free RSVP or comp.
import { configured, json, fail, db, getUser, roleOf, stripe, enc, cents } from '../lib/server.js';

export async function POST(req) {
  if (!configured()) return fail('Not set up', 503);
  const user = await getUser(req);
  if (!user) return fail('Sign in first.', 401);
  if (await roleOf(user.id) !== 'admin') return fail('Only admins can refund.', 403);
  let body; try { body = await req.json() } catch { return fail('Bad request') }
  const id = String((body && body.orderId) || '');
  try {
    const [row] = await db(`orders?id=eq.${enc(id)}&select=id,data,payment_intent`) || [];
    if (!row) return fail('Order not found.', 404);
    const d = row.data || {};
    if (d.status === 'refunded') return json({ ok: true, already: true });
    let refundId = null;
    if (d.status === 'paid' && +d.total > 0) {
      if (!row.payment_intent) return fail('No payment found for this order. Refund it in Stripe.', 409);
      const refund = await stripe('refunds', { payment_intent: row.payment_intent, amount: cents(+d.total), metadata: { order_id: id } });
      refundId = refund.id;
    }
    const next = { ...d, status: 'refunded', refundedAt: new Date().toISOString(), ...(refundId ? { refundId } : {}) };
    await db(`orders?id=eq.${enc(id)}`, { method: 'PATCH', body: { data: next }, prefer: 'return=minimal' });
    return json({ ok: true, refunded: !!refundId });
  } catch (err) {
    console.error('refund', err.message, err.detail || '');
    return fail(err.status === 400 ? err.message : 'Refund failed. Check Stripe.', 502);
  }
}
