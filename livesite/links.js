// A channel's music links, filled in for them by Manifest: on each channel under /admin#djs (chanadmin.js). Spotify and SoundCloud play right on the
// channel's page (/artist/handle), and Instagram sits beside them. Artists change their own on their Profile page (profile.js).
import { api, esc, toast, store, busy } from './common.js';

const SET = body => api('/api/links', { a: 'set', ...body }, { headers: { authorization: 'Bearer ' + store.get('mtl:admin') } });
const have = L => [L.spotify && 'Spotify', L.soundcloud && 'SoundCloud', L.instagram && 'Instagram'].filter(Boolean).join(', ');
const text = "maxlength='300' inputmode='url' autocapitalize='off' autocorrect='off' spellcheck='false'";
export function musicForm(box, d) {
  const L = d.links || {};
  box.innerHTML = `<details class='fold inner'><summary>Music links<small>${esc(have(L)) || 'None yet'}</small></summary><div class='in'><form>
      <label class='field'><span>Spotify</span><input type='text' name='spotify' ${text} placeholder='Paste their Spotify link' value='${esc(L.spotify || '')}'></label>
      <label class='field'><span>SoundCloud</span><input type='text' name='soundcloud' ${text} placeholder='soundcloud.com/name, or just the name' value='${esc(L.soundcloud || '')}'></label>
      <label class='field'><span>Instagram</span><input type='text' name='instagram' maxlength='40' autocapitalize='off' autocorrect='off' spellcheck='false' placeholder='@handle' value='${esc(L.instagram || '')}'></label>
      <button class='btn sm primary'>Save the links</button><p class='fine' style='margin-top:12px'>Spotify and SoundCloud play right on their page. Empty a box to take it off.</p></form></div></details>`;
  box.querySelector('form').addEventListener('submit', async e => {
    e.preventDefault(); const f = e.target, b = f.querySelector('button'); busy(b, true, 'Saving…');
    try { const r = await SET({ dj: d.id, spotify: f.spotify.value, soundcloud: f.soundcloud.value, instagram: f.instagram.value }); d.links = r.links; toast(`Saved. They’re on ${r.name}’s page now.`); musicForm(box, d) } catch (err) { toast(err.message, true); busy(b, false) }
  });
}
