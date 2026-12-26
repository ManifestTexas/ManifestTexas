# mk_offline.py   writes livesite/offline.html: one file with everything inside it (type, ring, logo), because there's no connection to fetch anything with.
# Run it again if the ring (css/orn.py), the logo or the fonts change:  PYTHONPATH=/home/claude/manifesttexas/tools/live/shim python3 mk_offline.py
import base64, os, re, subprocess, sys
import cv2
sys.path.insert(0, '/home/claude/manifesttexas/tools/live/css'); import orn
L = '/home/claude/manifesttexas/livesite'; P = '/home/claude/manifesttexas/tools/live/parts'; b64 = lambda b: base64.b64encode(b).decode()
env = {**os.environ, 'PYTHONPATH': '/home/claude/manifesttexas/tools/live/shim'}
def cut(font, chars, out, *more):
    src = f'{L}/fonts/{font}.woff2'
    if more: subprocess.run(['fonttools', 'varLib.instancer', src, *more, '-o', f'{P}/{font}.ttf', '-q'], check=True, env=env); src = f'{P}/{font}.ttf'
    subprocess.run(['pyftsubset', src, f'--text={chars}', '--flavor=woff2', '--layout-features=kern', '--no-hinting', f'--output-file={P}/{out}.woff2'], check=True, env=env)
    return b64(open(f'{P}/{out}.woff2', 'rb').read())
TEMPLATE = open('/home/claude/manifesttexas/tools/live/offline.tpl.html').read()
words = re.sub(r'<style>.*?</style>|<[^>]+>', '', TEMPLATE, flags=re.S)
serif = cut('manifest-display', "No signal You’re back", 'off-serif')
body = cut('manifest-sans', ''.join(sorted(set(c for c in words if c >= ' ' and c not in '{}[]=;|&<>$_`"\\/*'))) , 'off-body', 'wght=500:700')
im = cv2.imread(f'{L}/manifest-gold.png', cv2.IMREAD_UNCHANGED); im = cv2.resize(im, (round(420 * 54 / 183), 54), interpolation=cv2.INTER_AREA)
logo = b64(cv2.imencode('.webp', im, [cv2.IMWRITE_WEBP_QUALITY, 88])[1].tobytes())
ic = cv2.imread(f'{L}/apple-touch-icon.png'); icon = b64(cv2.imencode('.png', cv2.resize(ic, (48, 48), interpolation=cv2.INTER_AREA))[1].tobytes())
s = TEMPLATE.replace('%%ICON%%', icon).replace('%%SERIF%%', serif).replace('%%BODY%%', body).replace('%%LOGO%%', logo).replace('%%RING%%', orn.out['--ring']); assert '%%' not in s
open(f'{L}/offline.html', 'w').write(s); print('serif', len(serif), 'body', len(body), 'logo', len(logo), 'page', len(s))
