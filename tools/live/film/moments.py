# Moments at a show: people from the avatar maker, close to the camera, lit by the stage, a real room out of focus behind them.   python3 moments.py plan.json OUT [name ...]
# plan: { name: { w, h, cam: [ex,ey,ez, lx,ly,lz, fov], p: [{ f: face, st: style, x: {overrides}, pose, at: [x, z], turn, gaze }], light: {key,fill,rim,sky,gnd,keyD}, bg: file, bz: [zoom, cx, cy], blur, ... } }
import asyncio, base64, io, json, sys, os, time, numpy as np, cv2
from playwright.async_api import async_playwright
B = 'http://127.0.0.1:8821'; T = '/home/claude/soc/m'
POSES = """[{ n: 'selfie', a: { u: [0.50, -0.62, 0.60], f: [0.40, 0.02, 0.92], h: 0, p: [0, -0.5, -0.8] }, b: { u: [0.24, -0.96, 0.1], f: [0.2, -0.93, 0.3], h: 0, p: [-0.95, 0, 0.1] }, hip: [0, -0.1, 0.05], sp: [-0.03, 0.10, -0.06], hd: [0.03, -0.12, 0.13] },
 { n: 'lean', a: { u: [0.25, -0.95, 0.1], f: [0.15, -0.95, 0.25], h: 0, p: [-0.95, 0, 0.1] }, b: { u: [0.25, -0.95, 0.1], f: [0.15, -0.95, 0.25], h: 0, p: [-0.95, 0, 0.1] }, hip: [0, 0, 0.05], sp: [-0.02, 0, -0.10], hd: [0.02, 0.05, -0.17] },
 { n: 'laugh', a: { u: [0.93, -0.16, -0.32], f: [0.95, -0.12, 0.08], h: 0, p: [0, -0.8, 0.5] }, b: { u: [0.34, -0.9, 0.2], f: [-0.35, 0.5, 0.75], h: 0, p: [0, 0, -1] }, hip: [0, 0.05, -0.05], sp: [-0.08, 0, 0.08], hd: [-0.14, 0.05, 0.12] },
 { n: 'cheer', a: { u: [0.50, 0.84, 0.05], f: [0.10, 0.98, -0.05], h: 1, p: [-0.15, 0, 1] }, b: { u: [0.30, -0.9, 0.2], f: [0.2, -0.8, 0.5], h: 0, p: [-0.95, 0, 0.1] }, hip: [0, 0.05, 0.05], sp: [-0.08, 0.05, -0.08], hd: [-0.10, 0.05, 0.08] },
 { n: 'cheerL', b: { u: [0.50, 0.84, 0.05], f: [0.10, 0.98, -0.05], h: 1, p: [-0.15, 0, 1] }, a: { u: [0.30, -0.9, 0.2], f: [0.2, -0.8, 0.5], h: 0, p: [-0.95, 0, 0.1] }, hip: [0, -0.05, -0.05], sp: [-0.08, -0.05, 0.08], hd: [-0.10, -0.05, -0.08] },
 { n: 'both', a: { u: [0.52, 0.82, 0.10], f: [0.05, 0.98, 0.1], h: 1, p: [-0.15, 0, 1] }, b: { u: [0.60, 0.76, 0.10], f: [0.18, 0.96, 0.12], h: 3, p: [-0.15, 0, 1] }, hip: [0, 0, 0.04], sp: [-0.05, 0, -0.05], hd: [0.05, 0.04, 0.12] }]"""
JS = """async s => { const m = await import('/assets/vr-booth.js'), A = await import('/assets/vr-avatar.js'), ST = await import('/assets/vr-styles.js'), X = m._X; if (!window.__np) { window.__np = A.POSES.length; A.POSES.push(...%s) } const nP = n => typeof n === 'number' ? n : A.POSES.findIndex(p => p.n === n);
  const S = window.__S || (window.__S = A.studio(document.createElement('canvas'))); const ppl = [], dir = (a, b) => { const l = Math.hypot(a, b) || 1; return [a / l, b / l] };
  for (const [i, q] of s.p.entries()) { const L0 = X.faceLook(q.f), st = ST.STYLE[q.st], L = Object.assign(st ? ST.dressIn(L0, st, q.v == null ? X.firstOf(L0) : q.v) : { ...L0 }, q.x || {}); if (q.keep) for (const k of q.keep) L[k] = L0[k]; const p = { look: L, seed: i * 1.7 + .4, pose: nP(q.pose || 0), x: q.at[0], z: q.at[1], tx: q.at[0], tz: q.at[1], y: 0, ty: 0, ry: q.turn || 0, turn: q.turn || 0, gaze: q.gaze || 0, k: X.heightK(L) }; S.people = [p]; await S.dress(p, 1); for (let k = 0; k < 160 && !p.parts; k++) await new Promise(r => setTimeout(r, 250)); if (!p.parts) throw new Error('not dressed'); ppl.push(p) }
  S.people = ppl; const [ex, ey, ez, lx, ly, lz, fov] = s.cam, K = A.LOOKS.studio; S.light = { ...K, ...s.light }; S.floor = null; S.riser = null; S.back = null; S.cam = { e: [ex, ey, ez], l: [lx, ly, lz], fov }; if (s.probe) return { K, cam: Object.keys(S), blink: String(S.shoot).slice(0, 300) };
  const out = []; for (const v of [0, 1]) { S.sweep = v ? [6, 6, 6] : [0, 0, 0]; const c = S.shoot(1.3, s.w, s.h); out.push(c.toDataURL('image/png').split(',')[1]) } return out }""" % POSES
async def shoot(P, names):
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']); g = await b.new_page(); g.on('pageerror', lambda e: print('ERR', str(e)[:200]))
        async def patch(r):
            x = await r.fetch(); t = await x.text(); await r.fulfill(response=x, body=t + "\nexport const _X = { heightK, firstOf, faceLook: k => { const o = B.L, q = B.shaped; B.L = someone(7); B.shaped = false; wearFace(FACES[k]); const r = { ...B.L }; B.L = o; B.shaped = q; return r } };\n")
        async def light(r):   # the two lights from behind can have different colors
            x = await r.fetch(); t = await x.text(); await r.fulfill(response=x, body=t.replace('RIM2 = uRimC;', 'RIM2 = uFillC * 3.4;'))
        await g.route('**/assets/vr-booth.js*', patch); await g.route('**/assets/vr-avatar.js*', light); await g.goto(B + '/vr?stage=club&vrtest&vrstill&vrq=low&vrold'); await asyncio.sleep(2)
        for n in names:
            t = time.time(); r = await g.evaluate(JS, P[n])
            if isinstance(r, dict): print(r); continue
            for k, d in zip('bw', r): open(f'{T}/{n}_{k}.png', 'wb').write(base64.b64decode(d))
            print(n, round(time.time() - t, 1), 's', flush=True)
        await b.close()
def disc(r): d = np.zeros((2 * r + 1, 2 * r + 1), np.float32); cv2.circle(d, (r, r), r, 1, -1, cv2.LINE_AA); return d / d.sum()
def finish(s, n):
    bk, wh = [cv2.imread(f'{T}/{n}_{k}.png').astype(np.float32) / 255 for k in 'bw']; a = np.clip(1 - (wh - bk).max(2) / max(.02, float(np.percentile((wh - bk).max(2), 99.5))), 0, 1); a = np.clip((a - .02) / .96, 0, 1)[..., None]; F = np.clip(bk / np.maximum(a, .05), 0, 1); H, W = a.shape[:2]
    z, cx, cy = s.get('bz', [1, .5, .5]); im = cv2.imread(s['bg']).astype(np.float32) / 255; k = max(W / im.shape[1], H / im.shape[0]) * z; w, h = W / k, H / k; x0 = np.clip(cx * im.shape[1] - w / 2, 0, im.shape[1] - w); y0 = np.clip(cy * im.shape[0] - h / 2, 0, im.shape[0] - h); g = cv2.resize(im[int(y0):int(y0 + h), int(x0):int(x0 + w)], (W, H), interpolation=cv2.INTER_CUBIC)
    if s.get('flip'): g = g[:, ::-1]
    lin = np.clip(g, 0, 1) ** 2.2; lin = lin * (1 + 2.6 * np.clip(lin.max(2, keepdims=True) - .55, 0, 1)); r = int(s.get('blur', 16) * W / 1080); G = cv2.filter2D(lin, -1, disc(r), borderType=cv2.BORDER_REFLECT) if r > 1 else lin; G = G * s.get('dim', .9)
    f = F ** 2.2 * s.get('gain', 1.); tint = np.array(s.get('tint', [1, 1, 1])[::-1], np.float32); f = f * tint
    soft = cv2.GaussianBlur(a, (0, 0), 1.0 * W / 1080)[..., None] if a.ndim == 3 else a; a2 = np.minimum(a, soft * .5 + a * .5); wrap = cv2.GaussianBlur(G * (1 - a2), (0, 0), 26 * W / 1080); edge = np.clip(1 - cv2.GaussianBlur(a, (0, 0), 14 * W / 1080)[..., None], 0, 1); f = f + wrap * edge * s.get('wrap', 1.5)
    o = f * a2 + G * (1 - a2); haze = cv2.GaussianBlur(np.clip(o - .55, 0, 4), (0, 0), 34 * W / 1080); o = o + haze * .5; rng = np.random.default_rng(len(n) + ord(n[0]))
    for _ in range(s.get('confetti', 0)):   # paper in the air, some of it close to the lens
        d = rng.random() ** 2.2; q = int((5 + 34 * d) * W / 1080); L = np.zeros((q * 6, q * 6), np.float32); c = (q * 3, q * 3); cv2.fillPoly(L, [np.int32(cv2.boxPoints((c, (q * 1.1, q * (.5 + rng.random())), rng.random() * 180)))], 1, cv2.LINE_AA); L = cv2.GaussianBlur(L, (0, 0), .8 + q * .32 * d + 1.2) * (.85 - .35 * d); col = np.array([(1., .78, .42), (1., .95, .85), (.98, .62, .22)][rng.integers(3)][::-1], np.float32) * (1.1 - .3 * d); x, y = int(rng.random() * W), int(rng.random() * H * .92); y1, x1 = min(H, y + L.shape[0]), min(W, x + L.shape[1]); m = L[:y1 - y, :x1 - x, None]
        if s.get('keepface') and np.hypot((x + q * 3) / W - s['keepface'][0], (y + q * 3) / H - s['keepface'][1]) < s['keepface'][2]: continue
        o[y:y1, x:x1] = o[y:y1, x:x1] * (1 - m) + col * m
    o = o * s.get('ex', 1.); o = o / (1 + np.maximum(o - .75, 0) * .55); o = np.clip(o, 0, 1) ** (1 / 2.2); yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); v = 1 - .30 * np.clip(((xx / W - .5) ** 2 * 1.5 + (yy / H - .5) ** 2 * 1.4) * 2 - .12, 0, 1); o = o * v[..., None]; o = np.clip(o + (o - .5) * .06, 0, 1); gr = cv2.GaussianBlur(rng.normal(0, 1, (H, W)).astype(np.float32), (0, 0), .8) * .012; return np.clip((o + gr[..., None]) * 255 + .5, 0, 255).astype(np.uint8)
if __name__ == '__main__':
    P = json.load(open(sys.argv[1])); OUT = sys.argv[2]; names = sys.argv[3:] or list(P); os.makedirs(OUT, exist_ok=True)
    if 'only2d' in names: names = [n for n in names if n != 'only2d']
    else: asyncio.run(shoot(P, names))
    for n in names:
        if not P[n].get('probe'): cv2.imwrite(f'{OUT}/{n}.jpg', finish(P[n], n), [1, 95])
