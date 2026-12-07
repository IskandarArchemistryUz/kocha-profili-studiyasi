#!/usr/bin/env python3
"""Bosh sahifa hero: «nuqtalar bilan chizilgan daha» maydoni.
Daha geometriyasi izometriyada chiziladi → G/3 px to'rda nuqta qiymatlari (v) + atrofdagi zichlashuv (hl).
Chiqish: assets/bosh/daha.json  {sp, cols, rows, w, h, rx, v, hl}  (rx — o'ngdagi zaxira, px: sahifa w − rx ni ustun chetiga qo'yadi)  — v va hl base62 (0..60 → '0'..'9A'..'Za'..'y').
Ishga tushirish:  python3 tools/bosh-daha/daha.py [--grid 18] [--out assets/bosh/daha.json] [--png assets/bosh/daha@2x.png]
Talab: Pillow, numpy, scipy.
"""
import argparse, json, math
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ndi

ALPH = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz'
W0, H = 1180, 820                # ko'rinadigan maydon (CSS px, 1440 kenglikda); 1440 li ustunning o'ng chetiga yopishadi
RX = 240                          # 07.12: o'ngga zaxira — keng ekranda ustundan o'ngda chizma va halo silliq so'nadi (to'g'ri chiziq bilan kesilmaydi)
W = W0 + RX
C30, S30 = 0.8660, 0.5

def drawing(S=3.2, OX=619, OY=193, LW=2):
    # S — masshtab (06.12: 3,8 → 3,2, egasi «sal kichikroq»); OX, OY daha markazini (65, 47, z≈10) joyida ushlaydi
    """Perimetral daha: 8 seksiya (5–12 qavat, 1 qavat = 3 birlik), hovli, maydoncha, 6 daraxt, 2 ko'cha, aylanma."""
    iso = lambda x, y, z=0: (OX + (x - y) * C30 * S, OY + (x + y) * S30 * S - z * S)
    img = Image.new('L', (W, H), 255); dr = ImageDraw.Draw(img)
    GROUND, ROAD, CY, ROOF, FY, FX, LINE = 255, 200, 242, 246, 228, 176, 0
    def quad(pts, fill, outline=None, w=LW):
        dr.polygon([iso(*p) for p in pts], fill=fill, outline=outline, width=w if outline is not None else 1)
    def ring(cx, cy, r, fill, outline=None, n=60):
        pts = [iso(cx + r * np.cos(t), cy + r * np.sin(t)) for t in np.linspace(0, 6.283, n)]
        if outline is None: dr.polygon(pts, fill=fill)
        else: dr.polygon(pts, fill=fill, outline=outline, width=LW)
    quad([(-70, -28), (210, -28), (210, -8), (-70, -8)], ROAD)          # shimoliy ko'cha
    quad([(138, -70), (158, -70), (158, 180), (138, 180)], ROAD)        # sharqiy ko'cha
    ring(148, -18, 24, ROAD); ring(148, -18, 11, CY, LINE)              # aylanma
    quad([(-4, -4), (134, -4), (134, 99), (-4, 99)], GROUND, LINE)      # daha chegarasi
    quad([(16, 16), (114, 16), (114, 79), (16, 79)], CY)                # hovli
    quad([(50, 36), (80, 36), (80, 58), (50, 58)], 248, LINE); quad([(56, 40), (74, 40), (74, 54), (56, 54)], 252, LINE)
    secs = [(0, 0, 45, 16, 7), (45, 0, 65, 16, 12), (65, 0, 130, 16, 7), (114, 16, 130, 95, 9),
            (0, 79, 60, 95, 6), (72, 79, 130, 95, 5), (0, 16, 16, 40, 8), (0, 50, 16, 79, 8)]
    for x0, y0, x1, y1, fl in sorted(secs, key=lambda s: s[2] + s[3]):   # orqadagidan oldingiga
        z = fl * 3
        quad([(x0, y1, 0), (x1, y1, 0), (x1, y1, z), (x0, y1, z)], FY, LINE)   # quyoshli fasad
        quad([(x1, y0, 0), (x1, y1, 0), (x1, y1, z), (x1, y0, z)], FX, LINE)   # soyali fasad
        quad([(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)], ROOF, LINE) # tom
    for tx, ty in [(30, 30), (40, 66), (96, 30), (100, 66), (84, 48), (28, 48)]:
        ring(tx, ty, 3.5, 230, LINE, n=24)
    return img

def field(img, sp, edge=0.55, face=0.55, feather=60, feather_r=RX - 20):
    a = np.asarray(img).astype(float) / 255
    line = (a < 0.08).astype(float)
    dark = np.clip((1 - a - 0.03) / 0.45, 0, 1); dark[line > 0] = 0
    cols, rows = W // sp, H // sp
    cm = lambda m: m[:rows * sp, :cols * sp].reshape(rows, sp, cols, sp).mean((1, 3))
    v = np.maximum(np.clip(cm(line) * sp / 2.0, 0, 1) * edge, cm(dark) * face)
    xs = (np.arange(cols) * sp + sp / 2)[None, :]; ys = (np.arange(rows) * sp + sp / 2)[:, None]
    fr = np.clip((W - xs) / feather_r, 0, 1); fr = fr * fr * (3 - 2 * fr)   # o'ng chekka — keng, silliq
    f = np.clip(np.minimum(np.minimum(xs / feather, ys / feather), np.minimum((H - ys) / feather, fr)), 0, 1)
    return v * f, f

def halo(v, f, sp, reach=150, gamma=1.4, peak=0.85):
    mask = v > 0.05
    dist = ndi.distance_transform_edt(~mask) * sp
    h = np.clip(1 - dist / reach, 0, 1) ** gamma * peak * f
    h[mask] = 0
    return h

enc = lambda a: ''.join(ALPH[min(60, int(round(x * 60)))] for x in a.flatten())

def png(v, h, sp, path, s=2):
    """Statik zaxira (JS yo'q / sinov uchun): chizma + halo, shaffof fon. To'r nuqtalari CSS dan."""
    im = Image.new('RGBA', (W * s, H * s), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    rows, cols = v.shape
    for r in range(rows):
        for c in range(cols):
            x, y = c * sp + sp / 2, r * sp + sp / 2
            if v[r, c] > 0.05:
                t = v[r, c]; rad = 0.9 + 1.3 * t; g = int(207 - 187 * t); fill = (g, max(0, g - 3), int(196 - 176 * t), 255)
            elif h[r, c] > 0.02 and not (c % 3 == 1 and r % 3 == 1):
                rad = 1.35; fill = (207, 204, 196, int(255 * min(1, 0.15 + h[r, c] * 1.1)))
            else:
                continue
            d.ellipse(((x - rad) * s, (y - rad) * s, (x + rad) * s, (y + rad) * s), fill=fill)
    im.save(path)

if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('--grid', type=int, default=18, help='sahifa to\'ri qadami, px (maydon qadami = grid/3)')
    ap.add_argument('--out', default='assets/bosh/daha.json'); ap.add_argument('--png', default='')
    a = ap.parse_args()
    sp = a.grid / 3
    if sp != int(sp): raise SystemExit('grid 3 ga bo\'linishi kerak (18, 21, 24 …)')
    sp = int(sp)
    v, f = field(drawing(), sp); h = halo(v, f, sp)
    json.dump({'sp': sp, 'cols': v.shape[1], 'rows': v.shape[0], 'w': W, 'h': H, 'rx': RX, 'v': enc(v), 'hl': enc(h)}, open(a.out, 'w'), separators=(',', ':'))
    if a.png: png(v, h, sp, a.png)
    print(a.out, v.shape, int((v > 0.05).sum()), 'chizma nuqtasi')
