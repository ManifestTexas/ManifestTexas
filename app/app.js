// Manifest Texas web app: social feed + ticketing up front, HQ back office for the team.
// Data lives in Supabase (row-level security decides who sees what); payments run through Stripe Checkout via /api.
const SUPA_ESM = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm';
const QR_JS = 'https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js';
const ASSET = '/assets/';

const main = document.getElementById('main'), modalEl = document.getElementById('modal'), toastEl = document.getElementById('toast');
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const num = v => +v || 0, r2 = n => Math.round(n * 100) / 100;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const okUrl = u => typeof u === 'string' && (/^https:\/\//.test(u) || /^\/(?!\/)/.test(u));
const LIVE = () => MODE === 'live';

const COLS = ['settings', 'business', 'venues', 'venuedeals', 'events', 'posts', 'comments', 'likes', 'orders', 'staff', 'shifts', 'inventory', 'contracts', 'ledger', 'drops', 'reports'];
const ACCESS = { settings: 'all', venues: 'all', events: 'all', posts: 'all', comments: 'all', likes: 'all', orders: 'user', shifts: 'team', inventory: 'team', business: 'admin', venuedeals: 'admin', staff: 'admin', contracts: 'admin', ledger: 'admin', drops: 'user', reports: 'user' };
const EXTRA = { posts: 'author_id', comments: 'author_id', likes: 'user_id', orders: 'buyer_id', reports: 'user_id' };
const S = {}; COLS.forEach(c => S[c] = []);
const ME = { id: null, email: '', name: '', team: false, admin: false, write: false };
const NAMES = {}, pending = {}, chain = {}, timers = {};
const UI = { city: 'All', crowd: 'all', cat: 'All', payTab: 'payables', door: '', doorEv: '', staffEv: '', finEv: '', open: {}, siEmail: '', team: null };
let DEMO = false, STORY = null, sb = null, CFG = null, MODE = 'loading', CH = null, FORM = null, CO = null, last = '';
const canRead = c => { const a = ACCESS[c]; return a === 'all' || (a === 'user' && !!ME.id) || (a === 'team' && ME.team) || (a === 'admin' && ME.admin) };
const ACTIVE = ['paid', 'rsvp', 'comp'];

/* ---------- icons ---------- */
const ic = p => `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const I = { mic: ic('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7"/>'), live: ic('<circle cx="12" cy="12" r="2"/><path d="M8.5 8.5a5 5 0 0 0 0 7M15.5 8.5a5 5 0 0 1 0 7M5.6 5.6a9 9 0 0 0 0 12.8M18.4 5.6a9 9 0 0 1 0 12.8"/>'), feed: ic('<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>'), cal: ic('<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>'), ticket: ic('<path d="M4 6h16v4a2 2 0 0 0 0 4v4H4v-4a2 2 0 0 0 0-4z"/><path d="M14 7v2M14 11v2M14 15v2"/>'), hq: ic('<path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>'), info: ic('<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>'), heart: ic('<path d="M12 20s-7-4.4-9-9a4.8 4.8 0 0 1 9-3 4.8 4.8 0 0 1 9 3c-2 4.6-9 9-9 9z"/>'), chat: ic('<path d="M4 5h16v11H9l-5 4z"/>'), share: ic('<path d="M12 3v12M7 8l5-5 5 5M5 14v6h14v-6"/>'), x: ic('<path d="M6 6l12 12M18 6L6 18"/>'), back: ic('<path d="M15 5l-7 7 7 7"/>'), plus: ic('<path d="M12 5v14M5 12h14"/>'), minus: ic('<path d="M5 12h14"/>'), play: ic('<path d="M8 5v14l11-7z"/>'), flame: ic('<path d="M12 22c4 0 7-2.7 7-7 0-3.5-2.3-6-4-8 .2 2-1 3.5-2.2 3.5C11.6 10.5 12 7 9.5 3 9 7 5 9.5 5 15c0 4.3 3 7 7 7z"/>'), insta: ic('<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r=".6"/>'), link: ic('<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>'), send: ic('<path d="M21 3L10 14M21 3l-7 18-4-7-7-4z"/>'), crowd: ic('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><circle cx="17" cy="9" r="2.5"/><path d="M16 14.2A5 5 0 0 1 21.5 19"/>'), calplus: ic('<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4M12 13v5M9.5 15.5h5"/>'), check: ic('<path d="M5 12.5l4.5 4.5L19 7"/>'), camera: ic('<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>'), flag: ic('<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>'), badge: ic('<path d="M12 3l2.4 1.8 3-.2.9 2.9 2.4 1.8-1 2.8 1 2.8-2.4 1.8-.9 2.9-3-.2L12 21l-2.4-1.8-3 .2-.9-2.9L3.3 14.7l1-2.8-1-2.8 2.4-1.8.9-2.9 3 .2z"/><path d="M8.5 12l2.5 2.5 4.5-5"/>'), band: ic('<rect x="2" y="9" width="20" height="6" rx="2"/><path d="M17 9v6"/>'), spray: ic('<rect x="7" y="9" width="8" height="12" rx="2"/><path d="M9 9V6h4v3M13 4h2M17 4.5l2-1M17 6.5h2.5M17 8.5l2 1"/>'), qr: ic('<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><path d="M14 14h3v3h-3zM20 14v.01M14 20h.01M17 17h4v4h-4"/>') };

/* ---------- dates and money ---------- */
const TODAY = (() => { const t = new Date(); return new Date(t.getFullYear(), t.getMonth(), t.getDate()) })();
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const pd = s => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || '')); return m ? new Date(+m[1], m[2] - 1, +m[3]) : null };
const fd = (s, o = {}) => { const d = pd(s); if (!d) return 'Date TBA'; return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', ...(d.getFullYear() !== TODAY.getFullYear() ? { year: 'numeric' } : {}), ...o }) };
const ft = t => { if (!t) return ''; const [h, m] = String(t).split(':').map(Number); const hh = h % 12 || 12; return hh + (m ? ':' + String(m).padStart(2, '0') : '') + (h >= 12 && h < 24 ? ' PM' : ' AM') };
const days = s => { const d = pd(s); return d ? Math.round((d - TODAY) / 864e5) : 9999 };
const ago = t => { const s = (Date.now() - new Date(t)) / 1000; if (!(s >= 0)) return ''; if (s < 60) return 'now'; if (s < 3600) return Math.floor(s / 60) + 'm'; if (s < 86400) return Math.floor(s / 3600) + 'h'; if (s < 604800) return Math.floor(s / 86400) + 'd'; return new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) };
const money = (n, c) => { n = num(n); const neg = n < 0; n = Math.abs(n); const d = (c || n % 1) ? 2 : 0; const s = '$' + n.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }); return neg ? '−' + s : s };
const byDate = (a, b) => String(a.date).localeCompare(String(b.date));

/* ---------- lookups ---------- */
const row = (c, id) => S[c].find(x => x.id === id);
const SET = () => ({ feePct: 8, feeFlat: 1, procPct: 2.9, procFlat: .3, ...(row('settings', 'main') || {}), ...(row('business', 'main') || {}) });
const V = id => row('venues', id) || { name: 'Venue TBA', city: '' };
const VD = id => row('venuedeals', id) || {};
const E = id => row('events', id);
const ST = id => row('staff', id);
const isPublic = e => ['announced', 'on-sale', 'sold-out', 'past'].includes(e.status);
const upcoming = () => S.events.filter(e => days(e.date) >= 0 && e.status !== 'canceled').sort(byDate);
const feeOf = p => { const s = SET(); return p > 0 ? r2(p * num(s.feePct) / 100 + num(s.feeFlat)) : 0 };
const procOf = o => num(o.total) > 0 ? r2(num(o.total) * num(SET().procPct) / 100 + num(SET().procFlat)) : 0;
const hrs = (a, b) => { if (!a || !b) return 0; const t = x => { const [h, m] = String(x).split(':').map(Number); return h + (m || 0) / 60 }; let d = t(b) - t(a); if (d <= 0) d += 24; return r2(d) };
const shiftCost = sh => { const p = ST(sh.staffId); if (!p) return 0; return p.pay === 'flat' ? num(p.rate) : hrs(sh.start, sh.end) * num(p.rate) };
const nameOf = id => NAMES[id] || (id && id === ME.id ? (ME.name || 'You') : 'Member');
const initials = n => String(n).split(/\s+/).map(w => w[0] || '').join('').slice(0, 2).toUpperCase() || '?';
const LABEL = { draft: 'Draft', announced: 'Announced', 'on-sale': 'On sale', 'sold-out': 'Sold out', past: 'Past', canceled: 'Canceled', sent: 'Sent', agreed: 'Agreed', signed: 'Signed', pending: 'Pending', paid: 'Paid', rsvp: 'RSVP', comp: 'Comp', refunded: 'Refunded', expired: 'Expired' };
const KIND = { artist: 'Artist', venue: 'Venue', partner: 'Partner', sponsor: 'Sponsor', vendor: 'Vendor' };
const CATS = ['Talent', 'Venue', 'Ads', 'Production', 'Hospitality', 'Travel', 'Bar %', 'Sponsorship', 'Partner investment', 'Merch', 'Outside tickets', 'Other'];
const METH = ['Zelle', 'ACH', 'Check', 'Cash', 'Card', 'Venue settlement'];
const chip = s => `<span class="chip s-${esc(s)}">${esc(LABEL[s] || s)}</span>`;
const kpi = (l, v, n) => `<div class="kpi"><span class="sm mut">${esc(l)}</span><b>${esc(v)}</b>${n ? `<span class="sm mut">${esc(n)}</span>` : ''}</div>`;
const closeX = `<button type="button" class="ib" data-act="close" aria-label="Close">${I.x}</button>`;
const payNote = () => CFG && CFG.payments === 'test' ? 'Stripe test mode: use card 4242 4242 4242 4242, any future date, any CVC.' : CFG && CFG.payments === 'live' ? 'Secure checkout by Stripe.' : 'Card payments open soon. Free RSVPs work now.';

function stats(ev) {
  const os = S.orders.filter(o => o.eventId === ev.id && ACTIVE.includes(o.status));
  const paid = os.filter(o => o.status === 'paid');
  const tier = {}; os.forEach(o => tier[o.tier] = (tier[o.tier] || 0) + num(o.qty));
  const shifts = S.shifts.filter(s => s.eventId === ev.id);
  const led = S.ledger.filter(l => l.eventId === ev.id);
  const inc = led.filter(l => l.kind === 'income'), exp = led.filter(l => l.kind !== 'income');
  const x = { os, tier, shifts, inc, exp,
    issued: os.reduce((a, o) => a + num(o.qty), 0), checked: os.reduce((a, o) => a + num(o.checked), 0),
    face: paid.reduce((a, o) => a + num(o.unit) * num(o.qty), 0), fees: paid.reduce((a, o) => a + num(o.fees), 0), proc: r2(paid.reduce((a, o) => a + procOf(o), 0)),
    staff: shifts.reduce((a, s) => a + shiftCost(s), 0), incT: inc.reduce((a, l) => a + num(l.amount), 0), expT: exp.reduce((a, l) => a + num(l.amount), 0),
    cap: num(ev.cap) || (ev.tiers || []).reduce((a, t) => a + num(t.qty), 0) || num(V(ev.venue).cap) };
  x.revenue = r2(x.face + x.fees + x.incT); x.cost = r2(x.staff + x.expT + x.proc); x.net = r2(x.revenue - x.cost);
  const pt = (ev.tiers || []).filter(t => num(t.price) > 0);
  x.avg = pt.length ? pt.reduce((a, t) => a + num(t.price), 0) / pt.length : 0;
  x.be = x.net < 0 && x.avg ? Math.ceil(-x.net / x.avg) : 0;
  return x;
}

/* ---------- pictures: flyer when there is one, generated poster art otherwise ---------- */
const hash = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0 };
const rng = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 };
function art(ev, cls = '') {
  const sd = hash(ev.id), r = rng(sd), h = ev.hue != null && ev.hue !== '' ? num(ev.hue) : sd % 360, g = 'g' + sd;
  const sx = (105 + r() * 90).toFixed(1), sy = (110 + r() * 40).toFixed(1), sr = 58 + r() * 24;
  const ridge = (y, a, l) => { let d = 'M0 ' + y; for (let x = 0; x <= 300; x += 25) d += ' L' + x + ' ' + (y - r() * a).toFixed(1); return `<path d="${d} L300 375 L0 375Z" fill="hsl(${h} 32% ${l}%)"/>` };
  let bars = ''; for (let i = 0; i < 24; i++) { const bh = 10 + r() * 48; bars += `<rect class="eq" style="--d:${(r() * 1.2).toFixed(2)}s" x="${(i * 12.5 + 3).toFixed(1)}" y="${(375 - bh).toFixed(1)}" width="6.5" height="${bh.toFixed(1)}" rx="2"/>` }
  const cut = [0, 1, 2].map(i => `<rect x="0" y="${(+sy + sr * .18 + i * sr * .24).toFixed(1)}" width="300" height="${(2.5 + i * 2.5).toFixed(1)}"/>`).join('');
  return `<svg class="${cls}" viewBox="0 0 300 375" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="${g}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="hsl(${h} 55% 8%)"/><stop offset=".6" stop-color="hsl(${(h + 20) % 360} 72% 34%)"/><stop offset="1" stop-color="hsl(${(h + 36) % 360} 85% 50%)"/></linearGradient><radialGradient id="${g}s" cx=".4" cy=".35" r=".7"><stop offset="0" stop-color="hsl(${(h + 48) % 360} 100% 82%)"/><stop offset="1" stop-color="hsl(${(h + 18) % 360} 95% 56%)"/></radialGradient><clipPath id="${g}c"><circle cx="${sx}" cy="${sy}" r="${sr.toFixed(1)}"/></clipPath></defs><rect width="300" height="375" fill="url(#${g})"/><circle cx="${sx}" cy="${sy}" r="${sr.toFixed(1)}" fill="url(#${g}s)"/><g clip-path="url(#${g}c)" fill="hsl(${(h + 20) % 360} 70% 26%)" opacity=".85">${cut}</g>${ridge(255, 60, 20)}${ridge(292, 48, 12)}${ridge(332, 40, 6)}<g fill="#f3efe6" opacity=".2">${bars}</g></svg>`;
}
const thumbUrl = e => okUrl(e.thumb) ? e.thumb : okUrl(e.flyer) ? e.flyer : '';
const flyerUrl = e => okUrl(e.flyer) ? e.flyer : okUrl(e.thumb) ? e.thumb : '';
const img = (u, alt = '') => u ? `<img src="${esc(u)}" alt="${esc(alt)}" loading="lazy" decoding="async" onerror="this.remove()">` : '';
const pic = (e, cls = '') => art(e, cls) + img(thumbUrl(e), e.artist + ' flyer');
const cta = e => { if (e.status === 'past' || days(e.date) < 0) return 'Past show'; if (e.status === 'sold-out') return 'Sold out'; if (e.cta) return e.cta; const t = e.tiers || []; if (t.length) { const p = t.map(x => num(x.price)).filter(x => x > 0); return p.length ? 'Tickets from ' + money(Math.min(...p)) : 'RSVP free' } return e.ext ? 'Tickets on ' + e.ext : 'Tickets soon' };
const poster = (e, cls = '') => `<div class="poster ${cls}${thumbUrl(e) ? ' has-img' : ''}">${pic(e)}<div class="pt"><div class="pname">${esc(e.artist)}</div><div class="pmeta">${esc(fd(e.date))} · ${esc(V(e.venue).name)}</div></div></div>`;
const evMini = e => `<a class="evmini" href="#show-${esc(e.id)}"><span class="mthumb">${pic(e)}</span><span><b>${esc(e.artist)}</b><span class="sm mut">${esc(fd(e.date))} · ${esc(V(e.venue).name)}</span></span><span class="chip">${esc(cta(e))}</span></a>`;

/* ---------- storage ---------- */
const toRec = (t, r) => { const o = { ...(r.data || {}), id: r.id }; if (t === 'posts' || t === 'comments') o.by = r.author_id || null; if (t === 'likes' || t === 'reports') o.by = r.user_id || null; if (t === 'orders') o.buyer = r.buyer_id || null; return o };
const strip = rec => { const { id, by, buyer, ...data } = rec; return JSON.parse(JSON.stringify(data)) };
function local(col, rec) { const a = S[col], i = a.findIndex(x => x.id === rec.id); if (i >= 0) a[i] = rec; else a.push(rec) }
function failMsg(e) {
  const m = String(e && (e.message || e.code) || '');
  if (/row-level security|permission|42501|not saved/i.test(m)) return "You don't have permission to change that.";
  if (/network|fetch/i.test(m)) return 'No connection. Check your signal and try again.';
  return "Couldn't save. Try again.";
}
function write(col, rec, existed) {
  const k = col + '/' + rec.id; pending[k] = rec;
  if (!sb) { delete pending[k]; return Promise.resolve(true) }
  chain[k] = (chain[k] || Promise.resolve()).then(async () => {
    const data = strip(rec);
    const q = existed ? sb.from(col).update({ data }).eq('id', rec.id).select('id') : sb.from(col).insert({ id: rec.id, data });
    const { data: out, error } = await q;
    if (error) throw error;
    if (existed && (!out || !out.length)) throw new Error('not saved');
  }).then(() => { if (pending[k] === rec) delete pending[k]; return true }, err => { if (pending[k] === rec) delete pending[k]; toast(failMsg(err)); refetch(col, rec.id); return false });
  return chain[k];
}
function put(col, rec) { const existed = S[col].some(x => x.id === rec.id); local(col, rec); schedule(); return write(col, rec, existed) }
function putSoon(col, rec, ms = 600) { const k = col + '/' + rec.id; local(col, rec); pending[k] = rec; schedule(); clearTimeout(timers[k]); timers[k] = setTimeout(() => { delete timers[k]; write(col, pending[k] || rec, true) }, ms) }
function del(col, id) {
  const k = col + '/' + id; S[col] = S[col].filter(x => x.id !== id); delete pending[k]; schedule();
  if (!sb) return Promise.resolve();
  chain[k] = (chain[k] || Promise.resolve()).then(async () => { const { error } = await sb.from(col).delete().eq('id', id); if (error) throw error }).catch(e => { toast(failMsg(e)); refetch(col, id) });
  return chain[k];
}
async function refetch(col, id) { if (!sb) return; const { data } = await sb.from(col).select('id,data' + (EXTRA[col] ? ',' + EXTRA[col] : '')).eq('id', id).maybeSingle(); if (data) local(col, toRec(col, data)); else S[col] = S[col].filter(x => x.id !== id); schedule() }
async function loadAll() {
  await Promise.all(COLS.map(async t => {
    if (!canRead(t)) { S[t] = []; return }
    const { data, error } = await sb.from(t).select('id,data' + (EXTRA[t] ? ',' + EXTRA[t] : '')).limit(5000);
    if (error) { console.warn(t, error.message); return }
    S[t] = (data || []).map(r => pending[t + '/' + r.id] || toRec(t, r));
  }));
  resolveNames(); loadLevels(); syncGoing(); schedule();
}
function subscribe() {
  if (CH) sb.removeChannel(CH);
  CH = sb.channel('mtx-' + (ME.id || 'guest') + '-' + uid());
  COLS.forEach(t => { if (canRead(t)) CH.on('postgres_changes', { event: '*', schema: 'public', table: t }, p => onChange(t, p)) });
  CH.on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' }, p => { if (p.new && p.new.id) { NAMES[p.new.id] = p.new.name || 'Member'; schedule() } });
  CH.subscribe();
}
function onChange(t, p) {
  if (p.eventType === 'DELETE') { const id = p.old && p.old.id; if (id) { S[t] = S[t].filter(x => x.id !== id); schedule() } return }
  const r = p.new; if (!r || !r.id || pending[t + '/' + r.id]) return;
  local(t, toRec(t, r)); if (t === 'posts' || t === 'comments' || t === 'likes') resolveNames(); if (t === 'orders') { syncGoing(); if (ME.team) loadLevels() } schedule();
}
let nameBusy = false;
async function resolveNames() {
  if (!sb || nameBusy) return;
  const ids = [...new Set([...S.posts.map(p => p.by), ...S.comments.map(c => c.by), ...S.likes.filter(l => /^(go|crew):/.test(String(l.postId))).map(l => l.by)].filter(id => id && !(id in NAMES)))];
  if (!ids.length) return; nameBusy = true;
  try { const { data } = await sb.from('profiles').select('id,name').in('id', ids); ids.forEach(id => NAMES[id] = 'Member'); (data || []).forEach(p => NAMES[p.id] = p.name || 'Member') } catch (e) { }
  nameBusy = false; schedule();
}
async function token() { if (!sb) return null; const { data } = await sb.auth.getSession(); return data && data.session ? data.session.access_token : null }
async function api(path, body, auth) {
  const headers = { 'content-type': 'application/json' };
  if (auth) { const t = await token(); if (t) headers.authorization = 'Bearer ' + t }
  const r = await fetch('/api/' + path, { method: 'POST', headers, body: JSON.stringify(body) });
  let j = {}; try { j = await r.json() } catch (e) { }
  if (!r.ok) throw new Error(j.error || 'Something went wrong. Try again.');
  return j;
}

/* ---------- UI helpers ---------- */
let tt = 0; function toast(m) { toastEl.textContent = m; toastEl.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => toastEl.classList.remove('show'), 3200) }
function openModal(html) { modalEl.innerHTML = `<div class="sheet" role="dialog" aria-modal="true">${html}</div>`; modalEl.hidden = false; document.body.classList.add('lock');
  if (matchMedia('(pointer:fine)').matches) setTimeout(() => { const f = modalEl.querySelector('input:not([type=checkbox]):not([type=range]):not([type=file]),select,textarea'); f && f.focus({ preventScroll: true }) }, 30) }
function closeModal() { modalEl.hidden = true; modalEl.innerHTML = ''; FORM = null; CO = null; document.body.classList.remove('lock') }
function docModal(title, text, legal = true) { openModal(`<div class="mh"><h2>${esc(title)}</h2>${closeX}</div><textarea id="doctext" class="doc" rows="16" readonly>${esc(text)}</textarea>${legal ? '<p class="note">Starter template. Have an attorney review it before you rely on it.</p>' : ''}<div class="row end"><button type="button" class="btn" data-act="close">Close</button><button type="button" class="btn pri" data-act="copyDoc">Copy text</button></div>`) }
function copyText(t, title) { const done = () => toast('Copied'); const fallback = () => { const ta = modalEl.querySelector('#doctext'); if (ta) { ta.focus(); ta.select(); toast('Text selected. Copy it from here.') } else { docModal(title || 'Copy this', t, false); const ta2 = modalEl.querySelector('#doctext'); ta2.focus(); ta2.select() } };
  try { navigator.clipboard.writeText(t).then(done, fallback) } catch (e) { fallback() } }
function ctl(f, v) { const a = `name="${f.n}" id="f-${f.n}"${f.req ? ' required' : ''}`;
  if (f.t === 'select') return `<select ${a}>${f.o.map(([k, l]) => `<option value="${esc(k)}"${String(v ?? '') === String(k) ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
  if (f.t === 'textarea') return `<textarea ${a} rows="${f.rows || 3}"${f.ph ? ` placeholder="${esc(f.ph)}"` : ''}>${esc(v)}</textarea>`;
  if (f.t === 'checkbox') return `<input type="checkbox" ${a}${v ? ' checked' : ''}>`;
  if (f.t === 'range') return `<input type="range" min="0" max="359" ${a} value="${esc(num(v))}">`;
  return `<input type="${f.t || 'text'}" ${a} value="${esc(v)}"${f.t === 'number' ? ' step="any" inputmode="decimal"' : ''}${f.ph ? ` placeholder="${esc(f.ph)}"` : ''}>` }
const O = a => a.map(x => Array.isArray(x) ? x : [x, x]);
function openForm(o) { FORM = o; const v = o.values || {};
  openModal(`<div class="mh"><h2>${esc(o.title)}</h2>${closeX}</div><form data-form="generic" class="fg">${o.fields.map(f => f.t === 'html' ? `<div class="full">${f.html}</div>` : f.t === 'checkbox' ? `<label class="tog${f.full ? ' full' : ''}">${ctl(f, v[f.n])}${esc(f.l)}</label>` : `<label class="${f.full ? 'full' : ''}"><span>${esc(f.l)}</span>${ctl(f, v[f.n])}</label>`).join('')}${o.note ? `<p class="full note">${esc(o.note)}</p>` : ''}<div class="full row wrap">${o.del ? '<button type="button" class="btn ghost" data-act="formDel">Delete</button>' : ''}<span class="grow"></span><button type="button" class="btn" data-act="close">Cancel</button><button class="btn pri">${esc(o.save || 'Save')}</button></div></form>`) }
function readForm(f) { const o = {}; FORM.fields.forEach(x => { if (!x.n) return; const el = f.elements[x.n]; if (!el) return; o[x.n] = x.t === 'checkbox' ? el.checked : (x.t === 'number' || x.t === 'range') ? (el.value === '' ? null : +el.value) : el.value.trim() }); return o }
const evList = none => [...(none ? [['', none]] : []), ...[...S.events].sort(byDate).map(e => [e.id, e.artist + ' · ' + fd(e.date)])];
const evOpts = sel => [...S.events].sort(byDate).map(e => `<option value="${esc(e.id)}"${e.id === sel ? ' selected' : ''}>${esc(e.artist)} · ${esc(fd(e.date))}</option>`).join('');
let QRL = null;   // the QR library loads the first time a ticket QR is on screen, not on every visit
function drawQR(root) { if (!root || !root.querySelector('.qr:empty')) return; if (typeof QRCode === 'undefined') { if (!QRL) { QRL = document.createElement('script'); QRL.src = QR_JS; QRL.onload = () => { drawQR(main); drawQR(modalEl) }; document.head.append(QRL) } return } root.querySelectorAll('.qr:empty').forEach(el => { try { new QRCode(el, { text: el.dataset.code, width: +el.dataset.size || 112, height: +el.dataset.size || 112, colorDark: '#0b0b0c', colorLight: '#ffffff' }) } catch (e) { } }) }
const needSignIn = msg => { if (MODE !== 'live') { toast('Sign-in turns on once the site is connected.'); return true } if (!ME.id) { openSignin(msg); return true } return false };

/* ---------- front end: the wall ---------- */
const SITE = 'https://manifesttexas.com', IG = 'https://www.instagram.com/manifesttexas', MAIL = 'anthonyjones@manifesttexas.com';
const STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l2.9 6.9 7.1.6-5.4 4.7 1.7 7.3L12 17.8 5.7 21.5l1.7-7.3L2 9.5l7.1-.6z"/></svg>';
const isRecap = e => !!(e && okUrl(e.promo) && (e.recap || /recap/i.test(String(e.promo))));
const goers = id => S.likes.filter(l => l.postId === 'go:' + id);
const amGoing = id => !!ME.id && S.likes.some(l => l.id === 'go:' + id + '~' + ME.id);
const extLabel = e => e.extBtn ? String(e.extBtn) : (/\bfree\b/i.test(e.about || '') ? 'RSVP free on ' : 'Tickets on ') + (e.ext || 'the ticket site');
const cityOf = e => V(e.venue).city || '';
const where = e => { const v = V(e.venue); return v.name + (v.city && !v.name.includes(v.city) ? ', ' + v.city : '') };
window.__fb = el => { const e = E(el.dataset.ev), p = el.parentNode; if (p) { p.classList.add('noimg'); if (e) p.insertAdjacentHTML('beforeend', art(e)) } el.remove() };
const ROLLED = new Set(), RM = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const paste = (e, big, eager, k) => { const u = big ? flyerUrl(e) : thumbUrl(e), st = !k ? '' : RM() || ROLLED.has(k) ? ' roll' : ' roll rolled';
  return `<span class="paste${st}${u ? '' : ' noimg'}"${k ? ` data-k="${esc(k)}"` : ''}>${u ? `<img src="${esc(u)}" alt="${esc(e.artist)} flyer"${big || eager ? '' : ' loading="lazy"'} decoding="async" data-ev="${esc(e.id)}" onerror="__fb(this)">` : art(e)}</span>` };
const rollIO = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(en => { if (!en.isIntersecting) return; const el = en.target; ROLLED.add(el.dataset.k); el.classList.add('go'); rollIO.unobserve(el) }), { threshold: .35 }) : null;
const rollAll = root => root.querySelectorAll('.roll.rolled:not(.go)').forEach(el => { if (rollIO) rollIO.observe(el); else { ROLLED.add(el.dataset.k); el.classList.remove('rolled') } });
const ticketBtn = (e, cls = 'pri') => { const t = e.tiers || [], open = days(e.date) >= 0 && ['announced', 'on-sale'].includes(e.status);
  if (t.length && open) return `<a class="btn ${cls}" href="#show-${esc(e.id)}">${esc(cta(e))}</a>`;
  if (open && e.extUrl && okUrl(e.extUrl)) return `<a class="btn ${cls}" href="${esc(e.extUrl)}" target="_blank" rel="noopener">${I.ticket}${esc(extLabel(e))}</a>`;
  return `<span class="chip">${esc(cta(e))}</span>` };
const goingBtn = e => { if (!LIVE() || days(e.date) < 0) return ''; const n = goers(e.id).length, me = amGoing(e.id);
  return `<button class="btn${me ? ' on' : ''}" data-act="going" data-id="${esc(e.id)}" aria-pressed="${me}">${me ? I.check : I.flame}${me ? "You're going" : "I'm going"}${n ? ` · ${n}` : ''}</button>` };
const addH = (t, h) => { const [a, b] = String(t).split(':').map(Number); return String((a + h) % 24).padStart(2, '0') + ':' + String(b || 0).padStart(2, '0') };
function calUrl(e) {
  const v = V(e.venue), d = String(e.date).replace(/-/g, ''); let dates;
  if (e.doors) { const et = e.ends || addH(e.doors, 4), nd = pd(e.date); if (et <= e.doors) nd.setDate(nd.getDate() + 1); dates = `${d}T${e.doors.replace(':', '')}00/${iso(nd).replace(/-/g, '')}T${et.replace(':', '')}00` }
  else { const nd = pd(e.date); nd.setDate(nd.getDate() + 1); dates = `${d}/${iso(nd).replace(/-/g, '')}` }
  return 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent(e.artist + (e.title ? ': ' + e.title : '')) + '&dates=' + dates + '&ctz=America/Chicago&location=' + encodeURIComponent([v.name, v.address].filter(Boolean).join(', ')) + '&details=' + encodeURIComponent((e.extUrl ? 'Tickets: ' + e.extUrl + '\n' : '') + SITE + '/#show-' + e.id) }

/* countdown to doors, Texas time */
const doorsAt = e => { const m = +String(e.date).slice(5, 7); return new Date(`${e.date}T${e.doors || '20:00'}:00${m > 3 && m < 11 ? '-05:00' : '-06:00'}`).getTime() };
const cdParts = t => { let s = Math.max(0, Math.floor((t - Date.now()) / 1000)); const d = Math.floor(s / 86400); s -= d * 86400; const h = Math.floor(s / 3600); s -= h * 3600; const m = Math.floor(s / 60); return [d, h, m, s - m * 60] };
const countdown = e => { const t = doorsAt(e); if (!(t > Date.now()) || days(e.date) > 90) return ''; const p = cdParts(t);
  return `<div class="cd" data-cd="${t}" role="timer" aria-label="Time until doors">${['days', 'hrs', 'min', 'sec'].map((l, i) => `<span><b>${String(p[i]).padStart(2, '0')}</b><small>${l}</small></span>`).join('')}</div>` };
setInterval(() => document.querySelectorAll('[data-cd]').forEach(el => { const p = cdParts(+el.dataset.cd); el.querySelectorAll('b').forEach((b, i) => b.textContent = String(p[i]).padStart(2, '0')) }), 1000);

/* Manifest Texas Live (manifesttexaslive.com): our streaming site. /api/live-shows is a rewrite in vercel.json to its public show list,
   so the home page can say when something is live. If it can't be reached, the section still shows without the live line. */
const LIVE_SITE = 'https://manifesttexaslive.com', NEWTAB = 'target="_blank" rel="noopener"';
let LIVENOW = { live: [], next: null, key: '' };
async function loadLiveNow() {
  try { const r = await fetch('/api/live-shows', { cache: 'no-store' }); if (!r.ok) return; const { shows = [] } = await r.json();
    const t = x => +new Date(x.startsAt) || 0, live = shows.filter(x => x.status === 'live'), next = shows.filter(x => x.status === 'scheduled').sort((a, b) => t(a) - t(b))[0] || null;
    const key = JSON.stringify([live.map(x => [x.slug, x.watching]), next && next.slug]);
    if (key !== LIVENOW.key) { LIVENOW = { live, next, key }; schedule() } } catch (e) { }
}
const liveWhen = v => { const d = new Date(v); return isNaN(d) ? '' : d.toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'America/Chicago' }) };
const watchUrl = x => LIVE_SITE + '/watch/' + encodeURIComponent(x.slug);
const liveBand = () => { const L = LIVENOW.live, on = L[0], nx = LIVENOW.next, n = L.reduce((a, x) => a + (x.watching || 0), 0);
  const line = on ? `<span class="lpill">Live now</span>${esc(on.artist || on.title || '')}${n ? ` · ${n} watching` : ''}` : nx ? `Next stream · ${esc(nx.artist || nx.title || '')}${liveWhen(nx.startsAt) ? ' · ' + esc(liveWhen(nx.startsAt)) : ''}` : 'Watch from anywhere';
  return `<section class="sec"><div class="sech"><div><h2>Manifest Texas Live</h2><p class="mut">Our streaming site. Watch our shows from anywhere, or stream your own sets.</p></div><a class="btn sm" href="${LIVE_SITE}" ${NEWTAB}>manifesttexaslive.com</a></div>
  <div class="liveband"><div class="card pad lb-watch"><p class="lb-k">${line}</p><h3>Can't make it? Watch live.</h3><p class="mut">Grab a virtual ticket and watch the set from your phone. Talk in the chat, wave to the room, and you might see your face on the venue's big screen.</p><div class="row wrap"><a class="btn pri" href="${on ? watchUrl(on) : nx ? watchUrl(nx) : LIVE_SITE}" ${NEWTAB}>${on ? 'Watch now' : nx ? 'See the stream' : 'Open Manifest Texas Live'}</a><a class="btn" href="${LIVE_SITE}/vr" ${NEWTAB}>Step into VR</a><a class="btn" href="${LIVE_SITE}/app" ${NEWTAB}>Get the app</a></div></div>
  <div class="card pad lb-dj"><p class="lb-k">For DJs</p><h3>Stream your sets from home</h3><p class="mut">Get your own channel and stream key. Sell virtual tickets, take tips and shoutouts, and get paid straight to your bank. Applying takes two minutes.</p><div class="row wrap"><a class="btn pri" href="${LIVE_SITE}/studio?apply=1" ${NEWTAB}>Apply to stream</a><a class="btn" href="${LIVE_SITE}/studio" ${NEWTAB}>DJ login</a><a class="btn" href="${LIVE_SITE}/guide" ${NEWTAB}>Streaming guide</a></div></div></div>
  <p class="sm mut lb-more">Venue or promoter? <a href="${LIVE_SITE}/book" ${NEWTAB}>Book a stream of your show</a> · Watching on your phone? <a href="${LIVE_SITE}/app" ${NEWTAB}>Get the Manifest Live app</a></p></section>` };
const liveCard = () => `<div class="card pad lb-side"><p class="lb-k">${LIVENOW.live.length ? '<span class="lpill">Live now</span>' : ''}Manifest Texas Live</p><h3>DJ? Stream from home</h3><p class="sm mut">Your own channel, virtual tickets and tips. Fans watch from anywhere.</p><div class="row wrap"><a class="btn sm pri" href="${LIVE_SITE}/studio?apply=1" ${NEWTAB}>Apply to stream</a><a class="btn sm" href="${LIVENOW.live[0] ? watchUrl(LIVENOW.live[0]) : LIVE_SITE}" ${NEWTAB}>Watch live</a><a class="btn sm" href="${LIVE_SITE}/app" ${NEWTAB}>Get the app</a></div></div>`;
const footer = () => `<footer class="foot"><img src="${ASSET}img/logo-manifest-texas-sm.png" alt="Manifest Texas" width="128" height="56" loading="lazy"><p>Where sound, culture, and energy collide.</p><p class="sm mut with">Live bass, techno, hip-hop and Latin nights across Austin, Dallas, San Antonio and Houston.</p><p class="row wrap"><a href="${IG}" target="_blank" rel="noopener">Instagram @manifesttexas</a><a href="mailto:${MAIL}?subject=Manifest%20Texas%20inquiry">${MAIL}</a><a href="#crowd">The crowd</a><a href="#about">About & booking</a><a href="${LIVE_SITE}" ${NEWTAB}>Manifest Texas Live</a><a href="${LIVE_SITE}/studio?apply=1" ${NEWTAB}>DJs: stream with us</a><a href="/mix">Mix competition</a></p><p class="sm mut">© ${new Date().getFullYear()} The Standard Agent LLC d/b/a Manifest Texas</p></footer>`;

/* ---------- the crowd ---------- */
const avatar = p => p.brand ? `<span class="av logo"><img src="${ASSET}img/logo-manifest-texas-sm.png" alt="Manifest Texas" width="86" height="38"></span>` : `<span class="av">${esc(initials(nameOf(p.by)))}</span>`;
function pollHTML(p) {
  const opts = p.poll.slice(0, 6), votes = S.likes.filter(l => String(l.postId).startsWith(p.id + '#')), mine = ME.id && votes.find(l => l.by === ME.id);
  const n = opts.map((o, i) => votes.filter(l => l.postId === p.id + '#' + i).length), tot = votes.length, show = !!mine || !LIVE();
  return `<div class="poll" role="group" aria-label="Poll">${opts.map((o, i) => { const pct = tot ? Math.round(n[i] / tot * 100) : 0, me = mine && mine.postId === p.id + '#' + i;
    return LIVE() ? `<button class="popt${me ? ' mine' : ''}" data-act="vote" data-id="${esc(p.id)}" data-i="${i}" aria-pressed="${!!me}"><i style="width:${show ? pct : 0}%"></i><span>${esc(o)}</span><span class="num">${show ? pct + '%' : ''}</span></button>` : `<div class="popt"><span>${esc(o)}</span></div>` }).join('')}<p class="sm mut">${LIVE() ? `${tot} vote${tot === 1 ? '' : 's'}${mine ? ' · tap your pick again to take it back' : ' · tap to vote'}` : 'Voting opens when fan sign-ins go live.'}</p></div>` }
function postHTML(p) {
  if (!isPoster(p)) return tagHTML(p);
  const ev = p.eventId && E(p.eventId), likes = S.likes.filter(l => l.postId === p.id), mine = !!ME.id && likes.some(l => l.by === ME.id);
  const cs = S.comments.filter(c => c.postId === p.id).sort((a, b) => String(a.ts).localeCompare(String(b.ts)));
  const rep = ME.admin ? reportsFor(p.id).length : 0, iRep = !!ME.id && S.reports.some(r => r.id === p.id + '~' + ME.id), own = p.by && p.by === ME.id;
  const ph = okPhoto(p.photo) ? `<button class="pphoto" data-act="photo" data-id="${esc(p.id)}" aria-label="Open photo"><img src="${esc(p.photo)}" alt="Photo from ${esc(p.brand ? 'Manifest Texas' : nameOf(p.by))}" loading="lazy" decoding="async"></button>` : '';
  return `<article class="paper post${p.brand ? ' brand' : ''}"><header>${avatar(p)}<div>${p.brand ? `<div class="sm mut">@manifesttexas · ${esc(ago(p.ts))}</div>` : `<b class="who">${nameTag(p.by)}</b><div class="sm mut">${esc(ago(p.ts))}</div>`}</div>${ME.admin || own ? `<button class="ib" data-act="delPost" data-id="${esc(p.id)}" aria-label="Delete post">${I.x}</button>` : ''}</header>
 ${rep ? `<div class="row wrap"><span class="chip s-low">Reported ${rep}×</span><button class="btn sm" data-act="clearReports" data-id="${esc(p.id)}">Clear reports</button></div>` : ''}
 ${TAGS[p.tag] && p.tag ? `<span class="ptag">${esc(TAGS[p.tag])}</span>` : ''}${p.text ? `<p class="ptext">${esc(p.text)}</p>` : ''}${ph}${dropHTML(p)}${Array.isArray(p.poll) && p.poll.length > 1 ? pollHTML(p) : ''}${ev && (isPublic(ev) || ME.team) ? evMini(ev) : ''}
 <div class="acts">${LIVE() ? `<button class="ib${mine ? ' on' : ''}" data-act="like" data-id="${esc(p.id)}" aria-pressed="${mine}" aria-label="Fire">${I.flame}<span>${likes.length || ''}</span></button><button class="ib" data-act="cmts" data-id="${esc(p.id)}" aria-expanded="${!!UI.open[p.id]}" aria-label="Comments">${I.chat}<span>${cs.length || ''}</span></button>` : ''}${ev ? `<button class="ib" data-act="share" data-id="${esc(ev.id)}">${I.share}<span>Share</span></button>` : ''}<span class="grow"></span>${ME.admin && p.by && !p.brand ? `<button class="ib" data-act="verify" data-id="${esc(p.by)}" aria-label="Give a badge">${I.badge}</button>` : ''}${LIVE() && ME.id && !own && !p.brand ? `<button class="ib" data-act="report" data-id="${esc(p.id)}" aria-label="${iRep ? 'Reported' : 'Report post'}"${iRep ? ' disabled' : ''}>${I.flag}</button>` : ''}</div>
 ${LIVE() && UI.open[p.id] ? `<div class="cmts">${cs.map(cmtHTML).join('') || '<p class="sm mut">No comments yet.</p>'}${ME.id ? cmtForm(p.id) : `<button class="btn sm" data-act="signin">Sign in to comment</button>`}</div>` : ''}
 </article>` }
const cmtHTML = c => `<div class="cm"><b>${nameTag(c.by)}</b> ${esc(c.text)}${ME.admin || (c.by && c.by === ME.id) ? ` <button class="ib" data-act="delCmt" data-id="${esc(c.id)}" aria-label="Delete comment">${I.x}</button>` : ''}</div>`;
const cmtForm = id => `<form class="row" data-form="cmt" data-id="${esc(id)}"><input id="c-${esc(id)}" name="text" maxlength="300" placeholder="Add a comment" aria-label="Add a comment" autocomplete="off"><button class="btn sm">Reply</button></form>`;
const showPick = (e, sel) => { const u = thumbUrl(e); return `<button type="button" class="pick${e.id === sel ? ' on' : ''}" data-act="pickShow" data-v="${esc(e.id)}" aria-pressed="${e.id === sel}"><span class="pk-img">${u ? `<img src="${esc(u)}" alt="" loading="lazy" decoding="async">` : art(e)}</span><span class="pk-name">${esc(e.artist)}</span><small>${esc(fd(e.date, { month: 'short', day: 'numeric' }))}</small></button>` };
function composer(evId) {
  const up = upcoming().filter(isPublic), ev = evId && E(evId), past = ev && days(ev.date) < 0, list = ev && !up.includes(ev) ? [ev, ...up] : up;
  if (ME.id) { const k = myCan(), fixed = !!ev, sel = fixed ? evId : up.some(e => e.id === UI.cmpEv) ? UI.cmpEv : '', se = sel && E(sel), sp = se && days(se.date) < 0;
    const kinds = !se ? [] : sp ? [['photos', 'Photos from the night'], ['', 'Just talking'], ['lost', 'Lost and found']] : [['', 'Just talking'], ['ride-offer', 'Offering a ride'], ['ride-need', 'Need a ride'], ['meetup', 'Meetup or pregame'], ['lost', 'Lost and found']];
    return `<form class="tagcomp" data-form="post" style="--c:${CANS[k][0]}">
 <div class="tc-head"><button type="button" class="tagprev" data-act="canNext" aria-label="Your tag in ${CANS[k][1]}. Tap to switch paint."><span class="tagname">${esc(ME.name || 'You')}</span></button><span class="sm mut">Tap your tag to switch paint</span></div>
 ${fixed ? `<p class="tc-on">${I.spray}<span>Spraying on the <b>${esc(se.artist)}</b> wall</span></p>` : up.length ? `<div class="tc-shows" role="group" aria-label="Pick a show"><span class="lbl">Which show?</span><div class="tc-row">${up.slice(0, 8).map(e => showPick(e, sel)).join('')}<button type="button" class="pick${sel ? '' : ' on'}" data-act="pickShow" data-v="" aria-pressed="${!sel}"><span class="pk-none">${I.spray}</span><span>Just talking</span></button></div></div>` : ''}
 <input type="hidden" name="eventId" value="${esc(sel)}">
 <textarea id="cmp" name="text" rows="3" maxlength="600" placeholder="${se ? (sp ? 'How was it? Post your photos' : 'Rides, pregames, who you’re bringing') : 'Who’s pulling up this weekend?'}" aria-label="Write on the wall"></textarea>
 ${PHOTO ? `<div class="pprev"><img src="${esc(PHOTO.url)}" alt="Photo to post"><button type="button" class="ib" data-act="unphoto" aria-label="Remove photo">${I.x}</button></div>` : ''}
 <div class="tc-foot">${kinds.length ? `<select id="cmptag" name="tag" aria-label="What's it about">${kinds.map(([kk, l]) => `<option value="${kk}">${esc(l)}</option>`).join('')}</select>` : '<input type="hidden" name="tag" value="">'}<label class="ib photo-btn" title="Add a photo">${I.camera}<span class="vh">Add a photo</span><input type="file" name="photo" accept="image/*" data-photo="1" hidden></label><button class="btn pri">${I.spray}Spray it</button></div>
 ${ME.admin ? `<details><summary>Manifest Texas tools</summary><label class="tog"><input type="checkbox" id="cmpbrand" name="brand">Post as Manifest Texas (wheatpasted poster)</label><label><span>Poll options, one per line (2 to 6)</span><textarea id="cmppoll" name="poll" rows="3" placeholder="Austin&#10;Dallas"></textarea></label><div class="fg"><label><span>Members-only code</span><input id="cmpcode" name="dcode" maxlength="60" placeholder="Presale or RSVP code"></label><label><span>Where to use it</span><input id="cmplink" name="dlink" type="url" placeholder="https://"></label></div><p class="note">Polls and codes go up as posters. A code turns the post into a drop: everyone sees the poster, only signed-in members see the code.</p></details>` : ''}</form>` }
  if (LIVE()) return `<div class="paper signin-card"><span>Join the crowd: post, react, vote on polls, roll with a crew and collect a wristband for every show.</span><button class="btn pri" data-act="signin">Sign in</button></div>`;
  return `<div class="paper signin-card"><span>Fan accounts open soon. Until then, show news lands here and on Instagram.</span><a class="btn" href="${IG}" target="_blank" rel="noopener">Instagram</a></div>` }
const igCard = () => `<div class="card pad"><div class="ig">${I.insta}<div><h3>@manifesttexas</h3><p class="sm mut">Lineups, drops and recaps hit Instagram first. Tag us in your show pics.</p></div></div><a class="btn wide" href="${IG}" target="_blank" rel="noopener">Follow on Instagram</a></div>`;
// the mix competition: DJs sign up at /mix to stream their set live or send a mix
const mixBand = () => `<section class="sec"><a class="mixband" href="/mix"><img src="/assets/img/venues/sphere-v3.jpg" alt="" loading="lazy" width="640" height="360"><div class="in"><p class="k">Mix competition · sign-ups open</p><h3>DJs: your set, our venues</h3><p>Stream your set live or send a mix. Industry judges, a free recording of your stream, and the winner plays a partner venue.</p><span class="btn gold">Sign up</span></div></a></section>`;
const billCard = () => `<form class="card pad bill" data-form="mix"><h3>Get on a bill</h3><p class="sm mut">DJs and artists: send us your mix. We pick openers and run DJ contests for upcoming shows. <a href="/mix">The mix competition is open: sign up here.</a></p><div class="fg"><label><span>DJ or artist name</span><input id="mx-name" name="name" required autocomplete="nickname"></label><label><span>City</span><input id="mx-city" name="city" autocomplete="address-level2"></label><label><span>Instagram</span><input id="mx-ig" name="ig" placeholder="@yourname" autocapitalize="off"></label><label><span>Sound</span><select id="mx-sound" name="sound">${['Bass', 'Dubstep', 'Drum & bass', 'Techno', 'House', 'Hip-hop', 'Latin', 'Other'].map(s => `<option>${s}</option>`).join('')}</select></label><label class="full"><span>Mix or track link</span><input id="mx-link" name="link" type="url" required inputmode="url" placeholder="SoundCloud, Mixcloud or YouTube"></label></div><button class="btn pri wide">${I.send}Send my mix</button><p class="note">Opens your email app with everything filled in, addressed to ${MAIL}.</p></form>`;
/* Email list: show RSVPs and the general list. Sign-ups go to /api/rsvp; the team reads them at /list. */
const RSVPD = (() => { try { const v = JSON.parse(localStorage.getItem('mtx-rsvp') || '{}'); return Array.isArray(v) ? Object.fromEntries(v.map(k => [k, ''])) : v || {} } catch (e) { return {} } })();
const rsvpOpen = e => !!(e && e.rsvp && days(e.date) >= 0 && ['announced', 'on-sale'].includes(e.status));
const CONSENT = `By entering your email, you agree Manifest Texas can email you and may use and share your info with third parties, including partners and sponsors. Unsubscribe anytime. <a href="/privacy">Privacy</a>`;
const freeTix = (e, email) => `<div class="freetix"><span class="ft-k">${I.ticket}Free ticket</span><b class="ft-a">${esc(e.artist)}</b><span>${esc(fd(e.date, { weekday: 'short' }))}${e.doors ? ' · Doors ' + esc(ft(e.doors)) : ''}</span><span>${esc(where(e))}</span>${email ? `<span class="ft-e">${esc(email)}</span>` : ''}<span class="ft-n">You're on the free list. Show this screen at the door. Pull up!</span></div>`;
const rsvpForm = (id, o = {}) => { const e = E(id), code = !!(e && e.code);
  if (id in RSVPD) return code ? freeTix(e, RSVPD[id]) : `<p class="rsvp-done">${I.check}<span>${esc(o.done || "You're on the list. Pull up!")}</span></p>`;
  const k = esc(o.k || id);
  return `<form class="rsvp" data-form="rsvp" data-id="${esc(id)}">${code ? `<input id="rc-${k}" name="code" class="rcode" required maxlength="12" inputmode="numeric" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Code from our post" aria-label="Code from our post">` : ''}<div class="rsvp-row"><input id="rv-${k}" name="email" type="email" required maxlength="254" autocomplete="email" inputmode="email" autocapitalize="off" spellcheck="false" placeholder="Your email" aria-label="Your email"><button class="btn pri">${esc(o.btn || (code ? 'Get free ticket' : 'RSVP'))}</button></div><input class="hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true"><p class="note consent">${CONSENT}</p></form>` };
const rsvpBox = (e, k) => `<div class="rsvpbox"><b>${e.code ? 'Free tickets' : 'RSVP with your email'}</b>${e.code && !(e.id in RSVPD) ? '<span class="sm mut">Enter the code from our post and your email.</span>' : ''}${rsvpForm(e.id, { k })}</div>`;
const listCard = () => `<div class="card pad listcard"><h3>Get on the list</h3><p class="sm mut">First word on new shows, free shows and presales, straight to your inbox.</p>${rsvpForm('list', { k: 'list-side', btn: 'Join', done: "You're on the list." })}</div>`;
const wcard = e => `<div class="wcard"><button class="flybtn" data-act="flyer" data-id="${esc(e.id)}" aria-label="Open the ${esc(e.artist)} flyer">${paste(e, false, true, 'wall:' + e.id)}</button><a class="wcap" href="#show-${esc(e.id)}"><b>${esc(e.artist)}</b><span class="sm mut">${esc(fd(e.date))} · ${esc(where(e))}</span><span class="sm">${esc(cta(e))}</span></a></div>`;
const ticker = up => { const it = (e, h) => `<a href="#show-${esc(e.id)}"${h ? ' tabindex="-1"' : ''}>${STAR}<span>${esc(fd(e.date, { weekday: 'short', month: 'short', day: 'numeric' }))} ${esc(e.artist)} · ${esc(cityOf(e) || V(e.venue).name)}</span></a>`; const set = h => up.map(e => it(e, h)).join('');
  return `<nav class="tick" aria-label="Upcoming shows"><div>${set(false)}${set(true).replace(/<a /g, '<a aria-hidden="true" ')}${up.length < 3 ? set(true).replace(/<a /g, '<a aria-hidden="true" ') + set(true).replace(/<a /g, '<a aria-hidden="true" ') : ''}</div></nav>` };
function stageHTML(n) {
  const d = days(n.date), tag = d === 0 ? 'Tonight' : d === 1 ? 'Tomorrow' : 'Next up';
  return `<section class="stage" aria-label="Next show"><button class="art" data-act="flyer" data-id="${esc(n.id)}" aria-label="Open the ${esc(n.artist)} flyer">${paste(n, true, false, 'hero:' + n.id)}</button><div class="info"><span class="chip live">${tag} · ${esc(fd(n.date, { weekday: 'long' }))}</span>${n.sub ? `<span class="mut">${esc(n.sub)}</span>` : ''}<h1 class="bigname chrome">${esc(n.artist)}</h1>${n.title ? `<span class="psub">${esc(n.title)}</span>` : ''}<span class="pmeta">${esc(where(n))}${n.doors ? ' · Doors ' + esc(ft(n.doors)) : ''}</span>${countdown(n)}${goalHTML(n)}<div class="acts2">${ticketBtn(n)}${goingBtn(n)}<button class="btn line" data-act="share" data-id="${esc(n.id)}">${I.share}Share</button></div>${rsvpOpen(n) ? rsvpBox(n, 'hero-' + n.id) : ''}</div></section>` }
function vFeed() {
  const up = upcoming().filter(isPublic), next = up[0];
  const posts = wallPosts().sort((a, b) => String(b.ts).localeCompare(String(a.ts)));
  return `${next ? stageHTML(next) : `<section class="stage"><div class="info"><h1 class="bigname chrome">New dates soon</h1><p class="mut">Follow <a href="${IG}" target="_blank" rel="noopener">@manifesttexas</a> for the next announcement.</p></div></section>`}
 ${up.length ? ticker(up) : ''}
 ${mixBand()}
 ${up.length > 1 ? `<section class="sec"><div class="sech"><div><h2>On the wall</h2><p class="mut">Every show coming up across Texas.</p></div><div class="row"><div class="wnav"><button class="ib" data-act="wall" data-v="-1" aria-label="Previous shows">${I.back}</button><button class="ib" data-act="wall" data-v="1" aria-label="More shows" style="transform:scaleX(-1)">${I.back}</button></div><a class="btn sm" href="#shows">All shows</a></div></div><div class="wall" id="wall" tabindex="0" aria-label="Upcoming show flyers">${up.slice(1).map(wcard).join('')}</div></section>` : ''}
 ${liveBand()}
 <section class="sec"><div class="sech"><div><h2>The crowd</h2><p class="mut">News from us, posts from you. React, comment and link up before the show.</p></div><div class="row wrap">${posts.length ? recapBtn('') : ''}<a class="btn sm" href="#crowd">Open the crowd</a></div></div><div class="crowdgrid"><div class="notes wallbrick">${composer('')}${posts.slice(0, 6).map(postHTML).join('')}</div><aside class="side2">${listCard()}${billCard()}${igCard()}</aside></div></section>
 ${homePast()}
 ${footer()}` }
function vCrowd() {
  const up = upcoming().filter(isPublic), rp = ME.admin ? [...new Set(S.reports.map(r => r.postId))] : [];
  if (UI.crowd === 'reported' ? !rp.length : UI.crowd !== 'all' && !up.some(e => e.id === UI.crowd)) UI.crowd = 'all';
  const posts = wallPosts().filter(p => UI.crowd === 'all' || (UI.crowd === 'reported' ? rp.includes(p.id) : p.eventId === UI.crowd)).sort((a, b) => String(b.ts).localeCompare(String(a.ts)));
  return `<div class="sech"><div><h1>The crowd</h1><p class="mut">Tag the wall: talk shows, find a ride, vote on what we book next. Be good to each other.</p></div><div class="row wrap">${posts.length ? recapBtn(UI.crowd === 'all' || UI.crowd === 'reported' ? '' : UI.crowd) : ''}${LIVE() && ME.id ? `<a class="btn sm" href="#me">${I.band}Your wristband wall</a>` : ''}</div></div>
 ${up.length || rp.length ? `<div class="scroll chips" role="group" aria-label="Filter by show"><button class="chip${UI.crowd === 'all' ? ' on' : ''}" data-act="crowd" data-v="all">Everything</button>${up.map(e => `<button class="chip${UI.crowd === e.id ? ' on' : ''}" data-act="crowd" data-v="${esc(e.id)}">${esc(e.artist)}</button>`).join('')}${rp.length ? `<button class="chip s-low${UI.crowd === 'reported' ? ' on' : ''}" data-act="crowd" data-v="reported">Reported · ${rp.length}</button>` : ''}</div>` : ''}
 <div class="crowdgrid"><div class="notes wallbrick">${UI.crowd === 'reported' ? '' : composer(UI.crowd === 'all' ? '' : UI.crowd)}${posts.map(postHTML).join('') || '<p class="paper empty">Nothing on the wall here yet. Start it off.</p>'}</div><aside class="side2">${LIVE() ? crewsCard() : ''}${listCard()}${liveCard()}${rulesCard()}${billCard()}${igCard()}</aside></div>${footer()}` }

/* ---------- community: badges, levels, crews, drops, goals ---------- */
const TAGS = { '': 'Just talking', 'ride-offer': 'Offering a ride', 'ride-need': 'Need a ride', meetup: 'Meetup or pregame', photos: 'Photos from the night', lost: 'Lost and found' };
const LEVELS = [['Day One', 10], ['Regular', 3], ['Rookie', 1]];
const LV = {}; let PHOTO = null;
const levelOf = n => LEVELS.find(([, m]) => n >= m) || null;
const nextLevel = n => [...LEVELS].reverse().find(([, m]) => n < m) || null;
const VER = () => (row('settings', 'crowd') || {}).verified || {};
const lvlBadge = id => { const l = levelOf(LV[id] || 0); return l ? `<span class="lvl lv-${l[0].replace(/\W/g, '').toLowerCase()}">${esc(l[0])}</span>` : '' };
const nameTag = id => { const v = VER()[id]; return `${esc(nameOf(id))}${v ? `<span class="vb" title="Verified ${esc(v)}">${I.check}${esc(v)}</span>` : ''}${lvlBadge(id)}` };
const wallPosts = () => S.posts.filter(p => p.kind !== 'crew');
const reportsFor = id => S.reports.filter(r => r.postId === id);
const okPhoto = u => okUrl(u) || (DEMO && /^blob:/.test(String(u || '')));
const crews = () => S.posts.filter(p => p.kind === 'crew');
const crewIds = cid => [...new Set(S.likes.filter(l => l.postId === 'crew:' + cid).map(l => l.by).filter(Boolean))];
const inCrew = cid => !!ME.id && S.likes.some(l => l.id === 'crew:' + cid + '~' + ME.id);
const crewsGoing = e => { const g = new Set(goers(e.id).map(l => l.by)); return crews().map(c => [c, crewIds(c.id).filter(u => g.has(u)).length]).filter(([, n]) => n).sort((a, b) => b[1] - a[1]) };
function dropHTML(p) {
  if (!p.drop) return ''; const d = row('drops', p.id);
  if (ME.id && d) return `<div class="drop"><span class="sm">Members-only drop</span><b class="dcode">${esc(d.code)}</b><div class="row wrap"><button class="btn sm" data-act="copyCode" data-id="${esc(p.id)}">${I.link}Copy code</button>${okUrl(d.link) ? `<a class="btn sm pri" href="${esc(d.link)}" target="_blank" rel="noopener">Use it</a>` : ''}</div></div>`;
  if (ME.id) return `<div class="drop"><span class="sm">Members-only drop</span><p class="sm">This drop has ended.</p></div>`;
  if (LIVE()) return `<div class="drop locked"><span class="sm">Members-only drop</span><p>Crowd members get this first. Sign in to unlock it.</p><button class="btn sm pri" data-act="signin">Sign in to unlock</button></div>`;
  return `<div class="drop locked"><span class="sm">Members-only drop</span><p>Crowd members get this first. Fan accounts open soon.</p></div>` }
const goalHTML = e => { const n = num(e.goalN); if (!LIVE() || !n || days(e.date) < 0) return ''; const c = goers(e.id).length, hit = c >= n;
  return `<div class="goal"><div class="hrow"><b>${hit ? 'Goal hit' : 'Crowd goal'}</b><span class="num sm">${c} of ${n} going</span></div><span class="bar"><i style="width:${Math.min(100, c / n * 100).toFixed(1)}%"></i></span>${e.goalText ? `<p class="sm">${hit ? 'We hit it: ' : `At ${n} going: `}${esc(e.goalText)}</p>` : ''}</div>` };
const rulesCard = () => `<div class="card pad rules"><h3>House rules</h3><ul><li>Be good to each other.</li><li>Look out for your people: water, ear protection, a safe ride home.</li><li>No ticket resales here. Buy from the official link so you don't get scammed.</li><li>See something off? Report it and we'll handle it.</li></ul></div>`;
function crewsCard() {
  const top = crews().map(c => [c, crewIds(c.id).length]).sort((a, b) => b[1] - a[1]).slice(0, 5);
  return `<div class="card pad"><h3>Crews</h3><p class="sm mut">Roll with your people. Your crew shows up on every show you're going to.</p>${top.length ? `<div class="crewlist">${top.map(([c, n]) => `<a class="mini" href="#crew-${esc(c.id)}"><span class="cav">${esc(initials(c.name))}</span><span><b>${esc(c.name)}</b><span class="sm mut">${n} member${n === 1 ? '' : 's'}</span></span></a>`).join('')}</div>` : ''}${ME.id ? crewForm() : `<button class="btn wide" data-act="signin">Sign in to start a crew</button>`}</div>` }
const crewForm = () => `<form class="row" data-form="crew"><input id="crew-name" name="name" maxlength="40" required placeholder="Crew name" aria-label="Crew name"><button class="btn sm pri">Start</button></form>`;
const syncKey = () => 'mtx-synced-' + ME.id;
function syncGoing() {
  if (!LIVE() || !ME.id) return; let done = []; try { done = JSON.parse(localStorage.getItem(syncKey()) || '[]') } catch (e) { }
  S.orders.filter(o => o.buyer === ME.id && ACTIVE.includes(o.status)).forEach(o => { const e = E(o.eventId); if (!e || days(e.date) < 0 || done.includes(e.id)) return; done.push(e.id);
    if (!amGoing(e.id)) put('likes', { id: 'go:' + e.id + '~' + ME.id, postId: 'go:' + e.id, by: ME.id, ts: new Date().toISOString() }) });
  try { localStorage.setItem(syncKey(), JSON.stringify(done.slice(-200))) } catch (e) { } }
async function loadLevels() { if (!sb) return; try { const { data, error } = await sb.rpc('crowd_levels'); if (error) return; Object.keys(LV).forEach(k => delete LV[k]); (data || []).forEach(r => LV[r.user_id] = +r.shows || 0); schedule() } catch (e) { } }
async function shrink(file) {
  const url = URL.createObjectURL(file);
  try { const im = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url });
    const k = Math.min(1, 1600 / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas'); c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k);
    c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); return await new Promise(r => c.toBlob(r, 'image/jpeg', .82)) } finally { URL.revokeObjectURL(url) } }

/* ---------- the wall: fans tag it, Manifest wheatpastes it ---------- */
const CANS = { white: ['#f4f1ec', 'Chrome'], blue: ['#93a6ff', 'Bluebonnet'], pink: ['#ff5caa', 'Pink'], gold: ['#ffd24a', 'Gold'], orange: ['#ff8a3d', 'Orange'], mint: ['#5ff2c2', 'Mint'], sky: ['#4fd8ff', 'Sky'] };
let FRESH = null;
const canOf = p => CANS[p.color] ? p.color : Object.keys(CANS)[hash(String(p.by || p.id)) % 7];
const myCan = () => { if (CANS[UI.can]) return UI.can; try { const v = localStorage.getItem('mtx-can'); if (CANS[v]) return UI.can = v } catch (e) { } return canOf({ by: ME.id || 'you' }) };
const badges = id => { const v = VER()[id]; return `${v ? `<span class="vb" title="Verified ${esc(v)}">${I.check}${esc(v)}</span>` : ''}${lvlBadge(id)}` };
const dripSVG = seed => { const h = hash(String(seed)), n = 2 + h % 2; let d = ''; for (let i = 0; i < n; i++) { const xx = 14 + ((h >> (i * 5)) % 70), l = 9 + ((h >> (i * 3 + 2)) % 18); d += `<path d="M${xx} 0V${l}"/>` } return `<svg class="drips" viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true">${d}</svg>` };
const isPoster = p => !!(p.brand || p.drop || (Array.isArray(p.poll) && p.poll.length > 1));
function tagHTML(p) {
  const ev = p.eventId && E(p.eventId), likes = S.likes.filter(l => l.postId === p.id), mine = !!ME.id && likes.some(l => l.by === ME.id);
  const cs = S.comments.filter(c => c.postId === p.id).sort((a, b) => String(a.ts).localeCompare(String(b.ts)));
  const rep = ME.admin ? reportsFor(p.id).length : 0, iRep = !!ME.id && S.reports.some(r => r.id === p.id + '~' + ME.id), own = p.by && p.by === ME.id;
  const col = CANS[canOf(p)][0], r = ((hash(p.id) % 50) / 10 - 2.5).toFixed(1);
  return `<article class="tagpost${p.id === FRESH ? ' fresh' : ''}" style="--c:${col};--r:${r}deg"><header><span class="tagname">${esc(nameOf(p.by))}${dripSVG(p.id)}</span><span class="tagmeta">${badges(p.by)}<span class="sm">${esc(ago(p.ts))}</span></span>${ME.admin || own ? `<button class="ib" data-act="delPost" data-id="${esc(p.id)}" aria-label="Delete post">${I.x}</button>` : ''}</header>
 ${rep ? `<div class="row wrap"><span class="chip s-low">Reported ${rep}×</span><button class="btn sm" data-act="clearReports" data-id="${esc(p.id)}">Clear reports</button></div>` : ''}
 ${p.tag && TAGS[p.tag] ? `<span class="ptag">${esc(TAGS[p.tag])}</span>` : ''}${p.text ? `<p class="tagmsg">${esc(p.text)}</p>` : ''}${okPhoto(p.photo) ? `<button class="print" data-act="photo" data-id="${esc(p.id)}" aria-label="Open photo"><img src="${esc(p.photo)}" alt="Photo from ${esc(nameOf(p.by))}" loading="lazy" decoding="async"></button>` : ''}${ev && (isPublic(ev) || ME.team) ? evMini(ev) : ''}
 <div class="acts">${LIVE() ? `<button class="ib${mine ? ' on' : ''}" data-act="like" data-id="${esc(p.id)}" aria-pressed="${mine}" aria-label="Fire">${I.flame}<span>${likes.length || ''}</span></button><button class="ib" data-act="cmts" data-id="${esc(p.id)}" aria-expanded="${!!UI.open[p.id]}" aria-label="Comments">${I.chat}<span>${cs.length || ''}</span></button>` : ''}${ev ? `<button class="ib" data-act="share" data-id="${esc(ev.id)}">${I.share}<span>Share</span></button>` : ''}<span class="grow"></span>${ME.admin && p.by ? `<button class="ib" data-act="verify" data-id="${esc(p.by)}" aria-label="Give a badge">${I.badge}</button>` : ''}${LIVE() && ME.id && !own ? `<button class="ib" data-act="report" data-id="${esc(p.id)}" aria-label="${iRep ? 'Reported' : 'Report post'}"${iRep ? ' disabled' : ''}>${I.flag}</button>` : ''}</div>
 ${LIVE() && UI.open[p.id] ? `<div class="cmts">${cs.map(cmtHTML).join('') || '<p class="sm mut">No replies yet.</p>'}${ME.id ? cmtForm(p.id) : `<button class="btn sm" data-act="signin">Sign in to reply</button>`}</div>` : ''}
 </article>` }
const recapBtn = scope => `<button class="btn sm" data-act="recap" data-id="${esc(scope || '')}">${I.spray}Make a mural</button>`;

/* ---------- wall recap: spray the wall into a mural for Instagram ---------- */
const rr = (x, a, b, w, h, r) => { x.beginPath(); if (x.roundRect) x.roundRect(a, b, w, h, r); else x.rect(a, b, w, h) };
const wrapLines = (x, t, maxW, max) => { const words = String(t || '').replace(/\s+/g, ' ').trim().split(' '), out = []; let ln = '';
  for (const w of words) { const tr = ln ? ln + ' ' + w : w; if (x.measureText(tr).width <= maxW) ln = tr; else { if (ln) out.push(ln); ln = w; if (out.length === max) break } }
  if (out.length < max && ln) out.push(ln); if (out.length === max && words.join(' ').length > out.join(' ').length + 1) { let l = out[max - 1]; while (l && x.measureText(l + '…').width > maxW) l = l.slice(0, -1); out[max - 1] = l + '…' } return out.slice(0, max) };
function piece(x, t, cx, by, maxW, rnd) {
  t = String(t || 'THE CROWD').toUpperCase(); let s = 200;
  do { x.font = `${s}px "Sedgwick Ave Display", "Permanent Marker", Impact, sans-serif`; s -= 6 } while (x.measureText(t).width > maxW && s > 60);
  s += 6; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.lineJoin = 'round'; x.lineCap = 'round';
  const w = x.measureText(t).width;
  for (let i = 16; i > 0; i--) { x.fillStyle = i > 12 ? '#0a0204' : `rgb(${34 + i * 4},${10 + i},${48 + i * 5})`; x.fillText(t, cx + i, by + i) }
  x.strokeStyle = '#f4f1ec'; x.lineWidth = 34; x.strokeText(t, cx, by);
  x.strokeStyle = '#0a0204'; x.lineWidth = 18; x.strokeText(t, cx, by);
  const fg = x.createLinearGradient(0, by - s * .75, 0, by + 6); fg.addColorStop(0, '#ffd24a'); fg.addColorStop(.5, '#ff8a3d'); fg.addColorStop(1, '#ff5caa');
  x.save(); x.shadowColor = 'rgba(255,120,80,.6)'; x.shadowBlur = 28; x.fillStyle = fg; x.fillText(t, cx, by); x.restore();
  x.save(); x.globalAlpha = .55; x.strokeStyle = '#fff'; x.lineWidth = 3; x.strokeText(t, cx - 3, by - 4); x.restore();
  let made = 0;
  for (let k = 0; k < 60 && made < 7; k++) { const dx = cx - w / 2 + 16 + rnd() * (w - 32), px = x.getImageData(Math.round(dx), Math.round(by - 10), 1, 1).data; if (!(px[0] > 220 && px[2] > 60 && px[1] < 200)) continue; made++;
    const len = 20 + rnd() * 44, lw = 7 + rnd() * 6; x.strokeStyle = '#ff5caa'; x.fillStyle = '#ff5caa'; x.lineWidth = lw; x.beginPath(); x.moveTo(dx, by - 10); x.lineTo(dx, by + len); x.stroke(); x.beginPath(); x.arc(dx, by + len, lw * .72, 0, 7); x.fill() }
  return by + 24 }
function sprayTag(x, p, cx, cy, maxW, rnd) {
  const col = CANS[canOf(p)][0], name = nameOf(p.by); x.save(); x.translate(cx, cy); x.rotate((rnd() - .5) * .12); x.textAlign = 'center'; x.textBaseline = 'alphabetic';
  let s = 70; do { x.font = `${s}px "Sedgwick Ave Display", "Permanent Marker", sans-serif`; s -= 3 } while (x.measureText(name).width > maxW && s > 28); s += 3;
  const w = x.measureText(name).width;
  x.save(); x.shadowColor = col; x.shadowBlur = 24; x.fillStyle = col; x.fillText(name, 0, 0); x.restore(); x.fillStyle = col; x.fillText(name, 0, 0);
  x.globalAlpha = .55; for (let i = 0; i < 70; i++) { x.beginPath(); x.arc((rnd() - .5) * w * 1.25, -s * .35 + (rnd() - .5) * s * 1.1, rnd() * 2.3, 0, 7); x.fill() } x.globalAlpha = 1;
  x.strokeStyle = col; x.lineCap = 'round'; for (let i = 0; i < 2 + Math.floor(rnd() * 2); i++) { const dx = (rnd() - .5) * w * .8, len = 10 + rnd() * 30; x.lineWidth = 3 + rnd() * 2; x.beginPath(); x.moveTo(dx, -4); x.lineTo(dx, len); x.stroke() }
  const likes = S.likes.filter(l => l.postId === p.id).length;
  x.font = '31px "Permanent Marker", "Comic Sans MS", sans-serif'; x.fillStyle = '#f4f1ec'; x.shadowColor = 'rgba(0,0,0,.85)'; x.shadowBlur = 8;
  const lines = wrapLines(x, p.text || (p.photo ? 'posted a photo from the night' : ''), maxW, 3); lines.forEach((ln, i) => x.fillText(ln, 0, 54 + i * 40));
  if (likes) { x.font = '700 24px Archivo, sans-serif'; x.fillStyle = '#ffd24a'; x.fillText(`${likes} fire`, 0, 54 + lines.length * 40 + 4) }
  x.restore() }
function pasteUp(x, p, cx, cy, maxW, rnd) {
  x.save(); x.translate(cx, cy); x.rotate((rnd() - .5) * .07); x.font = '600 27px Archivo, sans-serif'; const lines = wrapLines(x, p.text, maxW - 56, 4), h = 84 + lines.length * 36, w = maxW;
  const f = 30; x.shadowColor = 'rgba(0,0,0,.6)'; x.shadowBlur = 24; x.shadowOffsetY = 10; x.fillStyle = '#efe6d5'; cutPath(x, -w / 2, -40, w, h, f); x.fill(); x.shadowColor = 'transparent';
  x.save(); cutPath(x, -w / 2, -40, w, h, f); x.clip(); sheen(x, -w / 2, -40, w, h, .4); x.restore(); peel(x, -w / 2, -40, w, h, f, '#fbf6ec', '#d6ccba');
  x.textAlign = 'left'; x.fillStyle = '#1d1112'; x.font = '900 34px "Big Shoulders Display", Impact, sans-serif'; x.fillText('MANIFEST TEXAS', -w / 2 + 28, 6);
  x.font = '600 27px Archivo, sans-serif'; lines.forEach((ln, i) => x.fillText(ln, -w / 2 + 28, 48 + i * 36)); x.restore() }
async function mural(posts, o) {
  const W = 1080, story = o.fmt === 'story', H = story ? 1920 : 1350;
  try { await Promise.all(['70px "Sedgwick Ave Display"', '31px "Permanent Marker"', '900 34px "Big Shoulders Display"', '600 27px Archivo', '700 24px Archivo'].map(f => document.fonts.load(f))) } catch (e) { }
  const logo = await new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = ASSET + 'img/logo-manifest-texas-sm.png' });
  const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d', { willReadFrequently: true });
  let seed = (hash(posts.map(p => p.id).join('|') + o.title) % 2147483646) + 1; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  x.fillStyle = '#16060a'; x.fillRect(0, 0, W, H);
  const bw = 132, bh = 60, m = 7;
  for (let row = 0, y = 0; y < H; row++, y += bh) for (let bx = row % 2 ? -bw / 2 : 0; bx < W; bx += bw) {
    x.fillStyle = `hsl(${350 + rnd() * 12} ${50 + rnd() * 14}% ${16 + rnd() * 9}%)`; rr(x, bx + m / 2, y + m / 2, bw - m, bh - m, 4); x.fill();
    const g = x.createLinearGradient(0, y, 0, y + bh); g.addColorStop(0, 'rgba(255,255,255,.07)'); g.addColorStop(1, 'rgba(0,0,0,.2)'); x.fillStyle = g; x.fill() }
  for (let i = 0; i < 3200; i++) { x.fillStyle = rnd() < .55 ? `rgba(0,0,0,${rnd() * .09})` : `rgba(255,228,215,${rnd() * .05})`; x.fillRect(rnd() * W, rnd() * H, 1 + rnd() * 2.6, 1 + rnd() * 2.6) }
  let g = x.createRadialGradient(W / 2, -60, 30, W / 2, -60, H * .8); g.addColorStop(0, 'rgba(255,196,150,.32)'); g.addColorStop(1, 'rgba(255,196,150,0)'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  g = x.createRadialGradient(W / 2, H * .52, H * .3, W / 2, H * .52, H * .78); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.58)'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  let y = story ? 120 : 54;
  if (logo) { const h = story ? 110 : 88, w = logo.width * h / logo.height; x.save(); x.shadowColor = 'rgba(0,0,0,.75)'; x.shadowBlur = 18; x.shadowOffsetY = 6; x.drawImage(logo, W / 2 - w / 2, y, w, h); x.restore(); y += h }
  y = piece(x, o.title, W / 2, y + (story ? 210 : 180), W - 110, rnd);
  if (o.sub) { x.font = '34px "Permanent Marker", sans-serif'; x.textAlign = 'center'; x.fillStyle = '#f4f1ec'; x.shadowColor = 'rgba(0,0,0,.85)'; x.shadowBlur = 8; x.fillText(o.sub, W / 2, y + 74, W - 120); x.shadowColor = 'transparent'; y += 92 }
  const list = posts.slice(0, story ? 10 : 6), cols = 2, top0 = y + 40, bottom = H - (story ? 230 : 150), rows = Math.max(1, Math.ceil(list.length / cols)), slotH = Math.min((bottom - top0) / rows, story ? 300 : 270), slotW = (W - 90) / cols, top = top0 + ((bottom - top0) - rows * slotH) / 2 + 56;
  list.forEach((p, i) => { const last = list.length % 2 && i === list.length - 1, cx = last ? W / 2 : 45 + (i % cols) * slotW + slotW / 2 + (rnd() - .5) * 26, cy = top + Math.floor(i / cols) * slotH + (rnd() - .5) * 12;
    (isPoster(p) ? pasteUp : sprayTag)(x, p, cx, cy, slotW - 50, rnd) });
  x.textAlign = 'center'; x.font = '900 46px "Big Shoulders Display", Impact, sans-serif'; x.fillStyle = '#f4f1ec'; x.shadowColor = 'rgba(244,241,236,.5)'; x.shadowBlur = 10;
  x.fillText('MANIFESTTEXAS.COM', W / 2, H - (story ? 140 : 74)); x.shadowBlur = 0; x.font = '28px "Permanent Marker", sans-serif'; x.fillStyle = '#93a6ff'; x.fillText('tag the wall · @manifesttexas', W / 2, H - (story ? 94 : 34));
  return c }

/* ---------- your crowd profile: wristband wall ---------- */
const bandHTML = (e, i) => `<a class="band" href="#show-${esc(e.id)}" style="--h:${num(e.hue) || hash(e.id) % 360};--r:${[-1.6, .9, -.4, 1.4, -1.1][i % 5]}deg"><b>${esc(e.artist)}</b><small>${esc(fd(e.date))} · ${esc(cityOf(e) || V(e.venue).name)}</small></a>`;
function vMe() {
  if (!LIVE()) return `<h1>Your crowd profile</h1><div class="card empty"><p>Fan accounts open soon. You'll collect a wristband for every Manifest show you hit.</p></div>${footer()}`;
  if (!ME.id) return `<h1>Your crowd profile</h1><div class="card empty"><p>Sign in to see your wristband wall, your crews and the shows you're going to.</p><p style="margin-top:12px"><button class="btn pri" data-act="signin">Sign in</button></p></div>${footer()}`;
  const bands = [...new Set(S.orders.filter(o => o.buyer === ME.id && ACTIVE.includes(o.status) && num(o.checked) > 0).map(o => o.eventId))].map(E).filter(Boolean).sort(byDate).reverse();
  const n = Math.max(LV[ME.id] || 0, bands.length), lv = levelOf(n), nx = nextLevel(n);
  const going = upcoming().filter(e => isPublic(e) && amGoing(e.id)), mine = crews().filter(c => inCrew(c.id));
  return `<div class="mehead"><div><p class="mut">Your crowd profile</p><h1 class="chrome">${esc(ME.name || 'You')}</h1><p class="row wrap">${lv ? lvlBadge(ME.id) || `<span class="lvl">${esc(lv[0])}</span>` : '<span class="lvl">New in the crowd</span>'}${VER()[ME.id] ? `<span class="vb">${I.check}${esc(VER()[ME.id])}</span>` : ''}<span class="sm mut">${n} show${n === 1 ? '' : 's'}${nx ? ` · ${nx[1] - n} more to ${esc(nx[0])}` : ''}</span></p>${nx ? `<span class="bar lvbar"><i style="width:${Math.min(100, n / nx[1] * 100).toFixed(1)}%"></i></span>` : ''}</div><div class="row wrap"><button class="btn sm" data-act="account">Edit name</button><button class="btn sm ghost" data-act="signout">Sign out</button></div></div>
 <section class="sec"><div class="sech"><div><h2>Wristband wall</h2><p class="mut">Every show you get scanned into at the door adds a wristband.</p></div></div>${bands.length ? `<div class="bands">${bands.map(bandHTML).join('')}</div>` : '<p class="card empty">Your first wristband shows up here after your ticket or RSVP is scanned at the door.</p>'}</section>
 <section class="sec"><div class="sech"><div><h2>Going next</h2></div><a class="btn sm" href="#shows">Find a show</a></div>${going.length ? `<div class="slist">${going.map(srow).join('')}</div>` : '<p class="card empty">Tap “I’m going” on a show and it lands here. Tickets and RSVPs you get here count automatically.</p>'}</section>
 <section class="sec"><div class="sech"><div><h2>Your crews</h2><p class="mut">Start one and send the invite link to your people.</p></div></div>${mine.length ? `<div class="crewlist card pad">${mine.map(c => `<a class="mini" href="#crew-${esc(c.id)}"><span class="cav">${esc(initials(c.name))}</span><span><b>${esc(c.name)}</b><span class="sm mut">${crewIds(c.id).length} members</span></span></a>`).join('')}</div>` : ''}<div class="card pad" style="margin-top:12px">${crewForm()}</div></section>
 <section class="sec"><div class="sech"><div><h2>Levels</h2><p class="mut">Levels count shows you came to, not money spent.</p></div></div><div class="lvls">${[...LEVELS].reverse().map(([l, m]) => `<div class="card pad${lv && lv[0] === l ? ' cur' : ''}"><span class="lvl lv-${l.replace(/\W/g, '').toLowerCase()}">${l}</span><p class="sm">${m === 1 ? 'Your first Manifest show' : m + ' shows'}</p></div>`).join('')}</div><p class="note" style="margin-top:10px">Perks for Regulars and Day Ones get announced in the Crowd.</p></section>${footer()}` }

/* ---------- crews ---------- */
function vCrew(id) {
  const c = row('posts', id); if (!c || c.kind !== 'crew') return `<a class="back" href="#crowd">${I.back} Crowd</a><p class="empty">That crew isn't around anymore.</p>`;
  const ids = crewIds(id), me = inCrew(id), owner = c.by === ME.id, chat = S.comments.filter(m => m.postId === id).sort((a, b) => String(a.ts).localeCompare(String(b.ts)));
  const shows = upcoming().filter(isPublic).map(e => [e, ids.filter(u => goers(e.id).some(l => l.by === u))]).filter(([, u]) => u.length);
  return `<a class="back" href="#crowd">${I.back} Crowd</a>
 <div class="mehead"><div><p class="mut">Crew</p><h1 class="chrome">${esc(c.name)}</h1><p class="sm mut">${ids.length} member${ids.length === 1 ? '' : 's'} · started by ${esc(nameOf(c.by))}</p></div><div class="row wrap">${LIVE() ? (me ? `<button class="btn sm" data-act="crewLeave" data-id="${esc(id)}">Leave crew</button>` : `<button class="btn pri" data-act="crewJoin" data-id="${esc(id)}">${I.crowd}Join this crew</button>`) : ''}<button class="btn sm" data-act="crewInvite" data-id="${esc(id)}">${I.link}Copy invite link</button>${owner || ME.admin ? `<button class="btn sm ghost" data-act="crewDel" data-id="${esc(id)}">Delete crew</button>` : ''}</div></div>
 <section class="sec"><h2>Going next</h2>${shows.length ? `<div class="slist" style="margin-top:12px">${shows.map(([e, u]) => `<a class="srow" href="#show-${esc(e.id)}"><span class="dblk"><small>${esc(pd(e.date).toLocaleDateString('en-US', { month: 'short' }))}</small><b>${pd(e.date).getDate()}</b><small>${esc(pd(e.date).toLocaleDateString('en-US', { weekday: 'short' }))}</small></span>${paste(e)}<span class="sinfo"><b>${esc(e.artist)}</b><span class="sm mut">${esc(where(e))}</span></span><span class="sact row wrap"><span class="faces">${u.slice(0, 5).map(x => `<span>${esc(initials(nameOf(x)))}</span>`).join('')}</span><span class="sm mut">${u.length} from the crew</span></span></a>`).join('')}</div>` : '<p class="card empty" style="margin-top:12px">Nobody in the crew has said they’re going to a show yet.</p>'}</section>
 <section class="sec"><h2>Members</h2><div class="card pad memlist" style="margin-top:12px">${ids.map(u => `<div>${nameTag(u)}</div>`).join('') || '<p class="mut">No members yet.</p>'}</div></section>
 <section class="sec"><h2>Crew chat</h2><p class="mut">Anyone can read it; members can post.</p><div class="paper" style="margin-top:14px"><div class="cmts" style="border:0;margin:0;padding:0">${chat.map(cmtHTML).join('') || '<p class="sm mut">No messages yet. Say what’s up.</p>'}${me ? cmtForm(id) : ''}</div></div></section>${footer()}` }

/* ---------- wheatpaste on canvas: cut corner, peeling flap, glue sheen ---------- */
const cutPath = (x, a, b, w, h, f) => { x.beginPath(); x.moveTo(a, b); x.lineTo(a + w, b); x.lineTo(a + w, b + h - f); x.lineTo(a + w - f, b + h); x.lineTo(a, b + h); x.closePath() };
const peel = (x, a, b, w, h, f, c1 = '#f4eee3', c2 = '#cfc5b3') => { x.save(); x.shadowColor = 'rgba(0,0,0,.45)'; x.shadowBlur = f * .35; x.shadowOffsetX = -f * .08; x.shadowOffsetY = -f * .08;
  const g = x.createLinearGradient(a + w - f, b + h - f, a + w - f / 2, b + h - f / 2); g.addColorStop(0, c1); g.addColorStop(1, c2); x.fillStyle = g; x.beginPath(); x.moveTo(a + w - f, b + h - f); x.lineTo(a + w, b + h - f); x.lineTo(a + w - f, b + h); x.closePath(); x.fill(); x.restore() };
const sheen = (x, a, b, w, h, k = .14) => { const g = x.createLinearGradient(a, b, a + w, b + h * .6); g.addColorStop(.28, 'rgba(255,255,255,0)'); g.addColorStop(.43, `rgba(255,255,255,${k})`); g.addColorStop(.5, `rgba(255,255,255,${k * .35})`); g.addColorStop(.63, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(a, b, w, h) };
/* ---------- story card for Instagram ---------- */
async function storyCard(e) {
  const load = u => new Promise(r => { if (!u) return r(null); const i = new Image(); if (/^https?:/.test(u)) i.crossOrigin = 'anonymous'; i.onload = () => r(i); i.onerror = () => r(null); i.src = u });
  try { await Promise.all([document.fonts.load('900 120px "Big Shoulders Display"'), document.fonts.load('700 40px Archivo')]) } catch (er) { }
  const [fl, logo] = await Promise.all([load(flyerUrl(e)), load(ASSET + 'img/logo-manifest-texas-sm.png')]);
  const draw = flyer => { const c = document.createElement('canvas'); c.width = 1080; c.height = 1920; const x = c.getContext('2d');
    x.fillStyle = '#210a0d'; x.fillRect(0, 0, 1080, 1920); const g = x.createRadialGradient(540, 0, 40, 540, 0, 1250); g.addColorStop(0, '#5a1f25'); g.addColorStop(1, 'rgba(33,10,13,0)'); x.fillStyle = g; x.fillRect(0, 0, 1080, 1920);
    if (logo) { const h = 104, w = logo.width * h / logo.height; x.drawImage(logo, 540 - w / 2, 84, w, h) }
    let y = 270;
    if (flyer) { const k = Math.min(800 / flyer.width, 960 / flyer.height), w = flyer.width * k, h = flyer.height * k; x.save(); x.translate(540, y + h / 2); x.rotate(-.025); x.shadowColor = 'rgba(0,0,0,.75)'; x.shadowBlur = 60; x.shadowOffsetY = 28; x.fillStyle = '#000'; x.fillRect(-w / 2, -h / 2, w, h); x.shadowColor = 'transparent';
      x.drawImage(flyer, -w / 2, -h / 2, w, h); sheen(x, -w / 2, -h / 2, w, h, .1); x.restore(); y += h + 60 } else y += 200;
    y = Math.min(Math.max(y + 130, 1100), 1420); x.textAlign = 'center';
    const ch = x.createLinearGradient(0, y - 160, 0, y); [[0, '#ffffff'], [.36, '#e8e3de'], [.5, '#8f8781'], [.62, '#f4f0ec'], [1, '#bdb6b0']].forEach(([o, col]) => ch.addColorStop(o, col));
    const fit = (t, size, font, maxW) => { let s = size; do { x.font = `${font} ${s}px ${font.includes('900') ? '"Big Shoulders Display", Impact, sans-serif' : 'Archivo, Arial, sans-serif'}`; s -= 4 } while (x.measureText(t).width > maxW && s > 24) };
    fit("I'M GOING", 190, '900', 980); x.fillStyle = '#0a0204'; x.fillText("I'M GOING", 540, y + 6); x.fillStyle = ch; x.fillText("I'M GOING", 540, y);
    fit(String(e.artist).toUpperCase(), 104, '900', 960); x.fillStyle = '#f2ede6'; x.fillText(String(e.artist).toUpperCase(), 540, y + 120);
    fit(`${fd(e.date, { weekday: 'short' })} · ${where(e)}`, 44, '700', 960); x.fillStyle = '#c9b3b5'; x.fillText(`${fd(e.date, { weekday: 'short' })} · ${where(e)}`, 540, y + 190);
    x.fillStyle = '#93a6ff'; x.fillRect(240, 1730, 600, 92); x.fillStyle = '#1a0709'; fit('manifesttexas.com', 46, '700', 560); x.fillText('manifesttexas.com', 540, 1792);
    return c };
  let c = draw(fl), url; try { url = c.toDataURL('image/png') } catch (er) { c = draw(null); url = c.toDataURL('image/png') }
  return { c, url } }

/* ---------- shows: the Texas route ---------- */
const CITY = { Austin: [-97.74, 30.27, 'r'], Manchaca: [-97.83, 30.14, 'b'], 'Marble Falls': [-98.27, 30.58, 'l'], Dallas: [-96.8, 32.78, 'r'], 'Fort Worth': [-97.33, 32.75, 'l'], 'San Antonio': [-98.49, 29.42, 'l'], Houston: [-95.37, 29.76, 'r'] };
const TX = [[-103.04, 36.5], [-100, 36.5], [-100, 34.56], [-99.5, 34.41], [-99, 34.21], [-98.5, 34.13], [-98, 33.98], [-97.6, 33.9], [-97.15, 33.72], [-96.6, 33.85], [-96, 33.84], [-95.5, 33.88], [-95, 33.86], [-94.48, 33.64], [-94.04, 33.55], [-94.04, 33.02], [-94.04, 31.99], [-93.85, 31.6], [-93.55, 31.1], [-93.6, 30.5], [-93.72, 30.06], [-93.84, 29.69], [-94.5, 29.52], [-94.8, 29.3], [-95.3, 28.95], [-96, 28.62], [-96.6, 28.3], [-97, 28], [-97.2, 27.6], [-97.35, 27], [-97.4, 26.4], [-97.15, 25.96], [-97.5, 25.88], [-98, 26.06], [-98.6, 26.25], [-99.1, 26.45], [-99.45, 27], [-99.5, 27.5], [-99.9, 27.8], [-100.3, 28.3], [-100.6, 28.9], [-101, 29.35], [-101.4, 29.77], [-102, 29.8], [-102.4, 29.77], [-102.7, 29.7], [-103, 29], [-103.3, 28.98], [-103.8, 29.27], [-104.3, 29.55], [-104.7, 30], [-105, 30.65], [-105.6, 31.1], [-106.2, 31.5], [-106.5, 31.78], [-106.62, 32], [-103.06, 32]];
const prj = (lo, la) => [Math.round((lo + 106.65) * 85.7), Math.round((36.6 - la) * 100)];
function txMap(pub) {
  const upC = new Set(pub.filter(e => days(e.date) >= 0).map(cityOf)), all = [...new Set(pub.map(cityOf))].filter(c => CITY[c]);
  const land = 'M' + TX.map(p => prj(p[0], p[1]).join(' ')).join('L') + 'Z';
  const dots = all.sort((a, b) => upC.has(a) - upC.has(b)).map(c => { const [x, y] = prj(CITY[c][0], CITY[c][1]), s = CITY[c][2], up = upC.has(c), n = pub.filter(e => cityOf(e) === c && days(e.date) >= 0).length;
    const tx = s === 'r' ? `x="${x + 24}" y="${y + 12}"` : s === 'l' ? `x="${x - 24}" y="${y + 12}" text-anchor="end"` : `x="${x}" y="${y + 50}" text-anchor="middle"`;
    return `<g class="cty${up ? '' : ' past'}${UI.city === c ? ' sel' : ''}"${up ? ` data-act="city" data-v="${esc(c)}" role="button" tabindex="0" aria-label="${esc(c)}: ${n} upcoming show${n === 1 ? '' : 's'}"` : ' aria-hidden="true"'}><circle cx="${x}" cy="${y}" r="${up ? 15 : 11}"/><text ${tx}>${esc(c)}</text></g>` }).join('');
  return `<div class="txmap" aria-label="Map of Texas cities with shows"><svg viewBox="0 0 1127 1070" role="img" aria-label="Texas map"><path class="land" d="${land}"/>${dots}</svg></div>` }
const srow = e => { const d = pd(e.date), n = LIVE() ? goers(e.id).length : 0;
  return `<a class="srow" href="#show-${esc(e.id)}"><span class="dblk"><small>${d ? esc(d.toLocaleDateString('en-US', { month: 'short' })) : ''}</small><b>${d ? d.getDate() : '—'}</b><small>${d ? esc(d.toLocaleDateString('en-US', { weekday: 'short' })) : ''}</small></span>${paste(e)}<span class="sinfo"><b>${esc(e.artist)}</b>${e.title ? `<span>${esc(e.title)}</span>` : ''}<span class="sm mut">${esc(where(e))}${e.doors ? ' · Doors ' + esc(ft(e.doors)) : ''}${e.genre ? ' · ' + esc(e.genre) : ''}</span></span><span class="sact row wrap"><span class="chip">${esc(cta(e))}</span>${n ? `<span class="sm mut">${n} going</span>` : ''}</span></a>` };
const pcard = e => `<a class="pcard" href="#show-${esc(e.id)}">${paste(e, false, false, 'past:' + e.id)}<span class="sm"><b>${esc(e.artist)}</b><br><span class="mut">${esc(fd(e.date))} · ${esc(cityOf(e) || V(e.venue).name)}</span>${isRecap(e) ? `<br><span class="rc">${I.play}Watch the recap</span>` : ''}</span></a>`;

/* ---------- home: past shows, recaps and thank-yous at the bottom of the home page ----------
   Each entry points at past shows by id (several ids = one tour run). kick is sprayed above the name,
   say is the name in chrome, link is where Share sends people. Add a new entry to feature another show. */
const HOME_PAST = [
  { key: 'getter', ids: ['getter'], kick: 'Recap', say: 'Getter', share: 'Getter recap from The Far Out Lounge, Austin. Manifest Texas presents.', link: '/#show-getter' },
  { key: 'token', ids: ['token-dal', 'token-atx'], kick: 'Thank You', say: 'Token', sub: 'I’m Leaving Soon Tour', share: 'Thank You Token. I’m Leaving Soon Tour, Dallas and Austin. Manifest Texas presents.', link: '/#past' },
  { key: 'dnr', ids: ['dnr'], kick: 'Thank You', say: 'Angels & Demons', sub: 'Do Not Resurrect', share: 'Thank You Angels & Demons. Do Not Resurrect at Club Dada, Dallas. Manifest Texas presents.', link: '/#show-dnr' }
];
const homePastItems = () => HOME_PAST.map(h => ({ ...h, evs: h.ids.map(E).filter(e => e && isPublic(e) && days(e.date) < 0).sort(byDate) })).filter(h => h.evs.length);
function hpCard(h) {
  const r = h.evs.find(isRecap), recap = h.kick === 'Recap';
  const media = r ? `<div class="hp-vid"><video src="${esc(r.promo)}"${okUrl(r.promoPoster) ? ` poster="${esc(r.promoPoster)}"` : ''} controls playsinline preload="none" aria-label="${esc(r.artist)} recap video, ${esc(where(r))}"></video></div>`
    : `<div class="hp-fly${h.evs.length > 1 ? ' duo' : ''}">${h.evs.map(e => `<button class="flybtn" data-act="flyer" data-id="${esc(e.id)}" aria-label="Open the ${esc(e.artist)} flyer, ${esc(cityOf(e))}">${paste(e, false, false, 'home:' + e.id)}</button>`).join('')}</div>`;
  const links = h.evs.map(e => `<a class="btn sm" href="#show-${esc(e.id)}">${esc(h.evs.length > 1 ? cityOf(e) || V(e.venue).name : 'Show page')}</a>`).join('');
  return `<article class="card hp${r ? ' hp-wide' : ''}">${media}<div class="hp-txt"><span class="hp-kick${recap ? ' blue' : ''}">${esc(h.kick)}</span><h3 class="chrome hp-say">${esc(h.say)}</h3>${h.sub ? `<span class="psub">${esc(h.sub)}</span>` : ''}<p class="sm mut">${h.evs.map(e => `${esc(where(e))} · ${esc(fd(e.date))}`).join('<br>')}</p>
 <div class="row wrap hp-acts"><button class="btn sm line" data-act="pastShare" data-id="${esc(h.key)}">${I.share}Share</button>${links}</div></div></article>` }
const homePast = () => { const items = homePastItems(); if (!items.length) return '';
  return `<section class="sec" id="homepast" aria-labelledby="hp-title"><div class="sech"><div><h2 id="hp-title">Past shows</h2><p class="mut">Thank you, Texas. Recaps and shout-outs from the last few nights.</p></div><a class="btn sm" href="#past">All past shows</a></div><div class="hpast">${items.map(hpCard).join('')}</div></section>` };
function vShows() {
  const pub = S.events.filter(isPublic), up = pub.filter(e => days(e.date) >= 0).sort(byDate), past = pub.filter(e => days(e.date) < 0).sort(byDate).reverse();
  const cities = ['All', ...new Set(up.map(cityOf).filter(Boolean))];
  if (!cities.includes(UI.city)) UI.city = 'All';
  const list = up.filter(e => UI.city === 'All' || cityOf(e) === UI.city);
  return `<div class="showshead"><div><h1>Shows</h1><p class="mut">Bass, techno, hip-hop and Latin nights across Texas. Pick a city on the map or below.</p><div class="scroll chips" role="group" aria-label="Filter by city">${cities.map(c => `<button class="chip${UI.city === c ? ' on' : ''}" data-act="city" data-v="${esc(c)}">${esc(c === 'All' ? 'All cities' : c)}</button>`).join('')}</div></div>${txMap(pub)}</div>
 ${list.length ? `<div class="slist">${list.map(srow).join('')}</div>` : '<p class="empty">Nothing on the calendar here yet.</p>'}
 ${past.length ? `<section class="sec" id="past"><div class="sech"><div><h2>Past shows</h2><p class="mut">Thank you, Texas. Recap videos are marked.</p></div></div><div class="pastgrid">${past.map(pcard).join('')}</div></section>` : ''}${footer()}` }

/* ---------- one show ---------- */
function vShow(id) {
  const e = E(id); if (!e || (!isPublic(e) && !ME.team)) return `<a class="back" href="#shows">${I.back} Shows</a><p class="empty">That show isn't listed.</p>`;
  const v = V(e.venue), st = stats(e), tiers = e.tiers || [], open = days(e.date) >= 0 && ['announced', 'on-sale'].includes(e.status), upc = days(e.date) >= 0;
  const free = tiers.length && tiers.every(t => !num(t.price));
  const ext = e.extUrl && okUrl(e.extUrl) && open ? `<a class="btn${tiers.length ? '' : ' pri'} wide" href="${esc(e.extUrl)}" target="_blank" rel="noopener">${I.ticket}${esc(extLabel(e))}</a>` : '';
  const map = v.address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(v.name + ' ' + v.address)}` : '';
  const g = goers(e.id), all = wallPosts().filter(p => p.eventId === e.id).sort((a, b) => String(b.ts).localeCompare(String(a.ts))), cg = crewsGoing(e), pics = all.filter(p => okPhoto(p.photo));
  const has = { rides: all.some(p => /^ride/.test(p.tag)), meetup: all.some(p => p.tag === 'meetup'), photos: pics.length > 0 }, tf = has[UI.thr] ? UI.thr : 'all';
  const posts = all.filter(p => tf === 'all' || (tf === 'rides' ? /^ride/.test(p.tag) : tf === 'photos' ? okPhoto(p.photo) : p.tag === tf));
  return `<div class="hrow"><a class="back" href="#shows">${I.back} Shows</a>${ME.admin ? `<button class="btn sm" data-act="editEvent" data-id="${esc(e.id)}">Edit show</button>` : ''}</div>
 <div class="show"><button class="art" data-act="flyer" data-id="${esc(e.id)}" aria-label="Open the ${esc(e.artist)} flyer">${paste(e, true, false, 'show:' + e.id)}</button><div>
 ${!isPublic(e) ? '<span class="chip s-draft">Draft. Only your team sees this page.</span>' : ''}
 ${e.sub ? `<p class="mut">${esc(e.sub)}</p>` : ''}<h1 class="chrome">${esc(e.artist)}</h1>${e.title ? `<h3 class="psub">${esc(e.title)}</h3>` : ''}
 ${upc ? countdown(e) : ''}
 <dl class="facts"><div><dt>When</dt><dd>${esc(fd(e.date, { weekday: 'long' }))}${e.doors ? '<br>Doors ' + esc(ft(e.doors)) : ''}${e.ends ? ' – ' + esc(ft(e.ends)) : ''}</dd></div><div><dt>Where</dt><dd>${esc(v.name)}${v.address ? `<br><a class="sm mut" href="${esc(map)}" target="_blank" rel="noopener">${esc(v.address)}</a>` : v.city ? `<br><span class="sm mut">${esc(v.city)}</span>` : ''}</dd></div>${e.age ? `<div><dt>Ages</dt><dd>${esc(e.age)}</dd></div>` : ''}${e.genre ? `<div><dt>Sound</dt><dd>${esc(e.genre)}</dd></div>` : ''}</dl>
 <div class="card tix">${tiers.length && open ? `${tiers.map(t => { const n = st.tier[t.name] || 0, q = num(t.qty), left = q ? Math.max(0, q - n) : null; return `<div class="tier"><div><b>${esc(t.name)}</b>${left === 0 ? ' <span class="chip s-low">Sold out</span>' : left != null && left <= 25 ? ` <span class="sm mut">${left} left</span>` : ''}</div><b class="num">${num(t.price) ? money(t.price) : 'Free'}</b></div>` }).join('')}<button class="btn pri wide" data-act="checkout" data-id="${esc(e.id)}">${free ? 'RSVP free' : 'Get tickets'}</button>${ext}` : ext || `<b>${esc(cta(e))}</b>`}${rsvpOpen(e) ? rsvpBox(e, 'show-' + e.id) : ''}${e.codeAsk && open ? `<div class="codeask"><b>${esc(e.codeAsk)}</b><a class="btn wide" href="${IG}" target="_blank" rel="noopener">${I.insta}Open @manifesttexas</a></div>` : ''}
 ${upc ? `<div class="tixacts"><a class="btn sm line" href="${esc(calUrl(e))}" target="_blank" rel="noopener">${I.calplus}Add to calendar</a><button class="btn sm line" data-act="share" data-id="${esc(e.id)}">${I.share}Share</button><button class="btn sm line" data-act="copyLink" data-id="${esc(e.id)}">${I.link}Copy link</button><button class="btn sm line" data-act="story" data-id="${esc(e.id)}">${I.insta}Story card</button></div>` : `<div class="row wrap"><button class="btn sm line grow" data-act="share" data-id="${esc(e.id)}">${I.share}Share</button></div>`}</div>
 ${goalHTML(e)}
 ${LIVE() && upc ? `<div class="going">${goingBtn(e)}${g.length ? `<span class="faces" aria-hidden="true">${g.slice(0, 5).map(l => `<span>${esc(initials(nameOf(l.by)))}</span>`).join('')}</span><span class="sm mut">${g.length} going${amGoing(e.id) ? ', including you' : ''}</span>` : '<span class="sm mut">Be the first to say you’re going.</span>'}</div>${cg.length ? `<div class="row wrap crewchips"><span class="sm mut">Crews going:</span>${cg.map(([c, n]) => `<a class="chip" href="#crew-${esc(c.id)}">${esc(c.name)} · ${n}</a>`).join('')}</div>` : ''}` : ''}
 ${isRecap(e) && !upc ? `<div class="recapvid"><h3>Recap</h3><video src="${esc(e.promo)}"${okUrl(e.promoPoster) ? ` poster="${esc(e.promoPoster)}"` : ''} controls playsinline preload="none" aria-label="${esc(e.artist)} recap video"></video></div>` : okUrl(e.promo) ? `<button class="btn wide" data-act="promo" data-id="${esc(e.id)}">${I.play}Watch the promo</button>` : ''}
 ${(e.lineup || []).length ? `<h3>Lineup</h3><ul class="lineup">${e.lineup.map(x => `<li>${STAR}${esc(x)}</li>`).join('')}</ul>` : ''}
 ${e.about ? `<p>${esc(e.about)}</p>` : ''}
 </div></div>
 ${upc || LIVE() || all.length ? `<section class="sec thread" id="talk"><div class="sech"><div><h2>${upc ? 'Talk about this show' : 'From the crowd'}</h2><p class="mut">${upc ? 'Rides, pregames, set times, who’s pulling up. Posts here also land in the Crowd.' : 'Photos and posts from the night. Tag your crew.'}</p>${e.host ? `<p class="row wrap" style="margin-top:8px"><span class="chip live">Hosted with ${esc(e.host)}</span></p>` : ''}</div>${all.length ? recapBtn(e.id) : ''}</div>
 ${!upc && pics.length ? `<div class="recap">${pics.slice(0, 12).map(p => `<button class="pphoto" data-act="photo" data-id="${esc(p.id)}" aria-label="Open photo"><img src="${esc(p.photo)}" alt="Photo from the night" loading="lazy"></button>`).join('')}</div>` : ''}
 ${Object.values(has).some(Boolean) ? `<div class="scroll chips" role="group" aria-label="Filter posts" style="margin-bottom:16px">${[['all', 'Everything'], ['rides', 'Rides'], ['meetup', 'Meetups'], ['photos', 'Photos']].filter(([k]) => k === 'all' || has[k]).map(([k, l]) => `<button class="chip${tf === k ? ' on' : ''}" data-act="thr" data-v="${k}">${l}</button>`).join('')}</div>` : ''}
 <div class="notes wallbrick">${LIVE() || upc ? composer(e.id) : ''}${posts.map(postHTML).join('')}</div></section>` : ''}${footer()}` }
const stub = o => { const e = E(o.eventId) || { artist: 'Show', id: o.eventId || 'x' }; return `<div class="stub"><div class="sl"><span class="sm mut">${esc(LABEL[o.status] || o.status)}${o.checked ? ` · ${num(o.checked)} of ${num(o.qty)} checked in` : ''}</span><h3>${esc(e.artist)}</h3><div>${esc(fd(e.date))} · ${esc(V(e.venue).name)}</div><div><b>${num(o.qty)} × ${esc(o.tier)}</b></div><div class="sm mut">${num(o.total) ? money(o.total, 1) + ' paid' : 'Free'} · ${esc(o.name)}</div></div><div class="tear"><div class="qr" data-code="${esc(o.code)}"></div><span class="code">${esc(o.code)}</span></div></div>` };
function vTickets() {
  if (!LIVE()) return `<h1>Tickets</h1><div class="card empty"><p>Each show page has the ticket link.</p><p style="margin-top:12px"><a class="btn pri" href="#shows">See shows</a></p></div>${footer()}`;
  if (!ME.id) return `<h1>My tickets</h1><div class="card empty"><p>Sign in to see your tickets.</p><p style="margin-top:12px"><button class="btn pri" data-act="signin">Sign in</button></p></div>${footer()}`;
  const mine = S.orders.filter(o => o.buyer === ME.id && ACTIVE.includes(o.status)).sort((a, b) => String(b.ts).localeCompare(String(a.ts)));
  const proc = S.orders.filter(o => o.buyer === ME.id && o.status === 'pending' && Date.now() - new Date(o.ts) < 35 * 60 * 1000).length;
  return `<h1>My tickets</h1>${proc ? '<p class="mut">A payment is still processing. Your tickets appear here when it clears.</p>' : ''}${mine.length ? `<p class="mut">Show the code at the door. Staff scan it or type it in, and the show lands on your <a href="#me">wristband wall</a>.</p><div class="stubs">${mine.map(stub).join('')}</div>` : `<div class="card empty"><p>No tickets yet. Free RSVPs and tickets bought here show up on this page.</p><p style="margin-top:12px"><a class="btn pri" href="#shows">Find a show</a></p></div>`}${footer()}` }
// the More tab: every way in, one tap each, then who we are
const MORE = () => [['/mix', I.mic, 'Mix competition', 'DJs: stream a set or send a mix'], [LIVE_SITE, I.live, 'Watch live', 'Virtual tickets for our shows', 1],
  ['/artists', I.mic, 'For artists', 'Stream your shows, sell tickets'], ['/creators', I.camera, 'For creators', 'Film the show, host listening parties'],
  [LIVE_SITE + '/vr', I.play, 'VR venue', 'Walk in with the crowd', 1], [LIVE_SITE + '/book', I.cal, 'Book a stream', 'Venues and promoters', 1],
  [LIVE_SITE + '/app', I.ticket, 'Get the app', 'Manifest Live on your phone', 1], [IG, I.insta, 'Instagram', '@manifesttexas', 1]];
const moreGrid = () => `<nav class="moregrid" aria-label="More from Manifest Texas">${MORE().map(([h, i, t, s, x]) => `<a href="${h}"${x ? ' ' + NEWTAB : ''}>${i}<b>${t}</b><span>${s}</span></a>`).join('')}</nav>`;
function vAbout() {
  return `<div class="about">${moreGrid()}<p class="mut" style="margin-top:28px">About Manifest Texas</p><h1 class="lede chrome">Where sound, culture, and energy collide.</h1>
 <p>We book and promote live shows across Austin, Dallas, San Antonio, and Houston: bass, techno, hip-hop and Latin nights built with the artists, agencies, and venues behind them. Manifest Texas is led by a promoter and talent buyer with 25 years of Texas shows behind him.</p>
 <div class="roster" style="margin-top:20px"><div class="card pad"><h3>Bookings</h3><p>Touring and Texas artists. Send offers, holds, and routing.</p></div><div class="card pad"><h3>Venues and promoters</h3><p>We co-promote with venues and independent promoters across the state, including Colt Classic, EDM Prosperity Network, VIDAL and NiteLyfe Promotions.</p></div><div class="card pad"><h3>Production</h3><p>We work with sound teams we trust, including HSD Sound Systems and Subculture Audio, and can connect you with them.</p></div></div>
 <h2 id="agency" class="sec">The Standard Agent</h2><p>Our boutique booking agency: a small, hand-picked roster we book across Texas and the US.</p>
 <div class="roster" style="margin-top:12px"><div class="card pad"><p class="sm mut">Dubstep · Toronto</p><h3>TRYPT</h3><ul><li>New EP DUPPY out on Circus Records, the label founded by Flux Pavilion and Doctor P</li><li>Early co-sign from Skrillex, who backed his remix of “All I Ask of You”</li><li>Has shared bills with Nero, Zeds Dead, and Adventure Club</li></ul><div class="row wrap"><a class="btn sm pri" href="mailto:${MAIL}?subject=Booking%20TRYPT">Book TRYPT</a><a class="btn sm" href="https://edm.com/music-releases/trypt-duppy-ep-circus-records/" target="_blank" rel="noopener">EDM.com feature</a></div></div>
 <div class="card pad"><p class="sm mut">Rap · Hip-hop and trap</p><h3>4Scythe</h3><ul><li>Three-volume Genesis of a Black Rose series, 2022 to 2025</li><li>Three more projects in 2025: The Divine Comedy, Inferno, Perception, and All I’ve Ever Known Is Detriment</li><li>New single “WAY TOO HIGH” out in 2026</li></ul><div class="row wrap"><a class="btn sm pri" href="mailto:${MAIL}?subject=Booking%204Scythe">Book 4Scythe</a><a class="btn sm" href="https://soundcloud.com/scythe_music" target="_blank" rel="noopener">SoundCloud</a></div></div></div>
 <h2 id="stream" class="sec">Manifest Texas Live</h2><p>Our streaming site at <a href="${LIVE_SITE}" ${NEWTAB}>manifesttexaslive.com</a>. Fans watch our shows live with virtual tickets, chat and shoutouts from the stage. DJs get their own channel to stream sets from home, sell tickets and take tips.</p><div class="row wrap"><a class="btn sm pri" href="${LIVE_SITE}/studio?apply=1" ${NEWTAB}>Apply to stream</a><a class="btn sm" href="${LIVE_SITE}/guide" ${NEWTAB}>Streaming guide</a><a class="btn sm" href="${LIVE_SITE}" ${NEWTAB}>Watch live</a></div>
 <h2 id="contact" class="sec">Contact</h2><p>Book a show, pitch an artist, or partner with us: <a href="mailto:${MAIL}?subject=Manifest%20Texas%20inquiry">${MAIL}</a>. Offers, holds, venue partnerships, sponsors, and production.</p><p>Show announcements land on Instagram first: <a href="${IG}" target="_blank" rel="noopener">@manifesttexas</a></p>${footer()}</div>` }
/* ---------- HQ ---------- */
const TABS = [['overview', 'Overview'], ['events', 'Shows & tickets'], ['door', 'Door'], ['staff', 'Staffing'], ['inventory', 'Inventory'], ['contracts', 'Contracts'], ['payments', 'Payments'], ['finance', 'Finance'], ['venues', 'Venues'], ['settings', 'Settings']];
const evName = id => { const e = E(id); return e ? e.artist : '—' };
const HQ = {
overview() {
  const up = upcoming(), next = up[0], all = S.events.map(e => [e, stats(e)]);
  const gross = all.reduce((a, [, s]) => a + s.face + s.fees, 0), issued = all.filter(([e]) => days(e.date) >= 0).reduce((a, [, s]) => a + s.issued, 0);
  const owed = S.ledger.filter(l => l.kind !== 'income' && l.status !== 'paid').reduce((a, l) => a + num(l.amount), 0) + S.shifts.filter(s => !s.paid).reduce((a, s) => a + shiftCost(s), 0);
  const soon = up.filter(e => days(e.date) <= 30).length, low = S.inventory.filter(i => num(i.onHand) < num(i.par)), al = [];
  if (low.length) al.push([`${low.length} item${low.length > 1 ? 's' : ''} below par`, '#hq-inventory']);
  up.filter(e => days(e.date) <= 30).forEach(e => { const n = S.contracts.filter(c => c.eventId === e.id && c.status !== 'signed').length; if (n) al.push([`${e.artist}: ${n} contract${n > 1 ? 's' : ''} not signed`, '#hq-contracts']) });
  up.filter(e => days(e.date) <= 14).forEach(e => { const n = S.shifts.filter(s => s.eventId === e.id && !s.confirmed).length; if (n) al.push([`${e.artist}: ${n} shift${n > 1 ? 's' : ''} not confirmed`, '#hq-staff']) });
  S.ledger.filter(l => l.kind !== 'income' && l.status !== 'paid' && l.due && days(l.due) <= 14).forEach(l => al.push([`${money(l.amount)} to ${l.party || 'payee'} due ${fd(l.due)}`, '#hq-payments']));
  const rpt = new Set(S.reports.map(r => r.postId)).size; if (ME.admin && rpt) al.unshift([`${rpt} post${rpt > 1 ? 's' : ''} reported in the Crowd`, '#crowd-reported']);
  let ready = '';
  if (next) { const s = stats(next), cf = s.shifts.filter(x => x.confirmed).length, cs = S.contracts.filter(c => c.eventId === next.id), sg = cs.filter(c => c.status === 'signed').length;
    const it = [['Tickets & RSVPs', `${s.issued}${s.cap ? ' of ' + s.cap : ''}`, s.cap ? s.issued / s.cap : null], ['Staff confirmed', `${cf} of ${s.shifts.length}`, s.shifts.length ? cf / s.shifts.length : 0], ['Contracts signed', `${sg} of ${cs.length}`, cs.length ? sg / cs.length : 0], ['Projected net', money(s.net), null]];
    ready = `<div class="card pad"><h3>Show readiness</h3><div class="rgrid">${it.map(([l, v, p]) => `<div><span class="sm mut">${l}</span><b>${esc(v)}</b>${p != null ? `<span class="bar"><i style="width:${(Math.min(1, p) * 100).toFixed(0)}%"></i></span>` : ''}</div>`).join('')}</div>${next.ext && !(next.tiers || []).length ? `<p class="note">Tickets for this show sell on ${esc(next.ext)}, so they aren't counted here.</p>` : ''}</div>` }
  const dn = next ? days(next.date) : 0;
  return `<h1>${next ? `Next up: ${esc(next.artist)}, ${esc(fd(next.date))}` : 'No shows on the calendar'}</h1>${next ? `<p class="mut">${esc(V(next.venue).name)} · ${dn === 0 ? 'tonight' : dn === 1 ? 'tomorrow' : 'in ' + dn + ' days'}</p>` : ''}
 <div class="kpis">${kpi('Ticket sales', money(gross), 'face value plus fees')}${kpi('Tickets & RSVPs', issued, 'for upcoming shows')}${kpi('Owed out', money(owed), 'open bills and staff pay')}${kpi('Shows in 30 days', soon)}</div>${ready}
 <div class="card pad hqlive"><h3>Manifest Texas Live</h3><p class="sm mut">Live streams, the booking calendar with soundchecks and set times, DJ invites, creator cams and venue stream bookings all run in the Manifest Texas Live control room, on the web or in the app.</p><div class="row wrap"><a class="btn pri" href="${LIVE_SITE}/admin" ${NEWTAB}>Control room</a><a class="btn" href="${LIVE_SITE}/admin#cal" ${NEWTAB}>Booking calendar</a><a class="btn" href="${LIVE_SITE}/admin#bookings" ${NEWTAB}>Venue stream bookings</a><a class="btn" href="${LIVE_SITE}/admin#djs" ${NEWTAB}>DJs &amp; invites</a><a class="btn" href="${LIVE_SITE}/app" ${NEWTAB}>Open the app</a></div></div>
 <div class="two"><div class="card pad"><h3>Needs attention</h3>${al.length ? `<ul class="alerts">${al.map(([t, h]) => `<li><a href="${h}">${esc(t)}</a></li>`).join('')}</ul>` : '<p class="mut">All clear.</p>'}</div>
 <div class="card pad"><h3>Upcoming shows</h3><div>${up.map(e => { const x = stats(e), p = x.cap ? Math.min(100, x.issued / x.cap * 100) : 0; return `<a class="urow" href="#hq-events"><span class="ud">${esc(fd(e.date, { weekday: undefined }))}</span><span class="un"><b>${esc(e.artist)}</b><span class="sm mut">${esc(V(e.venue).name)} · ${x.issued}${x.cap ? ' / ' + x.cap : ''} issued</span>${x.cap ? `<span class="bar"><i style="width:${p.toFixed(1)}%"></i></span>` : ''}</span>${chip(e.status)}</a>` }).join('') || '<p class="mut">Nothing booked.</p>'}</div></div></div>` },
events() {
  const all = [...S.events].sort(byDate), up = all.filter(e => days(e.date) >= 0), past = all.filter(e => days(e.date) < 0).reverse();
  const rowH = e => { const s = stats(e); return `<div class="card erow"><a class="thumb" href="#show-${esc(e.id)}" aria-label="Open ${esc(e.artist)} page">${pic(e)}</a><div class="ebody"><div class="row wrap"><b class="et">${esc(e.artist)}</b>${chip(e.status)}</div><div class="sm mut">${esc(fd(e.date))}${e.doors ? ' · doors ' + esc(ft(e.doors)) : ''} · ${esc(V(e.venue).name)}${e.ext && !(e.tiers || []).length ? ' · tickets on ' + esc(e.ext) : ''}</div>
 ${(e.tiers || []).map(t => { const n = s.tier[t.name] || 0, q = num(t.qty); return `<div class="trow"><span>${esc(t.name)} <span class="mut">${num(t.price) ? money(t.price) : 'Free'}</span></span><span class="num">${n}${q ? ' / ' + q : ''} issued</span>${q ? `<span class="bar"><i style="width:${Math.min(100, n / q * 100).toFixed(1)}%"></i></span>` : ''}</div>` }).join('')}
 <div class="row wrap"><button class="btn sm" data-act="editEvent" data-id="${esc(e.id)}">Edit</button>${(e.tiers || []).length ? `<button class="btn sm" data-act="comp" data-id="${esc(e.id)}">Comp tickets</button>` : ''}<button class="btn sm" data-act="guests" data-id="${esc(e.id)}">Guest list · ${s.issued}</button><button class="btn sm" data-act="crowdQR" data-id="${esc(e.id)}">${I.qr}Crowd QR</button></div></div></div>` };
  return `<div class="hrow"><h1>Shows & tickets</h1><button class="btn pri" data-act="newEvent">${I.plus}New show</button></div><p class="mut">Drafts stay off the public site until you set them to Announced or On sale. Add ticket tiers to sell or RSVP here; leave them empty and add an outside link to send fans to Posh, PartyPass or DICE.</p>
 ${up.map(rowH).join('') || '<p class="empty">No upcoming shows.</p>'}${past.length ? `<details><summary>Past shows (${past.length})</summary>${past.map(rowH).join('')}</details>` : ''}` },
door() {
  const evs = [...S.events].filter(e => days(e.date) >= -1 && e.status !== 'canceled').sort(byDate), ev = E(UI.doorEv) || evs[0];
  if (!ev) return `<h1>Door</h1><p class="empty">No upcoming shows.</p>`;
  const s = stats(ev), q = UI.door.trim().toLowerCase();
  const os = s.os.filter(o => !q || [o.name, o.email, o.code].some(v => String(v || '').toLowerCase().includes(q))).sort((a, b) => String(a.name).localeCompare(String(b.name)));
  return `<div class="hrow"><h1>Door</h1><select id="doorev" class="sel-auto" data-chg="doorEv" aria-label="Show">${evs.map(e => `<option value="${esc(e.id)}"${e.id === ev.id ? ' selected' : ''}>${esc(e.artist)} · ${esc(fd(e.date))}</option>`).join('')}</select></div>
 <div class="card pad"><div class="doorbig"><b>${s.checked}</b><span class="mut">of ${s.issued} in${s.cap ? ' · capacity ' + s.cap : ''}</span></div><span class="bar"><i style="width:${(s.issued ? s.checked / s.issued * 100 : 0).toFixed(1)}%"></i></span>
 <input id="doorq" type="search" data-inp="door" placeholder="Search name, email or ticket code" aria-label="Search guests" autocomplete="off">
 ${os.length ? `<table class="stack"><thead><tr><th>Guest</th><th>Ticket</th><th class="num">In</th><th></th></tr></thead><tbody>${os.map(o => { const left = num(o.qty) - num(o.checked); return `<tr><td><b>${esc(o.name)}</b><div class="sm mut">${esc(o.code)}</div></td><td>${esc(o.tier)} ${chip(o.status)}</td><td class="num">${num(o.checked)} / ${num(o.qty)}</td><td><div class="row wrap">${left > 0 ? `<button class="btn sm pri" data-act="doorIn" data-id="${esc(o.id)}">Check in</button>${left > 1 ? `<button class="btn sm" data-act="doorAll" data-id="${esc(o.id)}">All ${left}</button>` : ''}` : '<span class="chip s-paid">All in</span>'}${num(o.checked) ? `<button class="btn sm" data-act="doorUndo" data-id="${esc(o.id)}">Undo</button>` : ''}</div></td></tr>` }).join('')}</tbody></table>` : `<p class="empty">${q ? 'No match. Check the spelling or the code.' : ev.ext && !(ev.tiers || []).length ? `Tickets for this show are on ${esc(ev.ext)}. Use their door list.` : 'No tickets issued for this show yet.'}</p>`}</div>` },
staff() {
  const ev = E(UI.staffEv) || upcoming()[0] || S.events[0];
  const sh = ev ? S.shifts.filter(s => s.eventId === ev.id).sort((a, b) => String(a.start).localeCompare(String(b.start))) : [];
  const cost = sh.reduce((a, s) => a + shiftCost(s), 0), h = sh.reduce((a, s) => a + hrs(s.start, s.end), 0), cf = sh.filter(s => s.confirmed).length;
  const crew = S.staff.slice().sort((a, b) => String(a.name).localeCompare(String(b.name)));
  return `<div class="hrow"><h1>Staffing</h1><div class="row wrap"><button class="btn" data-act="newStaff">${I.plus}Crew member</button><button class="btn pri" data-act="newShift">${I.plus}Shift</button></div></div>
 <div class="card pad"><div class="hrow"><h3>Schedule</h3>${ev ? `<select id="staffev" class="sel-auto" data-chg="staffEv" aria-label="Show">${evOpts(ev.id)}</select>` : ''}</div>
 ${ev ? `<div class="kpis">${kpi('Shifts', sh.length, cf + ' confirmed')}${kpi('Hours', r2(h))}${kpi('Labor cost', money(cost))}</div>
 ${sh.length ? `<table class="stack"><thead><tr><th>Who</th><th>Role</th><th>Time</th><th class="num">Hours</th><th class="num">Cost</th><th></th></tr></thead><tbody>${sh.map(s => { const p = ST(s.staffId) || { name: 'Unassigned' }; return `<tr><td><b>${esc(p.name)}</b></td><td>${esc(s.role || p.role || '')}</td><td class="nw">${esc(ft(s.start))} – ${esc(ft(s.end))}</td><td class="num">${r2(hrs(s.start, s.end))}</td><td class="num">${money(shiftCost(s), 1)}</td><td><div class="row"><button class="btn sm${s.confirmed ? ' ok' : ''}" data-act="confirmShift" data-id="${esc(s.id)}" aria-pressed="${!!s.confirmed}">${s.confirmed ? 'Confirmed' : 'Confirm'}</button><button class="btn sm" data-act="editShift" data-id="${esc(s.id)}">Edit</button></div></td></tr>` }).join('')}</tbody></table>` : '<p class="mut">No shifts for this show yet.</p>'}` : '<p class="mut">Add a show first.</p>'}</div>
 <div class="card pad"><h3>Crew</h3>${crew.length ? `<table class="stack"><thead><tr><th>Name</th><th>Role</th><th class="num">Pay</th><th>Phone</th><th>TABC</th><th></th></tr></thead><tbody>${crew.map(p => `<tr><td><b>${esc(p.name)}</b></td><td>${esc(p.role || '')}</td><td class="num">${p.pay === 'flat' ? money(p.rate) + ' flat' : num(p.rate) ? money(p.rate, 1) + '/hr' : '—'}</td><td class="nw">${esc(p.phone || '')}</td><td>${p.tabc ? 'Certified' : '—'}</td><td><button class="btn sm" data-act="editStaff" data-id="${esc(p.id)}">Edit</button></td></tr>`).join('')}</tbody></table>` : '<p class="mut">No crew yet.</p>'}</div>` },
inventory() {
  const cats = ['All', 'Merch', 'Bar', 'Production', 'Hospitality'];
  const list = S.inventory.filter(i => UI.cat === 'All' || i.cat === UI.cat).sort((a, b) => String(a.cat + a.item).localeCompare(String(b.cat + b.item)));
  const low = S.inventory.filter(i => num(i.onHand) < num(i.par)), val = S.inventory.reduce((a, i) => a + num(i.onHand) * num(i.cost), 0), need = i => num(i.par) - num(i.onHand);
  return `<div class="hrow"><h1>Inventory</h1><button class="btn pri" data-act="newItem">${I.plus}Item</button></div>
 <div class="kpis">${kpi('Items', S.inventory.length)}${kpi('Below par', low.length)}${kpi('Stock value', money(val), 'at cost')}</div>
 <div class="scroll chips">${cats.map(c => `<button class="chip${UI.cat === c ? ' on' : ''}" data-act="cat" data-v="${c}">${c}</button>`).join('')}</div>
 <div class="card pad">${list.length ? `<table class="stack"><thead><tr><th>Item</th><th>Category</th><th>On hand</th><th class="num">Par</th><th>Status</th><th class="num">Value</th><th></th></tr></thead><tbody>${list.map(i => `<tr><td><b>${esc(i.item)}</b><div class="sm mut">${esc(i.unit || '')}${i.vendor ? ' · ' + esc(i.vendor) : ''}</div></td><td>${esc(i.cat)}</td><td><div class="step"><button class="ib" data-act="invDec" data-id="${esc(i.id)}" aria-label="One less">${I.minus}</button><b>${num(i.onHand)}</b><button class="ib" data-act="invInc" data-id="${esc(i.id)}" aria-label="One more">${I.plus}</button></div></td><td class="num">${num(i.par)}</td><td>${need(i) > 0 ? '<span class="chip s-low">Reorder</span>' : '<span class="chip">OK</span>'}</td><td class="num">${money(num(i.onHand) * num(i.cost))}</td><td><button class="btn sm" data-act="editItem" data-id="${esc(i.id)}">Edit</button></td></tr>`).join('')}</tbody></table>` : `<p class="mut">${S.inventory.length ? 'No items in this category.' : 'Add merch, bar, production and hospitality stock to track counts and reorders.'}</p>`}</div>
 <div class="card pad"><div class="hrow"><h3>Reorder list</h3>${low.length ? '<button class="btn sm" data-act="copyReorder">Copy list</button>' : ''}</div>${low.length ? `<table><tbody>${low.map(i => `<tr><td>${esc(i.item)}</td><td class="num">${need(i)} ${esc(i.unit || '')}</td><td class="num">${money(need(i) * num(i.cost), 1)}</td></tr>`).join('')}<tr class="total"><td>Estimated at unit cost</td><td></td><td class="num">${money(low.reduce((a, i) => a + need(i) * num(i.cost), 0), 1)}</td></tr></tbody></table>` : '<p class="mut">Everything is at par.</p>'}</div>` },
contracts() {
  const list = S.contracts.slice().sort((a, b) => String((E(a.eventId) || {}).date || '9').localeCompare(String((E(b.eventId) || {}).date || '9')));
  return `<div class="hrow"><h1>Contracts</h1><button class="btn pri" data-act="newContract">${I.plus}Contract</button></div>
 <div class="pipe">${['draft', 'sent', 'agreed', 'signed'].map(s => `<div><b>${list.filter(c => (c.status || 'draft') === s).length}</b><span class="sm mut">${LABEL[s]}</span></div>`).join('')}</div>
 <div>${list.map(c => { const e = E(c.eventId), linked = S.ledger.some(l => l.contractId === c.id), inc = c.kind === 'partner' || c.kind === 'sponsor'; return `<div class="card pad crow"><div class="row wrap"><b class="et">${esc(c.party)}</b><span class="chip">${esc(KIND[c.kind] || c.kind)}</span>${chip(c.status || 'draft')}</div><div class="sm mut">${e ? esc(e.artist + ' · ' + fd(e.date)) : 'No show linked'}${c.rep ? ' · ' + esc(c.rep) : ''}</div>${num(c.guarantee) ? `<div><b>${money(c.guarantee)}</b> ${c.kind === 'artist' ? 'guarantee' : inc ? 'coming in' : 'fee'}</div>` : ''}${c.deal ? `<p>${esc(c.deal)}</p>` : ''}${c.status === 'signed' && c.signedAt ? `<div class="sm mut">Signed ${esc(fd(c.signedAt))}${c.signedBy ? ' by ' + esc(c.signedBy) : ''}</div>` : ''}
 <div class="row wrap"><button class="btn sm" data-act="editContract" data-id="${esc(c.id)}">Edit</button>${c.kind === 'artist' ? `<button class="btn sm" data-act="offer" data-id="${esc(c.id)}">Offer sheet</button>` : ''}<button class="btn sm" data-act="agreement" data-id="${esc(c.id)}">Agreement</button>${c.status !== 'signed' ? `<button class="btn sm" data-act="sign" data-id="${esc(c.id)}">Mark signed</button>` : ''}${num(c.guarantee) && !linked ? `<button class="btn sm" data-act="toLedger" data-id="${esc(c.id)}">${inc ? 'Add to money coming in' : 'Add to bills'}</button>` : ''}</div></div>` }).join('') || '<p class="empty">No contracts yet.</p>'}</div>` },
payments() {
  const t = UI.payTab, tabs = [['payables', 'To pay'], ['receivables', 'Coming in'], ['tickets', 'Ticket sales'], ['history', 'History']];
  const bills = S.ledger.filter(l => l.kind !== 'income' && l.status !== 'paid').sort((a, b) => String(a.due || '9').localeCompare(String(b.due || '9')));
  const ins = S.ledger.filter(l => l.kind === 'income' && l.status !== 'paid'), unpaid = S.shifts.filter(s => !s.paid && E(s.eventId));
  const due = unpaid.filter(s => days(E(s.eventId).date) <= 0), later = unpaid.filter(s => days(E(s.eventId).date) > 0).reduce((a, s) => a + shiftCost(s), 0);
  const owe = bills.reduce((a, l) => a + num(l.amount), 0) + due.reduce((a, s) => a + shiftCost(s), 0), exp = ins.reduce((a, l) => a + num(l.amount), 0);
  let b = '';
  if (t === 'payables') { const by = {}; due.forEach(s => (by[s.staffId] = by[s.staffId] || []).push(s));
    b = `<div class="card pad"><h3>Bills</h3>${bills.length ? `<table class="stack"><thead><tr><th>Due</th><th>Pay to</th><th>Show</th><th class="num">Amount</th><th></th></tr></thead><tbody>${bills.map(l => `<tr><td class="nw">${l.due ? esc(fd(l.due, { weekday: undefined })) : '—'}${l.due && days(l.due) < 0 ? ' <span class="chip s-due">Late</span>' : ''}</td><td><b>${esc(l.party || '—')}</b><div class="sm mut">${esc(l.cat || '')}</div></td><td>${esc(evName(l.eventId))}</td><td class="num">${money(l.amount, 1)}</td><td><div class="row"><button class="btn sm pri" data-act="pay" data-id="${esc(l.id)}">Pay</button><button class="btn sm" data-act="editLedger" data-id="${esc(l.id)}">Edit</button></div></td></tr>`).join('')}</tbody></table>` : '<p class="mut">No open bills.</p>'}</div>
  <div class="card pad"><h3>Staff pay</h3>${Object.keys(by).length ? `<table class="stack"><thead><tr><th>Who</th><th class="num">Shifts</th><th class="num">Hours</th><th class="num">Amount</th><th></th></tr></thead><tbody>${Object.entries(by).map(([id, ss]) => { const p = ST(id) || { name: 'Unknown' }; return `<tr><td><b>${esc(p.name)}</b><div class="sm mut">${esc(p.role || '')}</div></td><td class="num">${ss.length}</td><td class="num">${r2(ss.reduce((a, s) => a + hrs(s.start, s.end), 0))}</td><td class="num">${money(ss.reduce((a, s) => a + shiftCost(s), 0), 1)}</td><td><button class="btn sm pri" data-act="payStaff" data-id="${esc(id)}">Pay</button></td></tr>` }).join('')}</tbody></table>` : `<p class="mut">No staff pay due. Shifts become payable after each show.${later ? ` ${money(later)} is scheduled for upcoming shows.` : ''}</p>`}</div>` }
  else if (t === 'receivables') b = `<div class="card pad">${ins.length ? `<table class="stack"><thead><tr><th>Expected</th><th>From</th><th>Show</th><th class="num">Amount</th><th></th></tr></thead><tbody>${ins.map(l => `<tr><td class="nw">${l.due ? esc(fd(l.due, { weekday: undefined })) : '—'}</td><td><b>${esc(l.party || '—')}</b><div class="sm mut">${esc(l.cat || '')}</div></td><td>${esc(evName(l.eventId))}</td><td class="num">${money(l.amount, 1)}</td><td><div class="row"><button class="btn sm pri" data-act="pay" data-id="${esc(l.id)}">Received</button><button class="btn sm" data-act="editLedger" data-id="${esc(l.id)}">Edit</button></div></td></tr>`).join('')}</tbody></table>` : '<p class="mut">Nothing outstanding.</p>'}</div>`;
  else if (t === 'tickets') { const rows = [...S.events].sort(byDate).map(e => [e, stats(e)]).filter(([, s]) => s.issued);
    b = `<div class="card pad">${rows.length ? `<table class="stack"><thead><tr><th>Show</th><th class="num">Paid</th><th class="num">Free / comp</th><th class="num">Face value</th><th class="num">Fees</th><th class="num">Processing</th><th class="num">Net to you</th></tr></thead><tbody>${rows.map(([e, s]) => { const p = s.os.filter(o => o.status === 'paid').reduce((a, o) => a + num(o.qty), 0); return `<tr><td><b>${esc(e.artist)}</b><div class="sm mut">${esc(fd(e.date))}</div></td><td class="num">${p}</td><td class="num">${s.issued - p}</td><td class="num">${money(s.face, 1)}</td><td class="num">${money(s.fees, 1)}</td><td class="num">${money(-s.proc, 1)}</td><td class="num"><b>${money(s.face + s.fees - s.proc, 1)}</b></td></tr>` }).join('')}</tbody></table><p class="note">Processing is estimated from your fee settings. Stripe pays out to your bank on its own schedule.</p>` : '<p class="mut">No tickets issued yet.</p>'}</div>` }
  else { const h = [...S.ledger.filter(l => l.status === 'paid').map(l => ({ d: l.paidAt || l.due || '', who: l.party || '—', what: (l.cat || '') + ' · ' + evName(l.eventId), amt: (l.kind === 'income' ? 1 : -1) * num(l.amount), m: l.method || '' })), ...S.shifts.filter(s => s.paid).map(s => ({ d: s.paidAt || '', who: (ST(s.staffId) || {}).name || 'Staff', what: 'Staff pay · ' + evName(s.eventId), amt: -shiftCost(s), m: s.method || '' }))].sort((a, b) => String(b.d).localeCompare(String(a.d)));
    b = `<div class="card pad">${h.length ? `<table class="stack"><thead><tr><th>Date</th><th>Who</th><th>For</th><th>Method</th><th class="num">Amount</th></tr></thead><tbody>${h.map(x => `<tr><td class="nw">${x.d ? esc(fd(x.d, { weekday: undefined })) : '—'}</td><td><b>${esc(x.who)}</b></td><td>${esc(x.what)}</td><td>${esc(x.m)}</td><td class="num">${money(x.amt, 1)}</td></tr>`).join('')}</tbody></table>` : '<p class="mut">No payments recorded yet.</p>'}</div>` }
  return `<div class="hrow"><h1>${owe ? `${esc(money(owe))} to pay out` : 'Payments'}</h1><button class="btn pri" data-act="newLedger">${I.plus}Record payment</button></div>
 <div class="kpis">${kpi('To pay now', money(owe))}${kpi('Coming in', money(exp))}${kpi('Staff pay scheduled', money(later))}</div>
 <div class="scroll chips">${tabs.map(([k, l]) => `<button class="chip${t === k ? ' on' : ''}" data-act="payTab" data-v="${k}">${l}</button>`).join('')}</div>${b}<p class="note">${esc(payNote())}</p>` },
finance() {
  const evs = [...S.events].sort(byDate), ev = E(UI.finEv) || upcoming()[0] || evs[0];
  if (!ev) return '<h1>Finance</h1><p class="empty">Add a show to see its numbers.</p>';
  const s = stats(ev), lab = l => (l.cat || 'Other') + (l.party ? ' · ' + l.party : '') + (l.status !== 'paid' ? (l.kind === 'income' ? ' (expected)' : ' (owed)') : '');
  const rev = [['Ticket sales, face value', s.face], ['Buyer fees', s.fees], ...s.inc.map(l => [lab(l), num(l.amount)])];
  const cost = [...s.exp.map(l => [lab(l), num(l.amount)]), [`Staff · ${s.shifts.length} shift${s.shifts.length === 1 ? '' : 's'}`, s.staff], ['Card processing', s.proc]];
  const head = !s.revenue && !s.cost ? `${ev.artist}: no money in or out yet` : s.net >= 0 ? `${ev.artist} clears ${money(Math.round(s.net))}` : `${ev.artist} is ${money(Math.round(-s.net))} short`;
  const note = !s.revenue && !s.cost ? 'Record costs, bar percentage and payouts as they come in, and the settlement builds itself.' : s.net >= 0 ? 'Costs are covered at current numbers.' : s.avg ? `About ${s.be} more paid tickets at the ${money(s.avg)} average tier price covers the gap.` : 'There are no paid ticket tiers here, so bar percentage, sponsors or outside ticket payouts need to cover the gap.';
  const bar = /bar/i.test(String(VD(ev.venue).deal || '') + ' ' + S.contracts.filter(c => c.eventId === ev.id).map(c => c.deal).join(' '));
  const all = evs.map(e => [e, stats(e)]).filter(([, x]) => x.revenue || x.cost), mx = Math.max(1, ...all.map(([, x]) => Math.abs(x.net)));
  const tr = (l, v) => `<tr><td>${esc(l)}</td><td class="num">${money(v, 1)}</td></tr>`;
  return `<h1>${esc(head)}</h1>
 <div class="row wrap"><select id="finev" class="sel-auto" data-chg="finEv" aria-label="Show">${evOpts(ev.id)}</select><button class="btn" data-act="newLedger" data-id="${esc(ev.id)}">${I.plus}Income or cost</button><button class="btn" data-act="copySettle" data-id="${esc(ev.id)}">Copy settlement</button></div>
 <p class="mut">${esc(note)}${bar ? ' Bar percentage counts once you record it after settlement.' : ''}${ev.ext && !(ev.tiers || []).length ? ` Tickets sold on ${esc(ev.ext)} count once you record that payout.` : ''}</p>
 <div class="kpis">${kpi('Money in', money(s.revenue))}${kpi('Money out', money(s.cost))}${kpi('Net', money(s.net))}${kpi('Tickets', s.issued + (s.cap ? ' / ' + s.cap : ''))}</div>
 <div class="two"><div class="card pad"><h3>Settlement</h3><table><tbody><tr><th colspan="2">Money in</th></tr>${rev.map(r => tr(...r)).join('')}<tr class="total"><td>Total in</td><td class="num">${money(s.revenue, 1)}</td></tr><tr><th colspan="2">Money out</th></tr>${cost.map(r => tr(...r)).join('')}<tr class="total"><td>Total out</td><td class="num">${money(s.cost, 1)}</td></tr><tr class="total"><td>Net</td><td class="num">${money(s.net, 1)}</td></tr></tbody></table></div>
 <div class="card pad"><h3>Every show</h3><div>${all.map(([e, x]) => `<div class="netrow"><span><b>${esc(e.artist)}</b> <span class="sm mut nw">${esc(fd(e.date, { weekday: undefined }))}</span></span><span><span class="nb ${x.net >= 0 ? 'pos' : 'neg'}" style="width:${Math.max(2, Math.abs(x.net) / mx * 100).toFixed(1)}%"></span></span><span class="num">${money(x.net)}</span></div>`).join('') || '<p class="mut">No numbers yet.</p>'}</div>${all.length ? `<div class="hrow"><b>Total net</b><b class="num">${money(all.reduce((a, [, x]) => a + x.net, 0))}</b></div>` : ''}<p class="note">Blue bars are in the black, red bars are short.</p></div></div>` },
venues() {
  return `<div class="hrow"><h1>Venues</h1><button class="btn pri" data-act="newVenue">${I.plus}Venue</button></div><div class="vgrid">${S.venues.slice().sort((a, b) => String(a.name).localeCompare(String(b.name))).map(x => { const v = { ...x, ...VD(x.id), id: x.id }, n = upcoming().filter(e => e.venue === v.id).length; return `<div class="card pad"><div class="hrow"><h3>${esc(v.name)}</h3><button class="btn sm" data-act="editVenue" data-id="${esc(v.id)}">Edit</button></div><div class="sm mut">${esc([v.address || v.city, v.cap ? 'capacity ' + v.cap : ''].filter(Boolean).join(' · '))}</div>${v.contact ? `<div><span class="mut">Contact</span> ${esc(v.contact)}</div>` : ''}${v.deal ? `<div><span class="mut">Deal</span> ${esc(v.deal)}</div>` : ''}${v.notes ? `<p class="sm">${esc(v.notes)}</p>` : ''}<div class="sm mut">${n} upcoming show${n === 1 ? '' : 's'}</div></div>` }).join('') || '<p class="empty">No venues yet.</p>'}</div>` },
settings() {
  const s = SET(), kv = a => `<dl class="kv">${a.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v || '—')}</dd></div>`).join('')}</dl>`;
  if (UI.team === null) loadTeam();
  return `<h1>Settings</h1>
 <div class="card pad"><div class="hrow"><h3>Team</h3><button class="btn sm" data-act="addMember">${I.plus}Add</button></div>${Array.isArray(UI.team) ? (UI.team.length ? `<table class="stack"><thead><tr><th>Email</th><th>Role</th><th></th></tr></thead><tbody>${UI.team.map(m => `<tr><td>${esc(m.email)}</td><td>${m.role === 'admin' ? 'Admin: everything' : 'Door: check-ins and stock'}</td><td>${m.user_id !== ME.id ? `<button class="btn sm" data-act="removeMember" data-v="${esc(m.email)}">Remove</button>` : '<span class="sm mut">You</span>'}</td></tr>`).join('')}</tbody></table>` : '<p class="mut">Just you so far.</p>') : '<p class="mut">Loading…</p>'}<p class="note">People sign in on the site with their email first, then you add them here.</p></div>
 <div class="card pad"><div class="hrow"><h3>Ticket fees</h3><button class="btn sm" data-act="editFees">Edit</button></div>${kv([['Buyer fee', `${num(s.feePct)}% + ${money(s.feeFlat, 1)} per paid ticket`], ['Card processing (your cost)', `${num(s.procPct)}% + ${money(s.procFlat, 1)} per order`], ['Example', `A ${money(20)} ticket costs the buyer ${money(20 + feeOf(20), 1)}`], ['Payments', CFG && CFG.payments ? 'Stripe, ' + CFG.payments + ' mode' : 'Not connected']])}</div>
 <div class="card pad"><div class="hrow"><h3>Business details</h3><button class="btn sm" data-act="editBiz">Edit</button></div>${kv([['Company', s.org], ['Contact', s.contact], ['Email', s.email], ['Phone', s.phone], ['Promoter partnerships', s.partnerships], ['Prior shows', s.prior]])}<p class="note">Used on offer sheets and agreements. Only admins see these.</p></div>
 <div class="card pad"><h3>Data</h3><p>Everything here saves to your database and updates live for your team.</p><div class="row wrap"><button class="btn" data-act="exportData">Copy all data as JSON</button></div></div>` }
};
function vHQ(tab) {
  if (MODE !== 'live') return `<div class="card empty"><h2>Back office</h2><p style="margin-top:8px">The team back office opens once the site's database is connected.</p></div>`;
  if (!ME.id) return `<div class="card empty"><h2>Team sign-in</h2><p style="margin-top:8px">The back office is for the Manifest Texas team.</p><p style="margin-top:12px"><button class="btn pri" data-act="signin">Sign in</button></p></div>`;
  if (!ME.admin) { if (ME.team) return `<div class="hq"><nav class="side" aria-label="Back office"><a href="#hq-door" aria-current="page">Door</a></nav><section>${HQ.door()}</section></div>`;
    return `<div class="card empty"><h2>Team only</h2><p style="margin-top:8px">Ask an admin to add ${esc(ME.email)} to the team.</p></div>` }
  return `<div class="hq"><nav class="side" aria-label="Back office">${TABS.map(([k, l]) => `<a href="#hq-${k}"${k === tab ? ' aria-current="page"' : ''}>${l}</a>`).join('')}</nav><section>${HQ[tab]()}</section></div>` }
async function loadTeam() { UI.team = 'loading'; const { data, error } = await sb.rpc('list_team'); UI.team = error ? [] : (data || []); schedule() }

/* ---------- documents ---------- */
function offerText(c) { const s = SET(), e = E(c.eventId) || {}, v = V(e.venue), t = (e.tiers || []).map(x => `${x.name} ${num(x.price) ? money(x.price) : 'free'}`).join(' / ');
  return ['MANIFEST TEXAS · ARTIST OFFER', '', `Date: ${new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}`, `To: ${c.party}${c.rep ? ' c/o ' + c.rep : ''}`, '',
    `Artist: ${c.party}`, `Event: ${e.artist || 'TBA'}${e.title ? ' · ' + e.title : ''}`, `Date: ${e.date ? fd(e.date, { weekday: 'long' }) : 'TBA'}`, `Venue: ${v.name}${v.address ? ', ' + v.address : ''}${v.cap ? ' (capacity ' + v.cap + ')' : ''}`,
    `Doors: ${e.doors ? ft(e.doors) : 'TBA'}${e.ends ? ' · Curfew ' + ft(e.ends) : ''}`, `Ages: ${e.age || 'TBA'}`, '',
    `Guarantee: ${num(c.guarantee) ? money(c.guarantee) : '—'}`, `Deal: ${c.deal || '—'}`, `Bonus: ${c.bonus || 'None'}`, `Deposit: ${num(c.deposit) ? num(c.deposit) + '% on signing, balance at settlement' : 'Paid at settlement'}`, `Hospitality: ${c.hosp || 'Per rider, as agreed'}`, `Ticket prices: ${t || (e.ext ? 'Sold on ' + e.ext : 'TBA')}`, '',
    `Promoter: ${s.org || ''}`, `Contact: ${[s.contact, s.email, s.phone].filter(Boolean).join(' · ')}`, s.partnerships ? `Promoter partnerships: ${s.partnerships}` : '', s.prior ? `Prior shows: ${s.prior}` : '', '',
    'This offer is valid for 7 days from the date above.'].filter((x, i, a) => x !== '' || a[i - 1] !== '').join('\n') }
function agreeText(c) { const s = SET(), e = E(c.eventId) || {}, v = V(e.venue), role = KIND[c.kind] || 'Party';
  const title = { artist: 'TALENT ENGAGEMENT AGREEMENT', venue: 'VENUE AGREEMENT', partner: 'CO-PROMOTION AGREEMENT', sponsor: 'SPONSORSHIP AGREEMENT', vendor: 'VENDOR AGREEMENT' }[c.kind] || 'AGREEMENT';
  const t = (e.tiers || []).map(x => `${x.name} ${num(x.price) ? money(x.price) : 'free'}`).join(', ');
  return [title, '', `Date: ${new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}`, '',
    `1. Parties. This agreement is between ${s.org || 'Manifest Texas'} ("Promoter") and ${c.party} ("${role}")${c.rep ? ', represented by ' + c.rep : ''}.`, '',
    `2. Event. ${e.artist || 'TBA'}${e.title ? ' · ' + e.title : ''}, ${e.date ? fd(e.date, { weekday: 'long' }) : 'date TBA'}, at ${v.name}${v.address ? ', ' + v.address : ''}.${e.doors ? ` Doors ${ft(e.doors)}${e.ends ? ', curfew ' + ft(e.ends) : ''}.` : ''}`, '',
    `3. Terms. ${num(c.guarantee) ? (c.kind === 'artist' ? 'Guarantee' : 'Amount') + ': ' + money(c.guarantee) + '. ' : ''}${c.deal || 'Terms to be confirmed in writing.'}${c.bonus ? ' Bonus: ' + c.bonus + '.' : ''} ${num(c.deposit) ? `Deposit of ${num(c.deposit)}% due on signing; balance at settlement on the night of the event.` : 'Payment at settlement on the night of the event unless agreed otherwise in writing.'}`, '',
    `4. Ticketing and settlement. Promoter controls ticketing${t ? ' (' + t + ')' : ''} and provides a written settlement at the end of the night.`, '',
    c.kind === 'artist' ? `5. Hospitality and production. ${c.hosp || 'Per the Artist rider, as approved by Promoter in writing.'}` : '5. Obligations. Each party provides what section 3 describes and anything listed in an attached schedule.', '',
    '6. Cancellation. A party that cancels for reasons other than force majeure (severe weather, government order, venue closure or other events outside its control) returns or forfeits deposits as section 3 describes. Under force majeure, deposits are returned and neither party owes further amounts.', '',
    `7. Promotion. ${c.kind === 'artist' ? 'Artist will share the event on their social channels. Promoter may use the Artist name, likeness and approved assets to promote the event.' : 'Both parties may name each other in promotion for this event.'}`, '',
    '8. Governing law. State of Texas.', '', `PROMOTER: ${s.org || ''}`, `By: ______________________  ${s.contact || ''}`, '', `${role.toUpperCase()}: ${c.party}`, 'By: ______________________',
    c.status === 'signed' ? `\nStatus: signed${c.signedAt ? ' ' + fd(c.signedAt) : ''}${c.signedBy ? ' by ' + c.signedBy : ''}.` : ''].join('\n').trim() }

/* ---------- forms ---------- */
const tierRow = (t = {}) => `<div class="tedit"><input name="tn" placeholder="Name" value="${esc(t.name || '')}" aria-label="Tier name"><input name="tp" type="number" step="0.01" inputmode="decimal" placeholder="0" value="${esc(t.price ?? '')}" aria-label="Price"><input name="tq" type="number" inputmode="numeric" placeholder="No cap" value="${esc(num(t.qty) || '')}" aria-label="Quantity"><button type="button" class="ib" data-act="rmTier" aria-label="Remove tier">${I.x}</button></div>`;
function openEvent(id) { const e = id ? E(id) : null;
  openForm({ title: e ? 'Edit show' : 'New show', values: e ? { ...e, lineup: (e.lineup || []).join('\n'), cap: num(e.cap) || '' } : { status: 'draft', hue: Math.floor(Math.random() * 360) }, fields: [
    { n: 'artist', l: 'Headliner', req: 1 }, { n: 'title', l: 'Event name' }, { n: 'sub', l: 'Presented by', full: 1, ph: 'Manifest Texas presents' },
    { n: 'date', l: 'Date', t: 'date', req: 1 }, { n: 'venue', l: 'Venue', t: 'select', o: [['', 'Venue TBA'], ...S.venues.map(v => [v.id, v.name])] },
    { n: 'doors', l: 'Doors', t: 'time' }, { n: 'ends', l: 'Ends', t: 'time' },
    { n: 'status', l: 'Status', t: 'select', o: [['draft', 'Draft (hidden)'], ['announced', 'Announced'], ['on-sale', 'On sale'], ['sold-out', 'Sold out'], ['past', 'Past'], ['canceled', 'Canceled']] }, { n: 'age', l: 'Ages', t: 'select', o: O([['', 'Not set'], 'All ages', '18+', '21+']) },
    { n: 'genre', l: 'Sound', ph: 'Bass, techno, hip-hop' }, { n: 'cap', l: 'Capacity', t: 'number' },
    { n: 'ext', l: 'Outside ticketing', ph: 'Posh, PartyPass, DICE' }, { n: 'extUrl', l: 'Outside ticket link', ph: 'https://' },
    { t: 'html', html: `<span class="lbl">Flyer</span><div class="upl"><input type="file" id="f-upload" accept="image/*" aria-label="Upload flyer"><span id="f-upmsg" class="sm mut"></span></div>` },
    { n: 'flyer', l: 'Flyer image link', full: 1, ph: 'https://' }, { n: 'thumb', l: 'Small flyer link (optional)', full: 1, ph: 'https://' },
    { t: 'html', html: `<div class="tiers"><span class="lbl">Ticket tiers on Manifest</span><div class="thead"><span>Name</span><span>Price ($)</span><span>Quantity</span><span></span></div><div class="tlist">${(e ? e.tiers || [] : []).map(tierRow).join('')}</div><button type="button" class="btn sm" data-act="addTier">${I.plus}Add tier</button></div>` },
    { n: 'lineup', l: 'Lineup, one per line', t: 'textarea', full: 1, rows: 4 }, { n: 'about', l: 'About', t: 'textarea', full: 1 }, { n: 'recap', l: 'The show video is a recap of the night (not a promo)', t: 'checkbox', full: 1 }, { n: 'host', l: 'Crowd thread hosted with', ph: 'EDM Prosperity Network' }, { n: 'goalN', l: 'Crowd goal (going count)', t: 'number' }, { n: 'goalText', l: 'What happens when the Crowd hits the goal', full: 1, ph: 'Set times drop early in the Crowd' }, { n: 'hue', l: 'Poster colour (used when there is no flyer)', t: 'range', full: 1 }],
    note: 'A tier priced 0 works as a free RSVP. Paid tiers need Stripe connected.',
    onSave: (x, f) => { const tiers = [...f.querySelectorAll('.tedit')].map(r => ({ name: r.querySelector('[name=tn]').value.trim(), price: num(r.querySelector('[name=tp]').value), qty: num(r.querySelector('[name=tq]').value) })).filter(t => t.name);
      const rec = { ...(e || {}), ...x, id: e ? e.id : 'e' + uid(), cap: num(x.cap), goalN: num(x.goalN), hue: num(x.hue), tiers, lineup: String(x.lineup || '').split('\n').map(s => s.trim()).filter(Boolean) };
      ['extUrl', 'flyer', 'thumb'].forEach(k => { if (rec[k] && !okUrl(rec[k])) rec[k] = '' });
      put('events', rec); toast('Show saved') },
    del: e ? () => { del('events', e.id); if (location.hash === '#show-' + e.id) location.hash = '#hq-events' } : null }) }
async function uploadFlyer(file) {
  const msg = modalEl.querySelector('#f-upmsg'); if (!sb || !file) return;
  if (file.size > 8 * 1024 * 1024) { msg.textContent = 'Keep flyers under 8 MB.'; return }
  msg.textContent = 'Uploading…';
  const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
  const path = `flyer-${Date.now().toString(36)}.${ext}`;
  const { error } = await sb.storage.from('flyers').upload(path, file, { contentType: file.type || 'image/jpeg', upsert: false });
  if (error) { msg.textContent = 'Upload failed. ' + (error.message || ''); return }
  const { data } = sb.storage.from('flyers').getPublicUrl(path);
  const u = data && data.publicUrl; if (!u) { msg.textContent = 'Upload failed.'; return }
  const f1 = modalEl.querySelector('#f-flyer'), f2 = modalEl.querySelector('#f-thumb'); if (f1) f1.value = u; if (f2) f2.value = '';
  msg.textContent = 'Uploaded. Save to use it.' }
function openStaff(id) { const p = id ? ST(id) : null; openForm({ title: p ? 'Edit crew member' : 'New crew member', values: p || { pay: 'hourly' }, fields: [{ n: 'name', l: 'Name', req: 1 }, { n: 'role', l: 'Role', ph: 'Door, security, bar' }, { n: 'pay', l: 'Pay type', t: 'select', o: [['hourly', 'Hourly'], ['flat', 'Flat per show']] }, { n: 'rate', l: 'Rate ($)', t: 'number' }, { n: 'phone', l: 'Phone', t: 'tel' }, { n: 'email', l: 'Email', t: 'email' }, { n: 'tabc', l: 'TABC seller-server certified', t: 'checkbox', full: 1 }, { n: 'notes', l: 'Notes', t: 'textarea', full: 1 }],
  onSave: x => { put('staff', { ...(p || {}), ...x, id: p ? p.id : 's' + uid(), rate: num(x.rate) }) }, del: p ? () => del('staff', p.id) : null }) }
function openShift(id) { const s = id ? row('shifts', id) : null; if (!S.staff.length) { toast('Add a crew member first'); return }
  const ev = (s && s.eventId) || UI.staffEv || (upcoming()[0] || {}).id || '';
  openForm({ title: s ? 'Edit shift' : 'New shift', values: s || { eventId: ev, start: '20:00', end: '02:00' }, fields: [{ n: 'eventId', l: 'Show', t: 'select', o: evList(), full: 1 }, { n: 'staffId', l: 'Who', t: 'select', o: S.staff.map(p => [p.id, p.name + (p.role ? ' · ' + p.role : '')]) }, { n: 'role', l: 'Role for this shift' }, { n: 'start', l: 'Start', t: 'time', req: 1 }, { n: 'end', l: 'End', t: 'time', req: 1 }, { n: 'confirmed', l: 'Confirmed', t: 'checkbox', full: 1 }],
  onSave: x => { put('shifts', { ...(s || {}), ...x, role: x.role || (ST(x.staffId) || {}).role || '', id: s ? s.id : 'sh' + uid() }); UI.staffEv = x.eventId }, del: s ? () => del('shifts', s.id) : null }) }
function openItem(id) { const i = id ? row('inventory', id) : null; openForm({ title: i ? 'Edit item' : 'New item', values: i || { cat: UI.cat !== 'All' ? UI.cat : 'Merch', unit: 'each' }, fields: [{ n: 'item', l: 'Item', req: 1, full: 1 }, { n: 'cat', l: 'Category', t: 'select', o: O(['Merch', 'Bar', 'Production', 'Hospitality']) }, { n: 'unit', l: 'Unit', ph: 'each, cases, rolls' }, { n: 'onHand', l: 'On hand', t: 'number' }, { n: 'par', l: 'Par level', t: 'number' }, { n: 'cost', l: 'Unit cost ($)', t: 'number' }, { n: 'price', l: 'Sell price ($)', t: 'number' }, { n: 'vendor', l: 'Vendor', full: 1 }],
  onSave: x => { put('inventory', { ...(i || {}), ...x, id: i ? i.id : 'i' + uid(), onHand: num(x.onHand), par: num(x.par), cost: num(x.cost), price: num(x.price) }) }, del: i ? () => del('inventory', i.id) : null }) }
function openContract(id) { const c = id ? row('contracts', id) : null; openForm({ title: c ? 'Edit contract' : 'New contract', values: c || { kind: 'artist', status: 'draft' }, fields: [{ n: 'kind', l: 'Type', t: 'select', o: Object.entries(KIND) }, { n: 'status', l: 'Status', t: 'select', o: [['draft', 'Draft'], ['sent', 'Sent'], ['agreed', 'Agreed'], ['signed', 'Signed']] }, { n: 'party', l: 'Other party', req: 1 }, { n: 'rep', l: 'Agent or rep' }, { n: 'eventId', l: 'Show', t: 'select', o: evList('No show'), full: 1 }, { n: 'guarantee', l: 'Guarantee or fee ($)', t: 'number' }, { n: 'deposit', l: 'Deposit (%)', t: 'number' }, { n: 'deal', l: 'Deal terms', t: 'textarea', full: 1 }, { n: 'bonus', l: 'Bonus', full: 1, ph: 'e.g. $250 at 300 tickets' }, { n: 'hosp', l: 'Hospitality / HGR', full: 1 }, { n: 'notes', l: 'Private notes', t: 'textarea', full: 1 }],
  onSave: x => { put('contracts', { ...(c || {}), ...x, id: c ? c.id : 'c' + uid(), guarantee: num(x.guarantee), deposit: num(x.deposit) }) }, del: c ? () => del('contracts', c.id) : null }) }
function openLedger(id, evId) { const l = id ? row('ledger', id) : null; openForm({ title: l ? 'Edit entry' : 'Record income or cost', values: l || { kind: 'expense', status: 'pending', eventId: evId || '', cat: 'Other' }, fields: [{ n: 'kind', l: 'Direction', t: 'select', o: [['expense', 'Money out'], ['income', 'Money in']] }, { n: 'cat', l: 'Category', t: 'select', o: O(CATS) }, { n: 'amount', l: 'Amount ($)', t: 'number', req: 1 }, { n: 'party', l: 'Who' }, { n: 'eventId', l: 'Show', t: 'select', o: evList('No show'), full: 1 }, { n: 'due', l: 'Due or expected', t: 'date' }, { n: 'status', l: 'Status', t: 'select', o: [['pending', 'Pending'], ['paid', 'Paid / received']] }, { n: 'method', l: 'Method', t: 'select', o: O([['', '—'], ...METH]) }, { n: 'paidAt', l: 'Paid on', t: 'date' }, { n: 'note', l: 'Note', t: 'textarea', full: 1 }],
  onSave: x => { put('ledger', { ...(l || {}), ...x, id: l ? l.id : 'l' + uid(), amount: num(x.amount) }) }, del: l ? () => del('ledger', l.id) : null }) }
function openVenue(id) { const v = id ? row('venues', id) : null; openForm({ title: v ? 'Edit venue' : 'New venue', values: v ? { ...v, ...VD(v.id) } : {}, note: 'Contact, deal and notes stay visible to admins only.', fields: [{ n: 'name', l: 'Name', req: 1 }, { n: 'city', l: 'City' }, { n: 'address', l: 'Address', full: 1 }, { n: 'cap', l: 'Capacity', t: 'number' }, { n: 'contact', l: 'Contact' }, { n: 'email', l: 'Email', t: 'email' }, { n: 'phone', l: 'Phone', t: 'tel' }, { n: 'deal', l: 'Usual deal', t: 'textarea', full: 1 }, { n: 'notes', l: 'Notes', t: 'textarea', full: 1 }],
  onSave: x => { const id = v ? v.id : 'v' + uid(); put('venues', { ...(v || {}), name: x.name, city: x.city, address: x.address, cap: num(x.cap), id }); put('venuedeals', { ...VD(id), contact: x.contact, email: x.email, phone: x.phone, deal: x.deal, notes: x.notes, id }) },
  del: v ? () => { del('venues', v.id); if (row('venuedeals', v.id)) del('venuedeals', v.id) } : null }) }
function openPay(l) { openForm({ title: l.kind === 'income' ? 'Mark received' : 'Pay ' + (l.party || 'bill'), values: { method: l.method || 'Zelle', paidAt: iso(TODAY) }, fields: [{ n: 'method', l: 'Method', t: 'select', o: O(METH) }, { n: 'paidAt', l: 'Date', t: 'date' }], note: `${money(l.amount, 1)} · ${l.cat || ''} · ${evName(l.eventId)}`, save: l.kind === 'income' ? 'Mark received' : 'Mark paid', onSave: x => { put('ledger', { ...l, ...x, status: 'paid' }) } }) }
function openSignin(msg) {
  if (MODE !== 'live') { toast('Sign-in turns on once the site is connected.'); return }
  openModal(`<div class="mh"><h2>Sign in</h2>${closeX}</div>${msg ? `<p class="mut">${esc(msg)}</p>` : ''}<form data-form="signin"><label><span>Email</span><input id="si-email" name="email" type="email" required autocomplete="email" inputmode="email" value="${esc(UI.siEmail)}"></label><button class="btn pri wide" style="margin-top:12px">Email me a sign-in code</button></form><p class="note">New here? This creates your account. No password needed.</p>`) }
function openAccount(first) {
  openModal(`<div class="mh"><h2>${first ? 'Welcome in' : 'Your account'}</h2>${closeX}</div><form data-form="profile"><label><span>Name people see on your posts</span><input id="pf-name" name="name" maxlength="60" required autocomplete="name" value="${esc(ME.name)}"></label><p class="sm mut" style="margin-top:8px">Signed in as ${esc(ME.email)}</p><div class="row wrap" style="margin-top:14px">${first ? '' : '<button type="button" class="btn ghost" data-act="signout">Sign out</button>'}<span class="grow"></span><button class="btn pri">Save</button></div></form>`) }

/* ---------- actions ---------- */
const ACT = {
close: () => closeModal(),
formDel: (id, b) => { if (b.dataset.arm !== '1') { b.dataset.arm = '1'; b.textContent = 'Tap again to delete'; return } FORM && FORM.del && FORM.del(); closeModal(); toast('Deleted') },
signin: () => openSignin(),
promo: id => { const e = E(id); if (!e || !okUrl(e.promo)) return; openModal(`<div class="mh"><h2>${esc(e.artist)} · ${isRecap(e) ? 'Recap' : 'Promo'}</h2>${closeX}</div><video class="promo" src="${esc(e.promo)}"${okUrl(e.promoPoster) ? ` poster="${esc(e.promoPoster)}"` : ''} controls autoplay playsinline preload="metadata"></video>`) },
account: () => { if (DEMO) { toast('Preview: name changes work on the live site.'); return } openAccount(false) },
signout: async () => { closeModal(); if (!sb) { toast('Preview: sign-out works on the live site.'); return } await sb.auth.signOut(); location.hash = '#feed'; toast('Signed out') },
like: id => { if (needSignIn('Sign in to like posts.')) return; const k = id + '~' + ME.id, ex = S.likes.find(l => l.id === k); ex ? del('likes', k) : put('likes', { id: k, postId: id, by: ME.id, ts: new Date().toISOString() }) },
cmts: id => { UI.open[id] = !UI.open[id]; schedule() },
delPost: id => { const p = row('posts', id); if (p && p.photoPath && sb) sb.storage.from('crowd').remove([p.photoPath]).catch(() => { }); if (p && p.drop && ME.admin) del('drops', id); del('posts', id) },
report: id => { if (needSignIn('Sign in to report posts.')) return; const k = id + '~' + ME.id; if (S.reports.some(r => r.id === k)) return; put('reports', { id: k, postId: id, by: ME.id, ts: new Date().toISOString() }); toast('Reported. Thanks for looking out.') },
clearReports: id => { reportsFor(id).forEach(r => del('reports', r.id)); toast('Reports cleared') },
verify: uid0 => { if (!ME.admin) return; openForm({ title: 'Badge for ' + nameOf(uid0), values: { label: VER()[uid0] || '' }, fields: [{ n: 'label', l: 'Badge', t: 'select', o: [['', 'No badge'], ['Artist', 'Artist'], ['Partner', 'Partner'], ['Team', 'Manifest team']], full: 1 }], note: 'Badges show next to their name everywhere in the Crowd.',
  onSave: x => { const s0 = row('settings', 'crowd') || { id: 'crowd' }, v = { ...(s0.verified || {}) }; if (x.label) v[uid0] = x.label; else delete v[uid0]; put('settings', { ...s0, id: 'crowd', verified: v }); toast(x.label ? 'Badge added' : 'Badge removed') } }) },
copyCode: id => { const d = row('drops', id); if (d) copyText(d.code, 'Drop code') },
photo: id => { const p = row('posts', id); if (p && okPhoto(p.photo)) openModal(`<div class="mh"><h2>${esc(p.brand ? 'Manifest Texas' : nameOf(p.by))}</h2>${closeX}</div><img class="flyerimg" src="${esc(p.photo)}" alt="Photo from the night">${p.text ? `<p>${esc(p.text)}</p>` : ''}`) },
unphoto: () => { if (PHOTO) URL.revokeObjectURL(PHOTO.url); PHOTO = null; schedule() },
thr: (id, b) => { UI.thr = b.dataset.v; schedule() },
flyer: id => { const e = E(id); if (!e) return; const v = V(e.venue);
  openModal(`<div class="viewer"><div class="mh"><span class="sm mut">${esc(e.sub || 'Manifest Texas presents')}</span>${closeX}</div><div class="vart">${paste(e, true, false, 'view:' + e.id + ':' + uid())}</div>
  <div class="vinfo"><h2 class="chrome">${esc(e.artist)}</h2>${e.title ? `<p class="psub">${esc(e.title)}</p>` : ''}<p class="mut">${esc(fd(e.date, { weekday: 'long' }))}${e.doors ? ' · Doors ' + esc(ft(e.doors)) : ''} · ${esc(where(e))}</p>
  <div class="acts2">${ticketBtn(e)}${goingBtn(e)}${days(e.date) >= 0 ? `<button class="btn line" data-act="story" data-id="${esc(e.id)}">${I.insta}Story card</button>` : ''}<button class="btn line" data-act="share" data-id="${esc(e.id)}">${I.share}Share</button><a class="btn line" href="#show-${esc(e.id)}" data-act="close">Show page</a></div></div></div>`);
  requestAnimationFrame(() => requestAnimationFrame(() => modalEl.querySelectorAll('.roll.rolled').forEach(el => el.classList.add('go')))) },
can: (id, b) => { UI.can = b.dataset.v; try { localStorage.setItem('mtx-can', UI.can) } catch (e) { } schedule() },
canNext: () => { const ks = Object.keys(CANS); UI.can = ks[(ks.indexOf(myCan()) + 1) % ks.length]; try { localStorage.setItem('mtx-can', UI.can) } catch (e) { } schedule() },
pickShow: (id, b) => { UI.cmpEv = b.dataset.v; schedule() },
recap: scope => { const e = scope && E(scope), rp = new Set(S.reports.map(r => r.postId));
  const cands = wallPosts().filter(p => !scope || p.eventId === scope).sort((a, b) => String(b.ts).localeCompare(String(a.ts))).slice(0, 30);
  if (!cands.length) { toast('Nothing on this wall yet.'); return }
  const title = e ? e.artist : 'The crowd', sub = e ? `${fd(e.date)} · ${where(e)}` : `From the wall · ${fd(iso(new Date()))}`;
  openModal(`<div class="mh"><h2>Wall mural</h2>${closeX}</div><p class="sm mut">Pick what goes on the mural. Fan posts get sprayed as tags, Manifest posts get wheatpasted, and your logo goes at the top center.</p>
  <form data-form="recap" data-id="${esc(scope || '')}" data-sub="${esc(sub)}"><label><span>Title sprayed on the wall</span><input id="rc-title" name="title" maxlength="22" value="${esc(title)}"></label>
  <div class="row wrap" role="radiogroup" aria-label="Format"><label class="tog"><input type="radio" name="fmt" value="feed" checked>Feed post (4:5, up to 6 posts)</label><label class="tog"><input type="radio" name="fmt" value="story">Story (9:16, up to 10)</label></div>
  <div class="rclist">${cands.map((p, i) => `<label class="tog rcitem"><input type="checkbox" name="pick" value="${esc(p.id)}"${i < 6 && !rp.has(p.id) ? ' checked' : ''}><span><b>${esc(p.brand ? 'Manifest Texas' : nameOf(p.by))}</b> <span class="mut">${esc(String(p.text || (p.photo ? 'Photo' : '')).slice(0, 70))}</span></span></label>`).join('')}</div>
  <button class="btn pri wide">${I.spray}Spray the mural</button></form><div id="rcout"></div>`) },
recapShare: async () => { try { await navigator.share({ files: [STORY], title: 'Manifest Texas wall mural' }) } catch (er) { } },
crewJoin: id => { if (needSignIn('Sign in to join a crew.')) return; put('likes', { id: 'crew:' + id + '~' + ME.id, postId: 'crew:' + id, by: ME.id, ts: new Date().toISOString() }); toast('You’re in the crew') },
crewLeave: id => { del('likes', 'crew:' + id + '~' + ME.id) },
crewInvite: id => copyText(SITE + '/#crew-' + id, 'Crew invite link'),
crewDel: id => { const c = row('posts', id); if (!c) return; openModal(`<div class="mh"><h2>Delete ${esc(c.name)}?</h2>${closeX}</div><p>This removes the crew. Members keep their own posts.</p><div class="row end"><button class="btn" data-act="close">Keep it</button><button class="btn pri" data-act="crewDelYes" data-id="${esc(id)}">Delete crew</button></div>`) },
crewDelYes: id => { closeModal(); del('posts', id); location.hash = '#crowd' },
story: async id => { const e = E(id); if (!e) return; toast('Making your story card…'); let r; try { r = await storyCard(e) } catch (er) { toast("Couldn't make the card. Try again."); return }
  const file = await new Promise(res => r.c.toBlob(b => res(b ? new File([b], `manifest-${e.id}-story.png`, { type: 'image/png' }) : null), 'image/png')); STORY = file;
  const canShare = !!(file && navigator.canShare && navigator.canShare({ files: [file] }));
  openModal(`<div class="mh"><h2>Your story card</h2>${closeX}</div><img class="storyimg" src="${r.url}" alt="I'm going: ${esc(e.artist)} story card"><p class="note">Post it to your Instagram story and tag @manifesttexas. On a phone you can also press and hold the picture to save it.</p><div class="row wrap end">${canShare ? `<button class="btn pri" data-act="storyShare">${I.share}Share</button>` : ''}<a class="btn${canShare ? '' : ' pri'}" href="${r.url}" download="manifest-${esc(e.id)}-story.png">Save image</a></div>`) },
storyShare: async () => { try { await navigator.share({ files: [STORY], title: 'Manifest Texas' }) } catch (er) { } },
crowdQR: id => { const e = E(id); if (!e) return; const u = SITE + '/#show-' + e.id;
  openModal(`<div class="mh"><h2>Crowd QR: ${esc(e.artist)}</h2>${closeX}</div><p>Put this on the flyer, the bar and the door. It opens the show page: tickets, who's going and the show thread.</p><div class="qrwrap"><div class="qr qrbig" data-code="${esc(u)}" data-size="256"></div></div><p class="sm mut" style="text-align:center;overflow-wrap:anywhere">${esc(u)}</p><div class="row wrap end"><button class="btn" data-act="copyQRLink" data-id="${esc(e.id)}">${I.link}Copy link</button><a class="btn pri" id="qrsave" href="#" download="crowd-qr-${esc(e.id)}.png">Save QR</a></div>`);
  drawQR(modalEl); setTimeout(() => { const cv = modalEl.querySelector('.qrbig canvas'), a = modalEl.querySelector('#qrsave'); if (cv && a) try { a.href = cv.toDataURL('image/png') } catch (er) { } }, 80) },
copyQRLink: id => copyText(SITE + '/#show-' + id, 'Show link'),
delCmt: id => { del('comments', id) },
share: id => { const e = E(id); if (!e) return; const url = SITE + '/#show-' + e.id, text = `${e.artist}${e.title ? ' · ' + e.title : ''}, ${fd(e.date, { weekday: 'long' })} at ${V(e.venue).name}`;
  if (navigator.share) navigator.share({ title: e.artist, text, url }).catch(() => { }); else copyText(`${text}. ${url}`, 'Share this show') },
pastShare: k => { const h = HOME_PAST.find(x => x.key === k); if (!h) return; const url = SITE + h.link;
  if (navigator.share) navigator.share({ title: `${h.kick} ${h.say}`, text: h.share, url }).catch(() => { }); else copyText(`${h.share} ${url}`, 'Share this') },
city: (id, b) => { UI.city = UI.city === b.dataset.v && b.tagName !== 'BUTTON' ? 'All' : b.dataset.v; schedule() },
crowd: (id, b) => { UI.crowd = b.dataset.v; schedule() },
wall: (id, b) => { const w = document.getElementById('wall'); if (w) w.scrollBy({ left: +b.dataset.v * w.clientWidth * .8, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }) },
copyLink: id => { const e = E(id); if (e) copyText(SITE + '/#show-' + e.id, 'Link to this show') },
going: id => { setTimeout(() => { const vb = modalEl.querySelector('.viewer [data-act=going]'); if (vb && E(id)) vb.outerHTML = goingBtn(E(id)) }); if (needSignIn('Sign in to say you’re going.')) return; const k = 'go:' + id + '~' + ME.id, ex = S.likes.find(l => l.id === k); if (ex) { del('likes', k); return } put('likes', { id: k, postId: 'go:' + id, by: ME.id, ts: new Date().toISOString() }); toast('You’re going. Make a story card to post it.') },
vote: (id, b) => { if (needSignIn('Sign in to vote.')) return; const k = id + '#vote~' + ME.id, pid = id + '#' + b.dataset.i, ex = S.likes.find(l => l.id === k); if (ex) del('likes', k); if (!ex || ex.postId !== pid) put('likes', { id: k, postId: pid, by: ME.id, ts: new Date().toISOString() }) },
cat: (id, b) => { UI.cat = b.dataset.v; schedule() },
payTab: (id, b) => { UI.payTab = b.dataset.v; schedule() },
checkout: id => { const e = E(id); if (!e) return; if (needSignIn('Sign in to get tickets. Your tickets live in your account.')) return; CO = { e, q: {} };
  openModal(`<div class="mh"><h2>${esc(e.artist)}</h2>${closeX}</div><p class="mut">${esc(fd(e.date, { weekday: 'long' }))} · ${esc(V(e.venue).name)}</p><form data-form="checkout"><div id="co-lines"></div><label style="display:block;margin-top:14px"><span>Name for the guest list</span><input name="name" id="co-name" required autocomplete="name" value="${esc(ME.name)}"></label><div id="co-sum" style="margin-top:14px"></div><p class="note" style="margin-top:10px">${esc(payNote())}</p></form>`); coDraw() },
coStep: (id, b) => { if (!CO) return; const i = +b.dataset.i; CO.q[i] = Math.max(0, (CO.q[i] || 0) + +b.dataset.d); coDraw() },
newEvent: () => openEvent(), editEvent: id => openEvent(id),
addTier: (id, b) => b.closest('.tiers').querySelector('.tlist').insertAdjacentHTML('beforeend', tierRow()),
rmTier: (id, b) => b.closest('.tedit').remove(),
comp: id => { const e = E(id); if (!e || !(e.tiers || []).length) return; openForm({ title: 'Comp tickets', values: { qty: 1, tier: e.tiers[0].name }, fields: [{ n: 'name', l: 'Guest name', req: 1 }, { n: 'email', l: 'Email', t: 'email' }, { n: 'tier', l: 'Tier', t: 'select', o: e.tiers.map(t => [t.name, t.name]) }, { n: 'qty', l: 'Quantity', t: 'number' }], note: `${e.artist} · ${fd(e.date)}. Comps go on the guest list at no charge.`, save: 'Add to guest list',
  onSave: x => { put('orders', { id: 'o' + uid(), eventId: e.id, tier: x.tier, qty: Math.max(1, Math.round(num(x.qty)) || 1), unit: 0, fees: 0, total: 0, name: x.name, email: x.email, status: 'comp', checked: 0, code: 'MTX-' + Math.random().toString(36).slice(2, 8).toUpperCase(), ts: new Date().toISOString() }); toast('Added to the guest list') } }) },
guests: id => { const e = E(id); if (!e) return; const os = S.orders.filter(o => o.eventId === id && o.status !== 'pending' && o.status !== 'expired').sort((a, b) => String(a.name).localeCompare(String(b.name)));
  openModal(`<div class="mh"><h2>Guest list</h2>${closeX}</div><p class="mut">${esc(e.artist)} · ${esc(fd(e.date))} · ${os.filter(o => ACTIVE.includes(o.status)).reduce((a, o) => a + num(o.qty), 0)} people</p>${os.length ? `<table class="stack"><thead><tr><th>Name</th><th>Ticket</th><th class="num">Qty</th><th>Status</th><th></th></tr></thead><tbody>${os.map(o => `<tr><td><b>${esc(o.name)}</b><div class="sm mut">${esc(o.code)}${o.email ? ' · ' + esc(o.email) : ''}</div></td><td>${esc(o.tier)}</td><td class="num">${num(o.qty)}</td><td>${chip(o.status)}</td><td>${ME.admin && o.status !== 'refunded' ? `<button class="btn sm" data-act="refund" data-id="${esc(o.id)}">${o.status === 'paid' ? 'Refund ' + money(o.total, 1) : 'Cancel'}</button>` : ''}</td></tr>`).join('')}</tbody></table><button class="btn" data-act="copyGuests" data-id="${esc(id)}">Copy guest list</button>` : `<p class="empty">${e.ext && !(e.tiers || []).length ? `Tickets for this show are on ${esc(e.ext)}.` : 'No one on the list yet.'}</p>`}`) },
refund: async (id, b) => { const o = row('orders', id); if (!o) return; if (b.dataset.arm !== '1') { b.dataset.arm = '1'; b.textContent = o.status === 'paid' ? 'Tap to refund through Stripe' : 'Tap to confirm'; return } b.disabled = true;
  try { const j = await api('refund', { orderId: id }, true); local('orders', { ...o, status: 'refunded' }); toast(j.refunded ? 'Refunded through Stripe' : 'Canceled'); ACT.guests(o.eventId) } catch (e) { toast(e.message); b.disabled = false } },
copyGuests: id => { const e = E(id); copyText([`${e.artist} · ${fd(e.date)}`, ...S.orders.filter(o => o.eventId === id && ACTIVE.includes(o.status)).sort((a, b) => String(a.name).localeCompare(String(b.name))).map(o => `${o.name} · ${o.tier} × ${o.qty} · ${o.code}`)].join('\n'), 'Guest list') },
doorIn: id => { const o = row('orders', id); if (o && num(o.checked) < num(o.qty)) putSoon('orders', { ...o, checked: num(o.checked) + 1 }) },
doorAll: id => { const o = row('orders', id); if (o) putSoon('orders', { ...o, checked: num(o.qty) }) },
doorUndo: id => { const o = row('orders', id); if (o) putSoon('orders', { ...o, checked: Math.max(0, num(o.checked) - 1) }) },
newStaff: () => openStaff(), editStaff: id => openStaff(id), newShift: () => openShift(), editShift: id => openShift(id),
confirmShift: id => { const s = row('shifts', id); if (s) put('shifts', { ...s, confirmed: !s.confirmed }) },
invInc: id => { const i = row('inventory', id); if (i) putSoon('inventory', { ...i, onHand: num(i.onHand) + 1 }) },
invDec: id => { const i = row('inventory', id); if (i && num(i.onHand) > 0) putSoon('inventory', { ...i, onHand: num(i.onHand) - 1 }) },
newItem: () => openItem(), editItem: id => openItem(id),
copyReorder: () => copyText(['Manifest Texas reorder list', ...S.inventory.filter(i => num(i.onHand) < num(i.par)).map(i => `${i.item}: ${num(i.par) - num(i.onHand)} ${i.unit || ''}${i.vendor ? ' (' + i.vendor + ')' : ''}`)].join('\n'), 'Reorder list'),
newContract: () => openContract(), editContract: id => openContract(id),
offer: id => { const c = row('contracts', id); if (c) docModal('Offer sheet', offerText(c)) },
agreement: id => { const c = row('contracts', id); if (c) docModal('Agreement', agreeText(c)) },
copyDoc: () => { const t = modalEl.querySelector('#doctext'); if (t) copyText(t.value) },
sign: id => { const c = row('contracts', id); if (!c) return; openForm({ title: 'Mark signed', values: { signedBy: c.signedBy || '', signedAt: iso(TODAY) }, fields: [{ n: 'signedBy', l: 'Signed by', full: 1, ph: 'Both signers' }, { n: 'signedAt', l: 'Date signed', t: 'date' }], save: 'Mark signed', onSave: x => { put('contracts', { ...c, ...x, status: 'signed' }); toast('Contract marked signed') } }) },
toLedger: id => { const c = row('contracts', id); if (!c) return; const inc = c.kind === 'partner' || c.kind === 'sponsor'; put('ledger', { id: 'l' + uid(), kind: inc ? 'income' : 'expense', cat: c.kind === 'artist' ? 'Talent' : c.kind === 'venue' ? 'Venue' : c.kind === 'sponsor' ? 'Sponsorship' : c.kind === 'partner' ? 'Partner investment' : 'Other', amount: num(c.guarantee), party: c.party, eventId: c.eventId || '', due: (E(c.eventId) || {}).date || '', status: 'pending', contractId: c.id, note: 'From contract' }); toast(inc ? 'Added to money coming in' : 'Added to bills') },
pay: id => { const l = row('ledger', id); if (l) openPay(l) },
editLedger: id => openLedger(id), newLedger: id => openLedger(null, id),
payStaff: id => { const p = ST(id); const ss = S.shifts.filter(s => s.staffId === id && !s.paid && E(s.eventId) && days(E(s.eventId).date) <= 0); if (!ss.length) return;
  openForm({ title: 'Pay ' + (p ? p.name : 'staff'), values: { method: 'Zelle', paidAt: iso(TODAY) }, fields: [{ n: 'method', l: 'Method', t: 'select', o: O(METH) }, { n: 'paidAt', l: 'Date', t: 'date' }], note: `${ss.length} shift${ss.length > 1 ? 's' : ''} · ${money(ss.reduce((a, s) => a + shiftCost(s), 0), 1)}`, save: 'Mark paid', onSave: x => { ss.forEach(s => put('shifts', { ...s, paid: true, paidAt: x.paidAt, method: x.method })); toast('Staff pay recorded') } }) },
copySettle: id => { const e = E(id); if (!e) return; const s = stats(e), L = l => `${l.cat || 'Other'}${l.party ? ' (' + l.party + ')' : ''}: ${money(l.amount, 1)}`;
  copyText([`SETTLEMENT · ${e.artist} · ${fd(e.date)} · ${V(e.venue).name}`, '', `Tickets issued: ${s.issued}`, `Ticket sales, face value: ${money(s.face, 1)}`, `Buyer fees: ${money(s.fees, 1)}`, ...s.inc.map(L), `TOTAL IN: ${money(s.revenue, 1)}`, '', ...s.exp.map(L), `Staff: ${money(s.staff, 1)}`, `Card processing: ${money(s.proc, 1)}`, `TOTAL OUT: ${money(s.cost, 1)}`, '', `NET: ${money(s.net, 1)}`].join('\n'), 'Settlement') },
newVenue: () => openVenue(), editVenue: id => openVenue(id),
editFees: () => { const s = row('settings', 'main') || { feePct: 8, feeFlat: 1, procPct: 2.9, procFlat: .3 }; openForm({ title: 'Ticket fees', values: s, fields: [{ n: 'feePct', l: 'Buyer fee (%)', t: 'number' }, { n: 'feeFlat', l: 'Buyer fee per ticket ($)', t: 'number' }, { n: 'procPct', l: 'Card processing (%)', t: 'number' }, { n: 'procFlat', l: 'Card processing per order ($)', t: 'number' }], note: 'Buyer fees are added at checkout on paid tickets. Processing is what Stripe keeps; 2.9% + $0.30 is its standard US card rate.', onSave: x => { put('settings', { ...s, ...x, id: 'main' }) } }) },
editBiz: () => { const s = row('business', 'main') || {}; openForm({ title: 'Business details', values: s, fields: [{ n: 'org', l: 'Company', full: 1 }, { n: 'contact', l: 'Contact name' }, { n: 'phone', l: 'Phone', t: 'tel' }, { n: 'email', l: 'Email', t: 'email', full: 1 }, { n: 'partnerships', l: 'Promoter partnerships', t: 'textarea', full: 1 }, { n: 'prior', l: 'Prior shows', full: 1 }], onSave: x => { put('business', { ...s, ...x, id: 'main' }) } }) },
addMember: () => openForm({ title: 'Add to the team', values: { role: 'door' }, fields: [{ n: 'email', l: 'Their email', t: 'email', req: 1, full: 1 }, { n: 'role', l: 'Role', t: 'select', o: [['door', 'Door: check-ins and stock'], ['admin', 'Admin: everything']], full: 1 }], note: 'They need to sign in on the site once before you can add them.', save: 'Add',
  onSave: async x => { const { data, error } = await sb.rpc('set_team_member', { member_email: x.email, member_role: x.role }); if (error) toast(error.message); else if (data === 'not_found') toast('No account with that email yet. Ask them to sign in first.'); else { toast('Added'); loadTeam() } } }),
removeMember: async (id, b) => { if (b.dataset.arm !== '1') { b.dataset.arm = '1'; b.textContent = 'Tap to remove'; return } const { error } = await sb.rpc('set_team_member', { member_email: b.dataset.v, member_role: '' }); if (error) toast(error.message); else { toast('Removed'); loadTeam() } },
exportData: () => { const o = {}; COLS.forEach(c => o[c] = S[c]); copyText(JSON.stringify(o, null, 1), 'All data') }
};
function coDraw() {
  if (!CO) return; const e = CO.e, st = stats(e), tiers = e.tiers || []; let sub = 0, fee = 0, n = 0, paidSel = false; tiers.forEach((t, i) => n += CO.q[i] || 0);
  const capLeft = st.cap ? Math.max(0, st.cap - st.issued) : 99;
  const lines = tiers.map((t, i) => { const sold = st.tier[t.name] || 0, q = CO.q[i] || 0, p = num(t.price), tl = num(t.qty) ? Math.max(0, num(t.qty) - sold) : 99, off = p > 0 && !(CFG && CFG.payments), max = off ? 0 : Math.min(10, tl, capLeft - (n - q)); sub += p * q; fee += feeOf(p) * q; if (p > 0 && q) paidSel = true;
    return `<div class="tier"><div><b>${esc(t.name)}</b><div class="sm mut">${p ? money(p) + ' + ' + money(feeOf(p), 1) + ' fee' : 'Free'}${off ? ' · opens soon' : tl <= 25 ? ` · ${tl ? tl + ' left' : 'sold out'}` : ''}</div></div><div class="step"><button type="button" class="ib" data-act="coStep" data-i="${i}" data-d="-1" aria-label="Fewer ${esc(t.name)}"${q ? '' : ' disabled'}>${I.minus}</button><b aria-live="polite">${q}</b><button type="button" class="ib" data-act="coStep" data-i="${i}" data-d="1" aria-label="More ${esc(t.name)}"${q >= max ? ' disabled' : ''}>${I.plus}</button></div></div>` }).join('');
  const L = modalEl.querySelector('#co-lines'), U = modalEl.querySelector('#co-sum'); if (!L || !U) return; L.innerHTML = lines; const tot = r2(sub + fee);
  U.innerHTML = `<div class="sum">${sub ? `<div><span>Tickets</span><span class="num">${money(sub, 1)}</span></div><div><span>Fees</span><span class="num">${money(fee, 1)}</span></div>` : ''}<div class="tot"><span>Total</span><span class="num">${money(tot, 1)}</span></div></div><button class="btn pri wide" id="co-go" style="margin-top:12px"${n ? '' : ' disabled'}>${n ? (paidSel ? 'Pay ' + money(tot, 1) + ' with Stripe' : `Reserve ${n} spot${n > 1 ? 's' : ''}`) : 'Choose tickets'}</button>` }
const SUB = {
post: async f => { const t = f.elements.text.value.trim(), file = PHOTO && PHOTO.file; if ((!t && !file) || !ME.id) return;
  const o = { id: 'p' + uid(), text: t.slice(0, 600), eventId: f.elements.eventId.value || '', tag: f.elements.tag && TAGS[f.elements.tag.value] ? f.elements.tag.value : '', by: ME.id, brand: !!(f.elements.brand && f.elements.brand.checked), ts: new Date().toISOString() };
  const pl = f.elements.poll ? f.elements.poll.value.split('\n').map(x => x.trim().slice(0, 60)).filter(Boolean).slice(0, 6) : []; if (pl.length > 1) o.poll = pl;
  const code = f.elements.dcode ? f.elements.dcode.value.trim().slice(0, 60) : '', link = f.elements.dlink ? f.elements.dlink.value.trim() : '';
  if (code && !ME.admin) return; if (code) o.drop = true;
  if (file) { const btn = f.querySelector('button.pri'); if (btn) { btn.disabled = true; btn.textContent = 'Uploading…' }
    try { const blob = await shrink(file); if (!blob) throw new Error('shrink');
      if (!sb) o.photo = URL.createObjectURL(blob);
      else { const path = `${ME.id}/${o.id}.jpg`, { error } = await sb.storage.from('crowd').upload(path, blob, { contentType: 'image/jpeg', upsert: false }); if (error) throw error; o.photo = sb.storage.from('crowd').getPublicUrl(path).data.publicUrl; o.photoPath = path } }
    catch (er) { toast('That photo didn’t upload. Try a different one.'); if (btn) { btn.disabled = false; btn.textContent = 'Post' } return }
    URL.revokeObjectURL(PHOTO.url); PHOTO = null }
  if (!o.brand) o.color = myCan(); FRESH = o.id; setTimeout(() => { FRESH = null }, 1500);
  f.reset(); put('posts', o); if (code) put('drops', { id: o.id, code, link: okUrl(link) ? link : '' }) },
recap: async f => { const fmt = f.elements.fmt.value, ids = [...f.querySelectorAll('input[name=pick]:checked')].map(i => i.value), max = fmt === 'story' ? 10 : 6, out = modalEl.querySelector('#rcout');
  if (!ids.length) { toast('Pick at least one post.'); return } const posts = ids.map(id => row('posts', id)).filter(Boolean).slice(0, max); if (ids.length > max) toast(`Using the first ${max} posts.`);
  const btn = f.querySelector('button.pri'); btn.disabled = true; btn.textContent = 'Spraying…';
  try { const c = await mural(posts, { fmt, title: f.elements.title.value.trim() || 'The crowd', sub: f.dataset.sub }), url = c.toDataURL('image/jpeg', .92);
    STORY = await new Promise(r => c.toBlob(b => r(b ? new File([b], 'manifest-wall-mural.jpg', { type: 'image/jpeg' }) : null), 'image/jpeg', .92)); const canShare = !!(STORY && navigator.canShare && navigator.canShare({ files: [STORY] }));
    out.innerHTML = `<img class="muralimg" src="${url}" alt="Wall mural"><p class="note">Post it and tag the people on it. On a phone you can also press and hold the picture to save it.</p><div class="row wrap end">${canShare ? `<button class="btn pri" data-act="recapShare">${I.share}Share</button>` : ''}<a class="btn${canShare ? '' : ' pri'}" href="${url}" download="manifest-wall-mural.jpg">Save image</a></div>`; out.scrollIntoView({ block: 'nearest' }) }
  catch (er) { toast("Couldn't make the mural. Try again.") } btn.disabled = false; btn.innerHTML = `${I.spray}Spray it again` },
crew: f => { const n = f.elements.name.value.trim().slice(0, 40); if (!n || !ME.id) return; const id = 'c' + uid(), ts = new Date().toISOString(); f.reset();
  put('posts', { id, kind: 'crew', name: n, text: '', by: ME.id, ts }); put('likes', { id: 'crew:' + id + '~' + ME.id, postId: 'crew:' + id, by: ME.id, ts }); location.hash = '#crew-' + id },
mix: f => { const g = n => f.elements[n].value.trim(), name = g('name'), link = g('link'); if (!name || !link) return;
  const body = [`Name: ${name}`, `City: ${g('city') || '-'}`, `Instagram: ${g('ig') || '-'}`, `Sound: ${g('sound')}`, `Mix: ${link}`, '', 'Sent from manifesttexas.com'].join('\n'), subj = `Get on a bill: ${name}${g('city') ? ' (' + g('city') + ')' : ''}`;
  const href = `mailto:${MAIL}?subject=${encodeURIComponent(subj)}&body=${encodeURIComponent(body)}`;
  openModal(`<div class="mh"><h2>Almost there</h2>${closeX}</div><p>Your email app should open with this filled in. Hit send there. If nothing opened, copy it and email <b>${esc(MAIL)}</b>.</p><textarea id="doctext" class="doc" rows="8" readonly style="min-height:180px">${esc('Subject: ' + subj + '\n\n' + body)}</textarea><div class="row wrap end"><button type="button" class="btn" data-act="copyDoc">Copy message</button><a class="btn pri" href="${esc(href)}">${I.send}Open email</a></div>`);
  try { location.href = href } catch (e) { } f.reset() },
rsvp: async f => { const id = f.dataset.id, ev = E(id), email = f.elements.email.value.trim(), code = f.elements.code ? f.elements.code.value.trim() : '', btn = f.querySelector('button'); if (!email || btn.disabled) return;
  if (ev && ev.code && code !== String(ev.code)) { toast("That code doesn't work. Check our post and try again."); return }
  const label = btn.textContent; btn.disabled = true; btn.textContent = 'Saving…';
  try { await api('rsvp', { email, show: id, code, website: f.elements.website.value }); RSVPD[id] = email.toLowerCase(); try { localStorage.setItem('mtx-rsvp', JSON.stringify(RSVPD)) } catch (e) { }
    toast(ev && ev.code ? "You're in. Free ticket saved." : id === 'list' ? "You're on the list." : "You're on the list. Pull up!"); schedule() }
  catch (er) { toast(er.message); btn.disabled = false; btn.textContent = label } },
cmt: f => { const t = f.elements.text.value.trim(); if (!t || !ME.id) return; f.reset(); put('comments', { id: 'm' + uid(), postId: f.dataset.id, text: t.slice(0, 300), by: ME.id, ts: new Date().toISOString() }) },
generic: async f => { if (!FORM) return; const r = await FORM.onSave(readForm(f), f); if (r !== false) closeModal() },
signin: async f => { const email = f.elements.email.value.trim(); const btn = f.querySelector('button'); btn.disabled = true; btn.textContent = 'Sending…';
  const { error } = await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: location.origin + '/' } });
  if (error) { toast(/rate/i.test(error.message) ? 'Too many tries. Wait a minute and try again.' : error.message); btn.disabled = false; btn.textContent = 'Email me a sign-in code'; return }
  UI.siEmail = email;
  modalEl.querySelector('.sheet').innerHTML = `<div class="mh"><h2>Check your email</h2>${closeX}</div><p>We sent a sign-in email to <b>${esc(email)}</b>. Type the code from it here, or tap the link in the email.</p><form data-form="code"><label><span>Code</span><input id="si-code" name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="10" required></label><button class="btn pri wide" style="margin-top:12px">Sign in</button></form><button type="button" class="btn wide" data-act="signin" style="margin-top:10px">Use a different email</button>` },
code: async f => { const token = f.elements.code.value.replace(/\s/g, ''); const btn = f.querySelector('button'); btn.disabled = true;
  const { error } = await sb.auth.verifyOtp({ email: UI.siEmail, token, type: 'email' });
  if (error) { toast('That code did not work. Check it or request a new one.'); btn.disabled = false; return } closeModal() },
profile: async f => { const name = f.elements.name.value.trim().slice(0, 60); if (!name) return; const { error } = await sb.from('profiles').upsert({ id: ME.id, name }); if (error) { toast(failMsg(error)); return } ME.name = name; NAMES[ME.id] = name; closeModal(); toast('Saved'); schedule() },
checkout: async f => {
  if (!CO) return; const e = CO.e, name = f.elements.name.value.trim(); const items = (e.tiers || []).map((t, i) => ({ tier: t.name, qty: CO.q[i] || 0 })).filter(x => x.qty > 0); if (!items.length || !name) return;
  const btn = modalEl.querySelector('#co-go'); if (btn) { btn.disabled = true; btn.textContent = 'One moment…' }
  try {
    const j = await api('checkout', { eventId: e.id, items, name }, true);
    if (j.url) { location.href = j.url; return }
    (j.orders || []).forEach(o => local('orders', { ...o, buyer: ME.id })); schedule();
    modalEl.querySelector('.sheet').innerHTML = `<div class="mh"><h2>You're in</h2>${closeX}</div><p class="mut">Show this code at the door. It's saved under My tickets too.</p><div class="stubs">${(j.orders || []).map(stub).join('')}</div><a class="btn wide" href="#tickets" data-act="close">See my tickets</a>`; CO = null; drawQR(modalEl);
  } catch (err) { toast(err.message); if (btn) { btn.disabled = false; coDraw() } } }
};

/* ---------- render ---------- */
const LEGACY = { top: 'feed', next: 'feed', upcoming: 'shows', past: 'shows', agency: 'about', contact: 'about' };
function route() { let h = location.hash.slice(1) || 'feed'; if (LEGACY[h]) h = LEGACY[h]; if (h.startsWith('show-')) return ['show', h.slice(5)]; if (h.startsWith('crew-')) return ['crew', h.slice(5)]; if (h.startsWith('crowd-')) return ['crowd', h.slice(6)]; if (h === 'hq' || h.startsWith('hq-')) return ['hq', h.slice(3) || 'overview']; return [['feed', 'shows', 'crowd', 'tickets', 'about', 'me'].includes(h) ? h : 'feed'] }
function keep() { const a = document.activeElement, vals = {}; main.querySelectorAll('input[id],select[id],textarea[id]').forEach(el => vals[el.id] = el.type === 'checkbox' ? el.checked : el.value); let ss = null, se = null; try { ss = a.selectionStart; se = a.selectionEnd } catch (e) { } return { vals, id: a && main.contains(a) ? a.id : null, ss, se } }
function restore(k) { for (const [id, v] of Object.entries(k.vals)) { const el = document.getElementById(id); if (!el || !main.contains(el)) continue; if (el.type === 'checkbox') el.checked = v; else if (el.tagName !== 'SELECT' || (!el.dataset.chg && [...el.options].some(o => o.value === v))) el.value = v }
  if (k.id) { const el = document.getElementById(k.id); if (el && main.contains(el)) { el.focus({ preventScroll: true }); try { if (k.ss != null) el.setSelectionRange(k.ss, k.se) } catch (e) { } } } }
function render() {
  const [v, arg] = route(), key = v + ':' + (arg || ''), same = key === last, k = same ? keep() : null;
  if (!same && v === 'crowd') UI.crowd = arg || 'all'; if (!same && v === 'show') UI.thr = 'all';
  // five tabs on a phone: Home, Shows, Live, Crowd, More. Artists, creators, the mix competition and the agency live under More.
  const nav = [['feed', 'Home', I.feed], ['shows', 'Shows', I.cal], ['live', 'Live', I.live], ['crowd', 'Crowd', I.crowd], ['tickets', 'Tickets', I.ticket], ['about', 'More', I.info]];
  if (!LIVE()) nav.splice(4, 1); else if (ME.team) nav.push(['hq', ME.admin ? 'HQ' : 'Door', I.hq]);
  document.getElementById('nav').innerHTML = nav.map(([n, l, i]) => n === 'live' ? `<a href="${LIVE_SITE}" ${NEWTAB} class="navlive" title="Manifest Texas Live">${i}<span>${l}${LIVENOW.live.length ? '<i class="ldot" aria-label="live now"></i>' : ''}</span></a>` : n === 'artists' ? `<a href="/artists" title="For artists: how it works">${i}<span>${l}</span></a>` : n === 'creators' ? `<a href="/creators" title="For content creators: how it works">${i}<span>${l}</span></a>` : `<a href="#${n === 'hq' && ME.team && !ME.admin ? 'hq-door' : n}"${v === n || (n === 'shows' && v === 'show') ? ' aria-current="page"' : ''}>${i}<span>${l}</span></a>`).join('');
  const m = document.getElementById('mode'); m.hidden = true;
  const nx = upcoming().filter(isPublic)[0], gt = document.getElementById('gettix');
  if (gt) { const ext = nx && !(nx.tiers || []).length && okUrl(nx.extUrl); gt.href = !nx ? '#shows' : ext ? nx.extUrl : '#show-' + nx.id; if (ext) { gt.target = '_blank'; gt.rel = 'noopener' } else { gt.removeAttribute('target') } gt.textContent = nx ? (nx.code ? 'Free tickets' : nx.rsvp ? 'RSVP' : 'Get tickets') : 'Shows' }
  document.getElementById('acct').innerHTML = MODE !== 'live' ? '' : ME.id ? `<a class="acct" href="#me" aria-label="Your crowd profile"${v === 'me' ? ' aria-current="page"' : ''}>${esc(initials(ME.name || ME.email))}</a>` : `<button class="btn sm" data-act="signin">Sign in</button>`;
  main.innerHTML = MODE === 'loading' ? '<p class="mut">Loading Manifest Texas…</p>' : v === 'feed' ? vFeed() : v === 'shows' ? vShows() : v === 'show' ? vShow(arg) : v === 'crowd' ? vCrowd() : v === 'me' ? vMe() : v === 'crew' ? vCrew(arg) : v === 'tickets' ? vTickets() : v === 'about' ? vAbout() : vHQ(HQ[arg] ? arg : 'overview');
  if (k) restore(k); else if (last) window.scrollTo(0, 0);
  if (!same) { const raw = location.hash.slice(1); if (['past', 'agency', 'contact'].includes(raw)) { const t = document.getElementById(raw); if (t) setTimeout(() => t.scrollIntoView(), 0) } }
  const ev = v === 'show' && E(arg); document.title = ev ? `${ev.artist}${ev.title ? ' · ' + ev.title : ''} · ${fd(ev.date)} · Manifest Texas` : v === 'shows' ? 'Shows · Manifest Texas' : v === 'about' ? 'About · Manifest Texas' : v === 'crowd' ? 'The crowd · Manifest Texas' : v === 'me' ? 'Your crowd profile · Manifest Texas' : v === 'crew' ? ((row('posts', arg) || {}).name || 'Crew') + ' · Manifest Texas' : v === 'tickets' ? (LIVE() ? 'My tickets · Manifest Texas' : 'Tickets · Manifest Texas') : v === 'hq' ? 'HQ · Manifest Texas' : 'Manifest Texas | Live shows in Austin, Dallas, San Antonio & Houston';
  last = key; drawQR(main); rollAll(main); seoEvents() }
// search engines: the upcoming shows as MusicEvent data, built from the same list the page shows, so no past date lingers in the HTML
let LDKEY = '';
function seoEvents() {
  if (MODE === 'loading') return;
  const up = upcoming().filter(isPublic).filter(e => e.status !== 'past').slice(0, 12), key = up.map(e => e.id + e.date + (e.extUrl || '')).join('|');
  if (key === LDKEY) return; LDKEY = key;
  const tz = (d, t) => { const m = +String(d).slice(5, 7); return `${d}T${t || '20:00'}:00${m > 3 && m < 11 ? '-05:00' : '-06:00'}` };
  const abs = u => !u ? '' : /^https?:/.test(u) ? u : 'https://manifesttexas.com' + u;
  const ev = e => { const v = V(e.venue), page = 'https://manifesttexas.com/#show-' + e.id, end = e.ends && e.doors && e.ends < e.doors ? new Date(Date.parse(e.date) + 864e5).toISOString().slice(0, 10) : e.date;
    const price = (e.tiers || []).map(t => num(t.price)).filter(x => x >= 0).sort((a, b) => a - b)[0];
    return { '@type': 'MusicEvent', name: `${e.sub ? e.sub + ' ' : ''}${e.artist}${e.title ? ': ' + e.title : ''}`, startDate: tz(e.date, e.doors), ...(e.ends ? { endDate: tz(end, e.ends) } : {}),
      eventStatus: 'https://schema.org/EventScheduled', eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode', organizer: { '@id': 'https://manifesttexas.com/#org' },
      performer: (e.lineup && e.lineup.length ? e.lineup : [e.artist]).map(n => ({ '@type': 'MusicGroup', name: n })),
      location: { '@type': 'Place', name: v.name, address: v.address || v.city || 'Texas' }, image: abs(e.flyer || e.thumb) || undefined, url: page,
      offers: { '@type': 'Offer', url: okUrl(e.extUrl) ? e.extUrl : page, ...(price != null ? { price: String(price), priceCurrency: 'USD' } : {}), availability: e.status === 'sold-out' ? 'https://schema.org/SoldOut' : 'https://schema.org/InStock' } } };
  let el = document.getElementById('ld-events');
  if (!up.length) { if (el) el.remove(); return }
  if (!el) { el = document.createElement('script'); el.type = 'application/ld+json'; el.id = 'ld-events'; document.head.appendChild(el) }
  el.textContent = JSON.stringify({ '@context': 'https://schema.org', '@graph': up.map(ev) });
}
let raf = 0; function schedule() { if (!raf) raf = requestAnimationFrame(() => { raf = 0; render() }) }

/* ---------- events ---------- */
document.addEventListener('click', e => { if (e.target === modalEl) { closeModal(); return } const b = e.target.closest('[data-act]'); if (!b) return; const fn = ACT[b.dataset.act]; if (!fn) return; if (b.tagName !== 'A') e.preventDefault(); fn(b.dataset.id, b, e) });
document.addEventListener('submit', e => { const f = e.target, k = f.dataset && f.dataset.form; if (!k) return; e.preventDefault(); SUB[k] && SUB[k](f) });
document.addEventListener('input', e => { if (e.target.dataset && e.target.dataset.inp === 'door') { UI.door = e.target.value; schedule() } });
document.addEventListener('change', e => { const k = e.target.dataset && e.target.dataset.chg; if (k) { UI[k] = e.target.value; schedule() } else if (e.target.id === 'f-upload') uploadFlyer(e.target.files && e.target.files[0]); else if (e.target.dataset && e.target.dataset.photo) { const fl = e.target.files && e.target.files[0]; if (!fl) return; if (!/^image\//.test(fl.type)) { toast('Pick a photo.'); return } if (fl.size > 25 * 1024 * 1024) { toast('That photo is too big.'); return } if (PHOTO) URL.revokeObjectURL(PHOTO.url); PHOTO = { file: fl, url: URL.createObjectURL(fl) }; schedule() } });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !modalEl.hidden) closeModal(); else if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('[role=button][data-act]')) { e.preventDefault(); e.target.dispatchEvent(new MouseEvent('click', { bubbles: true })) } });
window.addEventListener('hashchange', () => { if (/access_token|error_description/.test(location.hash)) return; closeModal(); render() });

/* ---------- boot ---------- */
async function setSession(s) {
  ME.id = s && s.user ? s.user.id : null; ME.email = s && s.user ? s.user.email || '' : ''; ME.write = !!ME.id; ME.team = false; ME.admin = false; ME.name = ''; UI.team = null;
  if (ME.id) {
    const [{ data: t }, { data: p }] = await Promise.all([sb.from('team').select('role').eq('user_id', ME.id).maybeSingle(), sb.from('profiles').select('name').eq('id', ME.id).maybeSingle()]);
    ME.team = !!t; ME.admin = !!t && t.role === 'admin'; ME.name = (p && p.name) || ''; if (ME.name) NAMES[ME.id] = ME.name;
  }
}
async function snapshot(mode) { MODE = mode || 'public'; try { const j = await (await fetch('/public-snapshot.json', { cache: 'no-cache' })).json(); COLS.forEach(c => { if (j[c]) S[c] = j[c] }) } catch (e) { } schedule() }
async function paidReturn() {
  const sid = new URLSearchParams(location.search).get('paid'); if (!sid) return;
  history.replaceState(null, '', location.pathname + (location.hash || '#tickets')); toast('Confirming your payment…');
  for (let i = 0; i < 8; i++) {
    try { const j = await api('confirm', { sessionId: sid }); if (j.paid) { const { data } = await sb.from('orders').select('id,data,buyer_id').eq('stripe_session', sid); (data || []).forEach(r => local('orders', toRec('orders', r))); schedule(); toast("Payment received. You're in."); return } } catch (e) { }
    await sleep(2500) }
  toast('Your payment is still processing. Tickets appear under My tickets when it clears.') }
async function boot() {
  if (window.MTX_DEMO) { const j = window.MTX_DEMO; COLS.forEach(c => { if (j[c]) S[c] = j[c] }); Object.assign(NAMES, j.names || {}); Object.assign(LV, j.levels || {}); DEMO = true; MODE = 'live'; ME.id = 'you'; ME.name = 'You'; ME.write = true; NAMES.you = 'You';
    document.body.insertAdjacentHTML('afterbegin', '<div class="demo">Preview of the new site. Fan posts, votes and taps here are samples and stay on this screen.</div>'); render(); return }
  render(); loadLiveNow(); setInterval(() => { if (!document.hidden) loadLiveNow() }, 120000);
  try { CFG = await (await fetch('/api/config', { cache: 'no-store' })).json() } catch (e) { CFG = null }
  if (!CFG || !CFG.supabaseUrl || !CFG.supabaseAnonKey) return snapshot('public');
  try { const { createClient } = await import(SUPA_ESM); sb = createClient(CFG.supabaseUrl, CFG.supabaseAnonKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'implicit' } }) }
  catch (e) { console.error(e); return snapshot('public') }
  MODE = 'live';
  const { data } = await sb.auth.getSession(); await setSession(data && data.session);
  if (/access_token|error_description/.test(location.hash)) history.replaceState(null, '', location.pathname + '#feed');
  sb.auth.onAuthStateChange((evt, s) => { const id = s && s.user ? s.user.id : null; if (id === ME.id) return; setTimeout(async () => { await setSession(s); await loadAll(); subscribe(); schedule(); if (id && !ME.name) openAccount(true) }, 0) });
  await loadAll(); subscribe(); schedule(); setInterval(loadLevels, 5 * 60 * 1000);
  paidReturn();
}
boot();
