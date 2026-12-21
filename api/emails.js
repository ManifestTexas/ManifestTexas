// The fan email list, behind the list passcode. Powers manifesttexas.com/list.
import { list } from '@vercel/blob';
import { env, json, fail } from '../lib/server.js';
import { blobReady, allEmails, removeEmail, cleanEmail, cleanShow, keyOk, saveEmail, locked, noteFail } from '../lib/list.js';
import { MIX, allSignups, removeSignup } from '../lib/mix.js';

const sleep = ms => new Promise(r => setTimeout(r, ms));

export async function POST(req) {
  let b; try { b = await req.json() } catch { b = {} }
  b = b || {};
  if (!blobReady()) return fail('Email storage is not connected yet.', 503);
  if (await locked(req).catch(() => false)) return fail('Too many wrong tries. Wait 15 minutes and try again.', 429);
  if (!keyOk(b.key)) { await noteFail(req).catch(e => console.error('lockout note failed', e)); await sleep(800); return fail('Wrong passcode.', 401) }
  try {
    if (b.remove) {
      const email = cleanEmail(b.remove.email), show = cleanShow(b.remove.show);
      if (email) await removeEmail(email, show);
      if (email && show === MIX) await removeSignup(email).catch(e => console.error('mix sign-up remove failed', e));   // and what the DJ told us
    }
    // the mix competition's DJs come along with the list: who they are, how they'll play, their mix
    const [rows, djs] = await Promise.all([allEmails(), allSignups().catch(e => { console.error('mix sign-ups failed', e); return [] })]);
    return json({ rows, djs });
  } catch (e) { console.error('email list failed', e); return fail("Couldn't load the list. Try again.", 500) }
}

// Health check. On preview deployments, ?selftest=1 also writes, reads back and deletes one test sign-up.
export async function GET(req) {
  const out = { ready: blobReady() };
  if (!out.ready) return json(out);
  try {
    await list({ prefix: 'emails/', limit: 1 });
    out.ok = true;
    if (new URL(req.url).searchParams.has('selftest') && env('VERCEL_ENV') === 'preview') {
      const email = cleanEmail('selftest@example.com');
      await saveEmail(email, 'selftest');
      const rows = await allEmails('emails/selftest/');
      out.selftest = rows.some(r => r.email === email && r.show === 'selftest');
      await removeEmail(email, 'selftest');
      out.cleaned = !(await allEmails('emails/selftest/')).length;
    }
  } catch (e) { out.ok = false; out.error = String((e && e.message) || e).slice(0, 300) }
  return json(out);
}
