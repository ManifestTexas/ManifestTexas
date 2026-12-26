import { $, api, esc, busy, store } from './common.js';

// A practice session's private link (/practice?k=…): type a name, get a ticket, land in the show the way fans see it.
// No email and no sign-up. The server makes the ticket (POST /api/public {a: practice}).
const app = $('#app'), k = new URLSearchParams(location.search).get('k') || '';
const fail = (h, msg, again) => { app.innerHTML = `<div class='pt'><h1>Practice</h1></div><div class='cpst'><h2>${esc(h)}</h2><p>${esc(msg)}</p><div class='cpgo'>${again ? `<button type='button' class='btn primary' id='again'>Try again</button>` : ''}<a class='btn' href='/'>See the shows</a></div></div>`; const b = $('#again'); if (b) b.addEventListener('click', start) };

async function start() {
  if (!k) return fail('This link is missing a piece', 'Open it again from the message you got.');
  let s; try { s = await api('/api/public?a=practice&k=' + encodeURIComponent(k)) } catch (e) { return fail(e.status && e.status < 500 ? 'This practice isn’t running' : 'We couldn’t open it', e.message, !e.status || e.status >= 500) }
  document.title = `Practice: ${s.title.replace(/ · practice session$/i, '') || s.artist} · Manifest Live`;
  app.innerHTML = `<div class='pt'><h1>Practice</h1><p>A private stream for trying everything before a real show: picture and sound, chat, the crowd and the cameras. Only people with this link can join, and nothing is for sale.</p></div>
    <form id='pf' class='cf prform' novalidate><h2>${esc(s.title.replace(/ · practice session$/i, '') || s.artist)}</h2>
      <label class='field'><span>Your name</span><input type='text' name='name' maxlength='40' autocomplete='name' enterkeyhint='go' value='${esc(store.get('mtl:pname') || '')}'><small>It shows in the crowd and in chat.</small></label>
      <p class='err' role='alert'></p><button class='btn primary block'>Join the practice</button></form>
    <p class='prspeed'>Streaming from a venue? <a href='/speed'>Check the room’s internet</a> first.</p>`;
  $('#pf').addEventListener('submit', async e => {
    e.preventDefault(); const f = e.target, b = f.querySelector('button'), err = f.querySelector('.err'), name = f.name.value.trim(); err.textContent = '';
    if (!name) { err.textContent = 'Add your name first.'; return f.name.focus() }
    busy(b, true, 'Opening…');
    try { const r = await api('/api/public', { a: 'practice', k, name }); store.set('mtl:pname', name); location.replace(`/watch/${encodeURIComponent(r.slug)}?pass=${encodeURIComponent(r.pass)}`) }
    catch (x) { err.textContent = x.message; busy(b, false) }
  });
}
start();
