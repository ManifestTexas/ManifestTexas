// The Channel tab in the Studio (/studio#channel): the first thing an owner sees. How many follow them and how it's growing, invites from
// Manifest Texas, what's left to set up, and everything their channel can run, one tap each. Opened by admin.js. Server: api/channels.js.
import { $, api, esc, when, toast, busy, share, modal } from './common.js';
import { ic } from './icons.js';
import { short } from './follow.js';

const css = document.createElement('style');
css.textContent = `
#chan { display: grid; gap: 16px; } #chan > * { min-width: 0; }
#chan .chtop { display: flex; align-items: center; gap: 16px; } #chan .chtop .avatar { flex: none; width: 76px; height: 76px; font-size: 31px; } #chan .chtop h1 { font-size: clamp(30px, 8.6vw, 44px); overflow-wrap: anywhere; } #chan .chtop a { color: var(--steel); font-size: 13.5px; overflow-wrap: anywhere; }
#chan .chgo { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; } #chan .chgo .btn { padding-inline: 6px; }
#chan .grow3 { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 6px 22px; align-items: end; } #chan .grow3 .big { font: 400 58px/1 var(--display); color: var(--gold2); } #chan .grow3 small { display: block; margin-top: 6px; color: var(--steel); font-size: 13.5px; }
#chan .bars { display: flex; align-items: flex-end; gap: 2px; height: 62px; } #chan .bars i { flex: 1; min-width: 2px; background: var(--gold3); border-radius: 1px 1px 0 0; } #chan .bars i.z { background: var(--line2); } #chan .cap { grid-column: 2; display: flex; justify-content: space-between; color: var(--muted); font-size: 12px; }
#chan .rec { display: flex; flex-wrap: wrap; gap: 7px; margin: 16px 0 0; } #chan .rec span { padding: 6px 10px; border: 1px solid var(--line); border-radius: 2px; font-size: 13.5px; } #chan .rec em { font-style: normal; color: var(--muted); margin-left: 6px; }
#chan .inv { border-color: var(--gold3); background: linear-gradient(180deg, rgba(217,185,120,.1), transparent 140px), var(--panel); } #chan .inv .acts { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 14px; } #chan .inv p { margin: 6px 0 0; }
#chan .todo { list-style: none; margin: 10px 0 0; padding: 0; } #chan .todo li { display: flex; align-items: center; gap: 13px; min-height: 58px; padding: 8px 0; border-top: 1px solid var(--line); } #chan .todo .d { flex: none; display: grid; place-items: center; width: 28px; height: 28px; border: 1px solid var(--gold3); border-radius: 50%; color: transparent; } #chan .todo .ok .d { background: var(--gold); border-color: var(--gold); color: var(--vip-ink); } #chan .todo .d svg { width: 16px; height: 16px; margin: 0; } #chan .todo .t { flex: 1; min-width: 0; } #chan .todo b { display: block; font-weight: 600; } #chan .todo small { display: block; color: var(--steel); font-size: 13.5px; line-height: 1.4; } #chan .todo .btn { flex: none; }
#chan .runs { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 250px), 1fr)); gap: 10px; } #chan .runs button, #chan .runs a { display: grid; grid-template-columns: 28px minmax(0, 1fr); gap: 2px 14px; align-content: center; min-height: 82px; padding: 14px; border: 1px solid var(--line); border-radius: var(--r); background: linear-gradient(180deg, rgba(255,255,255,.018), transparent 90px), var(--panel); color: inherit; font: inherit; text-align: left; text-decoration: none; cursor: pointer; transition: border-color .18s, background .18s; }
#chan .runs button:hover, #chan .runs a:hover { border-color: var(--hair); } #chan .runs .i { grid-row: 1 / span 2; width: 27px; height: 27px; margin: 0; align-self: center; color: var(--gold); stroke-width: 1.3; } #chan .runs b { font-weight: 600; } #chan .runs small { color: var(--steel); font-size: 13.5px; line-height: 1.4; } #chan .runs .first { border-color: var(--gold); background: linear-gradient(180deg, rgba(217,185,120,.14), rgba(217,185,120,.04)); }
#chan h2 { margin: 0; } #chan .hd { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; } #chan .hd span { flex: none; white-space: nowrap; }`;
document.head.appendChild(css);

const ago = t => { const m = Math.round((Date.now() - t) / 6e4); return m < 2 ? 'just now' : m < 60 ? `${m}m ago` : m < 1440 ? `${Math.round(m / 60)}h ago` : m < 43200 ? `${Math.round(m / 1440)}d ago` : new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) };
const plus = n => n > 0 ? `+${n}` : String(n || 0);

export async function channelView({ app, token, nav, me, quick, practice }) {
  const C = body => api('/api/channels', body, { headers: { authorization: 'Bearer ' + token } });
  app.innerHTML = `${nav}<div id="chan"><div class="empty ld" style="min-height:260px"></div></div>`;
  const box = $('#chan'), d = me.dj; let r;
  try { r = await C({ a: 'mine' }) } catch (e) { box.innerHTML = `<div class="empty">${esc(e.message)}</div>`; return }

  // a tile that makes a show: the Streams tab has the buttons (host2.js, lessonhost.js), so go there and press the one asked for
  const make = id => { location.hash = '#shows'; let n = 0; const t = setInterval(() => { const b = document.getElementById(id); if (b) { clearInterval(t); b.click() } else if (++n > 60) clearInterval(t) }, 120) };
  const invite = v => `<section class="card inv" data-inv="${esc(v.show.id)}"><span class="kick">${v.st === 'yes' ? 'You’re on the lineup' : v.st === 'no' ? 'You said no' : 'Manifest Texas invited you'}</span><h2 style="margin-top:8px">${esc(v.show.title)}</h2><p class="steel">${esc([v.show.when, v.show.venue].filter(Boolean).join(' · '))}</p>${v.note ? `<p>${esc(v.note)}</p>` : ''}
    <div class="acts">${v.st === 'yes' ? `${v.booth ? `<a class="btn primary" href="${esc(v.booth)}" target="_blank" rel="noopener">Open my booth</a>` : ''}<button type="button" class="btn" data-ans="0">I can’t make it</button>` : v.st === 'no' ? `<button type="button" class="btn" data-ans="1">Actually, I’m in</button>` : `<button type="button" class="btn primary" data-ans="1">I’m in</button><button type="button" class="btn" data-ans="0">Can’t make it</button>`}</div></section>`;
  const todo = () => {
    const T = [[!!(d.avatar && d.bio), 'Add your photo and a few words', 'The first thing people see', '#me', 'Add'], [!!me.payouts.ready, 'Turn on payouts', 'So you can sell tickets and take tips', '#me', 'Set up'], [r.shows.practiced, 'Try a practice session', 'Private: see your stream, chat and the venue first', 'practice', 'Start'], [r.shows.past > 0 || r.shows.next.length > 0 || r.shows.live.length > 0, 'Put your first show up', 'Pick a night, set the price, add a flyer', '#edit/new', 'New show'], [r.n > 0, 'Get your first follower', 'Share your page in your bio and stories', 'share', 'Share']];
    const left = T.filter(t => !t[0]).length; if (!left) return '';
    return `<section class="card"><div class="hd"><h2>Get your channel ready</h2><span class="steel small">${T.length - left} of ${T.length}</span></div><ul class="todo">${T.map(([ok, t, s, go, b]) => `<li class="${ok ? 'ok' : ''}"><span class="d">${ic('check')}</span><span class="t"><b>${t}</b><small>${s}</small></span>${ok ? '' : go[0] === '#' ? `<button type="button" class="btn sm" data-go="${go}">${b}</button>` : `<button type="button" class="btn sm" data-x="${go}">${b}</button>`}</li>`).join('')}</ul></section>`;
  };
  const tile = (icon, t, s, at, cls = '') => `<button type="button" class="${cls}" ${at}>${ic(icon)}<b>${t}</b><small>${s}</small></button>`;
  const show = s => `<button type="button" class="btn block" data-go="#show/${esc(s.id)}" style="justify-content:flex-start;min-height:56px;gap:12px;text-align:left">${s.status === 'live' ? '<span class="pill live">Live</span>' : ic('calendar')}<span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(s.title)}</span><span class="steel small">${esc(when(s.startsAt, { noTime: true }))}</span></button>`;
  function draw() {
    const top = Math.max(1, ...r.days), S = [...r.shows.live, ...r.shows.next];
    box.innerHTML = `<header class="chtop"><div class="avatar" style="${d.avatar ? `background-image:url('${esc(d.avatar)}')` : ''}">${d.avatar ? '' : esc((d.name || '?')[0])}</div><div style="min-width:0"><h1>${esc(d.name)}</h1><a href="${esc(r.url)}" target="_blank" rel="noopener">${esc(r.url.replace(/^https?:\/\//, ''))}</a></div></header>
      <div class="chgo"><button type="button" class="btn primary" data-x="share">${ic('share')}Share</button><button type="button" class="btn" data-x="qr">${ic('qr')}QR code</button><a class="btn" href="${esc(r.url)}" target="_blank" rel="noopener">${ic('open')}View</a></div>
      ${r.invites.filter(v => v.st !== 'no').map(invite).join('')}
      <section class="card"><div class="grow3"><div><span class="big">${short(r.n)}</span><small>follower${r.n === 1 ? '' : 's'}</small></div><div class="bars" role="img" aria-label="New followers a day over the last 30 days: ${r.mo} in all">${r.days.map(v => `<i class="${v > 0 ? '' : 'z'}" style="height:${v > 0 ? Math.max(8, v / top * 100) : 3}%"></i>`).join('')}</div><small style="margin:0">${plus(r.wk)} this week</small><div class="cap"><span>30 days ago</span><span>Today</span></div></div>
        ${r.recent.length ? `<div class="rec">${r.recent.slice(0, 8).map(f => `<span>${esc(f.n)}<em>${ago(f.at)}</em></span>`).join('')}</div>` : '<p class="fine" style="margin:14px 0 0">Everyone who follows gets a chance to turn on alerts for when you go live. Put your QR code on flyers and the venue screen.</p>'}</section>
      ${S.length ? `<section style="display:grid;gap:8px"><h2 style="margin-bottom:4px">Coming up</h2>${S.map(show).join('')}</section>` : ''}
      ${todo()}
      <section><h2 style="margin-bottom:14px">What you can run</h2><div class="runs">
        ${tile('live', 'Go live now', 'Free to watch, tips on. From your phone, decks or OBS.', 'data-x="quick"', 'first')}
        ${tile('ticket', 'Ticketed show', 'Pick a night, set the price, add VIP and a flyer.', 'data-go="#edit/new"')}
        ${tile('trophy', 'Mix competition', 'DJs apply, the crowd votes, your judges score from their own chamber.', 'data-make="contestBtn"')}
        ${tile('mic', 'Recording session', 'Fans pay to watch unreleased music get made.', 'data-make="sessBtn"')}
        ${tile('cap', 'Production lesson', 'Break down how you made a track, stem by stem.', 'data-make="lessonBtn"')}
        ${tile('users', r.crew.on ? `Your crew${r.crew.n ? ` · ${r.crew.n}` : ''}` : 'Your crew', r.crew.on ? 'Everyone on your channel, their links and who’s playing.' : 'Put your artists, residents or hosts on your channel, each with their own link.', 'data-x="crew"')}
        ${tile('vr', 'Your VR venue', 'Every show you stream also plays in the virtual venues. Look around.', 'data-x="vr"')}
        ${tile('eye', 'Practice session', 'Private: try everything before the real night.', 'data-x="practice"')}
        ${tile('phone', 'Phone and OBS setup', 'Scan one code and your phone is ready to stream.', 'data-go="#setup"')}
        ${tile('wallet', 'Earn', 'Your level, monthly members, sponsor money and payouts.', 'data-go="#me"')}
        ${tile('deal', 'Your team', 'Give your manager or agent their own login and cut.', 'data-go="#team"')}</div></section>
      ${r.invites.some(v => v.st === 'no') ? r.invites.filter(v => v.st === 'no').map(invite).join('') : ''}`;
  }
  draw();
  box.addEventListener('click', async e => {
    const b = e.target.closest('[data-x],[data-make],[data-ans]'); if (!b) return;
    if (b.dataset.make) return make(b.dataset.make);
    if (b.dataset.ans !== undefined) {
      const id = b.closest('[data-inv]').dataset.inv, yes = b.dataset.ans === '1'; if (!yes && r.invites.find(v => v.show.id === id).st === 'yes' && !confirm('Come off the lineup? Your booth link stops working.')) return;
      busy(b, true); try { r = await C({ a: 'answer', show: id, yes }); draw(); toast(yes ? 'You’re on the lineup. Your booth is ready.' : 'Got it. Manifest Texas can see you can’t make it.') } catch (x) { toast(x.message, true); busy(b, false) } return;
    }
    const x = b.dataset.x;
    if (x === 'share') return share(`${d.name} on Manifest Texas Live`, r.url);
    if (x === 'qr') return import('./setupqr.js').then(m => m.linkQR('channel', r.url, d.name, d.name)).catch(() => toast('The QR code could not open. Check your connection.', true));
    if (x === 'quick') return quick(b);
    if (x === 'practice') return practice(e);
    if (x === 'vr') { const s = r.shows.live[0] || r.shows.next[0]; window.open(s ? '/vr/' + encodeURIComponent(s.slug) : '/vr', '_blank', 'noopener'); return }
    if (x === 'crew') {
      if (r.crew.on) { location.hash = '#artists'; return }
      return void modal(`<h2>Put your crew on your channel</h2><p class="steel" style="margin:8px 0 16px">Add your artists, residents or hosts. Each one gets a private link to set up their own page and to open their booth for every show you put them on. Fans see them on your channel.</p><button type="button" class="btn primary block" data-on>Turn it on</button>`, { onOpen: (sh, close) => sh.querySelector('[data-on]').addEventListener('click', async ev => { const q = ev.currentTarget; busy(q, true); try { r = await C({ a: 'crew', on: true }); d.crew = true; close(); location.hash = '#artists' } catch (y) { toast(y.message, true); busy(q, false) } }) });
    }
  });
}
