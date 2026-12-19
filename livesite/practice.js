import { $, api, esc, busy, store } from './common.js';

// A practice session's private link (/practice?k=…): type a name, get a ticket, land in the show the way fans see it.
// No email and no sign-up. The server makes the ticket (POST /api/public {a: practice}).
const app = $('#app');
const k = new URLSearchParams(location.search).get('k') || '';
const fail = msg => { app.innerHTML = `<div class="card" style="max-width:460px;margin:30px auto;text-align:center"><h1>Practice session</h1><p class="steel">${esc(msg)}</p><a class="btn" href="/">See the shows</a></div>` };

async function start() {
  if (!k) return fail('This practice link is missing a piece. Open it again from the message you got.');
  let s;
  try { s = await api('/api/public?a=practice&k=' + encodeURIComponent(k)) } catch (e) { return fail(e.message) }
  document.title = `${s.title} · Practice · Manifest Texas Live`;
  app.innerHTML = `<div class="card" style="max-width:460px;margin:24px auto">
    <span class="pill vip">Practice session</span>
    <h1 style="margin:10px 0 6px">${esc(s.title)}</h1>
    <p class="steel" style="margin:0 0 14px">A private stream to try everything before a real show: video and sound, chat, the crowd, waves and cams. Only people with this link can join, and nothing is for sale.</p>
    <form id="pf"><label class="field"><span>Your name (shows in the crowd and chat)</span><input type="text" name="name" maxlength="40" autocomplete="name" value="${esc(store.get('mtl:pname') || '')}" required></label>
    <button class="btn primary block">Join the practice crowd</button><p class="err"></p></form>
    <p class="fine" style="margin:12px 0 0;text-align:center">Streaming from a venue? <a href="/speed">Check the room's internet</a> first.</p></div>`;
  $('#pf').addEventListener('submit', async e => {
    e.preventDefault(); const f = e.target, b = f.querySelector('button'); busy(b, true); f.querySelector('.err').textContent = '';
    try {
      const r = await api('/api/public', { a: 'practice', k, name: f.name.value });
      store.set('mtl:pname', f.name.value.trim());
      location.replace(`/watch/${encodeURIComponent(r.slug)}?pass=${encodeURIComponent(r.pass)}`);
    } catch (err) { f.querySelector('.err').textContent = err.message; busy(b, false) }
  });
}
start();
