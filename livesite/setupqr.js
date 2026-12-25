// QR codes, so nobody copies a key or a link by hand. Drawn on the page by qr.js: the link never goes to any other server.
//   setupQR: the stream setup. The one-tap "Set up Moblin" / "set up Larix" links only work when they're tapped on the phone
//     that streams; this shows the same link as a code the artist scans with that phone's camera (from the control room on a
//     laptop, a second phone or a screenshot you text them). Used by host2.js (control room and DJ Studio) and creator.js.
//   linkQR: an https link as a code: a judge's board room, a DJ's booth, a DJ's upload page, a green room cam (all private), or a
//     competition's public sign-up page. The person scans it with their phone's camera and lands on their page; Send the link
//     shares the same link for anyone not in the room. Used by lessonhost.js (judges, entries, sign-ups), stagehost.js (the
//     green room) and creators.js (crowd cams).
import { modal, toast, esc } from './common.js';
import { qrSvg, qrCanvas } from './qr.js';

const APPS = {
  moblin: { app: 'Moblin', phone: 'iPhone', steps: ['Install Moblin from the App Store and open it once.', "Point the iPhone's camera at this code, then tap the Moblin banner.", 'If Moblin asks, tap OK or Import. The stream is filled in: nothing to copy or type.'] },
  larix: { app: 'Larix', phone: 'Android phone', steps: ['Install Larix Broadcaster from Google Play and open it once.', "Point the phone's camera at this code and open it in Larix. If the camera doesn't offer Larix, scan it from Larix's own settings (Larix Grove).", 'The stream is filled in: nothing to copy or type.'] }
};
const slugOf = v => String(v || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);

const say = t => esc(String(t).replace(/'/g, '\u2019'));   // words on the page get a real apostrophe
// The sheet both use: steps, the code, a note, and two buttons (send, then save the picture)
function sheet({ title, steps, link, label, note, file, send }) {
  let svg = '';
  try { svg = qrSvg(link, { label }) } catch { toast('The QR code could not be drawn. Send the link instead.', true); return }
  modal(`<h2>${esc(title)}</h2>
    <ol class='qrsteps'>${steps.map(s => `<li>${say(s)}</li>`).join('')}</ol>
    <div class='qrbox'>${svg}</div>
    <p class='fine'>${say(note)}</p>
    <div class='acts'><button type='button' class='btn primary' data-qr='${send.kind}'>${esc(send.label)}</button><button type='button' class='btn' data-qr='save'>Save the picture</button></div>`, {
    onOpen: sh => {
      const blob = () => new Promise(res => qrCanvas(link, 1024).toBlob(res, 'image/png'));
      sh.querySelector('[data-qr=save]').addEventListener('click', async () => {
        const b = await blob(); if (!b) return toast('Could not make the picture.', true);
        const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = file; document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      });
      sh.querySelector(`[data-qr=${send.kind}]`).addEventListener('click', () => send.go(blob, sh));
    }
  });
}

// kind: 'moblin' | 'larix'; link: the moblin:// or larix:// setup link; name: whose stream it is (for the picture's file name)
export function setupQR(kind, link, name = '') {
  const A = APPS[kind] || APPS.moblin;
  if (!link) return toast('That setup link is not ready yet. Try again in a moment.', true);
  const file = `${A.app.toLowerCase()}-setup${name ? '-' + slugOf(name) : ''}.png`;
  sheet({
    title: `Scan to set up ${A.app}`, steps: A.steps, link, label: `${A.app} setup code`, file,
    note: 'This code carries the stream key. Only send it to the person streaming.',
    // a moblin:// link isn't tappable in a text, so this sends the picture
    send: {
      kind: 'send', label: 'Send the picture', go: async (blob, sh) => {
        const b = await blob(); if (!b) return toast('Could not make the picture.', true);
        const f = new File([b], file, { type: 'image/png' });
        if (navigator.canShare && navigator.canShare({ files: [f] })) {
          try { await navigator.share({ files: [f], title: `${A.app} setup` }) } catch { }   // closing the share sheet isn't an error
        } else sh.querySelector('[data-qr=save]').click();
      }
    }
  });
}

// what: 'judge' | 'booth' | 'upload' | 'cam' | 'signup' | 'backstage'; link: their https link; name: who it's for; event: the competition or show name
const WHAT = {
  judge: {
    title: 'Scan to judge', label: 'Judge’s code', file: 'judge', share: 'your judge’s page',
    steps: () => ["Point your phone's camera at this code and tap the link.", 'Your judge\u2019s page opens: score each entry from 1 to 10 while it plays, then join the judges\u2019 panel after the mixes.', 'No login and no app: nothing to copy or type.'],
    note: n => `This code is ${n}'s key to their judge's page. Only give it to them.`,
    text: e => `Your judge's page for ${e} on Manifest Live: score each entry on the night and join the judges' panel. Keep it private: the link is your key.`
  },
  booth: {
    title: 'Scan to open your booth', label: 'Booth code', file: 'booth', share: 'your booth',
    steps: () => ["On the phone you'll stream from, point the camera at this code and tap the link.", 'Your booth opens. Go live with This phone (no app), or with Moblin or Larix to get your recording: one tap sets it up on that phone.', 'You wait in the green room until you\u2019re put on stage.'],
    note: n => `This code is ${n}'s booth key. Only give it to them.`,
    text: e => `Your booth for ${e} on Manifest Live. Open this on the phone you'll stream from. You wait in the green room until you're put on stage. Keep it private.`
  },
  upload: {
    title: 'Scan to upload your mix', label: 'Mix upload code', file: 'upload-mix', share: 'upload your mix',
    steps: () => ["Point your phone's camera at this code and tap the link. Mix on a computer? Send the link and open it there.", 'Pick the mix file (MP3 is best, 500 MB at most) and tap Send my mix. Wi-Fi is fastest.', 'It goes straight into the competition: no ticket, login or app.'],
    note: n => `This code is ${n}'s upload key. Only give it to them.`,
    text: e => `Upload your mix for ${e} on Manifest Live here: no ticket or login. Keep it private: the link is your key.`
  },
  signup: {   // public: the competition's sign-up page, for flyers, stories and the venue screen
    title: 'Scan to sign up', label: 'DJ sign-up code', file: 'sign-up', share: 'DJ sign-ups', byEvent: true,
    steps: () => ["Point your phone's camera at this code and tap the link.", 'Pick live or a mix and apply for a spot. If you\u2019re in, your link comes by email.', 'Put it on flyers, in stories and on the venue screen: anyone can sign up from it.'],
    note: () => 'This code is public, so share it anywhere.',
    text: e => `DJs: sign up for ${e} on Manifest Live. Play live from your own booth or send a mix, and the crowd votes.`
  },
  channel: {   // public: a channel's own page, for flyers, stories and the venue screen
    title: 'Scan to follow', label: 'Channel code', file: 'follow', share: 'follow the channel', byEvent: true,
    steps: () => ["Point a phone's camera at this code and tap the link.", 'Your channel opens. Tap Follow to know when you go live.', 'Put it on flyers, in stories and on the venue screen.'],
    note: () => 'This code is public, so share it anywhere.',
    text: e => `Follow ${e} on Manifest Live and know when we go live.`
  },
  backstage: {   // an artist on a collective's channel: their own page, and their booth for every show (roster.js, backstage.js)
    title: 'Scan to open your page', label: 'Artist page code', file: 'artist-page', share: 'your artist page',
    steps: () => ["On the phone you'll perform with, point the camera at this code and tap the link.", 'Your page opens: add your photo, your links and a few words.', 'Keep the page. When you\u2019re put on a show, your stream booth opens from it.'],
    note: n => `This code is ${n}'s private page. Only give it to them.`,
    text: e => `Your private page for the ${e} channel on Manifest Live. Open it on the phone you'll perform with: add your photo and links, and it opens your stream booth for every show. Keep it to yourself, it logs you in.`
  },
  cam: {
    title: 'Scan to open your cam', label: 'Cam code', file: 'cam', share: 'your cam',
    steps: () => ["On the phone you'll film with, point the camera at this code and tap the link.", 'Your cam page opens. Go live with This phone (no app), or with Moblin or Larix: one tap sets it up on that phone.', 'You wait in the green room until you\u2019re put on.'],
    note: n => `This code is ${n}'s cam key. Only give it to them.`,
    text: e => `Your cam for ${e} on Manifest Live. Open this on the phone you'll film with. Keep it private.`
  }
};
export function linkQR(what, link, name = '', event = '') {
  const W = WHAT[what] || WHAT.judge, who = String(name || '').trim() || 'this person', ev = String(event || '').trim() || 'the show';
  if (!link) return toast('That link is not ready yet. Try again in a moment.', true);
  sheet({
    title: W.title, steps: W.steps(), link, label: W.label, note: W.note(who),
    file: `${W.file}${W.byEvent ? (event ? '-' + slugOf(event) : '') : name ? '-' + slugOf(name) : ''}.png`,
    send: {
      kind: 'link', label: 'Send the link', go: async () => {
        try { if (navigator.share) { await navigator.share({ title: `${ev}: ${W.share}`, text: W.text(ev), url: link }); return } }
        catch (e) { if (e && e.name === 'AbortError') return }
        try { await navigator.clipboard.writeText(link); toast(`Link copied. Send it to ${who}.`) } catch { prompt('Copy this link:', link) }
      }
    }
  });
}
