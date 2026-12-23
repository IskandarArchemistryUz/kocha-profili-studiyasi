"""Ukraina hromadalari: aholi soni, chegarasi va GHS-POP yigʻindisi — Lab aholi paneli va aholi modelini shu songa moslash uchun (22.12.2026).

Muammo: Ukraina loyihasida aholi paneli boʻsh edi, GHS-POP esa (tuman darajasidagi 2001-yil roʻyxatining prognozi) Irpin hromadasida 2,4 marta kam chiqardi.
Yechim: har hromada uchun aholi soni va GHS-POP yigʻindisi saqlanadi; ilova kataklarni ularning nisbatiga koʻpaytiradi (mr/src/core/uaaholi.ts).

Manbalar:
  · ua_hromada.csv — hromada, КАТОТТГ kodi va aholisi. 2022: Держстат, «Чисельність наявного населення України», 01.01.2022.
    2026: НСЗУ, oilaviy shifokor bilan tuzilgan deklaratsiyalar, 06.11.2026 (yosh ulushlari ‰ da), CC BY,
    https://data.gov.ua/dataset/a8228262-5576-4a14-beb8-789573573546 . Deklaratsiya shifokor ishlaydigan joyda sanaladi — rasmiy aholi soni emas.
  · chegaralar — Kontur Boundaries, 01.12.2026 (© OpenStreetMap hissadorlari, ODbL).
  · GHS-POP R2023A, 2025-yil, 3″ ≈ 90 m (JRC, Yevropa Komissiyasi) — ilova oʻqiydigan faylning oʻzi.
Ishga tushirish (repo ildizidan):  python3 tools/aholi/ua_hromada.py [kontur_boundaries_UA.gpkg] [ghs_kesh.npy]
Fayllar berilmasa — yuklab olinadi (≈ 34 + 160 MB). Kerak: shapely ≥ 2.1, numpy.
Natija: mr/src/data/ua-hromada.json va mr/tests/fixtures/aholi/irpin.json (Irpin hromadasining GHS-POP kataklari — sinov uchun).
"""
import csv, gzip, json, math, os, re, sqlite3, struct, sys, tempfile, urllib.request, zlib
from collections import Counter, defaultdict
from concurrent.futures import ThreadPoolExecutor
import numpy as np
import shapely

KONTUR = 'https://geodata-eu-central-1-kontur-public.s3.amazonaws.com/kontur_datasets/kontur_boundaries_UA_20261201.gpkg.gz'
GHS = 'https://jrc-ghsl.s3.eu-central-1.amazonaws.com/ghs-pop/r2023a/4326/3asec/2025/GHS_POP_E2025_GLOBE_R2023A_4326_3ss_V1_0.tif'
OUT, FIX = 'mr/src/data/ua-hromada.json', 'mr/tests/fixtures/aholi/irpin.json'
TOL = 100    # m — chegarani soddalashtirish (Duglas–Pekker, har umumiy chiziq alohida: qoʻshnilar orasida tirqish chiqmaydi)
Q = 1000     # 1/gradus — butun sonli koordinata (0,001° ≈ 70–110 m)
BOX = (22.0, 44.2, 40.4, 52.5)
K = np.array([111320 * math.cos(math.radians(48.5)), 110570])   # gradus → metr
IRPIN = 'UA32080150000035443'
# chegara faylida (01.12.2026) eski nomi turgan tumanlar
TUMAN = {'новомосковський': 'самарівський', 'красноградський': 'берестинський', 'червоноградський': 'шептицький'}
# bitta shahardan iborat hromadalar — OSM da faqat shahar chegarasi bor (Slavutich — Chernihiv viloyati ichidagi anklav)
SHAHAR = {'ужгородська міська': 'Ужгород', 'харківська міська': 'Харків', 'новодністровська міська': 'Новодністровськ', 'коцюбинська селищна': 'Коцюбинське', 'славутицька міська': 'Славутицька міська громада'}


# ---------------- GHS-POP: Ukraina oynasi ----------------
def ghs(path):
    if path and os.path.exists(path): return np.load(path), json.load(open(path[:-4] + '.json'))

    def rng(a, n):
        for k in range(4):
            try:
                with urllib.request.urlopen(urllib.request.Request(GHS, headers={'Range': f'bytes={a}-{a + n - 1}'}), timeout=60) as r: return r.read()
            except OSError:
                if k == 3: raise
    b = rng(0, 65536); off, = struct.unpack('<Q', b[8:16]); n, = struct.unpack('<Q', b[off:off + 8]); T = {}   # BigTIFF, kichik bayt oldinda
    for i in range(n):
        p = off + 8 + 20 * i; tag, typ, cnt = struct.unpack('<HHQ', b[p:p + 12]); size = {3: 2, 4: 4, 12: 8, 16: 8}.get(typ, 1) * cnt
        T[tag] = p + 12 if size <= 8 else struct.unpack('<Q', b[p + 12:p + 20])[0]
    W, = struct.unpack('<I', b[T[256]:T[256] + 4]); sx, sy = struct.unpack('<2d', b[T[33550]:T[33550] + 16]); ox, oy = struct.unpack('<2d', b[T[33922] + 24:T[33922] + 40])
    i0, i1 = (int((x - ox) / sx) // 512 for x in (BOX[0], BOX[2])); j0, j1 = (int((oy - y) / sy) // 512 for y in (BOX[3], BOX[1])); ac = -(-W // 512); m = i1 - i0 + 1
    A = np.zeros(((j1 - j0 + 1) * 512, m * 512), np.float32)

    def tile(q):
        j, i, o, c = q
        if c: v = np.frombuffer(zlib.decompress(rng(o, c)), '<f8').reshape(512, 512); A[(j - j0) * 512:(j - j0 + 1) * 512, (i - i0) * 512:(i - i0 + 1) * 512] = np.where(v > 0, v, 0)
    with ThreadPoolExecutor(16) as ex:
        row = lambda j: [(j, i0 + k, int(o), int(c)) for k, (o, c) in enumerate(zip(np.frombuffer(rng(T[324] + 8 * (j * ac + i0), 8 * m), '<u8'), np.frombuffer(rng(T[325] + 4 * (j * ac + i0), 4 * m), '<u4')))]
        list(ex.map(tile, [t for r in ex.map(row, range(j0, j1 + 1)) for t in r]))
    g = dict(lon0=ox + i0 * 512 * sx, lat0=oy - j0 * 512 * sy, dx=sx, dy=sy)
    if path: np.save(path, A); json.dump(g, open(path[:-4] + '.json', 'w'))
    return A, g


# ---------------- hromada ↔ chegara ----------------
low = lambda s: re.sub('[’\'`]', 'ʼ', s or '').lower().strip()
tur = lambda s: re.sub(r'\s+(міська|селищна|сільська).*', '', s)


def chegaralar(path, rows):
    if not path:
        path = tempfile.mkdtemp() + '/ua.gpkg'
        with urllib.request.urlopen(KONTUR) as r: open(path, 'wb').write(gzip.decompress(r.read()))
    L = defaultdict(list)
    for lv, n, b in sqlite3.connect(path).execute(f"select admin_level, name, geom from boundaries where admin_level in (4, 6, 7) or admin_level > 7 and name in {tuple(SHAHAR.values())}"):
        L[min(lv, 8)].append((low(n), shapely.from_wkb(b[8 + (0, 32, 48, 48, 64)[(b[3] >> 1) & 7]:])))   # GeoPackage: 8 bayt + quti, keyin WKB
    ichida = lambda S, p: next((n for n, g in S if g.contains(p)), '')
    P = defaultdict(list); res = {'UA80000000000093317': next(g for n, g in L[4] if n == 'київ')}
    for n, g in L[7]:
        if n.endswith('громада'): p = g.representative_point(); t = ichida(L[6], p).split(' ')[0]; P[ichida(L[4], p), TUMAN.get(t, t)].append([n.replace(' територіальна', '').replace(' громада', ''), g, 0])
    for qadam in (lambda a, b: a == b, lambda a, b: tur(a) == tur(b)):   # avval toʻliq nom, keyin turi boshqacha yozilganlar — hali olinmagan chegaralardan
        for r in rows:
            nom = low(r['hromada']); c = [p for p in P[low(r['viloyat']), low(r['tuman'])] if not p[2] and qadam(p[0], nom)]
            if r['kod'] not in res and len(c) == 1: res[r['kod']] = c[0][1]; c[0][2] = 1
    for r in rows:
        if r['kod'] not in res and low(r['hromada']) in SHAHAR: res[r['kod']] = max((g for n, g in L[8] if n == low(SHAHAR[low(r['hromada'])])), key=lambda g: g.area)
    return res


# ---------------- umumiy chiziqlar (yoylar) ----------------
def yoylar(rings):
    """Halqalar (butun sonli nuqtalar) → yoylar: qoʻshnilar chegarasi bir marta yoziladi. Halqa — yoy raqamlari (~i — teskari yoʻnalish)."""
    nb = defaultdict(set)
    for r in rings:
        for a, b, c in zip(r[-1:] + r[:-1], r, r[1:] + r[:1]): nb[b].add(frozenset((a, c)))
    tugun = {p for p, s in nb.items() if len(s) > 1}; ix, arcs, out = {}, [], []
    for r in rings:
        k = next((i for i, p in enumerate(r) if p in tugun), None)
        if k is None: k = r.index(min(r))   # hech kimga tegmagan halqa (anklav) — bitta yoy; qoʻshnisi ham shu nuqtadan boshlaydi
        s = r[k:] + r[:k + 1]; cut = [0] + [i for i in range(1, len(s) - 1) if s[i] in tugun] + [len(s) - 1]; ids = []
        for a, b in zip(cut, cut[1:]):
            t = tuple(s[a:b + 1])
            if t in ix: ids.append(ix[t])
            elif t[::-1] in ix: ids.append(~ix[t[::-1]])
            else: ix[t] = len(arcs); arcs.append(t); ids.append(ix[t])
        out.append(ids)
    return arcs, out


def halqalar(g):
    """Koʻpburchak → halqalar; teshik ham alohida halqa: ichida-tashqarida juft-toq qoidasi bilan."""
    return [list(map(tuple, np.array(r.coords)[:-1])) for p in shapely.get_parts(g) for r in (p.exterior, *p.interiors)]


def sodda(a):
    """Yoyni metrda soddalashtirish va butun songa keltirish; uchlari joyida qoladi (qoʻshni yoylar shu nuqtada tutashadi)."""
    m = np.array(a) * K
    if a[0] == a[-1]: s = np.array(shapely.simplify(shapely.Polygon(m), TOL, preserve_topology=True).exterior.coords)
    else: s = np.array(shapely.simplify(shapely.LineString(m), TOL, preserve_topology=False).coords)
    s = np.round(s / K * Q).astype(int); return s[np.r_[True, np.any(s[1:] != s[:-1], axis=1)]]


def yigindi(A, g, rings):
    """Markazi hromada ichidagi kataklar yigʻindisi — ilovadagi qoida bilan bir xil (juft-toq, katak markazi)."""
    P = [r / Q for r in rings]; y0 = min(p[:, 1].min() for p in P); y1 = max(p[:, 1].max() for p in P)
    j0 = max(0, int((g['lat0'] - y1) / g['dy']) - 1); j1 = min(A.shape[0], int((g['lat0'] - y0) / g['dy']) + 2); lat = g['lat0'] - (np.arange(j0, j1) + .5) * g['dy']; kes = [[] for _ in lat]
    for p in P:
        for (xa, ya), (xb, yb) in zip(np.roll(p, 1, axis=0), p):
            for i in np.nonzero((ya > lat) != (yb > lat))[0]: kes[i].append((xb - xa) * (lat[i] - ya) / (yb - ya) + xa)
    s = 0.0
    for i, x in enumerate(kes):
        c = np.ceil((np.sort(x) - g['lon0']) / g['dx'] - .5).astype(int)
        for a, b in zip(c[::2], c[1::2]): s += float(A[j0 + i, a:b].sum(dtype=np.float64))
    return s


rows = list(csv.DictReader(open('tools/aholi/ua_hromada.csv', encoding='utf-8'), delimiter=';')); arg = sys.argv[1:] + [None, None]
C = chegaralar(arg[0], rows); R = [r for r in rows if r['kod'] in C]
print(f'{len(rows)} hromada, chegarasi bor {len(R)}; chegarasiz:', dict(Counter(r['viloyat'] or r['hromada'] for r in rows if r['kod'] not in C)))
T = [halqalar(C[r['kod']]) for r in R]; arcs, ids = yoylar([h for x in T for h in x]); xom = arcs; arcs = [sodda(a) for a in arcs]; A, g = ghs(arg[1]); hr = []; H = []; vil = []; n = 0
for r, x in zip(R, T):
    if r['viloyat'] not in vil: vil.append(r['viloyat'])
    son = lambda c: int(r[c] or 0); q = ids[n:n + len(x)]; n += len(x)
    H.append([np.vstack([arcs[i][:-1] if i >= 0 else arcs[~i][:0:-1] for i in z]) for z in q])
    hr.append([r['hromada'], vil.index(r['viloyat']), son('aholi_2022'), son('deklaratsiya_2026'), son('yosh_0_5'), son('yosh_6_17'), son('yosh_60'), round(yigindi(A, g, H[-1])), q])
src = '© OpenStreetMap hissadorlari (ODbL), Kontur Boundaries 2026-12-01; Держстат, 01.01.2022; НСЗУ, 06.11.2026 (CC BY); GHS-POP R2023A (JRC)'
d = {'src': src, 'q': Q, 'vil': vil, 'a': [np.diff(a, axis=0, prepend=[[0, 0]]).ravel().tolist() for a in arcs], 'h': hr}
s = json.dumps(d, ensure_ascii=False, separators=(',', ':')); open(OUT, 'w', encoding='utf-8').write(s + '\n')
print(f'{OUT}: {len(s.encode()) / 1024:.0f} KB (gzip {len(gzip.compress(s.encode())) / 1024:.0f}), {len(arcs)} yoy, {sum(map(len, xom))} nuqtadan {sum(map(len, arcs))} tasi qoldi')
i = next(i for i, r in enumerate(R) if r['kod'] == IRPIN); P = np.vstack(H[i]) / Q; (x0, y0), (x1, y1) = P.min(0), P.max(0)
a, b = int((x0 - g['lon0']) / g['dx']) - 2, int((x1 - g['lon0']) / g['dx']) + 3; c, e = int((g['lat0'] - y1) / g['dy']) - 2, int((g['lat0'] - y0) / g['dy']) + 3; W = A[c:e, a:b]
os.makedirs(os.path.dirname(FIX), exist_ok=True)
json.dump({'src': 'GHS-POP R2023A, 2025, 3″ (JRC, Yevropa Komissiyasi, CC BY 4.0) — Irpin hromadasi atrofi; qiymat ×10', 'lon0': g['lon0'] + a * g['dx'], 'lat0': g['lat0'] - c * g['dy'], 'dx': g['dx'], 'dy': g['dy'], 'w': b - a, 'h': e - c, 'v': np.round(W * 10).astype(int).ravel().tolist()}, open(FIX, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print('Irpin:', hr[i][:8], f'{FIX}: {os.path.getsize(FIX) / 1024:.0f} KB')
