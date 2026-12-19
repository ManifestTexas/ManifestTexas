// The delete-my-data page. Asking sends a confirmation link by email when email is set up; the link brings people back
// here, and nothing is deleted until they press the button (email scanners open links on their own).
import { $, api, esc, toast, busy } from './common.js';

const box = $('#app');
const t = new URLSearchParams(location.search).get('t');
const foot = `<div class='foot2'><a href='/privacy'>Privacy policy</a><a href='/terms'>Terms of use</a><a href='/'>Shows</a></div>`;
const list = (items, cls) => items && items.length ? `<ul class='${cls}'>${items.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : '';

function result(r) {
  box.innerHTML = `<h1>${r.todo && r.todo.length ? 'Almost done' : 'Your data is deleted'}</h1>
    ${r.done && r.done.length ? `<p>What we removed:</p>${list(r.done, 'res')}` : ''}
    ${r.todo && r.todo.length ? `<p>Manifest Texas finishes the rest by hand within 30 days and emails you when it's done:</p>${list(r.todo, 'todo')}` : ''}
    <p>Questions? Email <a href='mailto:anthonyjones@manifesttexas.com'>anthonyjones@manifesttexas.com</a>.</p>${foot}`;
}

if (t) {
  history.replaceState(null, '', location.pathname);
  box.innerHTML = `<h1>Delete my data</h1><p>Press the button to delete everything tied to your email. This can't be undone.</p>
    <button class='btn live block' type='button' id='go'>Yes, delete my data</button>
    <p class='small'>Changed your mind? Close this page and nothing changes.</p>${foot}`;
  $('#go').addEventListener('click', async e => {
    busy(e.target, true, 'Deleting…');
    try { result(await api('/api/account', { a: 'confirm', t })) }
    catch (x) { toast(x.message, true); busy(e.target, false) }
  });
} else {
  $('#f').addEventListener('submit', async e => {
    e.preventDefault();
    const f = e.target, b = f.querySelector('button'), email = f.email.value.trim();
    if (!/^[^@ ]+@[^@ ]+[.][^@ ]+$/.test(email)) { toast('Enter the email you used with Manifest Texas Live.', true); f.email.focus(); return }
    busy(b, true, 'Sending…');
    try {
      const r = await api('/api/account', { a: 'request', email, website: f.website.value });
      box.innerHTML = r.mailed
        ? `<h1>Check your email</h1><p>We sent a link to <b>${esc(email)}</b>. Open it within 3 days and press the button to delete your data. No email? Check spam, or write to <a href='mailto:anthonyjones@manifesttexas.com'>anthonyjones@manifesttexas.com</a>.</p>${foot}`
        : `<h1>We got your request</h1><p>Manifest Texas will email <b>${esc(email)}</b> from anthonyjones@manifesttexas.com to make sure it's you, then delete your data within 30 days.</p>${foot}`;
    } catch (x) { toast(x.message, true); busy(b, false) }
  });
}
