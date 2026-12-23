// Keep the show, on the watch page (/watch/SLUG): the upsell card under the player, the locked replay after the free
// 48 hours, the full show download for keepers and VIP, and buying the show to keep after it ends (fans without a ticket).
// Sits beside watch.js the way cams.js does, so watch.js does not change.
import { $, $$, api, esc, money, toast, store, busy, inIos } from './common.js';
import { ic } from './icons.js';

const slug = decodeURIComponent(location.pathname.split('/')[2] || new URLSearchParams(location.search).get('show') || '');
const PK = 'mtl:pass:' + slug;
const app = $('#app');
const ticket = () => store.get(PK);
const hostTok = () => store.get('mtl:admin');
const asHost = () => !!hostTok() && !ticket();
const KP = (d, body = {}) => api('/api/public', { a: 'keep', do: d, slug, ...body }, asHost() ? { headers: { 'x-admin': hostTok() } } : {});
const PERKS = 'the replay for good, every crowd cam angle, and the full show to download';
let st = null, painting = false;
// the price a fan pays (with the streaming fee, except in the iPhone app)
const P = () => inIos() ? st.base : st.price, T = () => inIos() ? st.baseTotal : st.total, feeLine = (all, base) => all > base ? ` Includes a ${money(all - base)} streaming fee.` : '';

/* ---------- coming back from checkout ---------- */
const keptSession = new URLSearchParams(location.search).get('kept');
if (keptSession) { history.replaceState(null, '', location.pathname); claim(keptSession) }
async function claim(cs) {
  for (let i = 0; i < 5; i++) {
    try {
      const r = await api('/api/public', { a: 'keep', do: 'claim', slug, session: cs });
      store.set(PK, { pass: r.pass, tier: r.tier, name: r.name || '' });
      try { sessionStorage.setItem('mtl:keptmsg', '1') } catch { }
      location.reload();
      return;
    } catch (e) {
      if (e.status === 402 && i < 4) { await new Promise(res => setTimeout(res, 2500)); continue }
      toast(e.message, true); return;
    }
  }
}
try { if (sessionStorage.getItem('mtl:keptmsg')) { sessionStorage.removeItem('mtl:keptmsg'); setTimeout(() => toast('You kept the show. It is yours for good.'), 600) } } catch { }

/* ---------- drawing ---------- */
function left(isoUntil) {
  const ms = Date.parse(isoUntil) - Date.now();
  if (!(ms > 0)) return '';
  const h = Math.floor(ms / 36e5), m = Math.floor(ms % 36e5 / 6e4);
  return h >= 1 ? `${h}h ${m}m` : `${m} min`;
}
function stageCard() {
  if (st.host) return '';
  if (st.kept) {
    const lead = st.vip ? `${ic('vip')}VIP includes Keep the show: ${PERKS}.` : `This show is yours for good, with every crowd cam angle. Watch it anytime in the Manifest Live app.`;
    if (st.status !== 'ended') return `<div class='keepc kept'><b>${ic('keep')}You're keeping this show</b><p>${st.vip ? lead : 'After it ends: ' + PERKS + '.'}</p></div>`;
    return `<div class='keepc kept'><b>${ic('keep')}Yours to keep</b><p>${lead}</p>
      ${st.recorded ? `<button class='btn block' type='button' data-kdl>${ic('down')}Download the full show</button><p class='fine' style='margin:8px 0 0'>The first download takes a few minutes to get ready. Please don't repost it without the artist's OK.</p>` : ''}</div>`;
  }
  if (!st.offer || !st.ticket) return '';
  const head = st.status === 'live' ? `${ic('keep')}Keep tonight's show` : ic('keep') + 'Keep the show';
  const timer = st.member ? 'You can watch this replay for as long as you’re a member.' : st.status === 'live' ? `Your ticket's replay lasts ${st.freeHours} hours after the show.` : st.freeOpen ? `Your free replay ends in <span data-kleft>${esc(left(st.freeUntil))}</span>.` : 'Your free replay ended.';
  return `<div class='keepc'><b>${head}</b><p>${timer} Keep the show to get ${PERKS}.</p>
    <button class='btn vip block' type='button' data-kbuy>Keep the show · ${money(P())}</button>${P() > st.base ? `<p class='fine' style='margin:8px 0 0;font-size:12.5px'>${feeLine(P(), st.base).trim()}</p>` : ''}</div>`;
}
function paint() {
  if (!st || painting) return;
  painting = true;
  try {
    const stage = $('.watch .stage .infobar', app), gate = $('.gate', app);
    let el = $('#keepcard');
    if (stage) {
      const html = stageCard();
      if (!html) { if (el) el.remove(); return }
      if (!el || el.dataset.where !== 'stage') { if (el) el.remove(); el = document.createElement('div'); el.id = 'keepcard'; el.dataset.where = 'stage'; el.addEventListener('click', onClick) }
      if (el.previousElementSibling !== stage) stage.after(el);
      if (el.dataset.html !== html) { el.innerHTML = html; el.dataset.html = html }
      lockedPlayer();
    } else if (gate) gateKeep(gate);
  } finally { painting = false }
}
// No ticket on this phone and the show is over: offer the show to keep. After the free 48 hours, a plain ticket no longer
// includes the replay, so that option is hidden.
function gateKeep(gate) {
  const form = $('#buy', gate), cd = $('#gateCd', gate);
  if (!form || !cd || !st.offer || st.status !== 'ended') return;
  if (!$('#keepinfo', gate)) {
    const info = document.createElement('div'); info.id = 'keepinfo'; info.className = 'keepc';
    info.innerHTML = `<b>${ic('keep')}Get the show to keep · ${money(T())}</b><p>${PERKS[0].toUpperCase() + PERKS.slice(1)}.${feeLine(T(), st.baseTotal)} Have a ticket? Open it first with Already have a ticket? below, and keeping it is just ${money(P())}.</p>`;
    cd.after(info);
  }
  if (!st.freeOpen) {
    const ga = $('.tier[data-tier=ga]', gate);
    if (ga) ga.hidden = true;
    const vip = $('.tier[data-tier=vip]', gate);
    if (vip && !vip.classList.contains('on')) vip.click();
    if (!vip) { const b = $('#buyBtn', form), n = $('#nypField', form); if (b) b.hidden = true; if (n) n.hidden = true }
  }
  if (!$('#keepBuy', form)) {
    const b = document.createElement('button');
    b.type = 'button'; b.id = 'keepBuy'; b.className = 'btn vip block'; b.style.marginTop = '8px';
    b.innerHTML = `${ic('keep')}Get the show to keep · ${money(T())}`;
    b.addEventListener('click', () => {
      if (!form.email.value || !form.email.checkValidity()) { form.email.reportValidity(); return }
      buy(b, { email: form.email.value, name: form.name ? form.name.value : '' });
    });
    const after = $('#buyBtn', form);
    if (after) after.after(b); else form.prepend(b);
  }
}
// The player says the free replay ended: put the offer right there.
function lockedPlayer() {
  const card = $('#player .waitcard', app);
  if (!card || card.dataset.keep || !/Keep the show/.test(card.textContent)) return;
  card.dataset.keep = '1';
  const inner = card.firstElementChild || card;
  inner.innerHTML = st.offer
    ? `<h2>Your free replay ended</h2><p>Keep the show to watch it anytime, with ${PERKS.replace('the replay for good, ', '')}.</p><button class='btn vip' type='button' data-kbuy style='margin-top:12px'>Keep the show · ${money(P())}</button>`
    : `<h2>Your free replay ended</h2><p>Thanks for being in the virtual crowd.</p>`;
  inner.querySelector('[data-kbuy]') && inner.querySelector('[data-kbuy]').addEventListener('click', e => buy(e.target));
}

/* ---------- actions ---------- */
async function buy(btn, extra) {
  busy(btn, true, 'Opening checkout…');
  try { const r = await KP('checkout', { pass: ticket() && ticket().pass, ...(extra || {}) }); location.href = r.url }
  catch (e) { toast(e.message, true); busy(btn, false) }
}
async function download(btn) {
  busy(btn, true, 'Getting your file…');
  try {
    const r = await KP('download', { pass: ticket() && ticket().pass });
    busy(btn, false);
    if (r.url) { location.href = r.url; return }
    toast('Your file is being made. A long show takes a few minutes. Tap Download again soon.');
  } catch (e) { toast(e.message, true); busy(btn, false) }
}
function onClick(e) {
  const b = e.target.closest('[data-kbuy]'); if (b) return buy(b);
  const d = e.target.closest('[data-kdl]'); if (d) return download(d);
}
document.addEventListener('mtl:keep', () => {
  const b = $('#keepcard [data-kbuy]') || $('#keepBuy');
  if (b) { b.scrollIntoView({ block: 'center', behavior: 'smooth' }); b.classList.add('pulse'); setTimeout(() => b.classList.remove('pulse'), 1600) }
  else toast('Keep the show is not on sale for this show.');
});

async function load() {
  if (!slug) return;
  try { st = await KP('status', { pass: ticket() && ticket().pass }) } catch { return }
  paint();
}

/* ---------- styles ---------- */
const css = document.createElement('style');
css.textContent = `
#keepcard { margin: 12px 14px 14px; }
.keepc { padding: 14px; border-radius: var(--r); border: 1px solid rgba(217,185,120,.55); background: linear-gradient(160deg, rgba(217,185,120,.12), rgba(217,185,120,0) 60%), var(--panel); }
.keepc b { display: block; font: 400 20px/1.15 var(--display); text-transform: uppercase; letter-spacing: .02em; }
.keepc p { margin: 6px 0 12px; color: var(--steel); font-size: 14px; }
.keepc.kept { border-color: var(--line2); background: var(--panel); }
#keepinfo { margin-top: 14px; }
#keepinfo p { margin-bottom: 0; }
.btn.pulse { animation: kpulse .5s ease-in-out 3; }
@keyframes kpulse { 50% { transform: scale(1.04); box-shadow: 0 0 0 4px rgba(217,185,120,.35); } }
`;
document.head.appendChild(css);

/* ---------- start ---------- */
let queued = false;
new MutationObserver(() => { if (queued) return; queued = true; queueMicrotask(() => { queued = false; paint() }) }).observe(app, { childList: true, subtree: true });
setInterval(() => { const t = $('[data-kleft]'); if (t && st) { const l = left(st.freeUntil); if (l) t.textContent = l; else load() } }, 30000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) load() });
setTimeout(load, 300);
