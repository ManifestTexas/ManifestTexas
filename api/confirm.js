// Called when a buyer comes back from Stripe. Asks Stripe directly whether the session is paid,
// so tickets show up even before the webhook arrives.
import { configured, paymentsReady, json, fail, stripe, settleSession, enc } from '../lib/server.js';

export async function POST(req) {
  if (!configured() || !paymentsReady()) return fail('Payments are not set up.', 503);
  let body; try { body = await req.json() } catch { return fail('Bad request') }
  const id = String((body && body.sessionId) || '');
  if (!/^cs_(test|live)_[A-Za-z0-9]+$/.test(id)) return fail('Bad session');
  try {
    const session = await stripe(`checkout/sessions/${enc(id)}`, null, 'GET');
    const r = await settleSession(session);
    return json({ paid: session.payment_status === 'paid', status: session.status, updated: r.updated });
  } catch (err) {
    console.error('confirm', err.message);
    return fail('Could not check that payment.', 502);
  }
}
