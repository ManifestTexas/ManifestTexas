// The questions around a change to a show, so nothing happens to anybody by accident:
//   saveShow({ A, token, show, base })   saves the form. Asks first when the night has passed or is years off, when people have tickets and it's being hidden or
//                                        moved, and when another phone changed the show meanwhile (it says what changed, and keeps both). null: back to the form
//   tellMoved(id, token)                 one email each to everyone who still has the old night        tellCanceled(id, token, name)   the same for a canceled show
//   who(id, token)                       how many have a ticket, who has the old night, what has gone out already
// The server's halves are lib/asks.js and lib/tell.js. Nothing is ever sent without a tap on a button that says how many people it goes to.
import { api, esc, money, modal, toast, busy, when } from './common.js';
import { plural, list } from './sheets.js';

const T = (id, token, b) => api('/api/public', { a: 'tell', id, ...b }, { headers: { authorization: 'Bearer ' + token }, timeout: 120000 });
export const who = (id, token) => T(id, token, { do: 'count' });
const out = n => plural(n, 'ticket is', 'tickets are') + ' out', later = r => r.left ? ` The other ${r.left.toLocaleString('en-US')} go out by themselves: the email plan sends 100 a day.` : '';
const mailable = w => !!(w && w.mail);

// a question with up to three answers. Resolves to the answer's key, or null for ×, Back and a tap beside it
let last = 0; export const pick = o => pick1(o).finally(() => { last = Date.now() });
const pick1 = ({ title, html = '', answers, no = 'Back to the form' }) => new Promise(res => {
  let out = null;
  modal(`<h2>${esc(title)}</h2>${html}<div class="acts ask3">${answers.map(([k, t, first]) => `<button type="button" class="btn ${first ? 'primary' : ''}" data-k="${k}">${esc(t)}</button>`).join('')}<button type="button" class="btn quiet" data-close>${esc(no)}</button></div>`, {
    onOpen: (sh, close) => sh.addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (b) { out = b.dataset.k; close() } }), onClose: () => res(out)
  });
});

/* ---------- the letters ---------- */
async function send(id, token, kind, note) { const r = await T(id, token, { do: 'send', kind, note }); dispatchEvent(new Event('mtl:changed')); return r }
export async function tellMoved(id, token) {
  let w; try { w = await who(id, token) } catch (e) { toast(e.message, true); return false }
  if (!w.moved) { toast('Everyone with a ticket has the right night'); return true } if (!w.mail) { toast('Email isn’t set up yet, so nothing can go out.', true); return false }
  const n = w.moved.n; if ((await pick({ title: n === 1 ? 'Tell them the new night?' : `Tell ${n.toLocaleString('en-US')} people the new night?`, html: `<p class="steel">Their ticket says ${esc(when(w.moved.from))}. Now it’s ${esc(when(w.moved.to))}. One email each, and you can’t take it back.</p>${n > w.day ? `<p class="fine">The first ${w.day} go out now, the rest over the next days: the email plan sends 100 a day.</p>` : ''}`, answers: [['yes', n === 1 ? 'Send it' : `Send ${n.toLocaleString('en-US')} emails`, 1]], no: 'Not yet' })) !== 'yes') return false;
  return moved(id, token);
}
async function moved(id, token) { try { const r = await send(id, token, 'moved'); toast(`${plural(r.sent, 'email')} sent with the new night.${later(r)}`); return true } catch (e) { toast(`The emails didn’t go out. ${e.message}`, true); return false } }
// Canceled: it comes off the site first, then everyone with a ticket gets a letter that says how the money comes back. Resolves true once it has gone
export function tellCanceled(id, token, name, w) {
  return new Promise(res => {
    let done = false; const n = w.people;
    modal(`<h2>Tell ${n === 1 ? 'the one person' : `the ${n.toLocaleString('en-US')} people`} with a ticket?</h2><p class="steel">${esc(name || 'The show')} comes off the site right away. Then each one gets an email that it’s canceled.${w.paid ? ` ${w.paid === n ? 'They' : `${w.paid.toLocaleString('en-US')} of them`} paid, ${money(w.back)} in all. It tells them to reply, and that you refund everything.` : ''}</p>
      <label class="field" style="margin-top:16px"><span>Add a line of your own (optional)</span><textarea name="note" maxlength="400" placeholder="The artist is sick. We’re looking for a new night."></textarea></label>${n > w.day ? `<p class="fine">The first ${w.day} go out now, the rest over the next days: the email plan sends 100 a day.</p>` : ''}
      <p class="err" role="alert"></p><div class="acts"><button type="button" class="btn primary" data-go1>${n === 1 ? 'Send the email' : `Send ${n.toLocaleString('en-US')} emails`}</button><button type="button" class="btn quiet" data-close>Not now</button></div>`, {
      onClose: () => res(done),
      onOpen: (sh, close) => sh.querySelector('[data-go1]').addEventListener('click', async e => { const b = e.currentTarget; busy(b, true, 'Sending…'); try { const r = await send(id, token, 'canceled', sh.querySelector('[name=note]').value); done = r; close(); toast(`${plural(r.sent, 'email')} sent.${later(r)}`) } catch (x) { busy(b, false); sh.querySelector('.err').textContent = x.message } })
    });
  });
}

/* ---------- two phones, one show ---------- */
const lines = v => String(v || '').split('\n').map(x => x.trim()).filter(Boolean).join('\n'), yes = v => v ? 'on' : 'off', two = v => String(+v || 0), words = v => { const t = String(v || '').replace(/\s+/g, ' ').trim(); return t ? `“${t.length > 60 ? t.slice(0, 60) + '…' : t}”` : 'nothing' };
const night = v => { const m = /^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d)/.exec(v || ''); return m ? new Date(Date.UTC(+m[1], m[2] - 1, +m[3], +m[4], +m[5])).toLocaleString('en-US', { timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : 'no date' };
const F = { artist: ['Artist'], title: ['Show name'], startsLocal: ['Starts', night], venue: ['Venue'], city: ['City'], about: ['About the show', , lines], lineup: ['Lineup', v => words(v.replace(/\n/g, ', ')), lines], gaPrice: ['Ticket price', v => +v ? money(Math.round(v * 100)) : 'free', two], nyp: ['Let fans pay more', yes, Boolean], vipOn: ['VIP tickets', yes, Boolean], vipPrice: ['VIP price', v => money(Math.round(v * 100)), two], published: ['Show it on the site', yes, Boolean],
  sourceType: ['How it streams', v => ({ mux: 'from a phone or OBS', link: 'a link' }[v] || 'not picked')], sourceUrl: ['The stream’s link'], tips: ['Tips', yes, Boolean], waves: ['Waves', yes, Boolean], replay: ['Replay', yes, Boolean], poster: ['Flyer', () => ''], owner: ['Whose channel it’s on', () => ''] };
const flat = s => ({ artist: s.artist || '', title: s.title || '', startsLocal: s.startsLocal || '', venue: s.venue || '', city: s.city || '', about: s.about || '', lineup: (s.lineup || []).join('\n'), gaPrice: (s.ga.price || 0) / 100, nyp: s.ga.nyp, vipOn: !!(s.vip && s.vip.enabled), vipPrice: ((s.vip || {}).price || 0) / 100, published: s.published !== false, sourceType: (s.source || {}).type || 'none', sourceUrl: (s.source || {}).url || '', tips: s.tips !== false, waves: s.waves !== false, replay: !!s.replay, poster: s.poster || '', owner: s.owner || '' });
const val = (k, v) => (F[k][2] || (x => String(x == null ? '' : x).trim()))(v), differ = (k, a, b) => val(k, a) !== val(k, b);
function both(show, base, now) {   // show: the form. base: as it was opened. now: as it is
  const a = flat(base), z = flat(now), m = { ...z, ...show, poster: show.posterData ? 'new' : show.posterUrl === undefined || (!show.posterUrl && !/^https:/.test(a.poster)) ? a.poster : show.posterUrl, owner: show.owner === undefined ? a.owner : show.owner }, K = Object.keys(F).filter(k => !(/^vip/.test(k) && !z.vipOn && !a.vipOn) && !(k === 'sourceUrl' && z.sourceType !== 'link'));
  const there = K.filter(k => differ(k, a[k], z[k])), mine = K.filter(k => differ(k, a[k], m[k])), say = k => { const f = F[k][1] || words, t = f(String(z[k])), w = f(String(a[k])); return t ? `<b>${F[k][0]}:</b> ${esc(k === 'nyp' || typeof z[k] === 'boolean' ? yes(z[k]) : t)}${w && typeof z[k] !== 'boolean' ? ` <small>(it was ${esc(w)})</small>` : ''}` : `<b>${F[k][0]}</b> is a different one` };
  const take = L => { const o = { ...show }; for (const k of L) if (k === 'poster') { delete o.posterData; if (o.posterUrl !== undefined) o.posterUrl = z.poster } else if (k !== 'owner' || o.owner !== undefined) o[k] = z[k]; return o };
  return { there, mine, clash: there.filter(k => mine.includes(k) && differ(k, z[k], m[k])), html: L => `<ul class="who">${L.map(k => `<li>${say(k)}</li>`).join('')}</ul>`, names: L => list(L.map(k => F[k][0].toLowerCase())), take };
}

/* ---------- saving ---------- */
export async function saveShow({ A, token, show, base }) {
  const ok = []; let seen = base && base.rev, was = base, form = show, tell = '', said = 0;   // said: something was asked. A sheet takes its step out of the history a third of a second after it closes (common.js), and the page moves on only after that
  const calm = r => said ? new Promise(res => setTimeout(() => res(r), Math.max(0, last + 600 - Date.now()))) : r;
  for (let i = 0; i < 9; i++) {
    let r; try { r = await A('save', { show: form, asks: 1, seen, ok }) } catch (e) {
      const q = e.data && e.data.ask; if (!q) throw e; let a = null; said = 1;
      if (q.stale) {
        const d = both(form, was, q.stale), keep = d.there.filter(k => !d.mine.includes(k)); seen = q.stale.rev;
        if (!d.there.length) { was = q.stale; continue }
        if (!d.mine.length) { a = await pick({ title: 'This changed on another phone', html: `<p class="steel">You didn’t change anything here, so there’s nothing to save. What’s different now:</p>${d.html(d.there)}`, answers: [['see', 'Show me the show', 1]] }); return a ? calm({ show: q.stale, same: true }) : null }
        if (!d.clash.length) a = await pick({ title: 'This changed on another phone', html: `<p class="steel">Since you opened this form, somebody saved:</p>${d.html(d.there)}<p class="steel">Save yours too, and both stay.</p>`, answers: [['mine', 'Save mine too', 1]] });
        else a = await pick({ title: 'This changed on another phone', html: `<p class="steel">Since you opened this form, somebody saved:</p>${d.html(d.there)}<p class="steel">You changed the ${esc(d.names(d.clash))} too. Which one stays?</p>`, answers: [['mine', 'Mine', 1], ['theirs', 'Theirs']] });
        if (!a) return null; form = d.take(a === 'theirs' ? d.there : keep); was = q.stale; continue;
      }
      if (q.past) { a = await pick({ title: 'That night has already been', html: `<p class="steel">${esc(q.past)}. Fans won’t find a show in the past.</p>`, answers: [['past', 'Save it anyway']], no: 'Pick another night' }); if (!a) return null; ok.push('past'); continue }
      if (q.far) { a = await pick({ title: `${q.year}, really?`, html: `<p class="steel">${esc(q.far.replace(/ CT$/, ''))}, ${esc(q.year)}. That’s a long way off.</p>`, answers: [['far', 'Yes, save it']], no: 'Fix the date' }); if (!a) return null; ok.push('far'); continue }
      const w = q.hide || q.move ? await who(form.id, token).catch(() => null) : null;   // this also keeps the night their tickets say, before it changes
      if (q.hide) {
        a = await pick({ title: out(q.hide), html: `<p class="steel">${q.over ? 'Hidden, the replay is gone for them too.' : 'Hidden, their link says the show is off the site for now. Nobody gets an email.'}</p>`, answers: [['hide', 'Hide it'], ...(!q.over && mailable(w) && w.people ? [['off', 'It’s canceled. Tell them']] : [])], no: 'Keep it on the site' }); if (!a) return null;
        if (a === 'off') { if (!(await tellCanceled(form.id, token, form.title.trim() || form.artist.trim(), w))) return null; seen = undefined; ok.push('move') } ok.push('hide'); continue;
      }
      if (q.move) {
        const mail = mailable(w) && w.people; a = await pick({ title: out(q.move), html: `<p class="steel">They say ${esc(when(q.was))}. You’re moving it to ${esc(when(q.to))}. Every ticket works on the new night${mail ? '' : ', but nobody hears about it from here'}.</p>${mail && w.people < q.move ? `<p class="fine">${plural(q.move - w.people, 'ticket was bought for a friend who hasn’t opened it', 'tickets were bought for friends who haven’t opened them')} yet. The link they get shows the new night.</p>` : ''}${mail && w.people > w.day ? `<p class="fine">The first ${w.day} emails go out now, the rest over the next days: the email plan sends 100 a day.</p>` : ''}`,
          answers: mail ? [['tell', w.people === 1 ? 'Move it and email them' : `Move it and email ${w.people < q.move ? 'the' : 'all'} ${w.people.toLocaleString('en-US')}`, 1], ['move', 'Move it, tell them later']] : [['move', 'Move it', 1]], no: 'Keep the old night' }); if (!a) return null; if (a === 'tell') tell = form.id; ok.push('move'); continue;
      }
      throw e;
    }
    if (tell) r.told = await moved(tell, token); return calm(r);
  }
  throw new Error('That didn’t save. Try again.');
}
