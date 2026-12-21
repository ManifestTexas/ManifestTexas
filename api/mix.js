// DJs sign up for the mix competition (manifesttexas.com/mix). The team reads the sign-ups at /list.
import { json, fail } from '../lib/server.js';
import { blobReady } from '../lib/list.js';
import { cleanSignup, saveSignup } from '../lib/mix.js';

export async function POST(req) {
  if (+(req.headers.get('content-length') || 0) > 4000) return fail('Bad request');
  let b; try { b = await req.json() } catch { return fail('Fill in the form and try again.') }
  b = b || {};
  if (b.website) return json({ ok: true }); // hidden field: only bots fill it in
  const s = cleanSignup(b);
  if (!s.name) return fail('Add your name.');
  if (!s.dj) return fail('Add your DJ name.');
  if (!s.email) return fail("That email doesn't look right. Check it and try again.");
  if (!s.how) return fail("Pick how you'll play: stream it live or send a mix.");
  if (!blobReady()) return fail('Sign-ups open soon. Try again in a bit.', 503);
  try { await saveSignup(s) }
  catch (e) { console.error('mix sign-up save failed', e); return fail("Couldn't save that. Try again.", 500) }
  return json({ ok: true });
}
