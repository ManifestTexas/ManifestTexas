// Fans drop their email: an RSVP or free ticket for a show, or the general list for show drops.
// Shows with a "code" in public-snapshot.json (a promo code posted on socials) need that code.
import { json, fail } from '../lib/server.js';
import { blobReady, cleanEmail, cleanShow, saveEmail } from '../lib/list.js';

let SHOWS = null, AT = 0;
async function showCode(req, id) {
  if (!SHOWS || Date.now() - AT > 60e3) {
    try { const r = await fetch(new URL('/public-snapshot.json', req.url), { cache: 'no-store' }); if (r.ok) { SHOWS = (await r.json()).events || []; AT = Date.now() } }
    catch (e) { console.error('show list fetch failed', e) }
  }
  const e = (SHOWS || []).find(x => x.id === id);
  return e && e.code ? String(e.code) : '';
}

export async function POST(req) {
  if (+(req.headers.get('content-length') || 0) > 4000) return fail('Bad request');
  let b; try { b = await req.json() } catch { return fail('Add your email.') }
  b = b || {};
  if (b.website) return json({ ok: true }); // hidden field: only bots fill it in
  const email = cleanEmail(b.email);
  if (!email) return fail("That email doesn't look right. Check it and try again.");
  const show = cleanShow(b.show);
  const code = show === 'list' ? '' : await showCode(req, show);
  if (code && String(b.code || '').trim() !== code) return fail("That code doesn't work. Check our post and try again.");
  if (!blobReady()) return fail('Sign-ups open soon. Try again in a bit.', 503);
  try { await saveEmail(email, show) }
  catch (e) { console.error('rsvp save failed', e); return fail("Couldn't save that. Try again.", 500) }
  return json({ ok: true });
}
