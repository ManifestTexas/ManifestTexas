// The control room's Channels page (/admin#djs): who's waiting for your yes, every channel (open one for its team, its share, its music links, a new
// password link or a pause), the leaderboard and event invites (board.js), inviting an artist (djinvites.js), and a sample show to pitch with.
import { $, $$, api, esc, money, toast, busy, copy, store, modal } from './common.js';
import { ic } from './icons.js';
import { ask, icon, plural } from './sheets.js';
import { musicForm } from './links.js';
import { tipForm, shares } from './tipfee.js';

const NL = '\n', PAY = { ready: 'Payouts on', started: 'Setting up payouts', none: 'No payouts yet' };
const face = d => `<span class="avatar sm"${d.avatar ? ` style="background-image:url('${esc(d.avatar)}')"` : ''}>${d.avatar ? '' : esc((d.name || '?')[0])}</span>`;
const what = d => [d.kind, d.city, d.genres].filter(Boolean).join(', ');
const link = (href, t, i = 'open') => href ? `<a class="btn sm" href="${esc(href)}" target="_blank" rel="noopener">${icon(i)}${t}</a>` : '';
const out = d => { const L = d.links || {}; return link(d.mix, 'Listen', 'play') + link(L.instagram && 'https://instagram.com/' + encodeURIComponent(L.instagram), 'Instagram') + link(L.spotify, 'Spotify') + link(L.soundcloud, 'SoundCloud') };
// a yes doesn't email anyone by itself, so this opens the owner's own mail with the words already in it
const welcome = d => `mailto:${encodeURIComponent(d.email).replace('%40', '@')}?subject=${encodeURIComponent('Your Manifest Live channel is open')}&body=${encodeURIComponent([`Hi ${d.name},`, '', `Your channel is open: ${location.origin}/artist/${d.handle}`, '', `Log in to your Studio to set up your stream and put your first show up: ${location.origin}/studio`, '', 'Anthony Jones', 'Manifest Live'].join(NL))}`;

export async function channelsPage({ app, token, nav, A }) {
  const again = () => channelsPage({ app, token, nav, A }), old = $('#dv', app);
  if (!old) app.innerHTML = `${nav}<div class="pagehead"><h1>Channels</h1><button type="button" class="btn" data-invite>${ic('plus')}Invite an artist</button></div><div id="dv"><div class="empty ld" style="min-height:260px"></div></div>`;
  let r, keep; try { [r, keep] = await Promise.all([A('djs'), shares()]) } catch (e) { $('#dv').innerHTML = `<div class="empty">${esc(e.message)}</div>`; return }
  const by = st => r.djs.filter(d => d.status === st), pend = by('pending'), ok = by('approved').sort((a, b) => a.name.localeCompare(b.name)), off = r.djs.filter(d => d.status === 'rejected' || d.status === 'suspended'), find = id => r.djs.find(d => d.id === id), apply = `${location.origin}/start`;
  dispatchEvent(new CustomEvent('mtl:count', { detail: { k: 'djs', n: pend.length } }));   // the number on the menu is the one on this page
  const wait = d => `<article class="rpt chw">${face(d)}<div><h3 class="n">${esc(d.name)}</h3><p class="s">${esc([what(d), d.email].filter(Boolean).join(', '))}</p>${d.bio ? `<p class="sub">${esc(d.bio)}</p>` : ''}${out(d) ? `<div class="acts2">${out(d)}</div>` : ''}<div class="acts2"><button type="button" class="btn sm primary" data-set="approved" data-dj="${esc(d.id)}">Approve</button><button type="button" class="btn sm quiet" data-set="rejected" data-dj="${esc(d.id)}">Decline</button></div></div></article>`;
  const row = d => { const e = d.earnings, k = keep && keep.by[d.id]; return `<details class="fold bkc chx" data-ch="${esc(d.id)}"><summary>${face(d)}<span class="g"><span class="n">${esc(d.name)}</span><span class="s">${esc(what(d) || '@' + d.handle)}</span><span class="s">${esc([PAY[d.payouts] || PAY.none, e && e.streams ? plural(e.streams, 'show') : 'no shows yet'].join(', '))}</span></span></summary><div class="in">
      ${e && e.gross ? `<div class="kpis"><div class="kpi"><b>${money(e.gross)}</b><span>Fans paid</span></div><div class="kpi"><b>${money(e.fee || 0)}</b><span>Your share</span></div></div>` : ''}
      <div class="lns"><button type="button" class="ln" data-go="#team/${esc(d.id)}">${ic('users')}<span class="g"><b>Their team</b><small>Managers and agents, and their cuts</small></span>${ic('up', 'go')}</button>
        ${d.crew ? `<button type="button" class="ln" data-go="#artists/${esc(d.id)}">${ic('mic')}<span class="g"><b>Their artists</b><small>Everyone on the channel, and their private links</small></span>${ic('up', 'go')}</button>` : ''}
        <button type="button" class="ln" data-go="#money">${ic('tip')}<span class="g"><b>${k ? `${esc(k.name)}, keeps ${+(100 - (k.own != null ? k.own : k.usual)).toFixed(1)}% of tickets` : 'Their level and share'}</b><small>${k && k.own != null ? 'Their own deal. ' : ''}Change it on Money</small></span>${ic('up', 'go')}</button></div>
      <div data-tip></div><div data-music></div>
      <div class="acts2"><a class="btn sm" href="/artist/${esc(d.handle)}" target="_blank" rel="noopener">${ic('eye')}See their page</a><a class="btn sm" href="mailto:${esc(d.email)}">${ic('mail')}Email them</a><button type="button" class="btn sm" data-reset="${esc(d.id)}">${ic('lock')}New password link</button><button type="button" class="btn sm" data-key="${esc(d.id)}">${ic('repeat')}New stream key</button><button type="button" class="btn sm quiet" data-set="suspended" data-dj="${esc(d.id)}">Pause this channel</button></div></div></details>` };
  const box = $('#dv'); if (!box) return; box.replaceWith(box.cloneNode(false));   // a fresh box every time: the last one still had its taps wired, so each answer after the first went through twice, then four times, then eight
  $('#dv').innerHTML = `${pend.length ? `<section><h2 class="up1">Waiting for your yes</h2>${pend.map(wait).join('')}</section>` : ''}
    <section class="${pend.length ? 'sec' : ''}"><h2 class="up1">Every channel</h2>${ok.map(row).join('') || '<p class="sub">None yet. Send people the link below to start theirs.</p>'}</section>
    ${off.length ? `<details class="fold"><summary>Declined or paused<small>${off.length}</small></summary><div class="in"><div class="lns">${off.map(d => `<div class="ln">${face(d)}<div class="g"><b>${esc(d.name)}</b><small>${d.status === 'suspended' ? 'Paused' : 'Declined'}, ${esc(d.email)}</small></div><button type="button" class="btn sm" data-set="approved" data-dj="${esc(d.id)}">${d.status === 'suspended' ? 'Turn back on' : 'Approve'}</button></div>`).join('')}</div></div></details>` : ''}
    <div class="sec" data-board></div>
    <section class="sec" id="djinvcard"></section>
    <section class="sec"><h2>Bring people in</h2><p class="sub" style="margin:-6px 0 14px">Send this to anyone who should have a channel: artists, crews, venues, promoters.</p><div class="copybox"><code>${esc(apply)}</code><button type="button" class="btn sm" data-c="${esc(apply)}">Copy</button></div>
      <form id="pitchF" style="margin-top:28px"><label class="field"><span>A sample show with their name on it</span><input type="text" name="artist" maxlength="40" placeholder="Artist name"><small>Made-up fans and the real money split, to show an artist and their team what it looks like.</small></label><div class="acts2" style="margin-top:0"><button class="btn sm primary">Copy its link</button><a class="btn sm" href="/sample" target="_blank" rel="noopener">Look at it</a></div></form></section>`;
  import('./board.js').then(m => { const b = $('[data-board]'); if (b) return m.boardView(b, token) }).catch(e => console.error(e));
  import('./djinvites.js').then(m => { const b = $('#djinvcard'); if (b) m.mountInvites(b) }).catch(e => console.error(e));
  $('[data-invite]', app).onclick = () => import('./djinvites.js').then(m => m.inviteForm()).catch(() => toast('That didn’t load. Check your connection.', true));
  $('#dv').addEventListener('toggle', e => { const x = e.target.closest('.chx'); if (!x || !x.open || x.dataset.on) return; x.dataset.on = 1; const d = find(x.dataset.ch); tipForm($('[data-tip]', x), d, keep); musicForm($('[data-music]', x), d) }, true);
  $('#dv').addEventListener('click', async e => {
    const b = e.target.closest('[data-set],[data-reset],[data-key],[data-c]'); if (!b) return; if (b.dataset.c) return copy(b.dataset.c, 'Link copied');
    if (b.dataset.reset) { try { const x = await A('djreset', { dj: b.dataset.reset }); copy(location.origin + x.link, `Password link for ${x.name} copied. Text it to them; it works once, for 3 days.`) } catch (err) { toast(err.message, true) } return }
    if (b.dataset.key) {
      const n = find(b.dataset.key).name; if (!(await ask({ title: `A new stream key for ${n}?`, text: 'The old one stops working right away. They set up Moblin, Larix or OBS again from Setup in their Studio, so tell them before their next show.', yes: 'Make a new key', no: 'Keep the old one' }))) return;
      busy(b, true); try { await api('/api/studio', { a: 'newkey', dj: b.dataset.key }, { headers: { authorization: 'Bearer ' + token } }); toast(`${n} has a new stream key. It’s under Setup in their Studio.`) } catch (err) { toast(err.message, true) } busy(b, false); return
    }
    const st = b.dataset.set, d = find(b.dataset.dj);
    if (st === 'suspended' && !(await ask({ title: `Pause ${d.name}?`, text: 'They and their team are signed out, and their coming shows are hidden. You can turn it back on any time.', yes: 'Pause it', no: 'Leave it on', kind: 'quiet' }))) return;
    if (st === 'rejected' && !(await ask({ title: `Decline ${d.name}?`, text: 'Their channel stays closed. They don’t get an email, so tell them if you want them to know.', yes: 'Decline', kind: 'quiet' }))) return;
    busy(b, true);
    try {
      await A('djset', { dj: d.id, status: st }); dispatchEvent(new Event('mtl:changed'));
      const back = d.status === 'suspended';   // a pause hides their coming shows, and turning the channel back on doesn't bring those back by itself
      if (st === 'approved') modal(`<h2>${esc(d.name)} is ${back ? 'back on' : 'in'}</h2><p class="steel">${back ? 'They can log in and go live again. Their coming shows are still hidden: open each one and turn on Show it on the site.' : 'Their page is up and they can go live. They don’t get an email about it by themselves, so let them know.'}</p><div class="acts"><a class="btn primary" href="${esc(welcome(d))}">Email them</a><button type="button" class="btn quiet" data-close>Done</button></div>`); else toast(st === 'suspended' ? 'Paused' : 'Declined');
      again();
    } catch (err) { toast(err.message, true); busy(b, false) }
  });
  $('#pitchF').addEventListener('submit', e => { e.preventDefault(); const n = e.target.artist.value.trim(); copy(`${location.origin}/sample${n ? '?artist=' + encodeURIComponent(n) : ''}`, 'Sample show link copied') });
}
