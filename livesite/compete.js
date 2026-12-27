// DJ competitions. /compete lists them (and goes straight in when there's only one). /compete/SLUG is one competition: the Judges' Chamber with
// its name on the big screen, how it works, the rules, and the form a DJ applies with. What they sent stays on this phone, with a key to it
// (api/compete.js): a reload shows where it stands, a wrong address can be put right, and nothing typed is lost if the signal drops.
import { $, api, esc, toast, copy, store, better, every } from './common.js';
import { showTime, shareTime, endOfDay, myZone } from './time.js';
import { put } from './bigscreen.js';

let slug = decodeURIComponent(location.pathname.split('/').filter(Boolean)[1] || new URLSearchParams(location.search).get('show') || '');
let comp = null, me = null, sending = false, editing = false;   // me: what this phone sent, and where it stands
const mineK = () => 'mtl:applied:' + slug, draftK = () => 'mtl:draft:' + slug, keep = x => { me = x; if (x) store.set(mineK(), x); else store.del(mineK()) };
const url = c => '/compete/' + encodeURIComponent(c.slug), H = c => showTime(c.startsAt), who = c => c.by || 'Manifest';
const n = (k, one, many) => `${k} ${k === 1 ? one : many || one + 's'}`, spots = c => c.live.left + c.mix.left, fullUp = c => !!(me && c[me.how] && !c[me.how].left), on = c => c.status === 'live', over = c => c.status === 'ended';
// the last day, as the reader's own calendar has it (it ends at midnight in Texas, which is the next morning in London)
const last = c => { if (!c.deadline) return ''; const t = showTime(endOfDay(c.deadline)); return t.same ? t.day : `${t.day}, ${t.at}` };
const verb = c => spots(c) ? c.approve ? 'Apply for a spot' : 'Take a spot' : 'Join the waitlist';
const judged = c => c.weight <= 0 ? 'The crowd decides.' : c.weight >= 1 ? 'The judges decide.' : c.weight === .5 ? 'The judges and the crowd each count for half.' : `The judges count for ${Math.round(c.weight * 100)}%, the crowd for ${100 - Math.round(c.weight * 100)}%.`;
// who scores it, for every sentence that says so: the judges and the crowd, or only one of them
const J1 = c => c.weight > 0, C1 = c => c.weight < 1, score = c => J1(c) && C1(c) ? 'The judges score every set and the crowd votes.' : J1(c) ? 'A board of judges scores every set.' : 'The crowd votes for the sets they like.';
const here = matchMedia('(pointer: coarse)').matches ? 'this phone' : 'this computer';
const seat = c => c.free ? 'Get a free ticket' : 'Get a ticket';
const btn = (href, text, cls = 'primary', more = '') => `<a class='btn ${cls}' href='${esc(href)}' ${more}>${esc(text)}</a>`;

/* ---------- the room on top ---------- */
function hero(title, when, sub, act, link = '') {
  put(title); $('#nWhen').innerHTML = when; $('#nSub').textContent = sub; $('#nAct').innerHTML = act; $('#nLink').innerHTML = link;
}
const quiet = (text, b, href) => `<a class='ndj' href='${esc(href)}'>${esc(text)}<b>${esc(b)}</b></a>`;
function top() {
  const c = comp, t = H(c), when = t.ok ? `${esc(t.day)}, ${esc(t.at)}` : '', home = t.home ? `That’s ${t.home}. ` : '', watch = quiet('Just want to watch?', seat(c), c.watch), st = me && me.state;
  document.title = `${c.title}: ${c.open ? c.approve ? 'DJs can apply' : 'DJs can sign up' : 'a DJ competition'} · Manifest Live`;
  const r = c.res;
  if (r && r.w) return hero(r.w, 'The winner', `${c.title}${t.ok ? `, ${t.day}` : ''}. ${me && me.res && !me.res.win ? `You came ${ord(me.res.rank)} of ${me.res.of}, ${me.n}. ` : ''}Every place is below.`, on(c) ? btn(c.watch, 'Watch now', 'live') : btn('#places', 'See the places'), on(c) ? '' : quiet('Are you a DJ?', 'See what’s open', '/compete?all=1'));
  if (r && over(c)) return hero(c.title, when, r.sure ? 'This competition is over. Every place is below.' : 'The show is over, and the winner hasn’t been named yet. These are the places so far.', btn('#places', 'See the places'), quiet('Are you a DJ?', 'See what’s open', '/compete?all=1'));
  if (st === 'in' && !over(c)) return hero(c.title, when, me.how === 'live' ? `${home}You’re in, ${me.n}. Your booth is ready when you are.` : `${home}You’re in, ${me.n}. ${me.mix && me.mix.ok ? 'Your mix is here and ready to play.' : 'Your mix has a spot. Send it any time before the show.'}`,
    me.link ? btn(me.link, me.how === 'live' ? 'Open my booth' : me.mix && me.mix.ok ? 'See my mix' : 'Send my mix', '') : btn('#apply', 'See my spot', ''), quiet('For your fans:', 'the show page', me.ref || c.watch));
  if (on(c)) return hero(c.title, `<span class='pill live'>Live now</span>`, `The DJs are playing. Watch on your phone${C1(c) ? ' and vote for the sets you like' : ''}.`, btn(c.watch, 'Watch now', 'live'), quiet('Rather be in the room?', 'Walk in', c.vr));
  if (over(c)) return hero(c.title, when, 'This competition is over.', btn(c.watch, 'See the show'), quiet('Are you a DJ?', 'See what’s open', '/compete?all=1'));
  if (st === 'applied' || st === 'wait') return hero(c.title, when, st === 'wait' && !c.approve && !fullUp(c) ? `A spot is open, ${me.n}. It’s yours if you want it.` : `${home}${st === 'wait' || fullUp(c) ? 'You’re on the waitlist' : 'Your application is in'}, ${me.n}. If ${c.approve ? 'you’re picked' : 'one opens'}, we’ll write to ${me.e}.`, btn('#apply', st === 'wait' && !c.approve && !fullUp(c) ? 'Take the spot' : 'See my application', st === 'wait' && !c.approve && !fullUp(c) ? 'primary' : ''), quiet('Watching either way?', seat(c), c.watch));
  if (st === 'gone') return hero(c.title, when, `${home}You’re not on the lineup for this one. You can still watch${C1(c) ? ', and vote for the sets you like' : ''}.`, btn(c.watch, seat(c)), quiet('Rather walk in?', 'See the VR room', c.vr));
  if (!c.open) return hero(c.title, when, `${home}${closedLine(c)} You can still watch${C1(c) ? ', and vote for the sets you like' : ''}.`, btn(c.watch, seat(c)), quiet('Rather walk in?', 'See the VR room', c.vr));
  hero(c.title, when, `${home}${c.venue ? `A DJ competition at ${c.venue}${c.city ? ', ' + c.city : ''}.` : 'A live DJ competition, online.'} ${spots(c) ? `${n(spots(c), 'spot is', 'spots are')} open` : 'Every spot is taken, and the waitlist is open'}${c.deadline ? `. ${c.approve ? 'Apply' : 'Sign up'} by ${last(c)}` : ''}.`, btn('#apply', verb(c)), watch);
}
const closedLine = c => c.deadline && Date.now() > endOfDay(c.deadline) ? `${c.approve ? 'Applications' : 'Sign-ups'} closed on ${last(c)}.` : c.why || 'Applications are closed.';

/* ---------- the page under it ---------- */
const sec = (id, h, html) => `<section class='sx' id='${id}'><div class='wrap'>${h ? `<div class='sech'><h2>${esc(h)}</h2></div>` : ''}${html}</div></section>`;
const rows = L => `<div class='lrows'>${L.filter(Boolean).map(([b, s]) => `<div><b>${esc(b)}</b><span>${s}</span></div>`).join('')}</div>`;
const step = (b, p) => `<li><b>${esc(b)}</b><p>${p}</p></li>`;
function how(c) {
  const both = c.live.cap && c.mix.cap, only = c.live.cap ? 'live' : 'mix';
  return sec('how', 'How it works', `<ol class='i-steps cp3'>${step(c.approve ? 'Apply' : 'Take a spot', 'Say who you are and how you’d play. It takes about a minute, and it’s free.')}
    ${step('Get your link', c.approve ? `${esc(who(c))} picks every DJ. If you’re in, your own private link comes by email. It’s your key, so there’s no login.` : 'Your own private link comes by email. It’s your key, so there’s no login.')}
    ${step('Play the night', `${both ? 'Go live from your own booth, or send a mix and it plays on the night.' : only === 'live' ? 'Go live from your own booth.' : 'Send your mix, and it plays on the night.'} ${score(c)}`)}</ol>`);
}
const tile = (img, b, s, href) => `<${href ? `a href='${esc(href)}'` : 'div'} class='i-rm'><img src='/assets/img/room/${img}.webp?2' alt='' width='800' height='1000' loading='lazy' decoding='async'><span><b>${esc(b)}</b><small>${esc(s)}</small></span></${href ? 'a' : 'div'}>`;
function gets(c) {
  const prize = c.prize || (c.by ? '' : 'The winner plays a live show at a Manifest partner venue.');
  return sec('gets', 'What DJs get', `<div class='${prize ? 'cpgr' : ''}'>${prize ? `<p class='cpprize'>${esc(prize)}</p>` : ''}<div class='slide cpgets'>${J1(c) ? tile('judges', 'A board of judges', 'Each one scores your set from 1 to 10. Sit in their seat and try it.', '/judge/demo') : ''}${tile('club', 'The big screen in VR', 'Your set fills it, and your friends can walk in.', c.vr)}</div></div>`);
}
// how a set is scored (lib/score.js): the crowd's part is a share, so when somebody plays and how full it is can't matter
const judging = c => [J1(c) && ['The judges', `Each one gives every set a score from 1 to 10, and their average counts. <a href='/judge/demo'>Try a judge’s seat</a>`],
  C1(c) ? ['The crowd', 'What counts is how many of the people watching your set vote for it. 62 of 100 is a 6.2. So playing early or late, to a small room or a full one, makes no difference. Everyone has one vote for each set. <a href=\'/demo/crowd\'>Try it as the crowd</a>'] : ['The crowd', 'Everyone watching can vote. Their votes only break a tie.'],
  [J1(c) && C1(c) ? 'The total' : 'A tie', `${J1(c) && C1(c) ? esc(judged(c)) + ' If two sets come out the same, the judges’ average decides, then the crowd’s share.' : J1(c) ? 'If two sets come out the same, the one more of the room voted for wins.' : 'If two sets come out the same, they share the place.'}`],
  c.blind && c.mix.cap && ['The blind round', 'A mix plays as “Mix #1” or “Mix #2”, and nobody hears whose it is until the host says so.']];
const rules = c => sec('rules', over(c) ? 'How it was judged' : c.open || me ? 'The rules' : 'How it’s judged', `${c.note && !over(c) ? `<p class='cpnote'>${esc(c.note)}</p>` : ''}${rows([c.deadline && c.open && [c.approve ? 'Last day to apply' : 'Last day to sign up', esc(last(c)) + '.'], ...judging(c), !over(c) && ['Your music', `You need the rights to the music you play. The rest is in the <a href='/terms'>terms</a>.`]])}`);
const asks = c => c.open || !!me && ['applied', 'wait', 'in'].includes(me.state) && !on(c);   // whether somebody reading this still has something to send or to wait for
const faq = c => over(c) ? '' : sec('answers', 'Straight answers', rows([
  ['Is it free?', `Yes. Applying and playing cost nothing${c.free ? ', and your fans watch for free' : '. Your fans need a ticket to watch'}.`],
  ['Is it online?', c.venue ? `It’s at ${esc(c.venue)}${c.city ? ', ' + esc(c.city) : ''}, and it streams online. DJs play from their own booth online${c.mix.cap ? ' or send a mix' : ''}.` : `Yes. You play from wherever you are${c.mix.cap && c.live.cap ? ', or send a mix,' : ''} and people watch on their phones, on a computer or in VR.`],
  C1(c) && asks(c) && ['Does it matter when I play?', 'No. The crowd’s score is the share of the people watching you who vote for you, so the first set and the last one start even.'],
  c.approve && asks(c) && (!me || me.state !== 'in') && ['How will I hear?', `By email, at the address you give. If you’re in, the email has your private link. This page says where your application stands too, on the phone or computer you sent it from.`],
  c.live.cap && asks(c) && ['What do I need to play live?', `A phone or a computer, a good connection and your decks. Your booth opens in the browser, so there’s nothing to install. The <a href='/guide'>streaming guide</a> shows you how to set it up.`],
  c.mix.cap && asks(c) && ['What can I send as a mix?', 'One audio file, up to 500 MB. MP3 is best. You can replace it until it plays.']]));
const facts = c => rows([['When', esc(H(c).line)], ['Where', c.venue ? esc([c.venue, c.city].filter(Boolean).join(', ')) : 'Online, from anywhere'], c.live.cap && ['Live spots', c.live.left ? `${c.live.left} of ${c.live.cap} open` : 'Full, waitlist open'], c.mix.cap && ['Mix spots', c.mix.left ? `${c.mix.left} of ${c.mix.cap} open` : 'Full, waitlist open'], c.deadline && [c.approve ? 'Apply by' : 'Sign up by', esc(last(c))], ['Cost', 'Free']]);

/* ---------- the form ---------- */
function opt(c, k, b, s) {
  const x = c[k]; if (!x.cap) return '';
  return `<label class='cpopt'><input type='radio' name='how' value='${k}'><span><b>${b}</b><small>${s}</small></span><em class='${x.left ? '' : 'full'}'>${x.left ? `${x.left} of ${x.cap}<br>open` : 'Full,<br>waitlist'}</em></label>`;
}
function form(c) {
  const edit = editing && me;
  return `<div class='sech'><h2>${edit ? 'Change my application' : esc(verb(c))}</h2></div><div class='cpcols'><form class='card cf cpform' id='cpf' novalidate>
      ${edit ? '' : `<p>It takes about a minute.${c.approve ? ` ${esc(who(c))} picks every DJ.` : ''}</p>`}
      <div class='cptwo'><label class='field'><span>DJ name</span><input name='n' type='text' maxlength='30' autocomplete='nickname' autocapitalize='words' enterkeyhint='next'></label>
      <label class='field'><span>Email</span><input name='e' type='email' maxlength='254' autocomplete='email' inputmode='email' autocapitalize='off' spellcheck='false' enterkeyhint='next'><small>${c.approve ? 'If you’re picked, your private link comes here.' : 'Your private link comes here.'}</small></label></div>
      <div class='field' role='radiogroup' aria-label='How you’d play'><span>How you’d play</span><div class='cphow'>
        ${opt(c, 'live', 'Live', 'From your own booth, on your phone or computer.')}${opt(c, 'mix', 'Send a mix', 'Upload it before the show, and it plays on the night.')}</div></div>
      <label class='field'><span>A mix we can hear <i>(optional)</i></span><input name='ln' type='url' maxlength='300' placeholder='soundcloud.com/you' autocomplete='off' autocapitalize='off' spellcheck='false' enterkeyhint='next'><small>A link to anything of yours: SoundCloud, Mixcloud, YouTube.</small></label>
      <div class='cptwo'><label class='field'><span>Instagram <i>(optional)</i></span><input name='ig' type='text' maxlength='200' placeholder='@yourdjname' autocomplete='off' autocapitalize='off' spellcheck='false' enterkeyhint='next'></label>
      <label class='field'><span>City <i>(optional)</i></span><input name='city' type='text' maxlength='40' autocomplete='address-level2' enterkeyhint='done'></label></div>
      <label class='cphp' aria-hidden='true'>Leave this empty<input name='website' type='text' tabindex='-1' autocomplete='off' data-1p-ignore data-lpignore='true' data-bwignore data-form-type='other'></label>
      <label class='check'><input type='checkbox' name='agree'><span>I have the rights to the music I’ll play, it’s OK to play it live here, and I agree to the rules and the <a href='/terms' target='_blank' rel='noopener'>terms</a>.</span></label>
      <p class='err' id='cperr' role='alert'></p><button class='btn primary block' type='submit' id='cpgo'>Send</button>${edit ? `<div class='cplinks'><button type='button' data-do='keep'>Keep it as it was</button></div>` : ''}
    </form><aside class='cpside'>${facts(c)}</aside></div>`;
}
const F = () => $('#cpf'), pick = f => (f.querySelector('input[name=how]:checked') || {}).value || '';
function label() {
  const f = F(), k = f && pick(f), b = $('#cpgo'); if (!b || sending) return;
  b.textContent = editing && me ? 'Send the changes' : comp.approve ? k && !comp[k].left ? 'Join the waitlist' : 'Send my application' : k && !comp[k].left ? 'Join the waitlist' : 'Take my spot';
}
const insta = v => (/(?:^|\/\/|\.)instagram\.com\/([\w.]+)/i.exec(v) || [0, v])[1].trim().replace(/^@+/, '');   // people paste their profile's link as often as they type the handle
const linky = v => /^(https?:\/\/)?[^\s/]+\.[^\s]{2,}$/i.test(v);   // as the server takes it (api/compete.js: linkOf)
const read = f => ({ n: f.n.value.trim(), e: f.e.value.trim(), how: pick(f), ig: insta(f.ig.value), city: f.city.value.trim(), ln: f.ln.value.trim() });
function fill(f, d) {
  if (!d) return; for (const k of ['n', 'e', 'ig', 'city', 'ln']) if (d[k]) f[k].value = d[k];
  const r = d.how && f.querySelector(`input[name=how][value=${d.how}]`); if (r) r.checked = true;
}
// what's wrong is said under the box it's about, and goes away as soon as it's put right
function mark(el, msg) {
  const host = el.type === 'radio' ? el.closest('.cphow') : el, after = el.type === 'checkbox' ? el.closest('.check') : host; let m = after.nextElementSibling;
  if (!m || !m.classList.contains('fx-msg')) { m = document.createElement('small'); m.className = 'fx-msg'; m.id = 'fx' + (el.name || ''); after.after(m) }
  m.textContent = msg; host.classList.add('fx-bad'); el.setAttribute('aria-invalid', 'true'); el.setAttribute('aria-describedby', m.id);
}
function unmark(f, name) { const m = $('#fx' + name, f); if (!m) return; m.remove(); for (const el of f.querySelectorAll(`[name=${name}]`)) { el.removeAttribute('aria-invalid'); el.removeAttribute('aria-describedby'); el.classList.remove('fx-bad'); const w = el.closest('.cphow'); if (w) w.classList.remove('fx-bad') } }
// a slip in the address (better, in common.js) is asked about once. They can keep what they typed
let asked = '';
function suggest(f, name = 'e') {
  const old = $('.cpfix', f); if (old) old.remove(); const v = f[name].value.trim(), b = better(v); if (!b || asked === v + '!') return '';
  const x = document.createElement('button'); x.type = 'button'; x.className = 'cpfix'; x.innerHTML = `Did you mean<b>${esc(b)}</b>?`; x.addEventListener('click', () => { f[name].value = b; x.remove(); unmark(f, name); save() }); f[name].after(x); return b;
}
const save = () => { const f = F(); if (f && !(editing && me)) store.set(draftK(), read(f)) };
const okMail = v => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
// it didn't go for want of signal: again when the phone says it's back, and every few seconds while this page is open (a dead spot, or a phone that was locked, says nothing).
// tried: it may have arrived even so, and only the answer got lost
let due = 0, tried = false;
function later() {
  const again = () => { const f = F(); if (f && !sending && $('#cperr').textContent) f.requestSubmit ? f.requestSubmit() : send({ preventDefault() { } }) };
  tried = true; clearTimeout(due); due = setTimeout(() => { if (navigator.onLine !== false) again() }, 8000); addEventListener('online', again, { once: true });
}
async function send(ev) {
  ev.preventDefault(); if (sending) return; const f = F(), d = read(f), c = comp; $('#cperr').textContent = '';
  const bad = [!d.n && [f.n, 'Add your DJ name.'], !d.e ? [f.e, 'Add your email, so we can write to you.'] : !okMail(d.e) && [f.e, 'That doesn’t look like an email address. Check it.'], !d.how && [f.querySelector('[name=how]'), 'Pick how you’d play.'], d.ln && !linky(d.ln) && [f.ln, 'That isn’t a link. Paste one from SoundCloud, Mixcloud or YouTube, or leave it empty.'], d.ig && !/^[\w.]{1,30}$/.test(d.ig) && [f.ig, 'That isn’t an Instagram name. They have no spaces, like @yourdjname. Or leave it empty.'], !f.agree.checked && [f.agree, 'Tick this box to send it.']].filter(Boolean);
  for (const k of ['n', 'e', 'how', 'ln', 'ig', 'agree']) unmark(f, k);
  if (bad.length) { bad.forEach(x => mark(...x)); bad[0][0].focus({ preventScroll: true }); return bad[0][0].closest('.field, .check').scrollIntoView({ block: 'center', behavior: 'smooth' }) }
  if (suggest(f)) { asked = d.e + '!'; mark(f.e, 'Check this address. If it’s right, send again.'); f.e.focus({ preventScroll: true }); return f.e.closest('.field').scrollIntoView({ block: 'center', behavior: 'smooth' }) }
  sending = true; const b = $('#cpgo'); b.disabled = true; b.textContent = 'Sending…'; save();
  try {
    const r = await api('/api/compete', { a: 'sign', slug, ...d, agree: true, website: f.website.value, z: myZone(), ...(me && me.k ? { k: me.k } : {}) });
    if (tried && r.again) { if (me) r.changed = ['n']; else r.again = false } tried = false;
    sending = editing = false; store.del(draftK()); took(r, d);
  } catch (e) {
    sending = false; b.disabled = false; label();
    if (e.status === 409) { await load(); if (!comp.open) { toast(e.message, true); return $('#apply').scrollIntoView({ block: 'start' }) } }   // it closed meanwhile: the page says what's true now, and they're taken to it
    const err = $('#cperr'); if (err) err.textContent = e.status === 0 ? 'No connection, so this hasn’t gone through yet. Keep this page open and it sends by itself when the signal is back, or press Send again.' : e.message;
    if (e.status === 0) later();
  }
}
// what the server did with it, kept on this phone
function took(r, d) {
  const was = me || {}, state = r.already || r.ok ? 'in' : r.wait ? 'wait' : 'applied';
  keep({ ...d, e: r.e || d.e, ln: r.ln !== undefined ? r.ln : d.ln, ig: r.ig !== undefined ? r.ig : d.ig, how: r.how || d.how, k: r.k || (r.already || r.again ? '' : was.k) || '', state, at: Date.now(), emailed: !!r.emailed, mail: r.mail !== false, full: !!r.full, again: !!r.again, already: !!r.already, changed: r.changed || (r.fixed ? ['e'] : []), link: r.link || '', ref: r.ref || '' });
  draw(); if (state === 'in' && me.k) check(); const h = $('#apply h2'); if (h) { h.focus({ preventScroll: true }); $('#apply').scrollIntoView({ block: 'start', behavior: 'smooth' }) }
}

/* ---------- what they sent, and where it stands ---------- */
const g = (title, start, c) => { const z = ms => new Date(ms).toISOString().replace(/[-:]|\.\d+/g, ''), s = Date.parse(start); return 'https://calendar.google.com/calendar/render?' + new URLSearchParams({ action: 'TEMPLATE', text: title, dates: `${z(s)}/${z(s + 72e5)}`, details: `A DJ competition on Manifest Live. The page: ${location.origin}${url(c)}` }) };
const apple = /iP(hone|ad|od)|Macintosh/.test(navigator.userAgent), calHref = c => apple ? `/api/compete?a=ics&slug=${encodeURIComponent(c.slug)}` : g(c.title, c.startsAt, c);
const calBtn = (c, cls) => btn(calHref(c), 'Add to calendar', cls, apple ? '' : `target='_blank' rel='noopener'`);
function standing(c) {
  const live = me.how === 'live', own = live ? 'booth' : 'upload', t = H(c), inn = me.state === 'in', open1 = me.state === 'wait' && !c.approve && !fullUp(c) && c.open, wait = me.state === 'wait' || fullUp(c), gone = me.state === 'gone', mix = me.mix || {};
  if (me.state === 'look') return `<div class='cpst'><h2 tabindex='-1'>${navigator.onLine === false || me.lost ? 'No signal right now' : 'Opening your spot…'}</h2><p>${navigator.onLine === false || me.lost ? 'Your link is saved on ' + here + '. This opens by itself when the signal is back.' : 'One moment.'}</p><div class='cpgo'><button type='button' class='btn' data-do='look'>Try again</button></div></div>`;
  if (me.res) return result(c);
  if (on(c) && !inn) return `<div class='cpst'><h2 tabindex='-1'>${gone ? 'You’re not on the lineup for this one' : 'The lineup is full tonight'}</h2><p>Thanks for applying${me.n ? ', ' + esc(me.n) : ''}. ${C1(c) ? 'Come and watch, and vote for the sets you like.' : 'Come and watch.'}</p><div class='cpgo'>${btn(c.watch, 'Watch now', 'live')}</div></div>`;
  const h = gone ? 'You’re not on the lineup for this one' : inn ? me.already && !me.link ? 'You’re already in' : `You’re in, ${me.n}` : open1 ? 'A spot is open' : me.again && !me.changed.length ? 'You’ve already applied' : me.again ? 'Your application is updated' : wait ? 'You’re on the waitlist' : 'Your application is in';
  if (gone) return `<div class='cpst'><h2 tabindex='-1'>${h}</h2><p>Thanks for applying${me.n ? ', ' + esc(me.n) : ''}. You can still watch${c.open ? ', or apply again if something has changed' : ''}.</p><div class='cpgo'>${over(c) ? btn(c.watch, 'See the show') : btn(c.watch, seat(c))}${c.open ? `<button type='button' class='btn' data-do='anew'>Apply again</button>` : ''}</div></div>`;
  const line = inn ? me.link ? live ? 'Open your booth on the phone or computer you’ll stream from, and test it any time before the show. On the night, tap Go to the green room there, and wait until you’re put on.' : mix.ok ? 'Your mix is here and ready to play. You can replace it until it plays.' : 'Send your mix any time before the show. You can replace it until it plays.' : `We sent your private ${own} link to your email${me.emailed ? ' again' : ''}.` : open1 ? `One of the ${live ? 'live' : 'mix'} spots is free now. Take it, and your private ${own} link comes to this address:` : wait ? `The ${live ? 'live' : 'mix'} spots are full right now. If one opens${c.approve ? ' and you’re picked' : ''}, your private ${own} link comes to this address:` : `${esc(who(c))} picks every DJ. If you’re in, your private ${own} link comes to this address:`;
  const mail = me.emailed ? 'We just sent you an email. If it isn’t there in a few minutes, look in spam, then check the address.' : me.mail === false || me.emailed === false && me.at > Date.now() - 6e5 ? 'We couldn’t send you a copy just now, but it’s saved. Check that the address is right.' : '';
  const next = inn || open1 ? '' : `<div class='cpnext'><h3>What happens next</h3><ol class='i-steps cp3'>${step(c.approve ? `${who(c)} picks the DJs` : 'If a spot opens', `${c.approve ? 'You get an email if you’re in.' : 'You get an email with your link.'}${me.k ? ` This page says so too, when you open it on ${here}.` : ''}`)}${live ? step('Get ready', `Work out how you’ll stream: from your phone, or a computer. The <a href='/guide'>streaming guide</a> shows you both.`) : step('Get your mix ready', 'One audio file, up to 500 MB. MP3 is best. Your link has a place to send it.')}${step(t.ok ? `${t.day}, ${t.at}` : 'The show', `${t.home ? `That’s ${esc(t.home)}. ` : ''}The night itself. Tell your people, so they’re there to vote.`)}</ol></div>`;
  const sent = [['DJ name', me.n], ['Playing', live ? 'Live' : 'With a mix'], ['Your mix', me.ln], ['Instagram', me.ig && '@' + me.ig.replace(/^@+/, '')], ['City', me.city]].filter(([, v]) => v);
  return `<div class='cpst'><h2 tabindex='-1'>${esc(h)}</h2>${inn && me.place && me.of > 1 && !on(c) ? `<p class='cpplace'>You’re ${ord(me.place)} in the running order.</p>` : ''}<p>${line}</p>
    ${me.e ? `<div class='cpadr' id='adr'><b>${esc(me.e)}</b>${me.k ? `<button type='button' class='linkish' data-do='fix'>Wrong address? Change it</button>` : ''}</div>` : ''}${mail && !inn ? `<p>${mail}</p>` : ''}
    <div class='cpgo'>${open1 ? `<button type='button' class='btn primary' data-do='take'>Take the spot</button>` : inn && me.link ? `${btn(me.link, live ? 'Open my booth' : mix.ok ? 'See or replace my mix' : 'Send my mix')}${calBtn(c, '')}` : calBtn(c, 'primary')}<button type='button' class='btn' data-do='share'>${inn ? 'Bring your fans' : 'Share it'}</button></div>
    <div class='cplinks'>${inn && me.link ? `<button type='button' data-do='link'>Copy my private link</button>` : ''}${!inn && me.k ? `<button type='button' data-do='edit'>Change what I sent</button>` : ''}${c.poster ? `<a href='${esc(c.poster)}' download='${esc(c.slug)}.jpg' target='_blank' rel='noopener'>Save the flyer</a>` : ''}</div></div>
    ${next}${sent.length && !inn ? `<div class='cpsent'><h3>What you sent</h3>${rows(sent.map(([a, v]) => [a, esc(v)]))}</div>` : ''}`;
}
// how a DJ did, for the DJ: their place, what the judges gave, how much of the room voted for them, and how that makes the total
const ord = n => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'), two = v => (+v).toFixed(2), one = v => String(+(+v).toFixed(1));
function result(c) {
  const r = me.res, pct = r.h ? Math.round(r.v / r.h * 100) : 0, js = r.js || [], many = js.length > 1 ? js.slice(0, -1).join(', ') + ' and ' + js[js.length - 1] : js[0];
  return `<div class='cpst'><h2 tabindex='-1'>${r.win ? `You won, ${esc(me.n)}` : r.of > 1 ? `You came ${ord(r.rank)} of ${r.of}, ${esc(me.n)}` : `Thanks for playing, ${esc(me.n)}`}</h2><p>${r.win ? `Congratulations. Thanks for playing ${esc(c.title)}.` : `Thanks for playing ${esc(c.title)}.${r.tie ? ' You share that place: the scores came out exactly the same.' : ''}`}</p>
    ${rows([['Your score', r.sc === null ? 'The judges didn’t get to score your set, so it has no total.' : `<b class='cpnum'>${two(r.sc)}</b> out of 10`], js.length && ['The judges', `They gave you ${esc(many)}${js.length > 1 ? `. That’s an average of ${two(r.ba)}` : ''}.`], ['The room', r.h ? `${pct}% of the people watching your set voted for you${r.h > 9 ? ` (${r.v} of ${r.h})` : ''}${r.weight < 1 ? `, which is a ${one(r.crowd)}` : ''}.` : 'Nobody was watching with a ticket while you were on, so there’s no crowd score.'], r.weight > 0 && r.weight < 1 && r.sc !== null && ['The total', esc(judged({ weight: r.weight }))]])}
    <div class='cpgo'><button type='button' class='btn primary' data-do='share'>Share how you did</button>${btn(c.watch, on(c) ? 'Watch now' : 'See the show', '')}</div></div>`;
}
// for everyone: every set that played, best first
function places(c) {
  const r = c.res, by = r.w && r.rows.find(x => x.win), first = !r.w && r.sure ? r.rows.filter(x => x.rank === 1) : [];
  return `${r.w ? '' : first.length ? `<p class='cpwin'><small>${first.length > 1 ? 'First place, shared' : 'First place'}</small>${esc(first.map(x => x.n).join(' and '))}</p>` : `<p class='cplate'>The winner hasn’t been named yet. These are the places so far.</p>`}
    <ol class='cppl'>${r.rows.map(x => `<li${x.win ? ` class='won'` : ''}><i>${x.rank}</i><div><b>${esc(x.n)}</b><small>${x.live ? 'Live' : x.t ? `“${esc(x.t)}”` : 'A mix'}${x.tie ? ', a tie' : ''}</small></div><em>${x.sc === null ? 'No score' : two(x.sc)}</em></li>`).join('')}</ol>
    <p class='cpfoot'>Each total is out of 10. ${by && by.rank !== 1 ? `${esc(who(c))} named the winner. The list goes by the scores.` : ''}</p>`;
}
const same = (a, b) => { const cut = ({ at, emailed, ...x }) => JSON.stringify(x, Object.keys(x).sort()) + JSON.stringify([x.mix, x.res]); return !!a && !!b && cut(a) === cut(b) };
let looking = 0;
async function check() {
  if (!me || !me.k) return; const was = me, look = me.state === 'look'; clearTimeout(looking);
  try {
    const r = await api('/api/compete', { a: 'mine', slug, k: me.k }); if (me !== was) return; const { state, ...rest } = r, moved = state !== me.state, { was: w0, lost, ...now } = me;
    keep({ ...now, res: null, place: 0, ...(state === 'gone' ? { link: '', ref: '', mix: null } : rest), state, ...(moved ? { again: false, changed: [], full: false, emailed: null, at: 0 } : {}) });
    if (!same(was, me) && !$('.cpedit')) draw();   // somebody who is typing a new address, and went to look in Mail, comes back to what they typed
    if (look) $('#apply').scrollIntoView({ block: 'start' });
  } catch (e) {
    if (e.status === undefined) throw e; if (me !== was) return;
    if (e.status === 401) { if (!look) return keep({ ...me, k: '' }); keep(me.was || null); toast(e.message, true); return draw() }
    if (look) { if (!me.lost) { me = { ...me, lost: true }; draw() } looking = setTimeout(check, 6000) }   // the key is safe on this phone, so it's asked again until there's an answer
  }
}

/* ---------- drawing it ---------- */
function draw() {
  const c = comp; top(); const st = me && me.state, mine = me && !editing && (!over(c) || me.res || st === 'look');
  const mid = mine ? standing(c) : c.open || editing ? form(c) : `<div class='cpst'><h2 tabindex='-1'>${on(c) ? 'It’s on right now' : over(c) ? 'This one is over' : c.approve ? 'Applications are closed' : 'Sign-ups are closed'}</h2><p>${on(c) ? `${c.sets > 1 ? `${c.sets} DJs are playing tonight.` : 'The DJs are playing.'} ${C1(c) ? 'Watch, and vote for the sets you like.' : 'Come and watch.'}` : over(c) ? `${st === 'in' ? `Thanks for ${me.played ? 'playing' : 'being part of it'}, ${esc(me.n)}. ` : ''}${c.res ? 'Every place is above.' : 'The show page has what happened.'}` : `${esc(closedLine(c))} The show is ${esc(H(c).line || 'still to come')}.`}</p><div class='cpgo'>${on(c) ? btn(c.watch, 'Watch now', 'live') : ''}${btn('/compete?all=1', 'See other competitions', '')}</div></div>`;
  const apply = `<section class='sx' id='apply'><div class='wrap'>${mid}</div></section>`, old = F() && !me ? read(F()) : null, tick = F() && F().agree.checked;
  const res = c.res ? sec('places', 'How it came out', places(c)) : '', secret = c.hidden ? `<section class='sx'><div class='wrap'><p class='cplate'>Only you can see this page. DJs can once the show is on the site.</p></div></section>` : '';
  $('#body').innerHTML = secret + (c.res ? (mine && me.res ? apply + res : res + apply) + rules(c) : mine || !c.open && !editing ? apply + rules(c) + faq(c) : how(c) + gets(c) + rules(c) + apply + faq(c));
  const f = F(); if (f) {
    fill(f, editing && me ? me : old || store.get(draftK())); if (tick || editing && me) f.agree.checked = true; const R = f.querySelectorAll('input[name=how]'); if (R.length === 1) R[0].checked = true;
    f.addEventListener('submit', send); f.addEventListener('input', e => { $('#cperr').textContent = ''; unmark(f, e.target.name); if (e.target.name !== 'e') return save(); const x = $('.cpfix', f); if (x) x.remove(); save() }); f.addEventListener('change', e => { if (e.target.name === 'how') { unmark(f, 'how'); label(); save() } if (e.target.name === 'agree') unmark(f, 'agree'); if (e.target.name === 'e') suggest(f) }); label();
  }
  bar();
}
// the bar at the bottom: only while there's something to apply for, and neither the top button nor the form can be seen
let eye = null; const seen = new Map();
function bar() {
  const c = comp, b = $('#bar'), want = c && c.open && !me; if (eye) eye.disconnect(); seen.clear(); const set = v => { b.classList.toggle('on', v); b.toggleAttribute('aria-hidden', !v); if (!v) b.setAttribute('aria-hidden', 'true') };
  if (!want || !('IntersectionObserver' in window)) return set(false);
  b.innerHTML = `<p><b>${esc(c.title)}</b>${spots(c) ? n(spots(c), 'spot') + ' open' : 'Waitlist open'}</p>${btn('#apply', verb(c))}`;
  eye = new IntersectionObserver(E => { for (const e of E) seen.set(e.target, e.isIntersecting); set(![...seen.values()].some(Boolean)) }); for (const x of [$('#now'), $('#apply')]) eye.observe(x);
}
document.addEventListener('click', async e => {
  const go = e.target.closest("a[href='#apply']"); if (go) { e.preventDefault(); const a = $('#apply'); if (!a) return; a.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); return }
  const b = e.target.closest('[data-do]'); if (!b) return; const c = comp, k = b.dataset.do;
  if (k === 'again') { b.disabled = true; return start() }
  if (k === 'look') { b.disabled = true; me = { ...me, lost: false }; draw(); return check() }
  if (k === 'take') { b.disabled = true; b.textContent = 'One sec…'; const d = { n: me.n, e: me.e, how: me.how, ig: me.ig || '', city: me.city || '', ln: me.ln || '' }; try { took(await api('/api/compete', { a: 'sign', slug, ...d, agree: true, z: myZone(), k: me.k }), d) } catch (x) { toast(x.message, true); b.disabled = false; b.textContent = 'Take the spot' } return }
  if (k === 'link') return copy(me.link, 'Copied. It’s your key, so keep it to yourself.');
  if (k === 'anew') { store.set(draftK(), { ...me, state: undefined }); keep(null); draw(); return $('#apply').scrollIntoView({ block: 'start' }) }
  if (k === 'edit') { editing = true; draw(); $('#apply').scrollIntoView({ block: 'start' }); return F().n.focus({ preventScroll: true }) }
  if (k === 'keep') { editing = false; draw(); return $('#apply').scrollIntoView({ block: 'start' }) }
  if (k === 'share') {
    const did = me && me.res, inn = me && me.state === 'in', link = did ? location.origin + url(c) : inn ? me.ref || c.watch : location.origin + url(c), text = did ? `${did.win ? 'I won' : did.of > 1 ? `I came ${ord(did.rank)} of ${did.of} in` : 'I played'} ${c.title} on Manifest Live.` : inn ? `I’m playing ${c.title} on Manifest Live. ${shareTime(c.startsAt)}. Watch and vote for me.` : `${c.title}, a live DJ competition on Manifest Live. ${shareTime(c.startsAt)}.`;
    try { if (navigator.share) return await navigator.share({ title: c.title, text, url: link }) } catch (x) { if (x && x.name === 'AbortError') return } return copy(`${text} ${link}`, 'Copied. Paste it anywhere.');
  }
  if (k === 'fix') {
    const a = $('#adr'); a.outerHTML = `<form class='cpedit cf' id='adr' novalidate><label class='field'><span>Your email</span><input name='e2' type='email' value='${esc(me.e)}' autocomplete='email' inputmode='email' autocapitalize='off' spellcheck='false' maxlength='254'></label><div class='cpgo'><button class='btn' type='submit'>Save this address</button><button type='button' class='btn ghost' data-do='keep'>Cancel</button></div><p class='err' role='alert'></p></form>`;
    const f = $('#adr'); f.e2.focus(); f.e2.select(); f.addEventListener('input', () => { unmark(f, 'e2'); const x = $('.cpfix', f); if (x) x.remove() });
    f.addEventListener('submit', async ev => {
      ev.preventDefault(); const v = f.e2.value.trim(), s = f.querySelector('[type=submit]'); if (!okMail(v)) return mark(f.e2, 'That doesn’t look like an email address. Check it.');
      if (suggest(f, 'e2')) { asked = v + '!'; return mark(f.e2, 'Check this address. If it’s right, save it again.') }
      s.disabled = true; s.textContent = 'Saving…';
      try { const d = { n: me.n, e: v, how: me.how, ig: me.ig || '', city: me.city || '', ln: me.ln || '' }; took(await api('/api/compete', { a: 'sign', slug, ...d, agree: true, z: myZone(), k: me.k }), d); toast(`Saved. We’ll write to ${v}`) }
      catch (x) { s.disabled = false; s.textContent = 'Save this address'; $('.err', f).textContent = x.message }
    });
  }
});

/* ---------- /compete: all of them ---------- */
function list(open, closed) {
  const row = c => `<a href='${esc(url(c))}'><b>${esc(c.title)}</b><span>${esc(`${c.show && c.show !== c.title && !/\bpresents?\b/i.test(c.show) ? c.show + '. ' : ''}${H(c).short}. ${c.open ? `${spots(c) ? n(spots(c), 'spot') + ' open' : 'Waitlist open'}${c.deadline ? `, ${c.approve ? 'apply' : 'sign up'} by ${last(c)}` : ''}.` : on(c) ? 'On right now.' : `${closedLine(c)} You can still watch.`}`)}</span></a>`;
  if (!open.length && !closed.length) { hero('DJ competitions', 'Nothing open right now', 'When a competition opens for DJs, it’s here. Get an email when shows go up, or see what’s on.', btn('/#follow', 'Get alerts') + btn('/#shows', 'See the shows', '')); $('#body').innerHTML = ''; return }
  hero('DJ competitions', open.length ? n(open.length, 'competition') + ' open to DJs' : 'Closed to DJs, open to watch', 'Play live from your own booth, or send a mix. The judges score every set and the crowd votes.', btn('#apply', open.length ? 'Pick one' : 'See them'));
  $('#body').innerHTML = `<section class='sx' id='apply'><div class='wrap'>${open.length ? `<div class='sech'><h2>Open to DJs</h2></div><div class='lrows cplist'>${open.map(row).join('')}</div>` : ''}${closed.length ? `<div class='sech' style='margin-top:${open.length ? 44 : 0}px'><h2>Closed to DJs</h2></div><div class='lrows cplist'>${closed.map(row).join('')}</div>` : ''}</div></section>`;
}
async function hub() {
  const { comps = [], closed = [] } = await api('/api/compete?a=list'), all = /[?&]all=1/.test(location.search), only = comps.length === 1 ? comps[0] : !comps.length && closed.length === 1 ? closed[0] : null;
  if (!only || all) return list(comps, closed);
  history.replaceState(history.state, '', url(only) + location.hash); slug = only.slug; comp = only; open(only);
}

/* ---------- opening the page ---------- */
function open(c) {
  comp = c; store.set('mtl:comp:' + slug, c); if (!me) { me = store.get(mineK()); if (me) me = { ...me, again: false, already: false, changed: [], ...(Date.now() - me.at > 6e5 ? { emailed: null } : {}) } }
  const key = (/[#&]k=([\w.-]+)/.exec(location.hash) || [])[1];   // from the email: this phone gets the DJ's own key, and the address bar doesn't keep it
  if (key) { history.replaceState(history.state, '', location.pathname); if (!me || me.k !== key) keep({ k: key, state: 'look', n: '', e: '', changed: [], at: 0, was: me && me.state !== 'look' ? me : null }) }   // kept first, so no signal can't lose it
  draw(); check();
}
async function load() { const { comp: c } = await info(); if (JSON.stringify(c) === JSON.stringify(comp)) return; comp = c; store.set('mtl:comp:' + slug, c); if (!$('.cpedit')) draw() }
// a show that's still hidden: its host, and a DJ with a key, can see its competition
const info = async () => { const u = '/api/compete?a=info&slug=' + encodeURIComponent(slug); try { return await api(u) } catch (e) {
  const k = (/[#&]k=([\w.-]+)/.exec(location.hash) || [])[1] || (store.get(mineK()) || {}).k, T = [store.get('mtl:admin'), store.get('mtl:dj')].filter(x => typeof x === 'string'); if (e.status !== 404 || !(k || T.length)) throw e;
  for (const t of [...T, '']) try { return await api('/api/compete', { a: 'peek', slug, k }, t ? { headers: { authorization: 'Bearer ' + t } } : {}) } catch { } throw e } };
async function start() {
  try {
    if (!slug) return await hub();
    const old = store.get('mtl:comp:' + slug); if (old && !comp) open(old);   // last time's page straight away, then today's facts
    const { comp: c } = await info(); if (!comp) return open(c); if (JSON.stringify(c) !== JSON.stringify(comp) && !sending) { comp = c; store.set('mtl:comp:' + slug, c); if (!$('.cpedit')) draw() }
  } catch (e) {
    if (e.status === 404) { store.del('mtl:comp:' + slug); comp = null; hero('DJ competitions', 'That one isn’t here', 'The link may be old, or the competition was taken down.', btn('/compete?all=1', 'See the competitions')); $('#body').innerHTML = ''; return }
    if (comp) return; hero('DJ competitions', 'We couldn’t load this', e.message, `<button type='button' class='btn primary' data-do='again'>Try again</button>`); addEventListener('online', start, { once: true });
  }
}
addEventListener('scroll', () => document.documentElement.classList.toggle('stuck', scrollY > innerHeight * .16), { passive: true });
document.addEventListener('visibilitychange', () => { if (document.hidden || sending || !comp) return; if (me && me.k && !editing) check(); if (!editing) load().catch(() => { }) });
addEventListener('online', () => { if (me && me.state === 'look') check() });
every(30000, () => { if (comp && slug && on(comp) && !editing) return load() });   // the winner turns up here by itself
start();
