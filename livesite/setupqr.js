// The stream setup as a QR code. The one-tap "Set up Moblin" / "set up Larix" links only work when they're tapped on the phone
// that streams; this shows the same link as a code the artist scans with that phone's camera (from the control room on a laptop,
// a second phone or a screenshot you text them), so nobody copies a stream key by hand. Drawn on the page by qr.js: the link,
// which carries the stream key, never goes to any other server. Used by host2.js (control room and DJ Studio) and creator.js.
import { modal, toast, esc } from './common.js';
import { qrSvg, qrCanvas } from './qr.js';

const APPS = {
  moblin: { app: 'Moblin', phone: 'iPhone', steps: ['Install Moblin from the App Store and open it once.', "Point the iPhone's camera at this code, then tap the Moblin banner.", 'If Moblin asks, tap OK or Import. The stream is filled in: nothing to copy or type.'] },
  larix: { app: 'Larix', phone: 'Android phone', steps: ['Install Larix Broadcaster from Google Play and open it once.', "Point the phone's camera at this code and open it in Larix. If the camera doesn't offer Larix, scan it from Larix's own settings (Larix Grove).", 'The stream is filled in: nothing to copy or type.'] }
};

// kind: 'moblin' | 'larix'; link: the moblin:// or larix:// setup link; name: whose stream it is (for the picture's file name)
export function setupQR(kind, link, name = '') {
  const A = APPS[kind] || APPS.moblin;
  if (!link) return toast('That setup link is not ready yet. Try again in a moment.', true);
  let svg = '';
  try { svg = qrSvg(link, { label: `${A.app} setup code` }) } catch { return toast('The QR code could not be drawn. Use the setup link on the phone instead.', true) }
  const file = `${A.app.toLowerCase()}-setup${name ? '-' + String(name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') : ''}.png`;
  modal(`<h3>Scan to set up ${A.app}</h3>
    <ol class='small qrsteps'>${A.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol>
    <div class='qrbox'>${svg}</div>
    <p class='fine' style='margin:10px 0 0'>This code carries the stream key. Only send it to the person streaming.</p>
    <div class='row' style='gap:8px;flex-wrap:wrap;margin-top:12px'><button type='button' class='btn primary' data-qr='send'>Send the picture</button><button type='button' class='btn' data-qr='save'>Save the picture</button></div>`, {
    onOpen: sheet => {
      const blob = () => new Promise(res => qrCanvas(link, 1024).toBlob(res, 'image/png'));
      sheet.querySelector('[data-qr=save]').addEventListener('click', async () => {
        const b = await blob(); if (!b) return toast('Could not make the picture.', true);
        const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = file; document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      });
      const send = sheet.querySelector('[data-qr=send]');
      send.addEventListener('click', async () => {
        const b = await blob(); if (!b) return toast('Could not make the picture.', true);
        const f = new File([b], file, { type: 'image/png' });
        if (navigator.canShare && navigator.canShare({ files: [f] })) {
          try { await navigator.share({ files: [f], title: `${A.app} setup` }) } catch { }   // closing the share sheet isn't an error
        } else sheet.querySelector('[data-qr=save]').click();
      });
    }
  });
}
