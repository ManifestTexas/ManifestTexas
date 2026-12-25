"""Stamps the shared top bar, dock and footer into the three pages that live in the repo's root and show on the live site as /artists, /creators and /guide.
usage: python3 stamp3.py [REPO]        (default /home/claude/manifesttexas). Same marks and same functions as shell.py, so run it whenever shell.py is run."""
import os, sys
S = {'__name__': 'shell'}; exec(open('/home/claude/manifesttexas/tools/live/shell.py').read(), S)
R = sys.argv[1] if len(sys.argv) > 1 else '/home/claude/manifesttexas'
for f in ('artists.html', 'creators.html', 'live-guide.html'):
    p = os.path.join(R, f); s = s0 = open(p).read(); o = S['opts'](s)
    if not o: print(f, 'has no shell mark yet, left alone'); continue
    s = S['stamp'](s, 'top', S['top'](o)); s = S['stamp'](s, 'foot', S['foot'](o))
    s = S['stamp'](s, 'dock', (S['dock'](o) if o.get('dock') else '') + "\n<script type='module' src='/assets/shell.js'></script>")
    if s != s0: open(p, 'w').write(s)
    print(f, o, '' if s != s0 else '(same)')
