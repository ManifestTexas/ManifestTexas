"""Prints the CSS variables for the gold ornaments: the Greek-key band tile, the Greek-key ring (the flyer's medallion), small control icons,
and the control room menu's icons (cut from livesite/icons.js, so the menu and the pages share one set)."""
import math, re
def uri(svg):
    s = re.sub(r'\s+', ' ', svg.strip()).replace('"', "'")
    for a, b in (('%', '%25'), ('#', '%23'), ('<', '%3C'), ('>', '%3E')): s = s.replace(a, b)
    return f'url("data:image/svg+xml,{s}")'
n = lambda v: f'{v:.2f}'.rstrip('0').rstrip('.')
# the band: one repeat of the key, 4 cells wide and 3 tall, 3px cells
key = lambda c: f'<svg xmlns="http://www.w3.org/2000/svg" width="12" height="10" fill="none" stroke="{c}"><path d="M.5 10V.5h9v6h-3v-3h-3v6h9"/></svg>'
# the ring: 36 repeats round, as in the flyer (radii 204/179 with rules at 217, 211 and 172, brought to a 200 box)
K = 97.5 / 217; R0, R3 = 204 * K, 179 * K; rad = lambda v: R0 - v * (R0 - R3) / 3
def pt(u, v):
    a = math.radians(u * 2.5); r = rad(v); return n(100 + r * math.sin(a)), n(100 - r * math.cos(a))
seq = [(0, 3), (0, 0), (3, 0), (3, 2), (2, 2), (2, 1), (1, 1), (1, 3), (4, 3)]
d = 'M%s %s' % pt(*seq[0])
for (u0, v0), (u1, v1) in zip(seq, seq[1:]):
    x, y = pt(u1, v1)
    d += f'L{x} {y}' if u0 == u1 else f'A{n(rad(v1))} {n(rad(v1))} 0 0 {1 if u1 > u0 else 0} {x} {y}'
rot = lambda i, a: f'<use href="#{i}" transform="rotate({a} 100 100)"/>'
ring = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" fill="none" stroke="#000" stroke-width="1.05"><defs><g id="a"><path d="{d}"/></g>
<g id="b"><use href="#a"/>{rot("a", 10)}{rot("a", 20)}</g><g id="c"><use href="#b"/>{rot("b", 30)}{rot("b", 60)}{rot("b", 90)}</g></defs>
<use href="#c"/>{rot("c", 120)}{rot("c", 240)}<circle cx="100" cy="100" r="97.5" stroke-width=".7"/><circle cx="100" cy="100" r="{n(211 * K)}" stroke-width=".9"/><circle cx="100" cy="100" r="{n(172 * K)}" stroke-width=".9"/></svg>'''
icons = dict(re.findall(r"^  (\w+): '(.*)',$", open('/home/claude/manifesttexas/livesite/icons.js').read(), re.M))
def icon(name, c='#000', w='1.5'): return uri(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="{c}" stroke-width="{w}" stroke-linecap="round" stroke-linejoin="round">{icons[name]}</svg>')
out = {'--key': uri(key('#d9b978')), '--ring': uri(ring),
  '--tick': uri('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="none" stroke="#171106" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m3.5 8.5 3 3 6-7"/></svg>'),
  '--drop': uri('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 12 8" fill="none" stroke="#d9b978" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="m1.5 1.5 4.5 4.5 4.500-4.500"/></svg>').replace('4.500-4.500', '4.5-4.5')}
out['--close'] = icon('close')
if __name__ == '__main__':
    for k, v in out.items(): print(f'  {k}: {v};')
