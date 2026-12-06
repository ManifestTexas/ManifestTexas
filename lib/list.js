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

/* The list passcode. Only a slow hash lives here (the repo is public); a LIST_KEY environment
   variable in Vercel, if set, replaces it. Dashes, spaces and capitals don't matter when typing it. */
const SALT = 'manifest-texas-list-v1';
const HASH = 'c8b7b96966c4eb0d7af0f1e0392b3fb84d1d44deae401713fa8a3b5d355f3c1c';
const norm = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const slow = s => crypto.scryptSync(s, SALT, 32, { N: 16384, r: 8, p: 1 });
export function keyOk(input) {
  const k = norm(input);
  if (!k || k.length > 64) return false;
  const want = env('LIST_KEY') ? slow(norm(env('LIST_KEY'))) : Buffer.from(HASH, 'hex');
  return crypto.timingSafeEqual(slow(k), want);
}
