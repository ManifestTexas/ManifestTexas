// "Report this show" and "Report this channel": anyone can use it, signed in or not. Copyright owners get the few extra lines the law asks for.
// Any [data-flag] button on the page opens it; the page's own address says what it's about. Server: api/flag.js (three people put it on hold).
import { api, esc, modal, busy } from './common.js';
import { ic } from './icons.js';

const COPY = 'Copyright or someone else’s work', WHY = ['Nudity or sexual content', COPY, 'Hate or violent extremism', 'Threats or violence', 'Someone under 18 is at risk', 'Spam or scam', 'Something else'];
const what = () => { const m = /^\/(watch|artist|dj)\/([^/]+)/.exec(location.pathname); return m ? { k: m[1] === 'watch' ? 'show' : 'channel', id: decodeURIComponent(m[2]) } : null };
const css = `.flagln{margin:0;padding:18px 16px calc(24px + env(safe-area-inset-bottom,0px));text-align:center}.flagln button{display:inline-flex;align-items:center;gap:8px;min-height:44px;padding:0 14px;border:0;background:none;color:var(--muted);font:500 14px/1.2 var(--body);cursor:pointer}.flagln button:hover{color:var(--gold2)}.flagln .i{width:17px;height:17px;margin:0}
.flw{display:grid;gap:0;margin:12px 0 14px;padding:0;border:0}.flw label{display:grid;grid-template-columns:24px minmax(0,1fr);gap:12px;align-items:center;min-height:46px;border-bottom:1px solid var(--line);cursor:pointer}.flw input,.flck input{width:20px;height:20px;margin:0;accent-color:var(--gold)}.flck{display:grid;grid-template-columns:24px minmax(0,1fr);gap:12px;margin:4px 0 14px;font-size:14px;line-height:1.45;color:var(--steel);cursor:pointer}.flc[hidden]{display:none}`;
function open() {
  const w = what(); if (!w) return; const m = modal(`<h2 style="margin:0 40px 0 0">Report this ${w.k}</h2><p class="small steel" style="margin:8px 0 0">A person at Manifest looks at every report. We don’t tell the artist who sent it. If someone is in danger right now, call 911.</p>
    <form><fieldset class="flw"><legend class="sr" style="position:absolute;opacity:0">What’s wrong with it?</legend>${WHY.map(x => `<label><input type="radio" name="why" value="${esc(x)}" required><span>${esc(x)}</span></label>`).join('')}</fieldset>
    <label class="field"><span data-tl>Tell us more (you can skip this)</span><textarea name="t" rows="3" maxlength="1000"></textarea></label>
    <div class="flc" hidden><label class="field"><span>Your name</span><input name="name" maxlength="80" autocomplete="name"></label></div>
    <label class="field"><span data-em>Your email, if you want an answer (you can skip this)</span><input name="email" type="email" autocomplete="email" autocapitalize="none"></label>
    <div class="flc" hidden><label class="flck"><input type="checkbox" name="good"><span>I believe in good faith that this use isn’t allowed. What I wrote is accurate, and under penalty of perjury, I own the work or can act for its owner. My typed name is my signature.</span></label></div>
    <p class="err" role="alert"></p><button class="btn primary block">Send the report</button></form>`), root = m && m.nodeType ? m : [...document.querySelectorAll('.modal')].pop(), f = root.querySelector('form'), er = f.querySelector('.err');
  f.addEventListener('change', () => { const c = f.why.value === COPY; f.querySelectorAll('.flc').forEach(e => { e.hidden = !c }); for (const n of ['t', 'name', 'email', 'good']) f[n].required = c; f.querySelector('[data-tl]').textContent = c ? 'What is the work, and where is it in this ' + w.k + '?' : 'Tell us more (you can skip this)'; f.querySelector('[data-em]').textContent = c ? 'Your email' : 'Your email, if you want an answer (you can skip this)' });
  f.addEventListener('submit', async e => { e.preventDefault(); er.textContent = ''; const b = f.querySelector('button'); busy(b, true); try { await api('/api/flag', { a: 'report', ...w, why: f.why.value, t: f.t.value, name: f.name.value, email: f.email.value, good: f.good.checked }); f.outerHTML = `<p style="margin:18px 0">Thank you. We look at reports within 24 hours.</p><button class="btn block" data-close>Done</button>` } catch (x) { er.textContent = x.message; busy(b, false) } });
}
const s = document.createElement('style'); s.textContent = css; document.head.appendChild(s);
{ const w = what(), a = document.getElementById('app'); if (w && a) { const p = document.createElement('p'); p.className = 'flagln'; p.innerHTML = `<button type="button" data-flag>${ic('flag')}Report this ${w.k}</button>`; a.after(p) } }
document.addEventListener('click', e => { if (e.target.closest('[data-flag]')) { e.preventDefault(); open() } });
