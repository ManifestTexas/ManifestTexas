// More of the Setup checklist (/admin#setup): the creators' phone camera, emails, recordings, payment webhooks,
// where safety reports go, and phone alerts. Waits for admin.js to draw its rows, then adds these under them,
// in the same green / yellow / red style with the fix written out. admin.js does not change.
import { $, api, esc, store } from './common.js';

const app = $('#app');
const VERCEL = 'https://vercel.com/manifest-texas/manifest-texas-live/settings/environment-variables';
const vercel = `<a href="${VERCEL}" target="_blank" rel="noopener">Vercel → manifest-texas-live → Settings → Environment Variables</a>`;
const code = s => `<code>${esc(s)}</code>`;
const row = (ok, title, detail, fix) => `<div class="statusrow" data-s2><span class="dot ${ok === true ? 'ok' : ok === 'warn' ? 'warn' : 'bad'}"></span><div class="grow"><b>${title}</b><div class="small steel">${detail}</div>${ok === true || !fix ? '' : `<div class="small" style="margin-top:6px">${fix}</div>`}</div></div>`;
const steps = list => `<ol style="margin:6px 0 0;padding-left:18px">${list.map(s => `<li style="margin:3px 0">${s}</li>`).join('')}</ol>`;

function rows(c) {
  const cf = c.cloudflare || {}, em = c.email || {}, mh = c.muxHook || {}, push = c.push || {};
  return [
    row(cf.ok === true, "Creators' phone camera, no app (Cloudflare Stream)",
      cf.ok === true ? 'Connected. Creators can go live from the app on any phone with nothing to install.' : `${esc(cf.error || 'Not set up yet.')} Until then creators stream with Moblin (iPhone) or Larix (Android).`,
      steps([
        'Log in at <a href="https://dash.cloudflare.com" target="_blank" rel="noopener">dash.cloudflare.com</a>, open <b>Images &amp; Stream → Stream</b> and subscribe.',
        'Copy your <b>Account ID</b> (the long code after dash.cloudflare.com/ in the address bar).',
        '<b>Manage account → Account API tokens → Create Token → Custom token</b>, permission <b>Account · Stream · Edit</b>. Copy the token.',
        `In ${vercel}, add ${code('CLOUDFLARE_ACCOUNT_ID')} and ${code('CLOUDFLARE_STREAM_TOKEN')} (Sensitive), then redeploy.`
      ]) + '<div class="fine" style="margin-top:6px">The in-app camera can\'t be recorded. Cams from Moblin or Larix still become replays.</div>'),
    row(em.ok, 'Emails from the site (Resend)',
      em.ok === true ? `On. Sending from ${esc(em.from || '')}.${em.note ? ' ' + esc(em.note) : ''}` : `${esc(em.error || 'Not set up yet.')} This sends ticket-count reports to agents and managers, creator invites, Manifest Pass sign-in links and "your recording is ready" emails. Until then, invites and reports open in your own Mail app.`,
      steps([
        'Sign up at <a href="https://resend.com" target="_blank" rel="noopener">resend.com</a> → <b>Domains → Add domain</b> → ' + code('manifesttexaslive.com') + '. Add the DNS records it shows, then tap <b>Verify</b>.',
        '<b>API Keys → Create API key</b> with <b>Sending access</b>. Copy it.',
        `In ${vercel}, add ${code('RESEND_API_KEY')} (Sensitive), and set both ${code('REPORT_FROM')} and ${code('MAIL_FROM')} to ${code('Manifest Texas Live <shows@manifesttexaslive.com>')}. Then redeploy.`
      ])),
    row(mh.ok, 'Recordings and downloads (Mux webhook)',
      mh.ok ? 'On. When a show ends, Mux tells the site, the full show gets a downloadable copy for Keep the show, and the recording email goes out.' : 'Off. Replays still play, but the downloadable copy for Keep the show and the "recording is ready" email need this.',
      steps([
        'In the <a href="https://dashboard.mux.com" target="_blank" rel="noopener">Mux dashboard</a> (Production environment): <b>Settings → Webhooks → Create new webhook</b>.',
        `Paste this as the <b>URL to notify</b>, then save: ${code(mh.url || '')}`,
        `Tap <b>Show signing secret</b>, copy it, and add it in ${vercel} as ${code('MUX_WEBHOOK_SECRET')} (Sensitive). Then redeploy.`
      ])),
    row(c.stripeHook && c.stripeHook.ok, 'Payment webhooks (Stripe)',
      c.stripeHook && c.stripeHook.ok ? 'On. Every sale counts and partners get paid, even when a fan closes the tab after paying.' : "Off. A fan who closes the tab right after paying could miss their ticket until the next sync.",
      'Open <a href="#venues">Venues &amp; payouts</a> and tap the button to turn payment webhooks on. One tap, no copying.'),
    row(c.alerts && c.alerts.ok ? true : 'warn', 'Where chat reports and safety alerts go',
      c.alerts && c.alerts.ok ? 'Set.' : 'No email set, so reports only show in the control room.',
      `In ${vercel}, add ${code('ADMIN_EMAIL')} with your email, then redeploy.`),
    row(push.ios && push.android ? true : 'warn', 'Go-live phone alerts (iPhone and Android apps)',
      `iPhone: ${push.ios ? 'on' : 'not yet'} · Android: ${push.android ? 'on' : 'not yet'}. Web alerts work now; these are for the store apps.`,
      'Turn these on when the apps are in the App Store and Google Play. The steps are in the app setup guide.')
  ].join('');
}

let busy = false;
async function add() {
  const sv = $('#sv');
  if (busy || !sv || $('[data-s2]', sv) || !$('.statusrow', sv)) return;
  busy = true;
  const at = $('.sep', sv);
  const box = document.createElement('div');
  box.setAttribute('data-s2', '');
  box.innerHTML = `<div class="small steel" style="padding:12px 0">Checking creators' camera, emails, recordings and webhooks…</div>`;
  sv.insertBefore(box, at);
  try {
    const c = await api('/api/setup', { a: 'check' }, { headers: { authorization: 'Bearer ' + store.get('mtl:admin') } });
    box.innerHTML = rows(c);
  } catch (e) { box.innerHTML = `<p class="err" style="margin:12px 0">${esc(e.message)}</p>` }
  finally { busy = false }
}
const watch = () => { if (/^#setup\b/.test(location.hash) && !location.pathname.startsWith('/studio')) add() };
if (app) new MutationObserver(watch).observe(app, { childList: true, subtree: true });
addEventListener('hashchange', watch);
watch();
