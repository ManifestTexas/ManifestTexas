// The Artists tab in the Artist Studio (/studio#artists), for a collective or label: everyone on the channel in one place.
// Each artist gets one private link (backstage.js): they set up their own page with it, and it opens their booth for every show the
// channel puts them on. Here the channel adds artists, sends the links, and taps who's playing each show. Opened by admin.js.
// The data is api/roster.js. Manifest Texas opens the same screen for any channel from the control room (/admin#artists/ID).
import { $, api, esc, toast, copy, modal, busy, shrinkImage } from './common.js';
import { ic } from './icons.js';

const css = document.createElement('style');
css.textContent = `
#ros { display: grid; gap: 16px; }
#ros .rsteps { list-style: none; margin: 12px 0 0; padding: 0; counter-reset: s; }
#ros .rsteps li { counter-increment: s; display: flex; align-items: center; gap: 13px; min-height: 60px; padding: 9px 0; border-top: 1px solid var(--line); }
#ros .rsteps .n { flex: none; display: grid; place-items: center; width: 32px; height: 32px; border-radius: 50%; border: 1px solid var(--gold3); color: var(--gold2); font: 400 17px/1 var(--display); }
#ros .rsteps .n::before { content: counter(s); } #ros .rsteps .done .n { background: var(--gold); border-color: var(--gold); color: var(--vip-ink); } #ros .rsteps .done .n::before { content: none; } #ros .rsteps .n svg { width: 17px; height: 17px; display: none; } #ros .rsteps .done .n svg { display: block; }
#ros .rsteps .grow { flex: 1; min-width: 0; } #ros .rsteps b { display: block; font-weight: 600; } #ros .rsteps small { display: block; color: var(--steel); font-size: 13.5px; line-height: 1.4; margin-top: 2px; } #ros .rsteps .btn { flex: none; }
#ros .rlist { display: grid; gap: 12px; } @media (min-width: 900px) { #ros .rlist { grid-template-columns: 1fr 1fr; } }
#ros .ra { min-width: 0; } #ros .rah { display: flex; align-items: center; gap: 13px; } #ros .rah .grow { flex: 1; min-width: 0; } #ros .rah b { display: block; font: 400 23px/1.12 var(--display); letter-spacing: .02em; overflow-wrap: anywhere; } #ros .rah small { display: block; margin-top: 3px; color: var(--steel); font-size: 13.5px; }
#ros .ra .racts { display: grid; grid-template-columns: 1.4fr 1fr 1fr; gap: 8px; margin-top: 13px; } #ros .ra .racts .btn { padding-inline: 6px; }
#ros .rshow { padding: 14px 0 4px; border-top: 1px solid var(--line); } #ros .rshow:first-of-type { border-top: 0; padding-top: 4px; } #ros .rshow b { display: block; font-weight: 600; } #ros .rshow small { color: var(--steel); font-size: 13.5px; } #ros .rshow .chips { margin: 10px 0; }
#ros .rshow .chips button { display: inline-flex; align-items: center; gap: 7px; } #ros .rshow .chips svg { width: 15px; height: 15px; }
.rmore { display: grid; gap: 9px; margin-top: 14px; } .redit .avatar { cursor: pointer; }`;
document.head.appendChild(css);

const first = n => String(n || '').split(' ')[0];
const face = m => `<div class="avatar sm" style="${m.photo ? `background-image:url('${esc(m.photo)}')` : ''}">${m.photo ? '' : esc((m.name || '?')[0])}</div>`;
const status = m => m.done ? `<span class="pill ok">Set up</span>` : m.seen ? `<span class="pill warn">Opened</span>` : m.sent ? `<span class="pill">Link sent</span>` : `<span class="pill">Not sent yet</span>`;
export const profileFields = (m, L = m.links || {}) => `
  <label class="field"><span>Artist name</span><input type="text" name="name" maxlength="40" value="${esc(m.name)}" required></label>
  <label class="field"><span>What they do</span><input type="text" name="role" maxlength="60" value="${esc(m.role || '')}" placeholder="Rapper, singer, producer"></label>
  <label class="field"><span>Instagram</span><input type="text" name="instagram" maxlength="40" autocapitalize="none" value="${esc(L.instagram || '')}" placeholder="@name"></label>
  <label class="field"><span>Spotify</span><input type="text" name="spotify" maxlength="300" inputmode="url" autocapitalize="none" autocorrect="off" spellcheck="false" value="${esc(L.spotify || '')}" placeholder="Paste the Spotify link"></label>
  <label class="field"><span>SoundCloud</span><input type="text" name="soundcloud" maxlength="300" inputmode="url" autocapitalize="none" autocorrect="off" spellcheck="false" value="${esc(L.soundcloud || '')}" placeholder="soundcloud.com/name"></label>
  <label class="field"><span>About</span><textarea name="bio" maxlength="500" rows="4">${esc(m.bio || '')}</textarea></label>`;
export const readFields = f => Object.fromEntries(['name', 'role', 'instagram', 'spotify', 'soundcloud', 'bio'].map(k => [k, f[k].value]));

export async function rosterView({ app, token, nav, artist, practice }) {
  const R = (a, body = {}) => api('/api/roster', { a, ...(artist ? { artist } : {}), ...body }, { headers: { authorization: 'Bearer ' + token } });
  app.innerHTML = `${nav}<div id="ros"><div class="empty ld">Loading your artists…</div></div>`;
  let d; const box = $('#ros');
  try { d = await R('list') } catch (e) { box.innerHTML = `<div class="empty">${esc(e.message)}</div>`; return }
  const M = id => d.artists.find(m => m.id === id), set = r => { if (r && r.artists) { d = r; draw() } };
  const words = m => `${first(m.name)}, this is your private page for the ${d.channel.name} channel on Manifest Texas Live. Open it on the phone you'll perform with: add your photo and links, and it opens your stream booth for every show we put you on. Keep it to yourself, it logs you in.`;

  function steps() {
    const n = d.artists.length, done = d.artists.filter(m => m.done).length, prof = !!(d.channel.avatar && d.channel.bio), real = d.shows.filter(s => !s.practice), prac = d.shows.some(s => s.practice), cast = d.shows.some(s => s.on.length);
    const li = (ok, t, s, btn) => `<li class="${ok ? 'done' : ''}"><span class="n">${ic('check')}</span><span class="grow"><b>${t}</b><small>${s}</small></span>${btn}</li>`;
    return `<section class="card"><h2>Get ${esc(d.channel.name)} ready</h2><ol class="rsteps">
      ${li(prof, 'Add your channel photo and bio', 'What fans see first on your channel page', artist ? '' : `<button class="btn sm" data-go="#me">${prof ? 'Edit' : 'Add'}</button>`)}
      ${li(n > 0 && done === n, 'Send each artist their link', n ? `${done} of ${n} set up so far` : 'Add your first artist below', `<button class="btn sm" data-x="artists">Artists</button>`)}
      ${li(d.payouts, 'Turn on payouts', 'Needed before you sell tickets or take tips', artist ? '' : `<button class="btn sm" data-go="#me">${d.payouts ? 'View' : 'Set up'}</button>`)}
      ${li(prac || real.length > 0, 'Run a practice session', 'Private: try the stream, the crowd and the venue first', practice ? `<button class="btn sm" data-x="practice">${prac ? 'Open' : 'Start'}</button>` : '')}
      ${li(real.length > 0, 'Put your first show on the calendar', 'Pick the night, the ticket price and a flyer', artist ? '' : `<button class="btn sm" data-go="#edit/new">New show</button>`)}
      ${li(cast, 'Tap who’s playing', 'It adds them to the lineup and opens their booth', `<button class="btn sm" data-x="shows">Shows</button>`)}</ol></section>`;
  }
  const card = m => `<article class="card ra" data-id="${m.id}"><div class="rah">${face(m)}<div class="grow"><b>${esc(m.name)}</b><small>${esc(m.role || (m.done ? '' : 'They fill in the rest from their link'))}</small></div>${status(m)}</div>
    <div class="racts"><button class="btn sm primary" data-x="send">Send link</button><button class="btn sm" data-x="qr">QR code</button><button class="btn sm" data-x="more">Edit</button></div>${m.on ? '' : '<p class="fine" style="margin:10px 0 0">Hidden on your channel page.</p>'}</article>`;
  const show = s => `<div class="rshow" data-show="${esc(s.id)}"><b>${esc(s.title)}${s.status === 'live' ? ' <span class="pill live">Live</span>' : s.practice ? ' <span class="pill vip">Practice</span>' : ''}</b><small>${esc([s.when, s.venue].filter(Boolean).join(' · '))}</small>
    <div class="chips" role="group" aria-label="Who’s playing ${esc(s.title)}">${d.artists.map(m => { const on = s.on.includes(m.id); return `<button type="button" data-x="put" data-a="${m.id}" class="${on ? 'on' : ''}" aria-pressed="${on}">${ic(on ? 'check' : 'plus')}${esc(m.name)}</button>` }).join('')}</div>
    ${artist ? '' : `<button class="btn sm" data-go="#show/${esc(s.id)}" style="margin-bottom:10px">Control room</button>`}</div>`;
  function draw() {
    box.innerHTML = `<div class="pagehead" style="margin:0"><h1>Artists</h1><a class="btn sm" href="${esc(d.url)}" target="_blank" rel="noopener">${ic('open')}Channel page</a>
      <p>Everyone on ${esc(d.channel.name)}. Each artist gets one private link. They set up their own page with it, and it opens their stream booth for every show you put them on.</p></div>
      ${steps()}
      <section id="rosA" class="rlist">${d.artists.map(card).join('') || '<div class="empty">No artists yet. Add the first one below.</div>'}</section>
      <form class="card" id="rosAdd"><h2>Add an artist</h2><div class="grid2"><label class="field"><span>Artist name</span><input type="text" name="name" maxlength="40" required></label><label class="field"><span>What they do (optional)</span><input type="text" name="role" maxlength="60" placeholder="Rapper, singer, DJ"></label></div><button class="btn primary block">Add and get their link</button><p class="err"></p></form>
      <section class="card" id="rosS"><h2>Who’s on each show</h2><p class="small steel" style="margin:4px 0 10px">Tap an artist to put them on. They go in the lineup, and their page gets a booth for that night: they go live from it and wait out of sight until you put them on stage.</p>
      ${d.artists.length && d.shows.length ? d.shows.map(show).join('') : `<div class="empty">${d.artists.length ? 'Your shows will be here once you make one.' : 'Add an artist first.'}</div>`}</section>`;
  }
  async function send(m) {
    const mark = () => { R('sent', { id: m.id }).catch(() => { }); if (!m.sent) { m.sent = Date.now(); draw() } };
    try { if (navigator.share) { await navigator.share({ title: `${d.channel.name} · ${m.name}`, text: words(m), url: m.link }); return mark() } } catch (e) { if (e && e.name === 'AbortError') return }
    await copy(`${words(m)}\n${m.link}`, `Copied. Text it to ${first(m.name)}`); mark();
  }
  function more(m) {
    let photo = '';
    modal(`<h2>${esc(m.name)}</h2><form class="redit" style="margin-top:12px"><div class="row" style="margin-bottom:12px">${face(m)}<label class="btn sm">${m.photo ? 'Change photo' : 'Add a photo'}<input type="file" accept="image/*" hidden></label></div>
      ${profileFields(m)}<button class="btn primary block">Save</button><p class="err"></p></form>
      <div class="rmore"><button type="button" class="btn" data-m="hide">${m.on ? 'Hide from the channel page' : 'Show on the channel page'}</button><button type="button" class="btn" data-m="reset">New link (the old one stops working)</button><button type="button" class="btn" data-m="remove" style="color:var(--bad)">Remove from ${esc(d.channel.name)}</button></div>
      <p class="fine" style="margin:12px 0 0">An artist shows on your channel page once they’ve set up their own page.</p>`, { onOpen: (sh, close) => {
      const f = sh.querySelector('form'); let arm = 0;
      f.querySelector('input[type=file]').addEventListener('change', async e => { try { photo = await shrinkImage(e.target.files[0], 480, 0.8); const a = f.querySelector('.avatar'); a.style.backgroundImage = `url('${photo}')`; a.textContent = '' } catch (x) { toast(x.message, true) } });
      f.addEventListener('submit', async e => { e.preventDefault(); const b = f.querySelector('button'); busy(b, true); try { set(await R('edit', { id: m.id, ...readFields(f), photo: photo || undefined })); close(); toast('Saved') } catch (x) { f.querySelector('.err').textContent = x.message; busy(b, false) } });
      sh.querySelector('.rmore').addEventListener('click', async e => {
        const b = e.target.closest('[data-m]'); if (!b) return; const w = b.dataset.m;
        if (w === 'remove' && !arm) { arm = 1; b.textContent = 'Tap again to remove. Their link and booths stop working'; return }
        busy(b, true); try { const r = await R(w === 'hide' ? 'show' : w, { id: m.id, on: w === 'hide' ? !m.on : undefined }); set(r); close(); if (w === 'reset') { await copy(r.link, `New link copied. Send it to ${first(m.name)}`) } else toast(w === 'remove' ? `${m.name} is off the channel` : m.on ? 'Hidden from the channel page' : 'Showing on the channel page') } catch (x) { toast(x.message, true); busy(b, false) }
      });
    } });
  }
  box.addEventListener('click', async e => {
    const b = e.target.closest('[data-x]'); if (!b) return; const x = b.dataset.x, m = M((b.closest('[data-id]') || { dataset: {} }).dataset.id);
    if (x === 'artists') return $('#rosA').scrollIntoView({ block: 'start', behavior: 'smooth' }); if (x === 'shows') return $('#rosS').scrollIntoView({ block: 'start', behavior: 'smooth' });
    if (x === 'practice') return practice({ currentTarget: b });
    if (x === 'send' && m) return send(m); if (x === 'more' && m) return more(m);
    if (x === 'qr' && m) return import('./setupqr.js').then(q => q.linkQR('backstage', m.link, m.name, d.channel.name)).catch(() => toast('The QR code could not open. Check your connection.', true));
    if (x === 'put') { const s = b.closest('[data-show]').dataset.show, on = b.getAttribute('aria-pressed') !== 'true', a = M(b.dataset.a); b.disabled = true; try { set(await R('put', { id: a.id, show: s, on })); toast(on ? `${a.name} is on. Their page has the booth now` : `${a.name} is off that show`) } catch (er) { toast(er.message, true); b.disabled = false } }
  });
  box.addEventListener('submit', async e => { if (e.target.id !== 'rosAdd') return; e.preventDefault(); const f = e.target, b = f.querySelector('button'); busy(b, true); try { const r = await R('add', { name: f.name.value, role: f.role.value }); set(r); const c = $(`[data-id="${r.added}"]`); if (c) c.scrollIntoView({ block: 'center', behavior: 'smooth' }); toast('Added. Send them their link') } catch (x) { f.querySelector('.err').textContent = x.message; busy(b, false) } });
  draw();
}
