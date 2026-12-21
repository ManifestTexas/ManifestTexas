// The mix competition's DJ sign-ups (manifesttexas.com/mix): who they are and whether they'll stream their set live or send a mix.
// Each DJ is one small private file, mix/<email, base64url>.json, in the same Blob store as the fan list; signing up again with
// the same email updates it. Their email also joins the fan list under "mix-competition", so it shows on /list with everyone else.
import { put, list, get, del } from '@vercel/blob';
import { cleanEmail, saveEmail } from './list.js';

export const MIX = 'mix-competition';
const PFX = 'mix/';
const b64 = s => Buffer.from(s, 'utf8').toString('base64url');
const pathOf = email => `${PFX}${b64(email)}.json`;
const clip = (v, n) => String(v ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);

// what the form sent, tidied: anything missing comes back empty and the API asks for it
export function cleanSignup(b) {
  const link0 = clip(b.link, 300);
  const link = /^https:\/\/[^\s]+$/i.test(link0) ? link0 : /^(www\.)?[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}\/\S*$/i.test(link0) ? 'https://' + link0 : '';
  return {
    email: cleanEmail(b.email),
    name: clip(b.name, 80),
    dj: clip(b.dj, 60),
    phone: clip(b.phone, 30).replace(/[^\d+()\-. ]/g, ''),
    ig: clip(b.ig, 40).replace(/^@+/, '').replace(/[^A-Za-z0-9._]/g, ''),
    city: clip(b.city, 60),
    how: b.how === 'stream' ? 'stream' : b.how === 'upload' ? 'upload' : '',
    link,
    news: b.news === true
  };
}

export async function saveSignup(s) {
  await put(pathOf(s.email), JSON.stringify({ ...s, ts: new Date().toISOString() }), {
    access: 'private', addRandomSuffix: false, allowOverwrite: true, contentType: 'application/json'
  });
  await saveEmail(s.email, MIX);
}

// every DJ who signed up, newest first (read 20 at a time, so a long list doesn't open hundreds of requests at once)
export async function allSignups() {
  const blobs = [];
  let cursor;
  do { const r = await list({ prefix: PFX, cursor, limit: 1000 }); blobs.push(...r.blobs); cursor = r.hasMore ? r.cursor : undefined } while (cursor);
  const out = [];
  for (let i = 0; i < blobs.length; i += 20) {
    out.push(...await Promise.all(blobs.slice(i, i + 20).map(async b => {
      try {
        const r = await get(b.pathname, { access: 'private' });
        if (!r || r.statusCode !== 200) return null;
        const j = JSON.parse(await new Response(r.stream).text());
        return { ...j, at: j.ts || new Date(b.uploadedAt).toISOString() };
      } catch (e) { console.error('mix sign-up read failed', b.pathname, e); return null }
    })));
  }
  return out.filter(Boolean).sort((a, b) => String(b.at).localeCompare(String(a.at)));
}

export async function removeSignup(email) { const e = cleanEmail(email); if (e) await del(pathOf(e)) }
