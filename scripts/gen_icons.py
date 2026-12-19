"""Gera icones/splash do PULSO (linha de pulso azul sobre ardosia). Precisa de Pillow."""
import os
from PIL import Image, ImageDraw
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BG = (15, 18, 23); BLUE = (37, 99, 235); CYAN = (56, 189, 248)
SS = 4
PTS = [(0.06,0.55),(0.30,0.55),(0.38,0.38),(0.48,0.80),(0.58,0.18),(0.68,0.62),(0.74,0.55),(0.94,0.55)]

def mark(w):
    h = w; S = w * SS
    img = Image.new('RGBA', (S, S), (0, 0, 0, 0)); d = ImageDraw.Draw(img)
    pts = [(x * S, y * S) for x, y in PTS]
    lw = int(S * 0.085)
    for a, b in zip(pts, pts[1:]):
        t = (a[0] / S + b[0] / S) / 2
        c = tuple(int(BLUE[k] * (1 - t) + CYAN[k] * t) for k in range(3))
        d.line([a, b], fill=c + (255,), width=lw)
    for p in pts:
        t = p[0] / S
        c = tuple(int(BLUE[k] * (1 - t) + CYAN[k] * t) for k in range(3))
        d.ellipse([p[0] - lw / 2, p[1] - lw / 2, p[0] + lw / 2, p[1] + lw / 2], fill=c + (255,))
    return img.resize((w, h), Image.LANCZOS)

def on_bg(size, frac):
    base = Image.new('RGBA', (size, size), BG + (255,)); m = mark(int(size * frac))
    base.alpha_composite(m, ((size - m.width) // 2, (size - m.height) // 2)); return base

def save(img, path):
    os.makedirs(os.path.dirname(path), exist_ok=True); img.save(path)

for s, p in ((192, 'www/icon-192.png'), (512, 'www/icon-512.png')):
    save(on_bg(s, 0.7).convert('RGB'), os.path.join(ROOT, p))
mark(256).save(os.path.join(ROOT, 'www/logo-mark.png'))
res = os.path.join(ROOT, 'android-res')
for d, s in {'mdpi': 48, 'hdpi': 72, 'xhdpi': 96, 'xxhdpi': 144, 'xxxhdpi': 192}.items():
    big = on_bg(s * 4, 0.66)
    m = Image.new('L', (s * 4, s * 4), 0); ImageDraw.Draw(m).rounded_rectangle([0, 0, s*4-1, s*4-1], radius=int(s*4*0.22), fill=255)
    r = Image.new('RGBA', (s*4, s*4), (0,0,0,0)); r.paste(big, (0,0), m); save(r.resize((s, s), Image.LANCZOS), f'{res}/mipmap-{d}/ic_launcher.png')
    mc = Image.new('L', (s*4, s*4), 0); ImageDraw.Draw(mc).ellipse([0,0,s*4-1,s*4-1], fill=255)
    c = Image.new('RGBA', (s*4, s*4), (0,0,0,0)); c.paste(big, (0,0), mc); save(c.resize((s, s), Image.LANCZOS), f'{res}/mipmap-{d}/ic_launcher_round.png')
    f = int(s * 108 / 48); fg = Image.new('RGBA', (f, f), (0,0,0,0)); mk = mark(int(f * 0.56)); fg.alpha_composite(mk, ((f-mk.width)//2, (f-mk.height)//2)); save(fg, f'{res}/mipmap-{d}/ic_launcher_foreground.png')
os.makedirs(f'{res}/values', exist_ok=True)
open(f'{res}/values/ic_launcher_background.xml', 'w').write('<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#0F1217</color>\n</resources>\n')
splash = {'drawable': (480, 320), 'drawable-land-mdpi': (480, 320), 'drawable-land-hdpi': (800, 480), 'drawable-land-xhdpi': (1280, 720), 'drawable-land-xxhdpi': (1600, 960), 'drawable-land-xxxhdpi': (1920, 1280), 'drawable-port-mdpi': (320, 480), 'drawable-port-hdpi': (480, 800), 'drawable-port-xhdpi': (720, 1280), 'drawable-port-xxhdpi': (960, 1600), 'drawable-port-xxxhdpi': (1280, 1920)}
for d, (w, h) in splash.items():
    mk = mark(int(min(w, h) * 0.4)); b = Image.new('RGBA', (w, h), BG + (255,)); b.alpha_composite(mk, ((w-mk.width)//2, (h-mk.height)//2)); save(b, f'{res}/{d}/splash.png')
print('ok')
