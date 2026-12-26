// The studio's Channel page (/studio, /studio#channel): the first thing an owner sees. Their page and how to share it, invites from Manifest, what's
// left to set up, what's coming up, how the following grows, and everything a channel can put on. Opened by admin.js. Server: api/channels.js.
import { $, api, esc, when, toast, busy, share, modal } from './common.js';
import { ic } from './icons.js';
import { ask, plural } from './sheets.js';

const ago = t => { const m = Math.round((Date.now() - t) / 6e4); return m < 2 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : m < 43200 ? plural(Math.round(m / 1440), 'day') + ' ago' : new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) };

export async function channelView({ app, token, nav, me, quick, practice }) {
  const C = body => api('/api/channels', body, { headers: { authorization: 'Bearer ' + token } });
  app.innerHTML = `${nav}<div id="chan"><div class="empty ld" style="min-height:300px;margin-top:26px"></div></div>`;
  const box = $('#chan'), d = me.dj, L = d.links || {}; let r;
  try { r = await C({ a: 'mine' }) } catch (e) { box.innerHTML = `<div class="empty">${esc(e.message)}</div>`; return }

  // the competition, session and lesson buttons live in + New on Shows (host2.js, lessonhost.js), so go there and press the one asked for
  const make = id => { location.hash = '#shows'; let n = 0; const t = setInterval(() => { const b = document.getElementById(id); if (b) { clearInterval(t); b.click() } else if (++n > 60) clearInterval(t) }, 120) };
  const invite = v => `<section class="first" data-inv="${esc(v.show.id)}"><p class="lbl">${v.st === 'yes' ? 'You’re on the lineup' : v.st === 'no' ? 'You said no' : 'Manifest invited you'}</p><h2>${esc(v.show.title)}</h2><p class="sub">${esc([v.show.startsAt ? when(v.show.startsAt, { both: true }) : String(v.show.when || '').replace(':00 ', ' '), v.show.venue].filter(Boolean).join(', '))}</p>${v.note ? `<p class="sub">${esc(v.note)}</p>` : ''}
    <div class="acts2">${v.st === 'yes' ? `${v.booth ? `<a class="btn primary" href="${esc(v.booth)}" target="_blank" rel="noopener">Open my booth</a>` : ''}<button type="button" class="btn quiet" data-ans="0">I can’t make it</button>` : v.st === 'no' ? '<button type="button" class="btn" data-ans="1">Actually, I’m in</button>' : '<button type="button" class="btn primary" data-ans="1">I’m in</button><button type="button" class="btn" data-ans="0">Can’t make it</button>'}</div></section>`;
  const line = (i, t, s, at) => `<button type="button" class="ln" ${at}>${ic(i)}<span class="g"><b>${t}</b><small>${s}</small></span>${ic('up', 'go')}</button>`;
  const todo = () => {
    const T = [[!!(d.avatar && d.bio), 'user', 'Add your photo and a few words', 'It’s the first thing people see', 'data-go="#me/profile"'], [!!me.payouts.ready, 'cash', 'Turn on payouts', 'Nobody can buy a ticket or tip until you do', 'data-go="#me"'],
      [r.shows.practiced, 'eye', 'Try a practice session', 'Private: see your stream, the chat and the venue first', 'data-x="practice"'], [r.shows.past > 0 || r.shows.next.length > 0 || r.shows.live.length > 0, 'shows', 'Put your first show up', 'Pick a night, set the price, add a flyer', 'data-go="#edit/new"'],
      [!!(L.spotify || L.soundcloud), 'music', 'Add your music', 'Spotify and SoundCloud play right on your page', 'data-go="#me/profile"'], [r.n > 0, 'share', 'Get your first follower', 'Put your link in your bio and your stories', 'data-x="share"']], left = T.filter(t => !t[0]);
    return left.length ? `<section class="sec"><h2>Get your channel ready</h2><p class="sub" style="margin:-6px 0 12px">${T.length - left.length} of ${T.length} done</p><div class="lns">${left.map(([, i, t, s, at]) => line(i, t, s, at)).join('')}</div></section>` : '';
  };
  function draw() {
    const top = Math.max(1, ...r.days), S = [...r.shows.live, ...r.shows.next];
    box.innerHTML = `<header class="chtop"><div class="avatar" style="${d.avatar ? `background-image:url('${esc(d.avatar)}')` : ''}">${d.avatar ? '' : esc((d.name || '?')[0])}</div><div><h1 class="nm">${esc(d.name)}</h1><p>${r.n ? `${plural(r.n, 'follower')}${r.wk > 0 ? `, ${r.wk} this week` : ''}` : esc(r.url.replace(/^https?:\/\//, ''))}</p></div></header>
      <div class="cractions"><button type="button" class="btn primary" data-x="share">${ic('share')}Share</button><button type="button" class="btn" data-x="qr">${ic('qr')}QR code</button><a class="btn" href="${esc(r.url)}" target="_blank" rel="noopener">${ic('eye')}See it</a></div>
      ${r.invites.filter(v => v.st !== 'no').map(invite).join('')}${todo()}
      ${S.length ? `<section class="sec"><h2>Coming up</h2><div class="lns">${S.map(s => `<a class="ln" href="#show/${esc(s.id)}"><span class="g"><span class="n">${esc(s.title)}</span><small>${s.status === 'live' ? 'Live now' : esc(when(s.startsAt))}</small></span>${s.status === 'live' ? '<span class="pill live">Live</span>' : ''}${ic('up', 'go')}</a>`).join('')}</div></section>` : ''}
      <section class="sec"><h2>Put something on</h2><div class="lns">
        ${line('live', 'Go live now', 'Free to watch, with tips on', 'data-x="quick"')}${line('ticket', 'A show with tickets', 'Pick a night, set the price, add a flyer', 'data-go="#edit/new"')}
        ${line('trophy', 'A mix competition', 'DJs apply, the crowd votes, your judges score', 'data-make="contestBtn"')}${line('mic', 'A recording session', 'Fans pay to watch unreleased music get made', 'data-make="sessBtn"')}${line('cap', 'A production lesson', 'Show how you made a track, stem by stem', 'data-make="lessonBtn"')}
        ${line('eye', 'A practice session', 'Private: try everything before the real night', 'data-x="practice"')}</div></section>
      ${r.n ? `<section class="sec"><h2>Your following</h2><div class="grow3"><b class="big">${Number(r.n).toLocaleString('en-US')}</b><div class="bars" role="img" aria-label="New followers a day over the last 30 days: ${r.mo} in all">${r.days.map(v => `<i class="${v > 0 ? '' : 'z'}" style="height:${v > 0 ? Math.max(8, v / top * 100) : 3}%"></i>`).join('')}</div><small>${plural(r.mo, 'new one', 'new ones')} in 30 days</small></div>
        ${r.recent.length ? `<p class="sub" style="margin-top:16px">Newest: ${r.recent.slice(0, 5).map(f => `${esc(f.n)}, ${ago(f.at)}`).join('. ')}.</p>` : ''}</section>` : ''}
      <section class="sec"><h2>More for your channel</h2><div class="lns">${line('users', `${d.kind === 'Collective' ? 'Your artists' : 'Your crew'}${r.crew.on && r.crew.n ? `, ${r.crew.n}` : ''}`, r.crew.on ? 'Everyone on your channel, their links and who’s playing' : 'Put your artists, residents or hosts on your channel', 'data-x="crew"')}${line('vr', 'The VR rooms', 'Every show you stream plays there too. Take a look around.', 'data-x="vr"')}</div></section>
      ${r.invites.filter(v => v.st === 'no').map(invite).join('')}`;
  }
  draw();
  box.addEventListener('click', async e => {
    const b = e.target.closest('[data-x],[data-make],[data-ans]'); if (!b) return;
    if (b.dataset.make) return make(b.dataset.make);
    if (b.dataset.ans !== undefined) {
      const id = b.closest('[data-inv]').dataset.inv, yes = b.dataset.ans === '1';
      if (!yes && r.invites.find(v => v.show.id === id).st === 'yes' && !(await ask({ title: 'Come off the lineup?', text: 'Your booth link stops working, and Manifest sees you can’t make it.', yes: 'Take me off', no: 'Stay on', kind: 'quiet' }))) return;
      busy(b, true); try { r = await C({ a: 'answer', show: id, yes }); draw(); toast(yes ? 'You’re on the lineup. Your booth is ready.' : 'Got it. Manifest can see you can’t make it.') } catch (x) { toast(x.message, true); busy(b, false) } return;
    }
    const x = b.dataset.x;
    if (x === 'share') return share(`${d.name} on Manifest Live`, r.url);
    if (x === 'qr') return import('./setupqr.js').then(m => m.linkQR('channel', r.url, d.name, d.name)).catch(() => toast('The QR code didn’t load. Check your connection.', true));
    if (x === 'quick') return quick(b);
    if (x === 'practice') return practice({ currentTarget: b });
    if (x === 'vr') { const s = r.shows.live[0] || r.shows.next[0]; window.open(s ? '/vr/' + encodeURIComponent(s.slug) : '/vr', '_blank', 'noopener'); return }
    if (x === 'crew') {
      if (r.crew.on) { location.hash = '#artists'; return }
      modal('<h2>Put your crew on your channel</h2><p class="steel">Add your artists, residents or hosts. Each one gets a private link to set up their own page and open their booth for every show you put them on. Fans see them on your channel.</p><div class="acts"><button type="button" class="btn primary" data-on>Turn it on</button></div>', { onOpen: (sh, close) => sh.querySelector('[data-on]').addEventListener('click', async ev => { const q = ev.currentTarget; busy(q, true); try { r = await C({ a: 'crew', on: true }); d.crew = true; close(); location.hash = '#artists' } catch (y) { toast(y.message, true); busy(q, false) } }) });
    }
  });
}
