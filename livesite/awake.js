// Keeps the screen on for as long as somebody needs it to be: a judge while the competition is live or they're in the panel, the host while the night runs.
let lock = null; const wants = new Set();
export async function awake(on, who = 'panel') {
  on ? wants.add(who) : wants.delete(who);
  if (!wants.size) { if (lock) { try { lock.release() } catch { } lock = null } return }
  if (lock || document.hidden || !navigator.wakeLock) return; try { const l = await navigator.wakeLock.request('screen'); if (!wants.size) return l.release(); lock = l; l.addEventListener('release', () => { if (lock === l) lock = null }) } catch { }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && wants.size) awake(true, [...wants][0]) });
