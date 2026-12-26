from vr import *
import cv2, numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
D = '/home/claude/manifesttexas/tools/live/films'
asyncio.run(film('card', 'cyber', 2, [(0, 0, 2.7, 3.5, 0, 6.6, -20, 1.0), (2, 0, 2.7, 3.5, 0, 6.6, -20, 1.0)], size=(1200, 630), pre=6, hype=1., only=[50], each='V.fz.drop = true'))
from cut import grade
f = grade(cv2.imread(f'{D}/shot/vr_card/f0050.jpg')); yy = np.linspace(0, 1, 630)[:, None, None]; xx = np.abs(np.linspace(-1, 1, 1200))[None, :, None]
f = (f * (.30 + .45 * xx ** 1.5)).clip(0, 255).astype(np.uint8); im = Image.fromarray(f[:, :, ::-1])
L = Image.open(f'{D}/f/logo.png').convert('RGBA'); L = L.resize((430, round(L.height * 430 / L.width)), Image.LANCZOS); sh = Image.new('L', (1200, 630), 0); sh.paste(L.split()[3], (385, 105)); im.paste((0, 0, 0), (0, 0), sh.filter(ImageFilter.GaussianBlur(16))); im.paste(L, (385, 105), L)
F = lambda s: ImageFont.truetype(f'{D}/f/manifest-sans.ttf', s); d = ImageDraw.Draw(im)
def mid(y, t, s, c): w = d.textlength(t, font=F(s)); d.text(((1200 - w) / 2, y), t, font=F(s), fill=c)
mid(345, 'Host your own shows', 74, (255, 252, 244)); mid(455, 'Free to start. Keep 80 to 90% of your tickets.', 34, (232, 208, 156))
im.save('/home/claude/manifesttexas/assets/img/share/start-v1.jpg', quality=86, optimize=True); im.save(f'{D}/tmp/z.jpg')
