// One way to say when a show is, for every page, share text and calendar. Tested in showtime.test.mjs (daylight saving, half-hour zones, next day).
// The rule: the reader's own time first. The show's home time (US Central) stands beside it only when the two clocks differ.
// Where the reader isn't known (a shared post, a story picture, an email to someone whose zone we never got): home time with its zone
// spelled out, never a bare "8 PM", and never just "CT" (in most of Europe and Africa "Central time" is a different clock).
// Plain JS, no imports, runs in the browser and in Node (server emails). Every clock comes from Intl, so daylight saving is always right.
export const HOME = 'America/Chicago', HOME_US = 'CT', HOME_WORLD = 'US Central';
const DAY = 864e5, two = n => String(n).padStart(2, '0');

/* ---------- the reader ---------- */
const okZone = z => { try { return !!z && !!new Intl.DateTimeFormat('en-US', { timeZone: z }) } catch { return false } };
export const cleanZone = z => typeof z === 'string' && z.length < 60 && okZone(z) ? z : '';   // for the server: a zone sent by a form
export const myZone = () => { try { return cleanZone(Intl.DateTimeFormat().resolvedOptions().timeZone) } catch { return '' } };   // send this with every sign-up
const myLang = () => (typeof navigator !== 'undefined' && (navigator.languages && navigator.languages[0] || navigator.language)) || 'en-US';
const h24 = lang => { try { return /^h2[34]$/.test(new Intl.DateTimeFormat(lang, { hour: 'numeric' }).resolvedOptions().hourCycle) } catch { return false } };
const US_ZONE = /^US\/|^Pacific\/Honolulu$|^America\/(New_York|Chicago|Denver|Los_Angeles|Phoenix|Detroit|Boise|Anchorage|Juneau|Nome|Sitka|Metlakatla|Yakutat|Menominee|Puerto_Rico|Indiana|Kentucky|North_Dakota)/;   // where people know what "CT" is
const usOrder = lang => /-(US|CA|PH|PR|GU|VI)\b/i.test(lang) || !/-/.test(lang) && /^en/i.test(lang);   // Jan 30; everyone else reads 30 Jan

/* ---------- clocks ---------- */
const F = {}, fmt = z => F[z] || (F[z] = new Intl.DateTimeFormat('en-US', { timeZone: z, hourCycle: 'h23', year: 'numeric', month: 'short', day: 'numeric', weekday: 'short', hour: '2-digit', minute: '2-digit' }));
// what a wall clock in that zone shows at that moment
function wall(ms, z) {
  const p = Object.fromEntries(fmt(z).formatToParts(new Date(ms)).map(x => [x.type, x.value])), h = +p.hour % 24, mo = 'JanFebMarAprMayJunJulAugSepOctNovDec'.indexOf(p.month) / 3;
  return { y: +p.year, mo, mon: p.month, d: +p.day, wd: p.weekday, h, m: +p.minute, utc: Date.UTC(+p.year, mo, +p.day, h, +p.minute), n: Date.UTC(+p.year, mo, +p.day) / DAY };
}
const off = (ms, z) => wall(ms, z).utc - Math.floor(ms / 6e4) * 6e4;
// a wall time in Texas (how the control room types it: '2027-01-30', '20:00') as a moment. A time that spring skips (2:30 AM on the night clocks go
// forward) means the same moment an hour later on the clock; a time that autumn repeats means the first one, or the first one at or after `from`.
export function homeToMs(ymd, hm, from = -Infinity, z = HOME) {
  const [y, mo, d] = String(ymd).split('-').map(Number), [h, m] = String(hm).split(':').map(Number), w = Date.UTC(y, mo - 1, d, h, m);
  const T = [...new Set([w - off(w - DAY, z), w - off(w + DAY, z)])].filter(t => wall(t, z).utc === w).sort((a, b) => a - b);
  return T.length ? T.find(t => t >= from) || T[0] : w - off(w - DAY, z);
}
const nextDay = ymd => new Date(Date.parse(ymd + 'T12:00:00Z') + DAY).toISOString().slice(0, 10);

/* ---------- the words ---------- */
const dial = (w, day24) => day24 ? `${two(w.h)}:${two(w.m)}` : `${w.h % 12 || 12}${w.m ? ':' + two(w.m) : ''} ${w.h < 12 ? 'AM' : 'PM'}`;
const date = (w, us, year) => us ? `${w.wd}, ${w.mon} ${w.d}${year ? ', ' + w.y : ''}` : `${w.wd} ${w.d} ${w.mon}${year ? ' ' + w.y : ''}`;

// showTime(iso, { tz, lang, now }) -> everything a page needs. tz and lang default to this phone's own.
export function showTime(iso, o = {}) {
  const ms = typeof iso === 'number' ? iso : Date.parse(iso || ''); if (!Number.isFinite(ms)) return { ok: false, same: true, short: '', line: '', main: '', home: '', day: '', soon: '', share: '', tile: null, datetime: '' };
  const known = cleanZone(o.tz === undefined ? myZone() : o.tz), z = known || HOME, lang = o.lang || myLang(), now = o.now || Date.now(), us = usOrder(lang), b24 = h24(lang);
  const me = wall(ms, z), hm = wall(ms, HOME), t = wall(now, z), same = me.utc === hm.utc, year = Math.abs(ms - now) > 300 * DAY;
  const here = US_ZONE.test(z), zone = here ? HOME_US : HOME_WORLD, day = date(me, us, year), at = dial(me, b24);
  const home = same ? '' : `${me.n !== hm.n ? hm.wd + ' ' : ''}${dial(hm, b24)} ${zone}`, main = `${day}, ${at}`, left = ms - now, n = me.n - t.n;
  const soon = left <= 0 ? 'Any minute' : left < 36e5 ? `In ${Math.max(1, Math.round(left / 6e4))} min` : n === 0 ? me.h >= 17 || me.h < 5 ? 'Tonight' : 'Today' : n === 1 ? me.h < 5 ? 'Tonight, after midnight' : 'Tomorrow' : `In ${n} days`;
  return {
    ok: true, same, main, home, day, at, soon, datetime: new Date(ms).toISOString(),
    short: same && here ? `${main} ${zone}` : `${main} your time`,                            // cards and rows
    line: same ? here ? `${main} ${zone}` : `${main} your time` : `${main} your time (${home})`,   // a show's own page, the ticket, the buy bar
    share: shareTime(ms, year),                                                                // anything that leaves the phone
    tile: { top: us ? `${me.wd}, ${me.mon}` : `${me.wd} ${me.mon}`, big: String(me.d), zone: same && here ? 'Central time' : 'Your time', clock: at, under: home }   // the home page's three boxes
  };
}
// The reader isn't known: home time, zone in full, and two clocks that place everyone else.
export function shareTime(iso, year) {
  const ms = typeof iso === 'number' ? iso : Date.parse(iso || ''); if (!Number.isFinite(ms)) return '';
  const h = wall(ms, HOME), one = (z, name) => { const w = wall(ms, z); return `${dial(w)}${w.n !== h.n ? ' ' + w.wd : ''} ${name}` };
  return `${date(h, true, year)}, ${dial(h)} ${HOME_WORLD} (${one('America/New_York', 'New York')}, ${one('Europe/London', 'London')})`;
}
// The end of a day in Texas, for "last day to apply": a moment, so it can be shown in the reader's time too.
export const endOfDay = ymd => homeToMs(nextDay(ymd), '00:00') - 6e4;

/* ---------- set times: lineup lines like "8:00 PM – 9:30 PM · TRYPT" (Central) as moments, in order, past midnight and through a clock change ---------- */
const SET = /^(\d{1,2}):(\d{2}) ?([ap])\.?m\.?(?: ?[–—-] ?(\d{1,2}):(\d{2}) ?([ap])\.?m\.?)? ?(?:·|\||[–—-]) ?(.*)$/i, to24 = (h, m, ap) => `${two(+h % 12 + (/p/i.test(ap) ? 12 : 0))}:${m}`;
export function setTimes(startsAt, lineup = []) {
  const start = Date.parse(startsAt || ''); if (!Number.isFinite(start)) return [];
  const s = wall(start, HOME), day = `${s.y}-${two(s.mo + 1)}-${two(s.d)}`, out = []; let last = start - 6 * 36e5;
  for (const raw of lineup) {
    const m = SET.exec(String(raw || '').trim()); if (!m) { out.push({ name: String(raw || '').trim(), a: 0, b: 0 }); continue }
    const ha = to24(m[1], m[2], m[3]); let d = day, a = homeToMs(d, ha, last); if (a < start - 6 * 36e5) { d = nextDay(day); a = homeToMs(d, ha, last) }
    let b = a + 36e5; if (m[4]) { const hb = to24(m[4], m[5], m[6]); b = homeToMs(d, hb, a + 1); if (b <= a) b = homeToMs(nextDay(d), hb, a + 1) }
    out.push({ name: m[7].trim() || String(raw).trim(), a, b }); last = a;
  }
  return out;
}

/* ---------- the short names most pages use ---------- */
export const day = iso => showTime(iso).day;      // Sat, Jan 30  (Sun 31 Jan in London)
export const clock = iso => showTime(iso).at;     // 8 PM  (02:00 in London)
export const both = iso => showTime(iso).home;    // '' for people on Texas time, else the show's own clock: Sat 8 PM US Central
