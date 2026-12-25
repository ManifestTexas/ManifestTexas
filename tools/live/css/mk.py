# Builds the site's stylesheets from the numbered parts in this folder:
#   app.css   every page                                         00 10 20 31 32 33 36 99
#   show.css  a show's page, clips, the embed, the pass, the venue screen   30
#   desk.css  the control room, the Studio, venue, sponsor and backstage    35 37
# and links the second sheet from the pages that need it. mk.py [livesite folder]
import glob, re, sys, os; H = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, H); import orn
OUT = sys.argv[1] if len(sys.argv) > 1 else '/home/claude/manifesttexas/livesite'
ONLY = {'30': 'show', '35': 'desk', '37': 'desk'}; PAGES = {'show': ['watch', 'clip', 'embed', 'pass', 'screen'], 'desk': ['admin', 'studio', 'venue', 'sponsor', 'backstage']}
S = {'app': '', 'show': '', 'desk': ''}
for f in sorted(glob.glob(H + '/[0-9][0-9]-*.css')):
    s = open(f).read().rstrip() + '\n'
    if s.count('{') != s.count('}'): sys.exit(f'unbalanced braces in {f}')
    S[ONLY.get(os.path.basename(f)[:2], 'app')] += s
S['app'] = S['app'].replace('%%ORN%%', '\n'.join(f'  {k}: {v};' for k, v in orn.out.items()))
def slim(s, keep):   # comments stay in this folder; the first one in app.css (the fonts' license) goes along
    k = s.index('*/') + 2 if keep else 0; return s[:k] + re.sub(r'\n\s*\n+', '\n', re.sub(r'/\*.*?\*/', '', s[k:], flags=re.S))
for n, s in S.items():
    s = slim(s, n == 'app')
    if n == 'app': import hashlib; s += ':root { --build: "' + hashlib.sha1(s.encode()).hexdigest()[:8] + '"; }\n'   # the pages carry the same stamp (lite_html.py): fresh.js
    open(f'{OUT}/{n}.css', 'w').write(s); print(n + '.css', len(s), 'bytes')
for n, P in PAGES.items():
    for p in P:
        f = f'{OUT}/pages/{p}.html'
        if not os.path.exists(f): print('no page', p); continue
        t = open(f).read()
        if f'/assets/{n}.css' not in t:
            t2 = re.sub(r"(<link rel=['\"]stylesheet['\"] href=['\"]/assets/app\.css[^>]*>\n?)", lambda m: m.group(1).rstrip('\n') + f"\n<link rel='stylesheet' href='/assets/{n}.css'>\n", t, count=1)
            if t2 == t: print('no app.css link in', p); continue
            open(f, 'w').write(t2)
