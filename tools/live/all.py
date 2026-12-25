# Walks through every page at several sizes and lists what a picky person would send back.
# all.py [sizes] [paths...]    e.g. all.py 390x844,1280x800 / /channels      env BASE, KEYS=file.json (localStorage to set first), OUT=folder for pictures
import asyncio, sys, os, json, re
from playwright.async_api import async_playwright
B = os.environ.get('BASE', 'http://127.0.0.1:8840'); S = [tuple(map(int, x.split('x'))) for x in (sys.argv[1] if len(sys.argv) > 1 else '390x844').split(',')]
P = sys.argv[2:] or ['/', '/channels', '/compete', '/earn', '/book', '/artists', '/creators', '/guide', '/how-to-buy', '/app', '/friends', '/vr', '/speed', '/sample', '/terms', '/privacy', '/delete-account', '/studio', '/admin', '/pass', '/no-such-page']
OUT = os.environ.get('OUT', ''); KEYS = json.load(open(os.environ['KEYS'])) if os.environ.get('KEYS') else {}
if OUT: os.makedirs(OUT, exist_ok=True)
CHECK = r"""async () => {
  const R = {}, W = innerWidth, vis = e => { const s = getComputedStyle(e), r = e.getBoundingClientRect(); return s.visibility !== 'hidden' && s.display !== 'none' && +s.opacity > .05 && r.width > 1 && r.height > 1 && (!e.checkVisibility || e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) };
  const nm = e => (e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + (typeof e.className === 'string' && e.className ? '.' + e.className.trim().split(/\s+/).slice(0, 2).join('.') : '') + ' "' + (e.innerText || e.getAttribute('aria-label') || e.placeholder || '').trim().replace(/\s+/g, ' ').slice(0, 34) + '"');
  const clip = e => { for (let p = e.parentElement; p; p = p.parentElement) { const s = getComputedStyle(p); if (/(auto|scroll|hidden|clip)/.test(s.overflowX) && p !== document.body && p !== document.documentElement) return true; if (s.position === 'fixed') return false } return false };
  const all = [...document.body.querySelectorAll('*')].filter(vis);
  if (document.documentElement.scrollWidth > W + 1) R.sideways = document.documentElement.scrollWidth;
  R.over = all.filter(e => { const r = e.getBoundingClientRect(); return r.right > W + 2 && !clip(e) && !['SCRIPT', 'STYLE'].includes(e.tagName) }).slice(0, 5).map(nm);
  R.broken = [...document.images].filter(i => i.complete && !i.naturalWidth && vis(i)).map(i => i.src.slice(-60)).slice(0, 6);
  const act = all.filter(e => e.matches('a[href],button,input:not([type=hidden]),select,textarea,summary,[role=button],[role=tab]') && !e.disabled);
  // small things to tap (a link in the middle of a sentence is fine)
  R.small = act.filter(e => { const r = e.getBoundingClientRect(), x = e.matches('input[type=checkbox],input[type=radio],input[type=range]'); if (x) return false; const inl = e.tagName === 'A' && e.parentElement && /^(P|LI|SPAN|SMALL|LABEL|DD|TD)$/.test(e.parentElement.tagName) && (e.parentElement.innerText || '').trim().length > (e.innerText || '').trim().length + 6; const c = matchMedia('(pointer: coarse)').matches; return !inl && (r.height < (c ? 40 : 28) || r.width < (c ? 32 : 24)) }).slice(0, 8).map(e => { const r = e.getBoundingClientRect(); return nm(e) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height) });
  // covered: scroll to it, then ask what's on top at its middle
  const cov = []; const y0 = scrollY;
  for (const e of act.slice(0, 160)) { e.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' }); const r = e.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2; if (x < 0 || x > W || y < 0 || y > innerHeight) { if (!clip(e)) cov.push(nm(e) + ' off screen'); continue } const t = document.elementFromPoint(x, y); if (t && t !== e && !e.contains(t) && !t.contains(e) && !(e.labels && [...e.labels].some(l => l.contains(t)))) cov.push(nm(e) + ' under ' + nm(t)) }
  scrollTo(0, y0); R.covered = cov.slice(0, 8);
  // words on top of words
  const L = []; const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n; while ((n = tw.nextNode())) { if (!n.data.trim()) continue; const p = n.parentElement; if (!p || !vis(p) || /^(SCRIPT|STYLE|OPTION|NOSCRIPT)$/.test(p.tagName)) continue; let fx = false; for (let q = p; q; q = q.parentElement) { const s = getComputedStyle(q); if (s.position === 'fixed' || s.position === 'sticky') fx = true } if (fx || p.closest('.sr,.sr-only,[aria-hidden=true]')) continue; const g = document.createRange(); g.selectNodeContents(n); for (const r of g.getClientRects()) if (r.width > 3 && r.height > 6) L.push([r, p, n.data.trim()]) }
  const T = []; L.sort((a, b) => a[0].top - b[0].top); for (let i = 0; i < L.length && T.length < 6; i++) for (let j = i + 1; j < L.length && L[j][0].top < L[i][0].bottom - 3; j++) { const a = L[i][0], b = L[j][0], w = Math.min(a.right, b.right) - Math.max(a.left, b.left), h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top); if (w > 4 && h > Math.min(a.height, b.height) * .42 && L[i][1] !== L[j][1] && !L[i][1].contains(L[j][1]) && !L[j][1].contains(L[i][1])) { if (clip(L[i][1]) || clip(L[j][1])) { const x = Math.max(a.left, b.left) + w / 2, y = Math.max(a.top, b.top) + h / 2; if (y < 0 || y > innerHeight) continue } T.push('"' + L[i][2].slice(0, 26) + '" / "' + L[j][2].slice(0, 26) + '"'); break } }
  R.onwords = T;
  // words cut off by their own box
  R.cut = all.filter(e => e.children.length === 0 && (e.innerText || '').trim() && (() => { const s = getComputedStyle(e); return s.overflowX === 'hidden' && s.textOverflow !== 'ellipsis' && !s.webkitLineClamp.match(/\d/) && (e.scrollWidth > e.clientWidth + 2) && e.clientWidth > 3 })()).slice(0, 5).map(nm);
  R.tiny = [...new Set(L.filter(x => parseFloat(getComputedStyle(x[1]).fontSize) < 11.5).map(x => parseFloat(getComputedStyle(x[1]).fontSize) + 'px "' + x[2].slice(0, 22) + '"'))].slice(0, 6);
  R.gold = [...document.querySelectorAll('.btn.primary')].filter(e => { const r = e.getBoundingClientRect(); return vis(e) && r.top < innerHeight && r.bottom > 0 }).length; if (R.gold < 2) delete R.gold;
  R.h1 = document.querySelectorAll('h1').length; if (R.h1 === 1) delete R.h1;
  R.shell = [['bar', '.top'], ['dock', '.dock'], ['foot', '.foot']].filter(([k, q]) => !document.querySelector(q)).map(x => x[0]);
  R.height = +(document.documentElement.scrollHeight / innerHeight).toFixed(1); R.title = document.title;
  for (const k in R) if (Array.isArray(R[k]) && !R[k].length) delete R[k]; return R }"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--mute-audio']); bad = 0
        for W, H in S:
            m = W < 760 or H < 500; c = await b.new_context(viewport={'width': W, 'height': H}, is_mobile=m, has_touch=m, device_scale_factor=1, service_workers='block')
            await c.add_init_script("try{sessionStorage.mtlin=1;const K=%s;for(const k in K)localStorage.setItem(k,typeof K[k]==='string'?K[k]:JSON.stringify(K[k]))}catch(e){}" % json.dumps(KEYS))
            for path in P:
                g = await c.new_page(); E = []
                g.on('pageerror', lambda e: E.append('ERR ' + str(e)[:200])); g.on('response', lambda r: E.append(f'{r.status} {r.url[-80:]}') if r.status >= 400 and path not in r.url else None)
                g.on('console', lambda q: E.append('CON ' + q.text[:160]) if q.type == 'error' and 'Failed to load' not in q.text else None)
                try: await g.goto(B + path, wait_until='load', timeout=30000)
                except Exception as e: E.append('NAV ' + str(e)[:100])
                await asyncio.sleep(1.8)
                n = await g.evaluate('document.documentElement.scrollHeight')
                for y in range(0, min(n, 14000), 700): await g.evaluate(f'window.scrollTo(0,{y})'); await asyncio.sleep(.06)
                await g.evaluate('window.scrollTo(0,0)'); await asyncio.sleep(.3)
                try: R = await g.evaluate(CHECK)
                except Exception as e: R = {'check failed': str(e)[:200]}
                if OUT:
                    await g.evaluate('window.scrollTo(0,0)'); await asyncio.sleep(.2); await g.screenshot(path=f"{OUT}/{re.sub(r'[^a-z0-9]+', '_', path.lower()).strip('_') or 'home'}_{W}.jpg", type='jpeg', quality=78, full_page=True)
                X = {k: v for k, v in R.items() if k not in ('height', 'title')}; E = sorted(set(E)); bad += bool(X or E)
                print(f"{'--' if X or E else 'ok'} {W}x{H} {path}  {R.get('height')} screens  «{R.get('title')}»"); [print('     ', k, json.dumps(v, ensure_ascii=False)) for k, v in X.items()]; [print('      !', e) for e in E[:6]]; sys.stdout.flush(); await g.close()
            await c.close()
        await b.close(); print('pages with something to look at:', bad)
asyncio.run(main())
