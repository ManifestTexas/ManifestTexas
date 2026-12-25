// So nobody types their name and email twice. What someone puts in one form on this phone is waiting in the next one: a ticket, a guest code, following a
// channel, alerts, a competition. It stays on this phone; nothing here sends anything. fill(form) when a form is drawn, remember(form) when it's sent.
import { store } from './common.js';

const KEY = 'mtl:who', tidy = (v, n) => typeof v === 'string' ? v.trim().slice(0, n) : '', box = (f, k) => f && f.querySelector(`input[name=${k}]`);
export const who = () => { const w = store.get(KEY) || {}; return { name: tidy(w.name, 40), email: tidy(w.email, 120) } };
// the first name and the email, whichever a form has. A form that asks for only one of them keeps the other as it was
export function remember(form) {
  const w = who(), n = box(form, 'name'), e = box(form, 'email'), name = tidy(n && n.value, 40), email = tidy(e && e.value, 120);
  if (name || email) store.set(KEY, { name: name || w.name, email: /\S@\S/.test(email) ? email : w.email });
}
// puts them in the boxes that are still empty, and says whether that left anything to type
export function fill(form) {
  const w = who(); let left = false;
  for (const k of ['name', 'email']) { const i = box(form, k); if (!i) continue; if (!i.value && w[k]) i.value = w[k]; if (!i.value) left = true }
  return !left;
}
