"""Chegaralar ierarxiyasi bitta topologiyadan: davlat → viloyat → tuman/shahar → mahalla (01.12.2026).

Muammo: uzb_birliklar.geojson (birlik.py) har poligonni alohida soddalashtirgan — tumanlar orasida 107 tirqish va
5 ustma-ust tushish; viloyatlar.geojson boshqa manbadan; OSM mahallalari birlik chegarasidan chiqib turadi.
Yechim:
  1) birliklar mapshaper -clean bilan toza qoplamaga keltiriladi (tirqishlar < 0,5 km² toʻldiriladi —
     Sarvon anklavi 9,2 km² saqlanadi; ustma-ustlar bitta birlikka beriladi);
  2) viloyat va davlat chegarasi — shu toza birliklardan dissolve (chiziqlar aynan ustma-ust tushadi);
  3) mahalla — eng koʻp ustma-ust tushgan birlikka biriktiriladi va uning chegarasi bilan kesiladi
     (birlikdan chiqmaydi; < 30 % qolgani tashlanadi).
Ishga tushirish (repo ildizidan):  python3 tools/yershunos/kal/chegaralar.py
Kerak: shapely ≥ 2, node + npx mapshaper (0.6.x).
Faqat geometriya oʻzgaradi; uzb_birliklar.geojson dagi xossalar va yuqori kalitlar (vil, ij) saqlanadi."""
import json, os, subprocess, sys, tempfile
from shapely.geometry import shape, mapping
from shapely.strtree import STRtree
from shapely import make_valid

D = 'mr/public/yershunos'
UF, VF, MF = f'{D}/uzb_birliklar.geojson', f'{D}/viloyatlar.geojson', f'{D}/mahalla_osm.geojson'
MS = os.environ.get('MAPSHAPER', 'npx -y mapshaper@0.6.102').split()


def rnd(o, k=5):
    return [round(o[0], k), round(o[1], k)] if isinstance(o[0], (int, float)) else [rnd(x, k) for x in o]


def gj(g, k=5):
    m = mapping(g)
    return {'type': m['type'], 'coordinates': rnd(m['coordinates'], k)}


def poly(g):
    """GeometryCollection dan faqat (Multi)Polygon."""
    if g.geom_type in ('Polygon', 'MultiPolygon'): return g
    ps = [x for x in getattr(g, 'geoms', []) if x.geom_type in ('Polygon', 'MultiPolygon')]
    from shapely.ops import unary_union
    return unary_union(ps) if ps else None


U = json.load(open(UF, encoding='utf-8'))
tmp = tempfile.mkdtemp()
src = os.path.join(tmp, 'u.json')
json.dump({'type': 'FeatureCollection', 'features': [{'type': 'Feature', 'properties': {'n': f['properties']['n'], 'v': f['properties']['v']}, 'geometry': f['geometry']} for f in U['features']]}, open(src, 'w'), ensure_ascii=False)
run = lambda *a: subprocess.run(MS + list(a), check=True, capture_output=True, text=True)
uc, vc, dc = (os.path.join(tmp, x) for x in ('uc.json', 'vc.json', 'dc.json'))
run('-i', src, '-clean', 'gap-fill-area=0.5km2', 'snap-interval=0.00002', '-o', 'precision=0.00001', 'format=geojson', uc)
run('-i', uc, '-dissolve', 'v', '-o', 'precision=0.00001', 'format=geojson', vc)
run('-i', uc, '-dissolve', '-o', 'precision=0.00001', 'format=geojson', dc)

C = {f['properties']['n']: f['geometry'] for f in json.load(open(uc))['features'] if f.get('geometry')}
yoq = [f['properties']['n'] for f in U['features'] if f['properties']['n'] not in C]
if yoq: sys.exit(f'tozalashdan keyin geometriyasi yoʻq: {yoq}')
for f in U['features']: f['geometry'] = C[f['properties']['n']]
json.dump(U, open(UF, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))

V = [{'type': 'Feature', 'properties': {'v': f['properties']['v']}, 'geometry': f['geometry']} for f in json.load(open(vc))['features']]
dj = json.load(open(dc))
dav = dj['features'][0]['geometry'] if 'features' in dj else dj['geometries'][0] if 'geometries' in dj else dj
V.append({'type': 'Feature', 'properties': {'v': "O'zbekiston", 'd': 1}, 'geometry': dav})
json.dump({'type': 'FeatureCollection', 'manba': "uzb_birliklar.geojson dan dissolve (chegaralar.py)", 'features': V}, open(VF, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))

# mahallalar
M = json.load(open(MF, encoding='utf-8'))
G = [make_valid(shape(f['geometry'])) for f in U['features']]; P = [f['properties'] for f in U['features']]; T = STRtree(G)
out, tash, kochdi = [], 0, 0
for f in M['features']:
    g = make_valid(shape(f['geometry'])); a0 = g.area
    best = max(((G[i].intersection(g).area, i) for i in T.query(g)), default=(0, None))
    if best[1] is None or best[0] < 0.3 * a0: tash += 1; continue
    i = best[1]; k = poly(G[i].intersection(g))
    if k is None or k.is_empty: tash += 1; continue
    p = dict(f['properties'])
    if p['u'] != P[i]['n']: kochdi += 1
    p['u'], p['v'] = P[i]['n'], P[i]['v']
    p['ga'] = round(k.area * 111.32 * 110.57 * 0.766 * 100, 1)
    out.append({'type': 'Feature', 'properties': p, 'geometry': gj(k)})
out.sort(key=lambda f: (f['properties']['u'], f['properties']['m']))
M['features'] = out
json.dump(M, open(MF, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
import collections
print('birlik', len(U['features']), '· viloyat', len(V) - 1, '+ davlat · mahalla', len(out), f'(tashlandi {tash}, boshqa birlikka oʻtdi {kochdi})')
print(collections.Counter(f['properties']['u'] for f in out).most_common())
