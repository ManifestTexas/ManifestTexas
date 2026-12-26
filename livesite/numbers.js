// Analytics. In the Studio: a channel's own page and shows (managers and agents see it too, without the money). In the control room: everything on Manifest, with
// the record at the top to turn from one channel to the next; what shows there is what that channel sees itself. The numbers come from api/stats.js (lib/stats.js
// says what's kept, and why it's only counts), the charts from plot.js, the made-up numbers for a look ahead from sample2.js, always with "Sample" on them.
import { $, api, esc, store, modal, copy, when, every, busy } from './common.js';
import { ic } from './icons.js';
import { plural } from './sheets.js';
import { trend, week, disc, spark, fine, money, date, busiest, DAYS, hour } from './plot.js';

const SRC = { ig: 'Instagram', tt: 'TikTok', yt: 'YouTube', fb: 'Facebook', x: 'X', th: 'Threads', sn: 'Snapchat', wa: 'WhatsApp', dc: 'Discord', rd: 'Reddit', lt: 'Linktree', sp: 'Spotify', sc: 'SoundCloud', po: 'Posh', go: 'Google and other search', em: 'Email', mx: 'manifesttexas.com', web: 'Another website', link: 'A shared link, a text or a QR code', team: 'A team member’s link', rec: 'The record on Channels', home: 'Manifest’s home page', soc: 'Manifest Social', vr: 'The VR venue', site: 'Elsewhere on Manifest' };
const DEV = { ph: 'Phone', pc: 'Computer', tb: 'Tablet', vr: 'VR headset' };
const TAP = { sp: 'Played your Spotify', sc: 'Played your SoundCloud', ig: 'Opened your Instagram', wb: 'Opened your website', sh: 'Shared your page' }, TAPS = { sp: 'Played Spotify', sc: 'Played SoundCloud', ig: 'Opened an Instagram', wb: 'Opened a website', sh: 'Shared a channel' };
const FIRST = { uv: 'No visits yet. The line starts with the first one.', min: 'Nothing watched yet. The line starts with the first minute.', rec: 'No stops yet. The line starts with the first one.', fol: 'No change in the last # days.', tix: 'No tickets in the last # days.', cash: 'No sales in the last # days.' };
const PAGE = { home: 'Home', channels: 'Channels', channel: 'A channel’s page', show: 'A show’s page', vr: 'VR rooms', social: 'Social', compete: 'Competitions', tickets: 'Tickets', start: 'Start a channel', other: 'Other pages' };
const SPAN = [7, 28, 90], pct = (a, b) => b ? Math.round(a / b * 100) : 0, mins = m => m < 600 ? `${fine(m)} min` : `${fine(m / 60)} hours`, people = n => `${fine(n)} ${n === 1 ? 'person' : 'people'}`;
const signed = v => (v > 0 ? '+' : v < 0 ? '−' : '') + fine(Math.abs(v)), column = m => m[0] === 'fol' ? 'New followers' : m[1];   // m: a line of METRIC()
const tri = up => `<svg viewBox="0 0 10 8" aria-hidden="true"><path d="${up ? 'M5 0l5 8H0z' : 'M5 8 0 0h10z'}"/></svg>`;

// demo: the made-up numbers alone, for somebody with no channel (/demo/numbers)
export async function analytics({ app, nav, token, DJ, me, demo }) {
  let days = SPAN.includes(store.get('mtl:andays')) ? store.get('mtl:andays') : 28, pick = 'uv', ch = DJ ? 'me' : 'all', sample = !!demo, R = null, rec = null, chans = [], turn = 0; const open = new Set();
  const seen = new Map(), own = DJ, ask = b => api('/api/stats', b, { headers: { authorization: 'Bearer ' + token } });
  const here = () => app.querySelector('.an'), handle = () => DJ ? me && me.dj && me.dj.handle : (chans.find(c => c.id === ch) || {}).handle;
  app.innerHTML = `${nav}<div class="pagehead"><h1>Analytics</h1></div><div class="an">${DJ ? '' : `<section class="rc pick" id="anRc" aria-label="Turn the record to change whose numbers these are"><div class="rc-ring"></div><div class="rc-w"><button type="button" class="rc-b" data-by="-1" aria-label="Previous"><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="m14.5 5.5-6.5 6.5 6.5 6.5"/></svg></button><div class="rc-t" id="anWho" aria-live="polite"><h2>Everything on Manifest</h2><p>Every page, channel and show</p></div><button type="button" class="rc-b" data-by="1" aria-label="Next"><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="m9.5 5.5 6.5 6.5-6.5 6.5"/></svg></button></div></section>`}
    <div class="an-top"><div class="an-d" role="group" aria-label="How far back">${SPAN.map(d => `<button type="button" data-d="${d}" aria-pressed="${d === days}">${d} days</button>`).join('')}</div></div><div id="anB"><div class="empty ld" style="min-height:420px"></div></div></div>`;
  const root = here(), body = $('#anB', root), alive = () => root.isConnected;

  /* ---------- what the numbers are called ---------- */
  const all = () => !DJ && ch === 'all', mt = () => !DJ && ch === 'mt', your = () => DJ ? 'your' : all() || mt() ? '' : 'their';
  const METRIC = () => [
    ['uv', 'Visitors', all() ? 'on the site' : mt() ? 'opened a show’s page' : `opened ${your()} page or a show`, fine],
    ['fol', 'Followers', `${R.tot.fol ? signed(R.tot.fol) : 'none new'} in the last ${R.days.length} days`, signed, fine(R.followers)],
    ['tix', 'Tickets', 'free and paid', fine],
    ['min', 'Watched', 'live and replays', mins],
    ...(R.tot.cash === undefined ? [] : [['cash', all() || mt() ? 'Sales' : own ? 'You earned' : 'They earned', all() || mt() ? 'before anyone’s share' : 'after every cut', money]]),
    ...(mt() ? [] : [['rec', all() ? 'Stops on the record' : `Stopped on ${own ? 'you' : 'them'}`, 'spinning the record on Channels', fine]]),
  ].filter(m => !(mt() && m[0] === 'fol'));
  const COUNTED = new Set(['uv', 'min', 'rec']), start = k => { if (!COUNTED.has(k)) return 0; const i = R.since ? R.days.findIndex(d => d >= R.since) : -1; return i < 0 ? R.days.length - 1 : i }, fair = k => !COUNTED.has(k) || R.since && R.since <= R.before;
  function change(k, f) {   // with few people it says how many, not a percent
    if (k === 'fol' || !fair(k)) return ''; const a = R.tot[k], b = R.old[k], d = a - b; if (!d) return b ? '<em>Same as before</em>' : ''; const t = Math.abs(b) >= 20 && k !== 'cash' || Math.abs(b) >= 5000 ? Math.abs(Math.round(d / b * 100)) + '%' : f(Math.abs(d)); return `<em class="${d > 0 ? 'up' : 'dn'}">${tri(d > 0)}<span class="sr">${d > 0 ? 'Up' : 'Down'} </span>${t}</em>`;
  }

  /* ---------- in a few words, only what the numbers can carry ---------- */
  function words() {
    const n = R.tot.uv, o = R.old.uv, S = [], top = R.src[0], came = R.src.reduce((t, x) => t + x[1], 0), b = busiest(R.week), [c, [, c2] = []] = R.city.filter(x => x[0]), where = all() ? 'came to Manifest' : mt() ? 'opened one of your shows' : `opened ${your()} page or a show`;
    if (!n) return `<p class="an-say">${all() ? 'Nobody has been counted yet.' : `Nobody has ${where} ${R.since ? `since counting started${date(R.since) === date(R.days[R.days.length - 1]) ? ' today' : ` on ${date(R.since)}`}` : 'yet'}.`}${DJ ? ' Share your link and the numbers start here.' : ''}</p>${handle() ? `<div class="an-link"><code>manifesttexaslive.com/artist/${esc(handle())}</code><button type="button" class="btn" data-copy>${ic('copy')}Copy</button></div>` : ''}${sample ? '' : `<p class="an-see">${see}</p>`}`;
    const d = n - o; S.push(`<b>${people(n)}</b> ${where} in the last ${R.days.length} days${fair('uv') && o ? d ? `, ${o >= 20 ? Math.abs(Math.round(d / o * 100)) + '%' : fine(Math.abs(d))} ${d > 0 ? 'more' : 'fewer'} than the ${R.days.length} days before` : ', the same as the time before' : ''}.`);
    if (top && came >= 5 && top[1] / came > .2 && top[1] > ((R.src[1] || [])[1] || 0)) { const from = top[0] === 'link' ? 'a link someone shared' : top[0] === 'rec' ? 'the record on Channels' : top[0] === 'go' ? 'a search' : esc(SRC[top[0]] || 'elsewhere'); S.push(`${top[1] / came > .5 ? 'Most' : 'More'} visits came from ${from}${top[1] / came > .5 ? '' : ' than anywhere else'}.`) }
    const week1 = R.since && R.since <= (R.days[R.days.length - 7] || '');   // a week of counting before calling any hour the busiest
    if (week1 && b.all >= 40 && b.n >= 4) S.push(`${DAYS[b.day]} around ${hour(b.hour)} is the busiest time.`); else if (c && came >= 10 && c[1] > (c2 || 0)) S.push(`${esc(c[0])} is the top city.`);
    return `<p class="an-say">${S.join(' ')}</p>`;
  }
  const see = '<button type="button" class="btn" data-sample>See it with sample numbers</button>';
  const bars = (L, name, of, more = 6) => { const t = of || L.reduce((a, x) => a + x[1], 0), top = Math.max(1, ...L.map(x => x[1])), a = L.slice(0, more), rest = L.slice(more).reduce((s, x) => s + x[1], 0); if (rest) a.push(['', rest]); return `<ul class="an-b">${a.map(([k, v]) => `<li><span>${esc(k === '' ? 'Everywhere else' : name(k))}</span><b>${fine(v)}<i>${pct(v, t)}%</i></b><div style="width:${Math.max(1.5, v / Math.max(top, rest) * 100)}%"></div></li>`).join('')}</ul>` };
  const sec = (h, html, sub = '') => `<section class="an-s"><h2>${h}</h2>${sub ? `<p class="an-u">${sub}</p>` : ''}${html}</section>`;

  const five = (L, row, tag, cls, id) => `<${tag} class="${cls}">${L.slice(0, open.has(id) ? 99 : 5).map(row).join('')}</${tag}>${L.length > 5 && !open.has(id) ? `<button type="button" class="btn an-m0" data-more="${id}">Show all ${L.length}</button>` : ''}`;
  const showRow = s => { const live = s.status === 'live', soon = s.status === 'scheduled', N = [s.visits && `${fine(s.visits)} opened it`, s.got && plural(s.got, 'ticket'), s.watched && `${fine(s.watched)} watched`, s.avg && `${s.avg} min each`].filter(Boolean);
    return `<li><button type="button" data-show="${esc(s.id)}">${s.curve.length > 2 ? '<canvas class="an-r" aria-hidden="true"></canvas>' : `<span class="an-r no" aria-hidden="true">${s.at ? esc(when(s.at, { noTime: true }).replace(/^\w+, /, '').replace(/,.*$/, '')) : ''}</span>`}<span class="g"><b>${esc(s.title)}</b><span>${live ? '<em>Live now</em>' : esc(when(s.at, { noTime: true }))}${s.gone ? ', deleted' : ''}${s.ch && all() ? `, ${esc(s.ch)}` : ''}</span><span>${N.length ? N.join(', ') : soon ? 'Nobody has opened it yet' : 'No visits counted'}</span></span><span class="v">${s.peak && !soon ? `<b>${fine(s.peak)}</b>at the peak` : ''}${s.cash ? `<i>${money(s.cash)}</i>` : ''}</span></button></li>` };
  const board = () => { const M = METRIC().find(m => m[0] === pick) || METRIC()[0], k = { uv: 'uv', fol: 'followers', tix: 'got', min: 'min', cash: 'cash', rec: 'rec' }[M[0]], L = R.board.slice().sort((a, b) => (b[k] || 0) - (a[k] || 0) || b.uv - a.uv); return five(L, (c, i) => `<li><button type="button" data-ch="${esc(c.id)}"><i>${i + 1}</i><span class="g"><b>${esc(c.name)}</b><span>${[c.id === 'mt' ? '' : plural(c.followers, 'follower'), plural(c.got, 'ticket'), c.shows ? plural(c.shows, 'show') : ''].filter(Boolean).join(', ')}</span></span>${spark(c.line)}<b class="v">${(M[4] ? fine : M[3])(c[k] || 0)}</b></button></li>`, 'ol', 'an-l', 'b') };

  /* ---------- drawing it ---------- */
  function draw() {
    const M = METRIC(), n = R.days.length; if (!M.some(m => m[0] === pick)) pick = 'uv'; const T = R.tot, came = R.src.reduce((t, x) => t + x[1], 0), soon = [], later = (h, t) => { soon.push([h, t]); return '' };   // a part with nothing in it yet is one line at the end, not a heading over nothing
    body.innerHTML = `${sample ? `<div class="an-x"><b>Sample</b><span>${demo ? 'These numbers are made up. In the Studio, every channel sees its own here.' : 'These numbers are made up, to show what this page looks like with more people on it.'}</span>${demo ? '' : '<button type="button" class="btn" data-sample>Back to the real ones</button>'}</div>` : ''}
      ${words()}${R.hour ? `<p class="an-now"><i></i>${people(R.hour)} in the last hour</p>` : ''}
      <div class="an-k" role="group" aria-label="What the chart shows">${M.map(([k, name, sub, f, big]) => `<button type="button" data-m="${k}" aria-pressed="${k === pick}"><span>${name}</span><b>${big || f(T[k])}</b>${change(k, f)}<small>${esc(sub)}</small></button>`).join('')}</div>
      <section class="an-c"><h2 id="anH"></h2><div id="anP"></div><p class="an-g" id="anG"></p>
        <details class="an-t"${M.some(([k]) => R.day[k].some(Boolean)) ? '' : ' hidden'}><summary>See it as a table</summary><div class="tw"><table><thead><tr><th>Day</th>${M.map(m => `<th>${column(m)}</th>`).join('')}</tr></thead><tbody>${R.days.map((d, i) => `<tr><td>${date(d, { weekday: 'short', month: 'short', day: 'numeric' })}</td>${M.map(([k, , , f]) => `<td>${start(k) > i ? '–' : k === 'min' ? fine(R.day[k][i]) : f(R.day[k][i])}</td>`).join('')}</tr>`).reverse().join('')}</tbody></table></div><button type="button" class="btn" data-csv>${ic('down')}Download for a spreadsheet</button></details></section>
      ${all() && R.board ? sec('Channels', `<div id="anL">${board()}</div>`, 'Sorted by the number picked above. Tap one to see what they see.') : ''}
      <div class="an-2">${came ? sec('Where they came from', bars(R.src, k => SRC[k] || 'Elsewhere', came)) : later('Where they came from', 'Instagram, a search, a link you shared')}
        ${R.city.some(x => x[0]) ? sec('Where they are', bars(R.city, k => k, R.city.reduce((t, x) => t + x[1], 0))) : later('Where they are', 'Their cities, each one after a few visits from it')}</div>
      ${busiest(R.week).all ? sec('When they’re here', '<div id="anW"></div>', 'Once round is a day, midnight at the top. The inside groove is Monday, the outside one Sunday. Brighter is busier.') : later('When they’re here', 'A clock of the week. The brightest hours are the best time to go live')}
      ${R.shows.length ? sec('Shows', five(R.shows, showRow, 'ul', 'an-w', 's'), R.shows.some(s => s.curve.length > 2) ? 'Each record is one show: the crowd, minute by minute, once round from the top.' : '') : later('Shows', 'Each one gets its own record: the crowd, minute by minute')}
      <div class="an-2">${all() ? R.pages.length ? sec('Which pages', bars(R.pages, k => PAGE[k] || k, 0, 9)) : later('Which pages', 'What gets opened the most') : ''}
        ${R.dev.length ? sec('On what', bars(R.dev, k => DEV[k] || k), T.nw && T.uv >= 5 && R.since && R.since < R.days[0] ? `${pct(Math.min(T.nw, T.uv), T.uv)}% were here for the first time.` : '') : later('On what', 'Phone, computer, tablet or headset')}
        ${mt() ? '' : R.taps.length ? sec(all() ? 'What they tap on channels' : 'What they tap', bars(R.taps, k => all() ? TAPS[k] || k : own ? TAP[k] || k : (TAP[k] || k).replace('your', 'their'))) : later('What they tap', own ? 'Your music, your links, your share button' : 'Music, links and the share button')}</div>
      ${soon.length ? sec(R.tot.uv ? 'Still to come' : 'What fills in here', `<dl class="an-y">${soon.map(([h, t]) => `<div><dt>${h}</dt><dd>${t}</dd></div>`).join('')}</dl>`) : ''}
      <p class="an-f">${R.since ? `Visits, minutes and stops are counted since ${date(R.since, { month: 'long', day: 'numeric', year: 'numeric' })}. Followers, tickets and money go back to the start. ` : 'Visits are counted from the first one on. '}Days are Central time. Only totals are kept, never who somebody is. ${demo ? '' : DJ ? 'Your own visits to your page aren’t counted.' : 'Your own visits aren’t counted while you’re signed in here.'}</p>
      ${sample || !R.tot.uv ? '' : `<p class="an-see">${see}</p>`}`;
    chart(); const W = $('#anW', body); if (W) week(W, R.week, v => plural(v, 'visit')); body.querySelectorAll('canvas.an-r').forEach(c => { const s = R.shows.find(x => x.id === c.closest('[data-show]').dataset.show); disc(c, s.curve, { size: 64 }) });
  }
  function chart() {
    const [k, name, , f] = METRIC().find(m => m[0] === pick), n = R.days.length, cmp = fair(k) && R.was[k].some(Boolean), from = start(k), long = d => date(d, { weekday: 'short', month: 'short', day: 'numeric' }), back = i => { const d = new Date(R.days[i] + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() - n); return d.toISOString().slice(0, 10) }, one = v => k === 'min' ? `${fine(v)} min` : f(v);
    $('#anH', body).textContent = `${column([k, name])} a day`; $('#anG', body).innerHTML = cmp ? `<span><i></i>These ${n} days</span><span class="w"><i></i>The ${n} days before</span>` : '';
    if (!R.day[k].some(Boolean) && !cmp) return $('#anP', body).innerHTML = `<p class="an-0">${FIRST[k].replace('#', n)}</p>`;
    trend($('#anP', body), { n, now: R.day[k], was: cmp ? R.was[k] : null, from, whole: k !== 'cash', axis: k === 'cash' ? money : fine, label: `${column([k, name])} a day, the last ${n} days`, tick: 7, note: from > 0 ? from === n - 1 ? 'Counting started today' : 'Counting starts' : '',
      say: i => ({ when: long(R.days[i]), now: i < from ? 'Not counted yet' : one(R.day[k][i]), was: cmp ? `${one(R.was[k][i])} on ${date(back(i))}` : '' }), marks: n > 60 ? R.days.map((d, i) => [i, d]).filter(([, d]) => d.endsWith('-01') || d.endsWith('-15')).map(([i, d]) => [i, date(d)]) : R.days.map((d, i) => [i, n < 10 ? date(d, { weekday: 'short' }) : date(d)]).filter(([i]) => n < 10 || (n - 1 - i) % 7 === 0) });
  }

  /* ---------- one show ---------- */
  async function show(id) {
    const s = R.shows.find(x => x.id === id); let r; try { r = sample ? (await import('./sample2.js')).sampleShow(s) : s.gone ? { ...s, curve: [], src: [], city: [], days: [] } : await ask({ a: 'show', id }) } catch (e) { r = { ...s, curve: [], src: [], city: [], days: [] } }
    const C = r.curve, top = C.reduce((m, x) => x[1] > m[1] ? x : m, [0, 0, 0]), dense = C.length ? Array.from({ length: C[C.length - 1][0] + 1 }, (_, i) => i) : [], at = new Map(C.map(x => [x[0], x[1]])); let hold = 0; const full = dense.map(i => hold = at.has(i) ? at.get(i) : hold), clock = m => r.live ? new Date(Date.parse(r.live) + m * 6e4).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }) : `${m} min in`;
    const F = [['Opened the page', r.visits], ['Got a ticket', r.got], ['Watched it live', r.watched]].filter(x => x[1]), max = Math.max(1, ...F.map(x => x[1])), tile = (b, t) => `<div><b>${b}</b><span>${t}</span></div>`;
    modal(`<div class="an an-1">${sample ? '<p class="an-x"><b>Sample</b><span>Made-up numbers.</span></p>' : ''}<h3>${esc(r.title)}</h3><p class="steel">${esc(when(r.at))}</p>
      ${full.length > 2 ? `<div class="an-big"><canvas></canvas></div>` : ''}<div class="an-n">${[r.peak ? tile(fine(r.peak), `at the peak${top[1] && full.length > 2 ? `, ${esc(clock(top[0]))}` : ''}`) : '', r.watched ? tile(fine(r.watched), 'watched live') : '', r.avg ? tile(`${r.avg} min`, 'each, on average') : '', tile(fine(r.got), r.got === 1 ? 'ticket' : 'tickets'), r.cash ? tile(money(r.cash), all() || mt() ? 'in sales' : own ? 'you earned' : 'they earned') : ''].join('')}</div>
      ${full.length > 2 ? '<h4>People watching, minute by minute</h4><div class="an-m"></div>' : ''}
      ${F.length > 1 ? `<h4>From the page to the show</h4><ul class="an-b">${F.map(([t, v], i) => `<li><span>${t}</span><b>${fine(v)}${i ? `<i>${pct(v, F[i - 1][1])}% of them</i>` : ''}</b><div style="width:${Math.max(1.5, v / max * 100)}%"></div></li>`).join('')}</ul>` : ''}
      ${r.src.length ? `<h4>How they found the page</h4>${bars(r.src, k => SRC[k] || 'Elsewhere')}` : ''}${r.city.some(x => x[0]) ? `<h4>Where they are</h4>${bars(r.city, k => k)}` : ''}
      <div class="yn">${full.length > 2 ? `<button type="button" class="btn primary block" data-pic>${ic('share')}Make a picture to post</button>` : ''}${sample || s.gone ? '' : `<a class="btn block" href="/watch/${encodeURIComponent(r.slug)}">Open the show’s page</a>`}</div></div>`, {
      onOpen: sh => {
        const cv = sh.querySelector('.an-big canvas'), m = sh.querySelector('.an-m'), N = full.length; if (cv) disc(cv, full, { size: Math.min(280, sh.querySelector('.an-1').clientWidth - 20), line: 3.4 });
        if (m) { const step = N > 240 ? 120 : N > 120 ? 60 : N > 60 ? 30 : N > 24 ? 15 : 5; trend(m, { n: N, now: full, was: null, from: 0, tick: Math.max(5, step / 2), minutes: true, label: 'People watching at each minute', say: i => ({ when: clock(i), now: people(full[i]), was: `${i} min in` }), marks: dense.filter(i => i % step === 0).map(i => [i, i ? `${i} min` : 'Start']) }) }
        const p = sh.querySelector('[data-pic]'); if (p) p.addEventListener('click', async () => { busy(p, true); try { await (await import('./pressing.js')).post({ curve: full, title: r.title, by: s.ch || (DJ && me.dj.name) || (chans.find(c => c.id === ch) || {}).name || '', at: r.at, peak: r.peak, watched: r.watched, min: r.min, slug: r.slug, sample }) } finally { busy(p, false) } });
      }
    });
  }

  /* ---------- getting them ---------- */
  async function load(quiet) {
    const key = `${ch}:${days}`, my = ++turn; if (sample) { const m = await import('./sample2.js'); if (my !== turn || !alive()) return; R = m.sampleReport({ who: DJ ? 'me' : ch, days, money: !DJ || !(me && me.member) }); return draw() }
    const kept = seen.get(key); if (kept && Date.now() - kept.at < 45000 && !quiet) { R = kept.r; return draw() }
    if (R) body.classList.add('old');
    try { const r = await ask({ a: 'channel', days, ...(DJ ? {} : { ch }) }); if (my !== turn || !alive()) return; seen.set(key, { at: Date.now(), r }); const y = scrollY; R = r; body.classList.remove('old'); if (quiet && document.activeElement && body.contains(document.activeElement)) return; draw(); if (quiet) scrollTo(0, y) }
    catch (e) { if (my !== turn || !alive()) return; body.classList.remove('old'); if (!quiet) body.innerHTML = `<div class="empty">${esc(e.message)}<br><button type="button" class="btn" data-again2 style="margin-top:14px">Try again</button></div>` }
  }
  root.addEventListener('click', async e => {
    const t = s => e.target.closest(s); let b;
    if (b = t('[data-d]')) { days = +b.dataset.d; store.set('mtl:andays', days); root.querySelectorAll('[data-d]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); return load() }
    if (b = t('[data-m]')) { pick = b.dataset.m; body.querySelectorAll('[data-m]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); chart(); const L = $('#anL', body); if (L) L.innerHTML = board(); return }
    if (t('[data-sample]')) { sample = !sample; scrollTo(0, 0); return load() } if (t('[data-again2]')) return load(); if (b = t('[data-by]')) return rec && rec.by(+b.dataset.by);
    if (b = t('[data-more]')) { open.add(b.dataset.more); const y = scrollY; draw(); return scrollTo(0, y) }
    if (b = t('[data-show]')) return show(b.dataset.show); if (t('[data-copy]')) return copy(`https://manifesttexaslive.com/artist/${handle()}`, 'Link copied'); if (t('[data-csv]')) return csv();
    if (b = t('[data-ch]')) { const i = rec ? rec.items().findIndex(p => p.id === b.dataset.ch) : -1; if (i >= 0) { scrollTo({ top: 0, behavior: 'smooth' }); rec.go(i) } }
  });
  function csv() {   // a file any spreadsheet opens: one row a day
    const M = METRIC(), q = v => /[",\n]/.test(v) ? `"${String(v).replace(/"/g, '""')}"` : v, name = `${(DJ ? me.dj.name : all() ? 'Manifest' : mt() ? 'Manifest shows' : (chans.find(c => c.id === ch) || {}).name || 'Channel').replace(/[^\p{L}\p{N} _-]/gu, '')} analytics ${R.days[R.days.length - 1]}${sample ? ' SAMPLE' : ''}.csv`;
    const rows = [['Day', ...M.map(m => column(m) + (m[0] === 'min' ? ' (minutes)' : m[0] === 'cash' ? ' (dollars)' : ''))], ...R.days.map((d, i) => [d, ...M.map(([k]) => start(k) > i ? '' : k === 'cash' ? (R.day[k][i] / 100).toFixed(2) : R.day[k][i])])]; const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + rows.map(r => r.map(q).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }

  /* ---------- the control room: the record picks whose numbers they are ---------- */
  async function picker() {
    const [{ record }, { number, places, kept, initial }] = await Promise.all([import('./record.js'), import('./dial.js')]); if (!alive()) return;
    const put = L => { chans = L; const P = [{ id: 'all', no: 'All', img: '/assets/img/record-all.webp', name: 'Everything on Manifest', sub: 'Every page, channel and show' }, ...places(L).map(p => ({ ...p, id: p.c.id || p.id, name: p.c.name, sub: 'What they see in their Studio' })), { id: 'mt', no: 'M', mark: 1, initial: 'M', name: 'Your own shows', sub: 'The ones Manifest puts on, not a channel’s' }];
      if (!rec) rec = record($('#anRc', root), { onPick: (p, i, d) => { const w = $('#anWho', root); w.innerHTML = `<h2>${esc(p.name)}</h2><p>${esc(p.sub)}</p>`; if (d) { w.style.setProperty('--d', d * 14 + 'px'); w.classList.remove('in'); void w.offsetWidth; w.classList.add('in') } }, onStill: p => { if (p.id !== ch) { ch = p.id; load() } }, onOpen: () => true, quiet: true }); rec.set(P, 0) };
    try { const r = await ask({ a: 'channel', days, ch: 'all' }); if (!alive()) return; seen.set(`all:${days}`, { at: Date.now(), r }); put(number(r.board.filter(c => c.id !== 'mt').map(c => ({ ...c })))); if (ch === 'all' && !sample) { turn++; R = r; body.classList.remove('old'); draw() } } catch (e) { if (alive() && !R) body.innerHTML = `<div class="empty">${esc(e.message)}<br><button type="button" class="btn" data-again2 style="margin-top:14px">Try again</button></div>` }
  }
  DJ ? load() : picker(); const live = every(60000, () => alive() ? sample ? 0 : load(true) : clearInterval(live));
}
