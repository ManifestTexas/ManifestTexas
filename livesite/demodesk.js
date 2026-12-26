// Two looks behind the scenes for anyone, no account needed (linked from /demo): /demo/numbers is what a channel sees in Analytics (numbers.js with
// sample2.js), /demo/night is the screen a host runs a competition from (nighthost.js) with a made-up night in place of the server (demonight.js).
import { $ } from './common.js';
const app = $('#app');
if (/\/numbers$/.test(location.pathname)) {
  document.title = 'Sample numbers · Manifest Live'; $('.dd-b').href = '/demo#channels';
  (await import('./numbers.js')).analytics({ app, nav: '', token: '', DJ: true, me: { dj: { name: 'Sample channel' } }, demo: true });
} else {
  document.title = 'Run a sample night · Manifest Live'; $('.dd-b').href = '/demo#control';
  (await import('./demonight.js')).night(app);
}
