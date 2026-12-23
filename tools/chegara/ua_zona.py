"""Ukrainaning fizik-geografik zonalari (I–VI): ДБН Б.2.2-12:2019, додаток А (обов’язковий) xaritasidan (22.12.2026).

Nega kerak: 8.1-jadval yashil hudud meʼyorini zonaga bogʻlaydi (I–III — 6, IV — 7, V va VI — 8 m²/kishi), zona chegarasi esa
hujjatda faqat xarita sifatida berilgan (п. 8.1.3: «згідно з додатком А»).

Usul: 1) xaritadagi 23 viloyat markazi nuqtasi boʻyicha geografik bogʻlash (Albers konusi + affin almashtirish);
2) qalin zona chiziqlari markazi boʻylab avtomatik yuritish (Deykstra, faqat qora piksellar ustidan);
3) mamlakat maydonini (12 km zaxira bilan) shu chiziqlar boʻyicha boʻlish.
Aniqlik: bogʻlash xatosi oʻrtacha 3 km (eng koʻpi 8 km — Donetsk va Xerson nuqtalari xaritada surilgan), chiziqning oʻzi ≈ 5 km qalin.
Shuning uchun core/uazona.ts chiziqdan 10 km gacha joyda «xaritadan aniqlang» deydi.

Ishga tushirish (repo ildizidan):
  pdfimages -png -f 147 -l 147 <ДБН Б.2.2-12:2019, Зміна № 1, e-construction.gov.ua>.pdf /tmp/xar
  python3 tools/chegara/ua_zona.py /tmp/xar-000.png [tekshiruv.geojson]
Kerak: numpy, scipy, Pillow, pyproj, shapely ≥ 2.0; davlat chegarasi — mr/src/data/davlat-chegara.json (davlat_chegara.py).
Natija: mr/src/data/ua-zona.json.
"""
import heapq, json, sys
import numpy as np
from PIL import Image
from pyproj import CRS, Transformer
from scipy.ndimage import distance_transform_edt
from shapely.geometry import LineString, Point, Polygon, mapping
from shapely.ops import nearest_points, polygonize, unary_union

CHEGARA, OUT = 'mr/src/data/davlat-chegara.json', 'mr/src/data/ua-zona.json'
Q = 100          # 1/gradus: 0,01° ≈ 0,7–1,1 km — xarita aniqligidan mayda
ZAXIRA = 12      # km: chegara yaqinidagi punkt ham zona ichida qolsin
# viloyat markazlari: xaritadagi nuqta (piksel, matn toʻgʻri turganda) va haqiqiy joyi (GeoNames)
SHAHAR = {
    'Луцьк': (513, 297, 25.3254, 50.7472), 'Рівне': (586, 321, 26.2516, 50.6199), 'Житомир': (782, 381, 28.6587, 50.2547), 'Львів': (391, 402, 24.0297, 49.8397),
    'Тернопіль': (521, 453, 25.5948, 49.5535), 'Хмельницький': (635, 481, 26.9871, 49.4230), 'Вінниця': (758, 512, 28.4682, 49.2331),
    'Івано-Франківськ': (436, 528, 24.7111, 48.9226), 'Чернівці': (533, 614, 25.9358, 48.2921), 'Ужгород': (227, 538, 22.2879, 48.6208),
    'Чернігів': (1002, 232, 31.2893, 51.4982), 'Суми': (1284, 306, 34.7981, 50.9077), 'Харків': (1410, 421, 36.2304, 49.9935), 'Полтава': (1267, 475, 34.5514, 49.5883),
    'Черкаси': (1059, 499, 32.0598, 49.4444), 'Дніпро': (1309, 621, 35.0462, 48.4647), 'Луганськ': (1678, 586, 39.3078, 48.5740), 'Донецьк': (1555, 677, 37.8028, 48.0159),
    'Запоріжжя': (1326, 699, 35.1396, 47.8388), 'Кропивницький': (1073, 615, 32.2623, 48.5079), 'Миколаїв': (1050, 817, 31.9946, 46.9750), 'Херсон': (1104, 849, 32.6169, 46.6354),
    'Сімферополь': (1238, 1071, 34.1024, 44.9521)}
# zona chiziqlari: oraliq nuqtalar (piksel); orasi qalin chiziq markazi boʻylab yuritiladi. e — davlat chegarasida tugaydigan uchlar
CHIZIQ = {
    'I|II': ([(412, 270), (513, 297), (586, 321), (655, 340), (600, 370), (570, 375), (690, 402)], (1, 0)),
    'I|III': ([(690, 402), (790, 405), (925, 390), (940, 368), (966, 374), (990, 322), (1150, 245), (1245, 185)], (0, 1)),
    'II|III': ([(690, 402), (685, 455), (640, 515), (600, 585), (672, 597)], (0, 1)),
    'II|V': ([(323, 375), (380, 450), (441, 510), (480, 595), (533, 613), (566, 632)], (1, 1)),
    'III|IV': ([(846, 768), (940, 660), (1073, 612), (1235, 582), (1239, 545), (1285, 545), (1380, 490), (1448, 430), (1450, 385)], (1, 1)),
    'IV|VI': ([(1197, 1083), (1280, 1054), (1355, 1067)], (1, 1))}
URUG = {'I': 'Чернігів', 'II': 'Тернопіль', 'III': 'Черкаси', 'IV': 'Дніпро', 'V': 'Ужгород', 'VI': 'Сімферополь'}


def main(png, geojson=None):
    im = np.asarray(Image.open(png).convert('L').rotate(-90, expand=True)); dt = distance_transform_edt(im < 128); dark = (im < 150).astype(float)
    # 1) nuqta markazlari va geografik bogʻlash
    yy, xx = np.mgrid[-9:10, -9:10]; rr = np.hypot(xx, yy); disk = np.where(rr <= 6, 1.0, np.where(rr <= 8.5, -0.6, 0.0))
    at = lambda x, y: max(((dark[y + j - 9:y + j + 10, x + i - 9:x + i + 10] * disk).sum(), x + i, y + j) for i in range(-6, 7) for j in range(-6, 7))[1:]
    px = np.array([at(x, y) for x, y, *_ in SHAHAR.values()], float); ll = np.array([v[2:] for v in SHAHAR.values()], float)
    P = Transformer.from_crs(4326, CRS.from_proj4('+proj=aea +lat_1=44 +lat_2=52 +lat_0=48 +lon_0=32 +ellps=WGS84 +units=km'), always_xy=True)
    km = np.c_[P.transform(ll[:, 0], ll[:, 1])]; A, *_ = np.linalg.lstsq(np.c_[px, np.ones(len(px))], km, rcond=None)
    er = np.hypot(*(np.c_[px, np.ones(len(px))] @ A - km).T); print(f'bogʻlash: {len(px)} shahar, oʻrtacha kvadratik {np.sqrt((er**2).mean()):.1f} km, eng kattasi {er.max():.1f} km ({list(SHAHAR)[er.argmax()]})')
    tokm = lambda pts: np.c_[np.array(pts, float), np.ones(len(pts))] @ A

    # 2) chiziqlar
    def snap(p, r=6):
        return max((dt[j, i], i, j) for j in range(p[1] - r, p[1] + r + 1) for i in range(p[0] - r, p[0] + r + 1))[1:]

    def yur(a, b):
        D, prev, h = {a: 0}, {}, [(0, a)]; lo, hi = np.minimum(a, b) - 60, np.maximum(a, b) + 60
        while h:
            d, u = heapq.heappop(h)
            if u == b: break
            if d > D[u]: continue
            for dx in (-1, 0, 1):
                for dy in (-1, 0, 1):
                    v = (u[0] + dx, u[1] + dy)
                    if v == u or not (lo[0] <= v[0] <= hi[0] and lo[1] <= v[1] <= hi[1]): continue
                    nd = d + (1 + 60 * max(0, 3.2 - dt[v[1], v[0]])**2) * (1.414 if dx and dy else 1)
                    if nd < D.get(v, 1e18): D[v] = nd; prev[v] = u; heapq.heappush(h, (nd, v))
        o = [b]
        while o[-1] != a: o.append(prev[o[-1]])
        return o[::-1]
    g = json.load(open(CHEGARA, encoding='utf-8')); r = np.cumsum(np.reshape(max(g['UA'][0] if isinstance(g['UA'][0][0], list) else g['UA'], key=len), (-1, 2)), axis=0) / g['q']
    country = Polygon(np.c_[P.transform(r[:, 0], r[:, 1])]).buffer(0); land = Polygon(country.buffer(ZAXIRA).simplify(3).exterior); lines = {}
    for k, (w, e) in CHIZIQ.items():
        w = [snap(p) for p in w]; o = [w[0]]
        for a, b in zip(w, w[1:]): o += yur(a, b)[1:]
        assert all(dt[y, x] >= 1 for x, y in o), f'{k}: chiziq oq joydan oʻtdi'
        c = [np.array(p) for p in LineString(tokm(o)).simplify(1).coords]
        for i, end in enumerate((0, -1)):   # davlat chegarasidagi (yoki qirgʻoqdagi) uch eng yaqin tashqi chetgacha choʻziladi
            if e[i]: q = np.array(nearest_points(land.exterior, Point(c[end]))[0].coords[0]); c.insert(0 if end == 0 else len(c), q + (q - c[end]) * 0.2)
        lines[k] = LineString(c)
    # 3) zonalar
    pcs = [p for p in polygonize(unary_union([land.boundary, *lines.values()])) if land.contains(p.representative_point())]
    zone = {z: next(p for p in pcs if p.contains(Point(tokm([SHAHAR[s][:2]])[0]))) for z, s in URUG.items()}
    assert len({id(p) for p in zone.values()}) == 6, 'zonalar ajralmadi'
    for p in sorted((p for p in pcs if all(p is not q for q in zone.values())), key=lambda p: -p.area):   # chegara burchagidagi qoldiqlar — eng uzun umumiy qirrali zonaga
        k = max(zone, key=lambda z: zone[z].boundary.intersection(p.boundary).length); zone[k] = unary_union([zone[k], p]); print(f'  qoldiq {p.area:.0f} km² → {k}')
    out, feats = {}, []
    for z, p in zone.items():
        assert p.geom_type == 'Polygon' and not p.interiors, z
        c = np.array(p.exterior.coords[:-1]); lo, la = P.transform(c[:, 0], c[:, 1], direction='INVERSE'); q = np.round(np.c_[lo, la] * Q).astype(int)
        q = q[np.r_[True, np.any(np.diff(q, axis=0) != 0, axis=1)]]; out[z] = np.r_[q[:1], np.diff(q, axis=0)].ravel().tolist()
        feats.append({'type': 'Feature', 'properties': {'zona': z}, 'geometry': mapping(Polygon(q / Q))}); print(f'{z:4s} {p.intersection(country).area:9.0f} km²  {len(q)} nuqta')
    json.dump({'src': 'ДБН Б.2.2-12:2019, додаток А (обов’язковий): фізико-географічне районування території України. Raqamlashtirish — tools/chegara/ua_zona.py', 'q': Q, **out}, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    if geojson: json.dump({'type': 'FeatureCollection', 'features': feats}, open(geojson, 'w', encoding='utf-8'), ensure_ascii=False)


if __name__ == '__main__': main(*sys.argv[1:])
