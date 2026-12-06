// The Manifest Texas fan email list: show RSVPs and "get on the list" sign-ups.
// Each sign-up is one small file in a private Vercel Blob store (manifest-texas-emails),
// named emails/<show id>/<email, base64url>.json so the whole list reads back in one listing.
// Signing up twice for the same show just refreshes the date, so there are no duplicates per show.
import crypto from 'node:crypto';
import { put, list, del } from '@vercel/blob';
import { env } from './server.js';

export const PREFIX = 'emails/';
export const blobReady = () => !!(env('BLOB_READ_WRITE_TOKEN') || (env('BLOB_STORE_ID') && env('VERCEL_OIDC_TOKEN')));

export const cleanEmail = v => {
  const e = String(v || '').trim().toLowerCase();
  return e.length <= 254 && /^[^\s@<>()[\]",;:\\]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/.test(e) ? e : '';
};
// Show ids look like "fiendi-vulcan". Anything else lands on the general list.
export const cleanShow = v => String(v || '').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 40) || 'list';

const b64 = s => Buffer.from(s, 'utf8').toString('base64url');
const unb64 = s => Buffer.from(s, 'base64url').toString('utf8');
const pathOf = (email, show) => `${PREFIX}${show}/${b64(email)}.json`;

export async function saveEmail(email, show) {
  const ts = new Date().toISOString();
  await put(pathOf(email, show), JSON.stringify({ email, show, ts }), {
    access: 'private', addRandomSuffix: false, allowOverwrite: true, contentType: 'application/json'
  });
}

export async function allEmails(prefix = PREFIX) {
  const rows = [];
  let cursor;
  do {
    const r = await list({ prefix, cursor, limit: 1000 });
    for (const b of r.blobs) {
      const m = /^emails\/([a-z0-9-]+)\/([A-Za-z0-9_-]+)\.json$/.exec(b.pathname);
      if (!m) continue;
      const email = cleanEmail(unb64(m[2]));
      if (email) rows.push({ email, show: m[1], at: new Date(b.uploadedAt).toISOString() });
    }
    cursor = r.hasMore ? r.cursor : undefined;
  } while (cursor);
  return rows;
}

export async function removeEmail(email, show) { await del(pathOf(email, show)) }

/* The list passcode. A LIST_KEY environment variable in Vercel of 8+ characters replaces the
   built-in one (kept here only as a slow hash, because the repo is public). Shorter values are
   ignored. Dashes, spaces and capitals don't matter when typing it. */
const SALT = 'manifest-texas-list-v1';
const HASH = 'c8b7b96966c4eb0d7af0f1e0392b3fb84d1d44deae401713fa8a3b5d355f3c1c';
const norm = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const slow = s => crypto.scryptSync(s, SALT, 32, { N: 16384, r: 8, p: 1 });
export function keyOk(input) {
  const k = norm(input);
  if (!k || k.length > 64) return false;
  const set = norm(env('LIST_KEY'));
  // A short LIST_KEY (like a promo code posted on socials) is ignored, so it can never open the list.
  const want = set.length >= 8 ? slow(set) : Buffer.from(HASH, 'hex');
  return crypto.timingSafeEqual(slow(k), want);
}

/* Wrong-passcode lockout. A short passcode is easy to guess, so each phone or computer (by IP) gets
   5 wrong tries per 15 minutes, and the list page locks for everyone for up to an hour after
   40 wrong tries in an hour from anywhere. Each wrong try is a tiny file under guard/. */
const GUARD = 'guard/';
const ipOf = req => String(req.headers.get('x-real-ip') || (req.headers.get('x-forwarded-for') || '').split(',')[0] || 'unknown').trim();
const ipTag = req => crypto.createHash('sha256').update(SALT + ipOf(req)).digest('base64url').slice(0, 16);
async function fails() {
  const out = [];
  let cursor;
  do { const r = await list({ prefix: GUARD, cursor, limit: 1000 }); out.push(...r.blobs); cursor = r.hasMore ? r.cursor : undefined } while (cursor);
  return out;
}
export async function locked(req) {
  const now = Date.now(), hour = (await fails()).filter(b => now - new Date(b.uploadedAt) < 3600e3);
  if (hour.length >= 40) return true;
  const mine = GUARD + ipTag(req) + '/';
  return hour.filter(b => b.pathname.startsWith(mine) && now - new Date(b.uploadedAt) < 900e3).length >= 5;
}
export async function noteFail(req) {
  const now = Date.now();
  await put(`${GUARD}${ipTag(req)}/${now}-${crypto.randomBytes(3).toString('hex')}.txt`, '1', { access: 'private', addRandomSuffix: false, contentType: 'text/plain' });
  try { const old = (await fails()).filter(b => now - new Date(b.uploadedAt) > 3600e3).map(b => b.pathname); if (old.length) await del(old) } catch (e) { }
}
