// Fans drop their email: an RSVP for a show, or the general list for show drops and future blasts.
import { json, fail } from '../lib/server.js';
import { blobReady, cleanEmail, cleanShow, saveEmail } from '../lib/list.js';

export async function POST(req) {
  if (+(req.headers.get('content-length') || 0) > 4000) return fail('Bad request');
  let b; try { b = await req.json() } catch { return fail('Add your email.') }
  b = b || {};
  if (b.website) return json({ ok: true }); // hidden field: only bots fill it in
  const email = cleanEmail(b.email);
  if (!email) return fail("That email doesn't look right. Check it and try again.");
  if (!blobReady()) return fail('Sign-ups open soon. Try again in a bit.', 503);
  try { await saveEmail(email, cleanShow(b.show)) }
  catch (e) { console.error('rsvp save failed', e); return fail("Couldn't save that. Try again.", 500) }
  return json({ ok: true });
}
