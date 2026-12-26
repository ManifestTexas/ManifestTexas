// Report and Block for the chat and squad chats, and the chat rules everyone agrees to before their first message.
// The App Store and Google Play require all three for an app with live chat. Tap any message to report it or block
// the person; a blocked person's messages disappear on every show (the server leaves them out), and they aren't told.
// It works next to watch.js without changing it: it reads each message's who-token from the chat replies, and when the
// server asks for the rules before a first message, it shows them and sends the message again once they're agreed.
import { $, $$, api, esc, toast, store, modal } from './common.js';
import { ic } from './icons.js';

const slug = decodeURIComponent(location.pathname.split('/')[2] || new URLSearchParams(location.search).get('show') || '');
const pass = () => (store.get('mtl:pass:' + slug) || {}).pass || '';
const L = (a, extra) => api('/api/live', { a, slug, pass: pass(), ...(extra || {}) });
const REASONS = ['Hate or harassment', 'Threats or violence', 'Sexual content', 'Spam or scam', 'Something else'];
const NAMES = 'mtl:blockednames';
const RULES = `<ul class='rules'>
  <li>No hate, slurs or harassment</li>
  <li>No threats, and never tell anyone to hurt themselves</li>
  <li>No sexual content, spam or selling</li>
  <li>Don’t share anyone’s personal info</li>
</ul>`;

const css = document.createElement('style');
css.textContent = `
#msgs .msg:not(.sys) { cursor: pointer; -webkit-tap-highlight-color: rgba(255,255,255,.06); }
.sqm:not(.sys):not(.me) { cursor: pointer; }
.safety .quote { margin: 8px 0 14px; padding: 10px 12px; border-radius: var(--r); background: var(--panel2); border: 1px solid var(--line); font-size: 14px; color: var(--chrome); overflow-wrap: anywhere; }
.safety .quote b { color: var(--steel); }
.safety .stack { display: grid; gap: 8px; }
.safety .rules { margin: 8px 0 12px; padding-left: 20px; color: var(--chrome); font-size: 15px; line-height: 1.5; }
.safety .rules li { margin: 3px 0; }
.safety .bl { display: flex; justify-content: space-between; align-items: center; gap: 10px; padding: 8px 0; border-bottom: 1px solid var(--line); font-size: 14px; }
.chatrules { background: none; border: 0; color: var(--steel); font: inherit; font-size: 12.5px; text-decoration: underline; padding: 0 0 0 10px; }
`;
document.head.appendChild(css);

/* ---------- the rules: shown before someone's first message ---------- */
let rulesOpen = null;
export function rulesSheet() {
  if (rulesOpen) return rulesOpen;
  rulesOpen = new Promise(resolve => {
    let agreed = false;
    const close = modal(`<div class='safety'><h3>Chat rules</h3><p class='steel' style='margin:4px 0 0'>Keep the crowd fun for everyone:</p>${RULES}
      <p class='small steel'>Tap any message to report it or block the person. Breaking the rules gets your messages removed and you banned, with no warning. <a href='/terms#rules' target='_blank' rel='noopener'>Full rules</a></p>
      <div class='stack'><button class='btn primary block' type='button' data-agree>I agree</button></div></div>`, {
      onOpen: (sh, done) => sh.querySelector('[data-agree]').addEventListener('click', async e => {
        e.target.disabled = true;
        try { await L('rules'); agreed = true; done() } catch (x) { toast(x.message, true); e.target.disabled = false }
      })
    });
    const obs = new MutationObserver(() => { if (!document.querySelector('.safety [data-agree]')) { obs.disconnect(); rulesOpen = null; resolve(agreed) } });
    obs.observe(document.body, { childList: true });
    return close;
  });
  return rulesOpen;
}
window.mtlRules = rulesSheet;

/* ---------- watching the page's chat calls ---------- */
const meta = new Map(); // message id -> { w, b }
const remember = list => { for (const m of list || []) if (m && m.id) meta.set(+m.id, { w: m.w || '', b: m.b || '' }) };
const realFetch = window.fetch.bind(window);
window.fetch = async (input, init = {}) => {
  let body = null;
  try {
    const url = typeof input === 'string' ? input : input.url;
    if (new URL(url, location.href).pathname === '/api/live' && typeof init.body === 'string') body = JSON.parse(init.body);
  } catch { }
  let res = await realFetch(input, init);
  if (!body || (body.a !== 'chat' && body.a !== 'send')) return res;
  // First message from this person: the rules, then the same message again.
  if (body.a === 'send' && res.status === 428 && !body.again) {
    const d = await res.clone().json().catch(() => ({}));
    if (d.rules && await rulesSheet()) res = await realFetch(input, { ...init, body: JSON.stringify({ ...body, again: 1 }) });
  }
  if (res.ok) res.clone().json().then(d => remember(d.msgs || (d.msg ? [d.msg] : []))).catch(() => { });
  return res;
};
async function metaOf(id) {
  if (!meta.has(id)) { try { remember((await L('chat', { since: 0 })).msgs) } catch { } }
  return meta.get(id) || { w: '', b: '' };
}

/* ---------- a message's sheet: report or block ---------- */
const names = () => store.get(NAMES) || {};
export function msgSheet({ name, text, w, report, after }) {
  const close = modal(`<div class='safety'><h3>This message</h3><div class='quote'><b>${esc(name || 'Someone')}:</b> ${esc(text || '')}</div>
    <div class='stack'><button class='btn block' type='button' data-rep>${ic('flag')}Report message</button>
    ${w ? `<button class='btn block' type='button' data-blk>${ic('ban')}Block ${esc(name || 'this person')}</button>` : ''}
    <button class='btn ghost block' type='button' data-close>Cancel</button></div></div>`, {
    onOpen: (sh, done) => {
      sh.querySelector('[data-rep]').addEventListener('click', () => {
        sh.querySelector('.stack').innerHTML = `<p class='steel' style='margin:0 0 4px'>What’s wrong with it?</p>${REASONS.map(r => `<button class='btn block' type='button' data-why='${esc(r)}'>${esc(r)}</button>`).join('')}<button class='btn ghost block' type='button' data-close>Cancel</button>`;
        sh.querySelectorAll('[data-why]').forEach(b => b.addEventListener('click', async () => {
          sh.querySelectorAll('button').forEach(x => { x.disabled = true });
          try { await report(b.dataset.why); done(); toast('Thank you. A person at Manifest looks at it within 24 hours.'); after && after('report') }
          catch (x) { toast(x.message, true); sh.querySelectorAll('button').forEach(y => { y.disabled = false }) }
        }));
      });
      const bb = sh.querySelector('[data-blk]');
      // the same question Social asks (friends.js): one block counts in every chat and on Manifest Social (lib/safety.js)
      if (bb) bb.addEventListener('click', () => {
        sh.querySelector('.stack').innerHTML = `<p class='steel' style='margin:0 0 4px'>You won’t see what they write in any show. If you both have a page on Manifest Social, you can’t find, see or write to each other there either. They aren’t told.</p><button class='btn block' type='button' data-blk1>Block ${esc(name || 'this person')}</button><button class='btn primary block' type='button' data-close>Don’t block</button>`;
        const b1 = sh.querySelector('[data-blk1]'); b1.addEventListener('click', () => blockNow(b1));
      });
      const blockNow = async bb => {
        bb.disabled = true;
        try {
          await L('block', { w });
          store.set(NAMES, { ...names(), [w]: name || 'Someone' });
          done(); toast(`Blocked. You won’t see ${name ? name + '’s' : 'their'} messages anymore.`); after && after('block');
        } catch (x) { toast(x.message, true); bb.disabled = false }
      };
    }
  });
  return close;
}

/* ---------- blocked people, with Unblock ---------- */
async function blockedSheet() {
  let list = [];
  try { list = (await L('chat', { since: Number.MAX_SAFE_INTEGER })).blocked || [] } catch { }
  const nm = names();
  modal(`<div class='safety'><h3>Chat rules</h3>${RULES}<p class='small steel'>Tap any message to report it or block the person. <a href='/terms#rules' target='_blank' rel='noopener'>Full rules</a></p>
    <h3 style='margin-top:16px'>Blocked</h3><div id='bl'>${list.length ? list.map(w => `<div class='bl'><span>${esc(nm[w] || 'Someone you blocked')}</span><button class='btn sm' type='button' data-unb='${esc(w)}'>Unblock</button></div>`).join('') : `<p class='steel small'>Nobody. Tap a message to block someone.</p>`}</div></div>`, {
    onOpen: sh => sh.querySelectorAll('[data-unb]').forEach(b => b.addEventListener('click', async () => {
      b.disabled = true;
      try { await L('unblock', { w: b.dataset.unb }); b.closest('.bl').remove(); toast('Unblocked. Their new messages show up again.') } catch (x) { toast(x.message, true); b.disabled = false }
    }))
  });
}

/* ---------- the show chat ---------- */
document.addEventListener('click', async e => {
  const m = e.target.closest('#msgs .msg');
  if (!m || m.classList.contains('sys') || m.classList.contains('mine') || m.querySelector('.bd.host') || !pass() || e.target.closest('a,button')) return;
  const who = m.querySelector('.who'), tx = m.querySelector('.tx'), id = +m.dataset.id;
  if (!id) return;
  const { w, b } = await metaOf(id);
  if (b === 'host' || b === 'sys') return;
  msgSheet({
    name: who ? who.textContent : '', text: tx ? tx.textContent : m.textContent, w,
    report: why => L('report', { msg: id, why }),
    after: what => { if (what === 'report') m.remove(); else $$('#msgs .msg').forEach(x => { if (w && (meta.get(+x.dataset.id) || {}).w === w) x.remove() }) }
  });
});
// A Chat rules link next to Change name (where people can also unblock), and a line in the welcome message.
new MutationObserver(() => {
  const hi = $('#msgs .msg.sys');
  if (hi && !hi.dataset.tip && /Welcome to the virtual crowd/.test(hi.textContent)) { hi.dataset.tip = '1'; hi.textContent += ' Tap a message to report it or block someone.' }
  const me = $('.composer .me');
  if (!me || me.querySelector('.chatrules') || !pass()) return;
  const b = document.createElement('button'); b.type = 'button'; b.className = 'chatrules'; b.textContent = 'Rules & blocked';
  b.addEventListener('click', blockedSheet);
  (me.querySelector('#editMe') || me).after(b);
}).observe(document.body, { childList: true, subtree: true });
