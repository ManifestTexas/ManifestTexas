// The studio's Artists page (/studio#artists), for a collective, a label or any channel with its crew on it: everyone on the channel in one place.
// Each artist gets one private link (backstage.js): they set up their own page with it, and it opens their booth for every show the channel puts them
// on. Here the channel adds artists, sends the links, and taps who's playing each show. Opened by admin.js. The data is api/roster.js.
// Manifest opens the same screen for any channel from the control room (/admin#artists/ID).
import { $, api, esc, toast, copy, modal, busy } from './common.js';
import { ic } from './icons.js';
import { ask, menu, photo as small, DOTS } from './sheets.js';

const first = n => String(n || '').split(' ')[0];
const face = m => `<span class="avatar sm"${m.photo ? ` style="background-image:url('${esc(m.photo)}')"` : ''}>${m.photo ? '' : esc((m.name || '?')[0])}</span>`;
const status = m => m.done ? 'Set up' : m.seen ? 'Opened their link' : m.sent ? 'Link sent' : 'Not sent their link yet', txt = 'maxlength="300" inputmode="url" autocapitalize="none" autocorrect="off" spellcheck="false"';
const fields = (m, L = m.links || {}) => `
  <label class="field"><span>Artist name</span><input type="text" name="name" maxlength="40" value="${esc(m.name)}" required></label>
  <label class="field"><span>What they do</span><input type="text" name="role" maxlength="60" value="${esc(m.role || '')}" placeholder="Rapper, singer, producer"></label>
  <label class="field"><span>About them</span><textarea name="bio" maxlength="500" rows="4">${esc(m.bio || '')}</textarea></label>
  <label class="field"><span>Instagram</span><input type="text" name="instagram" maxlength="40" autocapitalize="none" autocorrect="off" spellcheck="false" value="${esc(L.instagram || '')}" placeholder="@name"></label>
  <label class="field"><span>Spotify</span><input type="text" name="spotify" ${txt} value="${esc(L.spotify || '')}" placeholder="Paste the Spotify link"></label>
  <label class="field"><span>SoundCloud</span><input type="text" name="soundcloud" ${txt} value="${esc(L.soundcloud || '')}" placeholder="soundcloud.com/name"></label>`;
const read = f => Object.fromEntries(['name', 'role', 'instagram', 'spotify', 'soundcloud', 'bio'].map(k => [k, f[k].value]));

export async function rosterView({ app, token, nav, artist, practice, title = 'Artists' }) {
  const R = (a, body = {}) => api('/api/roster', { a, ...(artist ? { artist } : {}), ...body }, { headers: { authorization: 'Bearer ' + token } });
  app.innerHTML = `${nav}<div id="ros"><div class="pagehead"><h1>${esc(title)}</h1></div><div class="empty ld" style="min-height:260px"></div></div>`;
  let d; const box = $('#ros');
  try { d = await R('list') } catch (e) { box.innerHTML = `<div class="empty">${esc(e.message)}</div>`; return }
  const M = id => d.artists.find(m => m.id === id), set = r => { if (r && r.artists) { d = r; draw() } };
  const words = m => `${first(m.name)}, this is your private page for the ${d.channel.name} channel on Manifest Live. Open it on the phone you'll perform with: add your photo and links, and it opens your stream booth for every show we put you on. Keep it to yourself, it logs you in.`;
  function todo() {   // what's left before this channel can put on a night, only what isn't done
    const n = d.artists.length, done = d.artists.filter(m => m.done).length, real = d.shows.filter(s => !s.practice), row = (i, t, s, at) => `<button type="button" class="ln" ${at}>${ic(i)}<span class="g"><b>${t}</b><small>${s}</small></span>${ic('up', 'go')}</button>`;
    const L = [n && done < n && row('send', 'Send each artist their link', `${done} of ${n} set up so far`, 'data-x="artists"'), !artist && !(d.channel.avatar && d.channel.bio) && row('user', 'Add your channel’s photo and a few words', 'It’s the first thing people see', 'data-go="#me/profile"'), !artist && !d.payouts && row('cash', 'Turn on payouts', 'Nobody can buy a ticket or tip until you do', 'data-go="#me"'),
      practice && !real.length && !d.shows.some(s => s.practice) && row('eye', 'Try a practice session', 'Private: see your stream, the crowd and the venue first', 'data-x="practice"'), !artist && !real.length && row('shows', 'Put your first show up', 'Pick a night, set the price, add a flyer', 'data-go="#edit/new"'), n > 0 && real.length > 0 && !d.shows.some(s => s.on.length) && row('users', 'Pick who’s playing', 'It adds them to the lineup and opens their booth', 'data-x="shows"')].filter(Boolean);
    return L.length ? `<section class="sec"><h2>What’s left to do</h2><div class="lns">${L.join('')}</div></section>` : '';
  }
  const row = m => `<div class="ln" data-id="${esc(m.id)}">${face(m)}<div class="g"><span class="n">${esc(m.name)}</span><small${m.done ? '' : ' class="hot"'}>${status(m)}${m.on ? '' : ', hidden on your page'}</small>${m.role ? `<small>${esc(m.role)}</small>` : ''}</div>${m.done ? '' : '<button type="button" class="btn sm" data-x="send">Send link</button>'}<button type="button" class="btn ic1" data-x="more" aria-haspopup="menu" aria-expanded="false" aria-label="More for ${esc(m.name)}">${DOTS}</button></div>`;
  const show = s => `<div class="cast" data-show="${esc(s.id)}">${artist ? `<span class="n">${esc(s.title)}</span>` : `<a class="n" href="#show/${esc(s.id)}">${esc(s.title)}</a>`}<small>${esc([s.status === 'live' ? 'Live now' : s.practice ? 'Practice' : '', String(s.when || '').replace(':00 ', ' '), s.venue].filter(Boolean).join(', '))}</small>
    <div class="chips" role="group" aria-label="Who’s playing ${esc(s.title)}">${d.artists.map(m => { const on = s.on.includes(m.id); return `<button type="button" data-x="put" data-a="${esc(m.id)}" class="${on ? 'on' : ''}" aria-pressed="${on}">${ic(on ? 'check' : 'plus')}${esc(m.name)}</button>` }).join('')}</div></div>`;
  function draw() {
    box.innerHTML = `${artist ? `<div class="crbar"><button type="button" class="crback" data-go="#djs">${ic('up')}All channels</button></div>` : ''}<div class="pagehead"><h1>${esc(title)}</h1><button type="button" class="btn primary" data-x="add">${ic('plus')}Add an artist</button>
      <p>${artist ? `Everyone on ${esc(d.channel.name)}. ` : ''}Each artist gets one private link. They set up their own page with it, and it opens their booth for every show you put them on.</p></div>
      <div class="lns" id="rosA">${d.artists.map(row).join('') || '<div class="empty">Nobody yet. Add the first one and send them their link.</div>'}</div>
      ${todo()}
      <section class="sec" id="rosS"><h2>Who’s on each show</h2>${d.artists.length && d.shows.length ? `<p class="sub" style="margin:-6px 0 6px">Tap an artist to put them on. They go in the lineup, and their page gets a booth for that night.</p>${d.shows.map(show).join('')}` : `<p class="sub" style="margin-top:-6px">${d.artists.length ? 'Your shows will be here once you make one.' : 'Add an artist first.'}</p>`}</section>
      <p class="fine" style="margin-top:26px">An artist shows on <a href="${esc(d.url)}" target="_blank" rel="noopener">your channel’s page</a> once they’ve set up their own.</p>`;
  }
  async function send(m) {
    const mark = () => { R('sent', { id: m.id }).catch(() => { }); if (!m.sent) { m.sent = Date.now(); draw() } };
    try { if (navigator.share) { await navigator.share({ title: `${d.channel.name}: ${m.name}`, text: words(m), url: m.link }); return mark() } } catch (e) { if (e && e.name === 'AbortError') return }
    await copy(`${words(m)}\n${m.link}`, `Copied. Text it to ${first(m.name)}`); mark();
  }
  function edit(m) {
    let pic = '';
    modal(`<h2>${esc(m.name)}</h2><form style="margin-top:18px"><div class="field"><span>Photo</span><div class="flyr"><label class="avatar" for="rosPh"${m.photo ? ` style="background-image:url('${esc(m.photo)}')"` : ''}>${m.photo ? '' : esc((m.name || '?')[0])}</label><div><label class="btn" for="rosPh">${m.photo ? 'Change it' : 'Add a photo'}</label><input type="file" id="rosPh" accept="image/*" class="vh"></div></div></div>
      ${fields(m)}<div class="acts"><button class="btn primary">Save</button></div><p class="err" role="alert"></p></form>`, { onOpen: (sh, close) => {
      const f = sh.querySelector('form');
      f.querySelector('input[type=file]').addEventListener('change', async e => { try { pic = await small(e.target.files[0], 512); const a = f.querySelector('.avatar'); a.style.backgroundImage = `url('${pic}')`; a.textContent = '' } catch (x) { toast(x.message, true) } });
      f.addEventListener('submit', async e => { e.preventDefault(); const b = f.querySelector('button'); busy(b, true); try { set(await R('edit', { id: m.id, ...read(f), photo: pic || undefined })); close(); toast('Saved') } catch (x) { f.querySelector('.err').textContent = x.message; busy(b, false) } });
    } });
  }
  const add = () => modal(`<h2>Add an artist</h2><form id="rosAdd" style="margin-top:18px"><label class="field"><span>Artist name</span><input type="text" name="name" maxlength="40" required></label><label class="field"><span>What they do (optional)</span><input type="text" name="role" maxlength="60" placeholder="Rapper, singer, DJ"></label><div class="acts"><button class="btn primary">Add them</button></div><p class="err" role="alert"></p></form>`, {
    onOpen: (sh, close) => sh.querySelector('form').addEventListener('submit', async e => { e.preventDefault(); const f = e.target, b = f.querySelector('button'); busy(b, true); try { const r = await R('add', { name: f.name.value, role: f.role.value }); close(); set(r); toast(`${f.name.value.trim()} is on. Send them their link.`); const c = $(`[data-id="${r.added}"]`); if (c) c.scrollIntoView({ block: 'center' }) } catch (x) { f.querySelector('.err').textContent = x.message; busy(b, false) } })
  });
  const act = async (a, m, body, msg) => { try { const r = await R(a, { id: m.id, ...body }); set(r); if (a === 'reset') await copy(r.link, `New link copied. Send it to ${first(m.name)}`); else toast(msg) } catch (x) { toast(x.message, true) } };
  box.addEventListener('click', async e => {
    const b = e.target.closest('[data-x]'); if (!b) return; const x = b.dataset.x, m = M((b.closest('[data-id]') || { dataset: {} }).dataset.id), top = id => { const el = $(id); scrollTo({ top: el.getBoundingClientRect().top + scrollY - 76, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }) };
    if (x === 'artists') return top('#rosA'); if (x === 'shows') return top('#rosS'); if (x === 'practice') return practice({ currentTarget: b }); if (x === 'add') return add(); if (x === 'send' && m) return send(m);
    if (x === 'more' && m) return menu(b, [
      { i: 'send', t: 'Send their link', on: () => send(m) }, { i: 'qr', t: 'Show it as a QR code', on: () => import('./setupqr.js').then(q => q.linkQR('backstage', m.link, m.name, d.channel.name)).catch(() => toast('The QR code didn’t load. Check your connection.', true)) }, { i: 'edit', t: 'Edit their page', on: () => edit(m) },
      { i: m.on ? 'hidden' : 'eye', t: m.on ? 'Hide them on your page' : 'Show them on your page', on: () => act('show', m, { on: !m.on }, m.on ? 'Hidden on your page' : 'Showing on your page') }, { i: 'repeat', t: 'Make a new link', s: 'The old one stops working', on: async () => { if (await ask({ title: `A new link for ${m.name}?`, text: 'Their old link and the booths they have on shows coming up stop working right away. Send them the new one, and their booths are there again.', yes: 'Make a new link', no: 'Keep the old one' })) act('reset', m) } }, '-',
      { i: 'trash', t: `Take them off ${d.channel.name}`, on: async () => { if (await ask({ title: `Take ${m.name} off?`, text: 'Their link and their booths stop working.', yes: 'Take them off', no: 'Keep them', kind: 'quiet' })) act('remove', m, {}, `${m.name} is off the channel`) } }
    ], { title: m.name });
    if (x === 'put') { const s = b.closest('[data-show]').dataset.show, on = b.getAttribute('aria-pressed') !== 'true', a = M(b.dataset.a); b.disabled = true; try { set(await R('put', { id: a.id, show: s, on })); toast(on ? `${a.name} is on. Their page has the booth now.` : `${a.name} is off that show`) } catch (er) { toast(er.message, true); b.disabled = false } }
  });
  draw();
}
