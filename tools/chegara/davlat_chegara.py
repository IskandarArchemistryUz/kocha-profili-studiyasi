"""Ukraina va Oʻzbekiston davlat chegarasi: joy qaysi mamlakatda ekanini aniqlash uchun (22.12.2026).

Muammo: mamlakat vaqt mintaqasidan olinardi (mr/src/core/place.ts). Mintaqa chizigʻi davlat chegarasiga tushmaydi: Ukrainaning
1 651 aholi punktidan 395 tasi (Qrim, Sevastopol, chegara yaqini), Oʻzbekistonda Shumanay va Shohimardon boshqa mamlakat boʻlib chiqardi.

Manba: OpenStreetMap chegaralari (© OpenStreetMap hissadorlari, ODbL). Ukraina — Kontur Boundaries nashri (hududiy suvlar bilan),
Oʻzbekiston — repodagi mr/public/chizmadon/uz-geo.json (tools/chizmadon/uz_geo.py).
Ishga tushirish (repo ildizidan):  python3 tools/chegara/davlat_chegara.py [kontur_boundaries_UA.gpkg]
Fayl berilmasa — yuklab olinadi. Kerak: shapely ≥ 2.0, numpy. Natija: mr/src/data/davlat-chegara.json (oʻqish — mr/src/core/chegara.ts).
"""
import gzip, json, math, sqlite3, sys, tempfile, urllib.request
import numpy as np
import shapely

URL = 'https://geodata-eu-central-1-kontur-public.s3.amazonaws.com/kontur_datasets/kontur_boundaries_UA_20230628.gpkg.gz'
UZGEO = 'mr/public/chizmadon/uz-geo.json'
OUT = 'mr/src/data/davlat-chegara.json'
TOL = 100    # m — soddalashtirish (Duglas–Pekker)
Q = 1000     # 1/gradus — butun sonli koordinata (0,001° ≈ 70–110 m); jami chetlanish ≤ 150 m


def ukraina(path):
    if not path:
        path = tempfile.mkdtemp() + '/ua.gpkg'
        with urllib.request.urlopen(URL) as r: open(path, 'wb').write(gzip.decompress(r.read()))
    rows = sqlite3.connect(path).execute('select geom from boundaries where admin_level = 2').fetchall()
    if len(rows) != 1: sys.exit(f'davlat chegarasi bitta boʻlishi kerak, topildi: {len(rows)}')
    b = rows[0][0]; env = (0, 32, 48, 48, 64)[(b[3] >> 1) & 7]   # GeoPackage sarlavhasi: 8 bayt + chegaralar qutisi, keyin WKB
    return shapely.from_wkb(b[8 + env:])


def ozbekiston():
    d = json.load(open(UZGEO, encoding='utf-8')); q = d['q']
    arcs = [np.cumsum(np.reshape(a, (-1, 2)), axis=0) / q for a in d['a']]

    def ring(ids):
        o = []
        for i in ids:
            p = arcs[~i][::-1] if i < 0 else arcs[i]; o += list(map(tuple, p[1:] if o else p))
        return o
    return shapely.MultiPolygon([shapely.Polygon(ring(p[0]), [ring(h) for h in p[1:]]) for p in d['c']]), d['src']


def halqalar(g):
    """Metrda soddalashtirish → butun son → farqlar. Teshik (anklav) ham alohida halqa: ichida-tashqarida juft-toq qoidasi bilan."""
    lat = (g.bounds[1] + g.bounds[3]) / 2; k = np.array([111320 * math.cos(math.radians(lat)), 110570])
    m = shapely.transform(g, lambda a: a * k); s = shapely.transform(shapely.simplify(m, TOL), lambda a: a / k); out = []; back = []
    for p in shapely.get_parts(s):
        for r in (p.exterior, *p.interiors):
            a = np.round(np.array(r.coords)[:-1] * Q).astype(int); a = a[np.any(a != np.roll(a, 1, axis=0), axis=1)]
            if len(a) < 3: continue
            out.append(np.diff(a, axis=0, prepend=[[0, 0]]).ravel().tolist()); back.append(shapely.LinearRing(a / Q * k))
    return out, shapely.hausdorff_distance(shapely.boundary(m), shapely.MultiLineString(back))


uz, uzsrc = ozbekiston(); res = {}
for cc, g in (('UA', ukraina(sys.argv[1] if len(sys.argv) > 1 else None)), ('UZ', uz)):
    res[cc], d = halqalar(g); print(f'{cc}: {len(res[cc])} halqa, {sum(map(len, res[cc])) // 2} nuqta, eng katta chetlanish {d:.0f} m')
out = {'src': f'© OpenStreetMap hissadorlari (ODbL). UA: Kontur Boundaries 2023-06-28; UZ: {uzsrc}', 'q': Q, **res}
s = json.dumps(out, ensure_ascii=False, separators=(',', ':')); open(OUT, 'w', encoding='utf-8').write(s + '\n'); print(f'{OUT}: {len(s) / 1024:.0f} KB')
