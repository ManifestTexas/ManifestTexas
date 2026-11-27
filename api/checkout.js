// Start a ticket order. Free tiers become RSVPs right away; paid tiers go through Stripe Checkout.
// Prices, fees and limits are always read from the database here, never trusted from the browser.
import { configured, paymentsReady, json, fail, db, getUser, stripe, enc, r2, cents, feeOf, ticketCode, newId, todayCentral, ACTIVE, HOLD_MS } from '../lib/server.js';

export async function POST(req) {
  if (!configured()) return fail('Ticketing is not set up yet.', 503);
  const user = await getUser(req);
  if (!user) return fail('Sign in to get tickets.', 401);
  let body; try { body = await req.json() } catch { return fail('Bad request') }
  const { eventId, items } = body || {};
  const name = String((body && body.name) || '').trim().slice(0, 80);
  if (!name) return fail('Add the name for the guest list.');
  if (typeof eventId !== 'string' || !Array.isArray(items) || !items.length || items.length > 6) return fail('Choose your tickets.');
  const want = items.map(i => ({ tier: String(i && i.tier || ''), qty: Math.floor(+(i && i.qty)) })).filter(i => i.qty > 0);
  if (!want.length || want.some(i => !(i.qty >= 1 && i.qty <= 10)) || want.reduce((a, i) => a + i.qty, 0) > 10) return fail('You can get up to 10 tickets per order.');

  try {
    const [evRow] = await db(`events?id=eq.${enc(eventId)}&select=id,data`) || [];
    if (!evRow) return fail('That show was not found.', 404);
    const e = evRow.data || {};
    if (!['announced', 'on-sale'].includes(e.status)) return fail('Tickets are not on sale for this show.', 409);
    if (e.date && e.date < todayCentral()) return fail('This show already happened.', 409);
    const tiers = Array.isArray(e.tiers) ? e.tiers : [];
    const [setRow] = await db('settings?id=eq.main&select=data') || [];
    const s = (setRow && setRow.data) || { feePct: 8, feeFlat: 1 };
    let cap = +e.cap || 0;
    if (!cap) {
      const tierSum = tiers.reduce((a, t) => a + (+t.qty || 0), 0);
      if (tierSum) cap = tierSum;
      else if (e.venue) { const [v] = await db(`venues?id=eq.${enc(e.venue)}&select=data`) || []; cap = +(v && v.data && v.data.cap) || 0 }
    }

    // count what is already taken, including checkouts still in progress
    const existing = await db(`orders?event_id=eq.${enc(eventId)}&select=data,created_at`) || [];
    const now = Date.now(), byTier = {}; let issued = 0;
    for (const o of existing) {
      const d = o.data || {};
      const live = ACTIVE.includes(d.status) || (d.status === 'pending' && now - new Date(o.created_at).getTime() < HOLD_MS);
      if (!live) continue;
      byTier[d.tier] = (byTier[d.tier] || 0) + (+d.qty || 0); issued += +d.qty || 0;
    }
    let reqTotal = 0;
    const lines = [];
    for (const w of want) {
      const t = tiers.find(x => x.name === w.tier);
      if (!t) return fail(`${w.tier || 'That tier'} is not available.`);
      const tierLeft = +t.qty ? Math.max(0, +t.qty - (byTier[t.name] || 0)) : Infinity;
      if (w.qty > tierLeft) return fail(tierLeft ? `Only ${tierLeft} left in ${t.name}.` : `${t.name} is sold out.`, 409);
      reqTotal += w.qty;
      lines.push({ tier: t, qty: w.qty });
    }
    if (cap && issued + reqTotal > cap) return fail(cap - issued > 0 ? `Only ${cap - issued} tickets left.` : 'This show is sold out.', 409);

    const anyPaid = lines.some(l => +l.tier.price > 0);
    if (anyPaid && !paymentsReady()) return fail('Card payments are not switched on yet.', 503);
    const ts = new Date().toISOString();
    const orders = lines.map(l => {
      const unit = r2(+l.tier.price || 0), fees = r2(feeOf(unit, s) * l.qty);
      return { id: newId(), eventId, tier: l.tier.name, qty: l.qty, unit, fees, total: r2(unit * l.qty + fees), name, email: user.email || '', status: anyPaid ? 'pending' : 'rsvp', checked: 0, code: ticketCode(), ts };
    });
    await db('orders', { method: 'POST', body: orders.map(o => ({ id: o.id, data: o, buyer_id: user.id })), prefer: 'return=minimal' });
    if (!anyPaid) return json({ orders });

    const origin = (process.env.SITE_URL || new URL(req.url).origin).replace(/\/$/, '');
    const paid = orders.filter(o => o.unit > 0), feeTotal = r2(paid.reduce((a, o) => a + o.fees, 0));
    const when = e.date ? new Date(e.date + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }) : '';
    const line_items = paid.map(o => ({ price_data: { currency: 'usd', unit_amount: cents(o.unit), product_data: { name: `${e.artist} · ${o.tier}`, description: when || undefined } }, quantity: o.qty }));
    if (feeTotal > 0) line_items.push({ price_data: { currency: 'usd', unit_amount: cents(feeTotal), product_data: { name: 'Service fee' } }, quantity: 1 });
    let session;
    try {
      session = await stripe('checkout/sessions', {
        mode: 'payment', line_items, customer_email: user.email || undefined, client_reference_id: user.id,
        metadata: { event_id: eventId, order_ids: orders.map(o => o.id).join(',') },
        success_url: `${origin}/?paid={CHECKOUT_SESSION_ID}#tickets`,
        cancel_url: `${origin}/#show-${eventId}`,
        expires_at: Math.floor(now / 1000) + 31 * 60
      });
    } catch (err) {
      await db(`orders?id=in.(${orders.map(o => enc(o.id)).join(',')})`, { method: 'DELETE', prefer: 'return=minimal' }).catch(() => {});
      return fail('Checkout could not start. Try again in a minute.', 502);
    }
    await db(`orders?id=in.(${orders.map(o => enc(o.id)).join(',')})`, { method: 'PATCH', body: { stripe_session: session.id }, prefer: 'return=minimal' });
    return json({ url: session.url });
  } catch (err) {
    console.error('checkout', err.message, err.detail || '');
    return fail('Something went wrong. Try again.', 500);
  }
}
