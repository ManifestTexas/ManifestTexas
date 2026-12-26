// New show and Edit show (#edit/new, #edit/ID). What every show needs comes first: its name, its night, its price and a flyer. Everything else is
// still here, under More options, with a line that says what's set.
// Other files find their place in this form by its ids and field names: schedule.js (good nights, soundcheck), calendar.js (set times, a night picked
// on the calendar), host2.js (late starts, what's wrong with a box), djjoin.js (an invite's details).
import { $, api, esc, money, toast, busy, modal, VIP } from './common.js';
import { ic } from './icons.js';
import { askDelete, photo, plural } from './sheets.js';
import { saveShow } from './saveasks.js';

let ffP = null;   // the streaming fee fans pay on top of the price (api/pay.js)
const fanFee = () => ffP ||= api('/api/pay?a=plan').then(r => r.ff).catch(() => (ffP = null));
const usd = c => '$' + (c / 100).toFixed(2).replace(/\.00$/, '');

export async function editView({ app, nav, A, token, DJ, me, id, saved, gone }) {
  const fresh = !id || id === 'new';
  // always asked for new: a competition or session made a second ago isn't in any list this page kept
  const [list, dj] = await Promise.all([fresh ? null : A('shows').then(r => r.shows), DJ ? null : A('djs').catch(() => null)]);
  const s = fresh ? null : list.find(x => x.id === id), back = s ? '#show/' + s.id : '#shows';
  if (!fresh && !s) { app.innerHTML = `${nav}<div class="pagehead"><h1>Edit show</h1></div><div class="empty">This show isn’t here anymore. It may have been deleted.<br><button type="button" class="btn" data-go="#shows" style="margin-top:14px">All shows</button></div>`; return }
  const v = s || { artist: DJ && me ? me.dj.name : '', ga: { price: DJ ? 0 : 1000 }, vip: { enabled: false, price: 4000, cap: 20, perks: '' }, source: { type: 'mux' }, published: true, waves: true, tips: true, replay: true };
  const artists = ((dj && dj.djs) || []).filter(d => d.status === 'approved'), src = (v.source || {}).type, vip = v.vip || {}, min = DJ && me ? me.minPrice : 0, me0 = !!(DJ && me && !me.member);
  const sw = (name, on, t, sm = '') => `<label class="check"><input type="checkbox" name="${name}" ${on ? 'checked' : ''}> <span>${t}${sm ? `<small>${sm}</small>` : ''}</span></label>`, dot = (val, on, t, sm) => `<label class="check rd"><input type="radio" name="sourceType" value="${val}" ${on ? 'checked' : ''}> <span>${t}<small>${sm}</small></span></label>`;
  app.innerHTML = `${nav}<div class="crbar"><button type="button" class="crback" data-go="${back}">${ic('up')}${s ? 'Back to the show' : 'All shows'}</button></div><div class="pagehead"><h1>${s ? 'Edit show' : 'New show'}</h1></div>
  <form id="ef" class="shf">
    ${DJ ? `<input type="hidden" name="artist" value="${esc(v.artist || (me && me.dj.name) || '')}"><label class="field"><span>What’s it called?</span><input type="text" name="title" maxlength="90" value="${esc(v.title || '')}" placeholder="Friday night set"></label>`
      : `<div class="grid2 st"><label class="field"><span>Artist</span><input type="text" name="artist" maxlength="80" value="${esc(v.artist || '')}" required></label><label class="field"><span>Show name (optional)</span><input type="text" name="title" maxlength="90" value="${esc(v.title || '')}" placeholder="Holla Gang Takeover"></label></div>`}
    <label class="field"><span>Starts, in Texas time</span><input type="datetime-local" name="startsLocal" value="${esc(v.startsLocal || '')}" required></label>
    <div id="primeSlot"></div>
    <label class="field"><span>Ticket price</span><span class="pre"><i>$</i><input type="number" name="gaPrice" min="0" max="1000" step="0.01" inputmode="decimal" value="${(v.ga.price || (v.ga.nyp ? 100 : 0)) / 100}"></span></label>
    <p class="fine note" id="priceNote"></p>
    <div class="field fly"><span>Flyer</span><div class="flyr"><label class="flyb${v.poster ? ' has' : ''}" id="posterPrev"${v.poster ? ` style="background-image:url('${esc(v.poster)}')"` : ''}><input type="file" accept="image/*" id="posterFile" class="vh"><span>${ic('plus')}Add a flyer</span></label><div><label class="btn" for="posterFile" id="flyBtn">${v.poster ? 'Change it' : 'Choose a picture'}</label><small>Tall works best, like 4 by 5. It’s the first thing fans see, and it goes on every share.</small></div></div></div>
    ${sw('published', v.published !== false, 'Show it on the site', 'Off keeps it hidden while you get it ready')}
    <details class="fold" id="moreOpt"><summary>More options<small id="moreSum"></small></summary><div class="in">
      ${artists.length ? `<label class="field"><span>Whose channel is it on?</span><select name="owner"><option value="">Manifest runs it</option>${artists.map(d => `<option value="${esc(d.id)}" ${v.owner === d.id ? 'selected' : ''}>${esc(d.name)} (@${esc(d.handle)})</option>`).join('')}</select><small>On an artist’s channel, they and their team can run it, and the money splits like their own shows.</small></label>` : ''}
      <div class="grid2"><label class="field"><span>Venue</span><input type="text" name="venue" maxlength="80" value="${esc(v.venue || '')}"></label><label class="field"><span>City</span><input type="text" name="city" maxlength="60" value="${esc(v.city || '')}" placeholder="Austin, TX"></label></div>
      <label class="field"><span>About the show</span><textarea name="about" maxlength="1500">${esc(v.about || '')}</textarea></label>
      <label class="field"><span>Lineup (one per line)</span><textarea name="lineup" maxlength="1600">${esc((v.lineup || []).join('\n'))}</textarea></label>
      <h3>Tickets</h3>
      ${sw('nyp', v.ga.nyp, 'Let fans pay more', 'The price above is the least they can pay')}
      ${!VIP ? '' : `${sw('vipOn', vip.enabled, 'Sell VIP tickets', 'A VIP badge, a video meet &amp; greet and first place on the venue screen')}
      <div id="vipBox" class="under">
        <div class="grid2"><label class="field"><span>VIP price</span><span class="pre"><i>$</i><input type="number" name="vipPrice" min="0.5" step="0.01" inputmode="decimal" value="${(vip.price || 4000) / 100}"></span></label><label class="field"><span>How many (0 is no limit)</span><input type="number" name="vipCap" min="0" step="1" inputmode="numeric" value="${vip.cap || 0}"></label></div>
        <label class="field"><span>What VIP gets, as fans read it</span><textarea name="vipPerks" maxlength="300" placeholder="Meet the artist on a video call. VIP badge in the chat. Your wave on the venue screen.">${esc(vip.perks || '')}</textarea><small>To give VIP away, make guest list codes on the show’s page.</small></label>
      </div>`}
      <h3>How you’ll stream</h3>
      ${dot('mux', src === 'mux', 'From a phone or OBS', DJ ? 'Uses the stream key from your Setup page' : 'You get a stream key, and only ticket holders can watch')}
      ${dot('link', src === 'link', 'A link you already have', 'YouTube Live set to Unlisted, Twitch, Kick, Vimeo, or an .m3u8 link')}
      <label class="field under" id="linkBox"><span>The link</span><input type="url" name="sourceUrl" placeholder="https://youtube.com/live/…" value="${esc((v.source || {}).url || '')}"></label>
      ${dot('none', !['mux', 'link'].includes(src), 'Decide later', 'You can’t go live until you pick one')}
      <div id="scSlot"></div>
      <h3>During and after</h3>
      ${sw('tips', v.tips !== false, 'Tips', 'They show in the chat and on the venue screen')}
      ${sw('waves', v.waves !== false, 'Waves', 'Fans send a selfie for the venue screen. You say yes to each one.')}
      ${sw('replay', v.replay, 'Replay', 'Ticket holders can watch it back after the show')}
      <label class="field" style="margin-top:22px"><span>Flyer from a link</span><input type="url" name="posterUrl" placeholder="https://…" value="${esc(/^https:/.test(v.poster || '') ? v.poster : '')}"><small>Instead of choosing a picture above.</small></label>
    </div></details>
    ${s ? `<button type="button" class="btn quiet del" id="efDel">${ic('trash')}Delete this show</button>` : ''}
    <div class="savebar"><p class="err" id="saveErr" role="alert"></p><button type="button" class="btn" data-go="${back}">Cancel</button><button class="btn primary" id="saveBtn">Save show</button></div>
  </form>`;
  const f = $('#ef'), prev = $('#posterPrev'), again = arguments[0]; let pic = '', lost = false;
  /* ---------- a new show's words are kept on this phone until it's saved, so Back, a reload or a phone call can't lose them ---------- */
  const DK = 'mtl:newshow' + (DJ ? ':dj' : ''), boxes = () => [...f.elements].filter(e => e.name && !/^(file|hidden)$/.test(e.type) && e.name !== 'scLocal'), forget = () => { try { sessionStorage.removeItem(DK) } catch { } };
  const keep = () => { if (!fresh || !f.isConnected) return; const d = {}; for (const e of boxes()) if (e.type === 'checkbox') d[e.name] = e.checked; else if (e.type !== 'radio' || e.checked) d[e.name] = e.value; try { sessionStorage.setItem(DK, JSON.stringify({ d, pic })) } catch { } };
  let was = null; try { was = fresh && !sessionStorage.getItem('mtl:prefill') && JSON.parse(sessionStorage.getItem(DK)) } catch { }   // a night picked on the calendar, or a booking, starts clean
  if (was) for (const e of boxes()) { const v2 = was.d[e.name]; if (v2 === undefined) continue; if (e.type === 'checkbox') e.checked = v2; else if (e.type === 'radio') e.checked = e.value === v2; else e.value = v2 }
  /* ---------- what's set, said in words ---------- */
  const unpaid = me0 && !me.payouts.ready;
  const cents = x => Math.round(+x.value * 100) || 0;
  async function priceSays() {
    const ff = await fanFee(), el = $('#priceNote'); if (!el || !f.isConnected) return;
    const g = cents(f.gaPrice), v2 = VIP && f.vipOn.checked ? cents(f.vipPrice) : 0, line = (c, what) => `${what}Fans pay <b>${usd(c + (ff ? Math.round(c * ff.pct / 100) + ff.flat : 0))}</b>${ff ? ' with the streaming fee' : ''}${me0 ? `, you keep <b>${usd(c - Math.round(c * me.fee / 100))}</b>` : ''}.`;
    const own = DJ || (f.owner && f.owner.value), least = own ? 300 : 50, more = f.nyp.checked;   // a channel's paid shows start at $3 (lib/dj.js)
    if (g && g < least) { el.innerHTML = `<span class="hot">Paid tickets start at ${money(least)}. Put at least that, or 0 for a free show.</span>`; return }
    if (!g && more && !v2) { el.innerHTML = `Free, with an email, and fans can already tip. “Let fans pay more” starts from a price, so it does nothing at 0.`; return }
    el.innerHTML = g || v2 ? [g ? more ? line(g, '').replace('Fans pay', 'Fans choose what to pay, from').replace('you keep', 'and you keep at least') : line(g, '') : '', v2 ? line(v2, 'VIP: ').replace('VIP: Fans', 'For VIP, fans') : '', unpaid ? '<span class="hot">Nobody can buy until your payouts are on. You can do that right after you save.</span>' : ''].filter(Boolean).join(' ') : `Free, with an email. Tips stay on.${min ? ` Paid tickets start at ${money(min)}.` : ''}`;
  }
  const sync = () => {
    if (!f.isConnected) return;
    if (!DJ) f.artist.required = !f.title.value.trim();   // a competition or a session can go by its own name
    if (VIP) $('#vipBox').classList.toggle('hidden', !f.vipOn.checked); $('#linkBox').classList.toggle('hidden', f.sourceType.value !== 'link');
    const acts = f.lineup.value.split('\n').filter(x => x.trim()).length, sc = f.scLocal && f.scLocal.value;
    const sum = [f.venue.value.trim(), acts > 1 ? plural(acts, 'act') : '', VIP ? f.vipOn.checked ? `VIP ${usd(cents(f.vipPrice))}` : 'no VIP' : '', sc ? 'soundcheck set' : '', f.replay.checked ? 'replay on' : 'no replay'].filter(Boolean).slice(0, 4).join(', ').replace(/^./, x => x.toUpperCase()), ms = $('#moreSum');
    if (!ms.firstChild) ms.textContent = sum; else if (ms.firstChild.data !== sum) ms.firstChild.data = sum;   // the same piece of text, changed: a new one in its place under a finger loses the tap (Safari)
  };
  f.addEventListener('input', () => { sync(); priceSays(); keep() }); f.addEventListener('change', () => { sync(); priceSays(); keep() }); sync(); priceSays(); setTimeout(sync, 1200);
  if (f.owner) f.owner.addEventListener('change', () => { const d = artists.find(x => x.id === f.owner.value); if (d && !f.artist.value.trim()) f.artist.value = d.name });
  f.addEventListener('invalid', e => { const d = e.target.closest('details'); if (d) d.open = true }, true);   // a box with a problem is never left folded away
  /* ---------- the flyer ---------- */
  const show = u => { prev.style.backgroundImage = u ? `url('${u}')` : ''; prev.classList.toggle('has', !!u); $('#flyBtn').textContent = u ? 'Change it' : 'Choose a picture' };
  if (was) {
    if (was.pic) { pic = was.pic; show(pic) }
    f.insertAdjacentHTML('beforebegin', '<p class="fine" style="margin:0 0 18px">Here’s what you typed before. <a class="linkish" href="#edit/new" data-over>Start over</a></p>');
    app.querySelector('[data-over]').addEventListener('click', e => { e.preventDefault(); forget(); editView(again) });
  }
  f.querySelector('.savebar [data-go]').addEventListener('click', forget);   // Cancel means it
  $('#posterFile').addEventListener('change', async e => { const p = e.target.files[0]; if (!p) return; try { pic = await photo(p, 1200); show(pic); f.posterUrl.value = ''; keep() } catch (err) { toast(err.message, true) } });
  f.posterUrl.addEventListener('change', () => { if (/^https:\/\//.test(f.posterUrl.value)) { pic = ''; show(f.posterUrl.value) } });
  /* ---------- saving ---------- */
  f.addEventListener('submit', async e => {
    e.preventDefault(); const b = $('#saveBtn'); busy(b, true, 'Saving…'); $('#saveErr').textContent = '';
    const show = {
      id: s && s.id, artist: f.artist.value, title: f.title.value, startsLocal: f.startsLocal.value, venue: f.venue.value, city: f.city.value,
      about: f.about.value, lineup: f.lineup.value, gaPrice: f.gaPrice.value, nyp: f.nyp.checked, ...(VIP ? { vipOn: f.vipOn.checked, vipPrice: f.vipPrice.value } : { vipOn: false, vipPrice: (vip.price || 4000) / 100 }),
      vipCap: VIP ? f.vipCap.value : vip.cap || 0, vipPerks: VIP ? f.vipPerks.value : vip.perks || '', sourceType: f.sourceType.value, sourceUrl: f.sourceUrl.value,
      tips: f.tips.checked, waves: f.waves.checked, replay: f.replay.checked, published: f.published.checked
    };
    if (!s) show.slug = `${show.artist.trim() || show.title.trim()} ${show.startsLocal.slice(5, 10)}`;   // the address carries the night in Texas (the server's own would say the next day for an evening show)
    if (!DJ && f.owner) show.owner = f.owner.value;
    if (pic) show.posterData = pic; else if (f.posterUrl.value || !s || /^https:/.test(s.poster || '')) show.posterUrl = f.posterUrl.value;
    try {
      // the last try may have got through with only its answer lost: finish that show instead of making a second one
      if (!s && lost) { const twin = (await A('shows')).shows.find(x => x.title === show.title.trim() && x.startsLocal === show.startsLocal && (DJ || x.artist === show.artist.trim()) && Date.now() - Date.parse(x.createdAt) < 9e5); if (twin) show.id = twin.id }
      const r = await saveShow({ A, token, show, base: s }); if (!r) return busy(b, false); if (r.same) { forget(); return saved(r) }
      const moved = r.show.startsLocal && r.show.startsLocal !== show.startsLocal.slice(0, 16), paid = r.show.ga.price || r.show.ga.nyp || (r.show.vip && r.show.vip.enabled);
      if (unpaid && paid) addEventListener('hashchange', () => setTimeout(() => payFirst(A, me), 60), { once: true });
      else if (moved) toast(`There’s no such time that night: the clocks jump ahead an hour. It starts at ${new Date(r.show.startsAt).toLocaleTimeString('en-US', { timeZone: 'America/Chicago', hour: 'numeric', minute: '2-digit' })}.`, true);
      else if (r.told === undefined) toast(r.note && !/payout/i.test(r.note) ? r.note : s ? 'Saved' : show.published ? 'Your show is up' : 'Saved. It’s hidden until you turn on Show it on the site.');
      forget(); saved(r);
    } catch (err) { if (!err.status) lost = true; $('#saveErr').textContent = err.message; busy(b, false) }
  });
  if (s) $('#efDel').addEventListener('click', async () => { if (await askDelete({ id: s.id, name: f.title.value.trim() || f.artist.value.trim(), token })) { toast('Deleted'); gone() } });
}
// a price nobody can pay yet is the one thing an artist has to hear in plain words
function payFirst(A, me) {
  modal(`<h2>Saved. Nobody can buy it yet</h2><p class="steel">Turn on payouts so the money has somewhere to go. Stripe asks for your name, birthday, the last 4 of your SSN and your bank. It takes about 5 minutes. Payouts go to US bank accounts for now.</p>
    <div class="acts"><button type="button" class="btn primary" data-pay>Set up payouts</button><button type="button" class="btn quiet" data-close>Later</button></div>`, {
    onOpen: (sh, close) => sh.querySelector('[data-pay]').addEventListener('click', async e => {
      if (!me.paymentsOn) { close(); location.hash = '#me'; return }
      const b = e.currentTarget; busy(b, true, 'Opening Stripe…'); try { location.href = (await A('payouts')).url } catch (err) { toast(err.message, true); busy(b, false) }
    })
  });
}
