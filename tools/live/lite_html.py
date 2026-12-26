"""Low-data heads for the live site's pages (run it after changing any file in the main repo's livesite/ folder, then deploy the pages).
- Google Fonts out: the two brand fonts come from this site (/assets/fonts/, preloaded), so no trips to two more servers before the page shows.
- app.css and each page's own scripts get ?v=<hash of the file>, which the live site and the main site cache for a year
  (a changed file gets a new hash, so phones fetch it again; unchanged files never re-download).
- The scripts those import (common.js, player.js, ...) are listed as modulepreload, so the phone asks for all of them at once.
Only files Claude keeps in livesite/ are versioned; host2.js, session.js and the VR files (edited in the main repo by others) stay unversioned.
usage: python3 lite_html.py /home/claude/manifesttexas/livesite/pages/*.html   (the pages now live in the main repo; a bare name is relative to /home/claude/cal/site)"""
import hashlib, json, os, re, sys
SITE = '/home/claude/cal/site'; LS = os.environ.get('LS', '/home/claude/manifesttexas/livesite')
OTHERS = {'host2.js', 'session.js'}            # edited in the main repo by others: never pinned
FONTS = ("<link rel='preload' href='/assets/fonts/manifest-sans.woff2' as='font' type='font/woff2' crossorigin>\n"
         "<link rel='preload' href='/assets/fonts/manifest-display.woff2' as='font' type='font/woff2' crossorigin>\n")
def ver(name):
    return hashlib.sha1(open(f'{LS}/{name}', 'rb').read()).hexdigest()[:10]
def deps(name, seen):
    """every module a script imports statically, all the way down (only files in livesite/)"""
    for m in re.findall(r"""(?:^|[;\s])import\s[^'"]*?from\s*['"]([^'"]+)['"]|(?:^|[;\s])import\s*['"]([^'"]+)['"]""", open(f'{LS}/{name}').read(), re.M):
        dep = os.path.basename(m[0] or m[1])
        if (m[0] or m[1]).startswith(('./', '/assets/')) and os.path.exists(f'{LS}/{dep}') and dep not in seen:
            seen.add(dep); deps(dep, seen)
    return seen
def reach(name, seen):
    """every script of ours a script can ask for, now or later (a plain import, or import('./x.js') when someone opens something)"""
    for dep in re.findall(r"""['"`](?:\./|/assets/)([a-z0-9-]+\.js)['"`]""", open(f'{LS}/{name}').read()):
        if dep not in seen and dep not in OTHERS and os.path.exists(f'{LS}/{dep}'): seen.add(dep); reach(dep, seen)
    return seen
# a page that starts empty says so while its files come ([data-boot]). If one is lost it loads itself again once, and after that it says what happened, with a button
GUARD = """<script>(() => {
const d = document, box = () => d.querySelector('[data-boot]'), cap = (p, ms) => Promise.race([p, new Promise(r => setTimeout(r, ms))]).catch(() => { }); let done = 0;
// Safari keeps a failed early request and hands the failure back after a reload: ask for each file afresh first, then load the page again
const again = () => cap(self.caches ? caches.keys().then(k => Promise.all(k.map(x => caches.delete(x)))) : 0, 1500).then(() => cap(Promise.all([...d.querySelectorAll('link[rel=modulepreload],script[src^="/assets/"]')].map(l => fetch(l.href || l.src, { cache: 'reload' }).catch(() => 0))), 5000)).then(() => location.reload());
const say = () => { const e = box(); if (!e) return; e.classList.add('slow'); const p = e.querySelector('p'); p.innerHTML = (navigator.onLine === false ? 'You’re offline.' : 'This is taking longer than it should.') + ' <button type="button" class="btn">Try again</button>'; const b = p.lastChild; b.onclick = () => { b.disabled = true; b.textContent = 'Loading…'; again() } };
const lost = () => { if (done) return; done = 1; let t = 0; try { t = +sessionStorage.mtlboot || 0; sessionStorage.mtlboot = Date.now() } catch { t = Date.now() } if (Date.now() - t < 6e4 || navigator.onLine === false) return say(); again() };
addEventListener('error', e => { const s = e.target, ours = s && s.tagName === 'SCRIPT' && s.src.startsWith(location.origin + '/assets/'); if (box() ? ours || s === window : ours && performance.now() < 15e3 && !/INPUT|TEXTAREA|SELECT/.test((d.activeElement || {}).tagName)) setTimeout(() => { if (ours || box()) lost() }, 400) }, true);
addEventListener('unhandledrejection', () => setTimeout(say, 2500)); setTimeout(say, 9000) })()</script>\n"""
for page in [a for a in sys.argv[1:] if not a.endswith('/vr.html')]:   # (the VR page keeps its own preloads: the signs in the venue are painted with those fonts)
    p = page if page.startswith('/') else f'{SITE}/{page}'; s = open(p).read(); s0 = s
    s = re.sub(r"<link rel=['\"]preconnect['\"] href=['\"]https://fonts\.(googleapis|gstatic)\.com['\"]( crossorigin)?>\n?", '', s)
    s = re.sub(r"<link rel=['\"]stylesheet['\"] href=['\"]https://fonts\.googleapis\.com/[^'\"]*['\"]>\n?", '', s)
    s = re.sub(r"<link rel='preload' href='/assets/fonts/[^']*' as='font'[^>]*>\n?", '', s)
    s = re.sub(r"<link rel='modulepreload' href='[^']*'>\n?", '', s); s = re.sub(r"<script type='importmap'>.*?</script>\n(?:<script>\(\(\) => \{\s*const d = document, box = .*?</script>\n)?", '', s, flags=re.S)
    s = re.sub(r"(<link rel=['\"]stylesheet['\"] href=['\"])/assets/app\.css(\?v=[0-9a-f]+)?(['\"]>)", lambda m: FONTS + m.group(1) + '/assets/app.css?v=' + ver('app.css') + m.group(3), s, count=1)
    # the second stylesheet some pages have (show.css, desk.css: see tools/live/css/mk.py)
    s = re.sub(r"(<link rel=['\"]stylesheet['\"] href=['\"])/assets/((?!app\.)[a-z0-9-]+\.css)(\?v=[0-9a-f]+)?(['\"]>)", lambda m: f"{m.group(1)}/assets/{m.group(2)}?v={ver(m.group(2))}{m.group(4)}" if os.path.exists(f'{LS}/{m.group(2)}') else m.group(0), s)
    entries = []
    def pin(m):
        name = m.group(2)
        if name in OTHERS or not os.path.exists(f'{LS}/{name}'): return m.group(0)
        entries.append(name); return f"{m.group(1)}/assets/{name}?v={ver(name)}{m.group(4)}"
    s = re.sub(r"(<script type=['\"]module(?:-later)?['\"] src=['\"])/assets/([a-z0-9-]+\.js)(\?v=[0-9a-f]+)?(['\"])", pin, s)
    pre = set()
    for e in entries: deps(e, pre)
    pre -= set(entries)
    if pre:
        links = ''.join(f"<link rel='modulepreload' href='/assets/{d}{'' if d in OTHERS else '?v=' + ver(d)}'>\n" for d in sorted(pre))
        s = re.sub(r"(<link rel=['\"]stylesheet['\"] href=['\"]/assets/app\.css[^>]*>\n(?:<link rel=['\"]stylesheet['\"] href=['\"]/assets/[a-z0-9-]+\.css[^>]*>\n)?)", lambda m: m.group(1) + links, s, count=1)
    # every script goes by its own version, the imported ones too (an import map): kept on the phone, never a mix of old and new, nothing to ask for twice
    allofit = set(entries)
    for e in entries: reach(e, allofit)
    if allofit:
        head = "<script type='importmap'>" + json.dumps({'imports': {f'/assets/{d}': f'/assets/{d}?v={ver(d)}' for d in sorted(allofit)}}, separators=(',', ':')) + '</script>\n' + GUARD
        i = min(x for x in (s.find(FONTS), s.find("<link rel='stylesheet'"), s.find('<link rel="stylesheet"')) if x >= 0); s = s[:i] + head + s[i:]
    s = re.sub(r"(l\.href = '/assets/)([a-z0-9-]+\.js)(?:\?v=[0-9a-f]+)?'", lambda m: f"{m.group(1)}{m.group(2)}?v={ver(m.group(2))}'", s)
    # the same stamp as the stylesheet: a page and a stylesheet that don't match are caught by fresh.js
    b = re.search(r'--build: "(\w+)"', open(f'{LS}/app.css').read())
    if b: s = re.sub(r'<html\b([^>]*)>', lambda m: '<html' + re.sub(r" data-b='\w*'", '', m.group(1)) + f" data-b='{b.group(1)}'>", s, count=1)
    if s != s0: open(p, 'w').write(s)
    print(f'{page}: {len(entries)} scripts pinned, {len(pre)} preloaded', '' if s != s0 else '(unchanged)')
