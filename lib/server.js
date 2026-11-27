// Shared server helpers for the Manifest Texas API. No dependencies: Supabase and Stripe are called over HTTPS.
import crypto from 'node:crypto';

export const env = k => process.env[k] || '';
export const configured = () => !!(env('SUPABASE_URL') && env('SUPABASE_ANON_KEY') && env('SUPABASE_SERVICE_ROLE_KEY'));
export const paymentsReady = () => !!env('STRIPE_SECRET_KEY');
export const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
export const fail = (msg, status = 400) => json({ error: msg }, status);
export const enc = encodeURIComponent;
export const r2 = n => Math.round(n * 100) / 100;
export const cents = n => Math.round(n * 100);

/* Supabase REST, as the server (bypasses row-level security; only call after checking the caller). */
export async function db(path, { method = 'GET', body, prefer } = {}) {
  const key = env('SUPABASE_SERVICE_ROLE_KEY');
  const r = await fetch(`${env('SUPABASE_URL')}/rest/v1/${path}`, {
    method,
    headers: { apikey: key, authorization: `Bearer ${key}`, 'content-type': 'application/json', ...(prefer ? { prefer } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  const text = await r.text();
  let data = null; try { data = text ? JSON.parse(text) : null } catch { data = text }
  if (!r.ok) throw Object.assign(new Error(`db ${r.status}`), { status: r.status, detail: text.slice(0, 300) });
  return data;
}

/* The signed-in caller, from the Supabase access token in the Authorization header. */
export async function getUser(req) {
  const tok = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '').trim();
  if (!tok) return null;
  const r = await fetch(`${env('SUPABASE_URL')}/auth/v1/user`, { headers: { apikey: env('SUPABASE_ANON_KEY'), authorization: `Bearer ${tok}` } });
  if (!r.ok) return null;
  const u = await r.json();
  return u && u.id ? u : null;
}
export async function roleOf(uid) {
  const rows = await db(`team?user_id=eq.${enc(uid)}&select=role`);
  return rows && rows[0] ? rows[0].role : null;
}

/* Stripe REST */
export function formEncode(obj, prefix = '', out = []) {
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined || v === null) continue;
    const key = prefix ? `${prefix}[${k}]` : k;
    if (typeof v === 'object') formEncode(v, key, out);
    else out.push(`${enc(key)}=${enc(v)}`);
  }
  return out;
}
export async function stripe(path, params, method = 'POST') {
  const r = await fetch(`https://api.stripe.com/v1/${path}`, {
    method,
    headers: { authorization: `Bearer ${env('STRIPE_SECRET_KEY')}`, 'content-type': 'application/x-www-form-urlencoded' },
    body: method === 'GET' ? undefined : formEncode(params || {}).join('&')
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error((data.error && data.error.message) || `stripe ${r.status}`), { status: r.status });
  return data;
}

/* Stripe webhook signature: HMAC-SHA256 of "timestamp.payload" with the endpoint secret. */
export function verifyStripe(payload, header, secret, tolerance = 300, now = Math.floor(Date.now() / 1000)) {
  if (!header || !secret) return false;
  let t = 0; const sigs = [];
  for (const part of header.split(',')) {
    const i = part.indexOf('='); const k = part.slice(0, i).trim(); const v = part.slice(i + 1).trim();
    if (k === 't') t = +v; else if (k === 'v1') sigs.push(v);
  }
  if (!t || Math.abs(now - t) > tolerance) return false;
  const expected = crypto.createHmac('sha256', secret).update(`${t}.${payload}`, 'utf8').digest('hex');
  return sigs.some(s => s.length === expected.length && crypto.timingSafeEqual(Buffer.from(s), Buffer.from(expected)));
}

export const feeOf = (price, s) => price > 0 ? r2(price * (+s.feePct || 0) / 100 + (+s.feeFlat || 0)) : 0;
export const ticketCode = () => 'MTX-' + Array.from(crypto.randomBytes(6), b => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[b % 31]).join('');
export const newId = () => 'o' + Date.now().toString(36) + crypto.randomBytes(4).toString('hex');
export const todayCentral = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
export const ACTIVE = ['paid', 'rsvp', 'comp'];
export const HOLD_MS = 35 * 60 * 1000;

/* Orders for a Stripe Checkout session: mark paid (or RSVP for free lines) once Stripe says paid. Safe to call twice. */
export async function settleSession(session) {
  if (!session || !session.id) return { updated: 0 };
  const rows = await db(`orders?stripe_session=eq.${enc(session.id)}&select=id,data`);
  let updated = 0;
  for (const r of rows || []) {
    const d = r.data || {};
    if (d.status !== 'pending') continue;
    if (session.payment_status === 'paid' || session.payment_status === 'no_payment_required') {
      const next = { ...d, status: (+d.unit > 0 ? 'paid' : 'rsvp'), paidAt: new Date().toISOString() };
      await db(`orders?id=eq.${enc(r.id)}`, { method: 'PATCH', body: { data: next, payment_intent: session.payment_intent || null }, prefer: 'return=minimal' });
      updated++;
    } else if (session.status === 'expired') {
      await db(`orders?id=eq.${enc(r.id)}`, { method: 'PATCH', body: { data: { ...d, status: 'expired' } }, prefer: 'return=minimal' });
      updated++;
    }
  }
  return { updated };
}
