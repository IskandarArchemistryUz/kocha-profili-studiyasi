"""Chizmadon hudud chegaralari: davlat → viloyat → tuman va shahar bitta topologiyadan (22.12.2026).

Muammo: uz-geo.json uch xil faylda (ADM0, ADM1, ADM2) alohida soddalashtirilgan edi — viloyat chizigʻi tumanlarnikiga tushmasdi,
shaharlar bir necha km siljigan, Toshkent tumani 17 nuqtali koʻpburchak (240 km², aslida 163 km²).
Yechim: faqat tuman va shaharlar oʻqiladi, toza qoplamaga keltiriladi va BIRGA soddalashtiriladi; viloyat va davlat shu birliklardan
yigʻiladi. Umumiy chegara bitta yoy boʻlib saqlanadi, shuning uchun har daraja boshqasiga aynan tushadi.

Manba: OpenStreetMap chegaralari, Overture Maps «divisions» nashri orqali (© OpenStreetMap hissadorlari, ODbL).
Birliklar: stat.uz dagi 206 ta tuman va shahar + Yangi Toshkent tumani = 207; atrofda beshta qoʻshni davlat (xarita kadri uchun, qirqilgan).
Ishga tushirish (repo ildizidan):  python3 tools/chizmadon/uz_geo.py [nashr] [kesh.parquet]
Kerak: shapely ≥ 2.2 (GEOS ≥ 3.14), pyarrow. Natija: mr/public/chizmadon/uz-geo.json (ochish — src/chizmadon/location.ts openGeo).
"""
import json, math, os, sys
import numpy as np
import shapely
from shapely import wkb

REL = sys.argv[1] if len(sys.argv) > 1 else '2026-12-16.0'
CACHE = sys.argv[2] if len(sys.argv) > 2 else f'/tmp/uz-div-{REL}.parquet'
OUT = 'mr/public/chizmadon/uz-geo.json'
TOL = 100          # m — soddalashtirish (uchburchak yuzi ildizi); 300 mm lik varaqda tuman xaritasi 1 mm ≈ 200–300 m
Q = 10000          # 1/gradus — butun sonli koordinata (≈ 8–11 m)
BOX = (53.0, 33.5, 76.0, 49.0)   # qoʻshni davlatlar shu qutigacha qirqiladi (davlat xaritasi kadri 1:10 000 000)
NBR = {'KZ': 'Kazakhstan', 'KG': 'Kyrgyzstan', 'TJ': 'Tajikistan', 'TM': 'Turkmenistan', 'AF': 'Afghanistan'}
TOL_N = 900        # m — faqat qoʻshnilar orasidagi chegaralar (Oʻzbekiston chegarasi TOL bilan qoladi)

REG = {'UZ-AN': 'Andijan Region', 'UZ-NG': 'Namangan Region', 'UZ-FA': 'Fergana Region', 'UZ-QR': 'Republic of Karakalpakstan', 'UZ-XO': 'Xorazm Region',
       'UZ-NW': 'Navoiy Region', 'UZ-SU': 'Surxondaryo Region', 'UZ-SA': 'Samarqand Region', 'UZ-TO': 'Tashkent Region', 'UZ-SI': 'Sirdaryo Region',
       'UZ-JI': 'Jizzakh Region', 'UZ-BU': 'Bukhara Region', 'UZ-QA': 'Qashqadaryo Region', 'UZ-TK': 'Tashkent'}
# OSM nomi → Labdagi kalit (nomlar src/chizmadon/location.ts UZ_DN da). Kalitlar eski fayldagidek — saqlangan loyihalar va stat.uz moslashuvi (core/district.ts) buzilmasin
KEY = {
    'UZ-AN': {'Andijon shahri': 'Andijan city', 'Andijon tumani': 'Andijan', 'Asaka tumani': 'Asaka', 'Baliqchi tumani': 'Balikchi', 'Boʻston tumani': 'Bustan', 'Buloqboshi tumani': 'Bulakbashi', 'Izboskan tumani': 'Izboskan', 'Jalaquduq tumani': 'Djalalkuduk', 'Marhamat tumani': 'Markhamat', 'Oltinkoʻl tumani': 'Altinkul', 'Paxtaobod tumani': 'Paxtaabad', 'Qoʻrgʻontepa tumani': 'Kurgantepa', 'Shahrixon tumani': 'Shakhrixan', 'Ulug’nor tumani': 'Ulugnar', 'Xonobod shahri': 'Khanabad city', 'Xoʻjaobod tumani': 'Khadjaabad'},
    'UZ-BU': {'Buxoro shahri': 'Bukhara city', 'Buxoro tumani': 'Bukhara', "G'ijduvon tumani": 'Gijduvan', 'Jondor tumani': 'Jondor', 'Kogon shahri': 'Kagan city', 'Kogon tumani': 'Kagan', 'Olot tumani': 'Alat', 'Peshku tumani': 'Peshku', 'Qorako’l tumani': 'Karakul', 'Qorovulbozor tumani': 'Karaulbazar', 'Romitan tumani': 'Rаmitan', 'Shofirkon tumani': 'Shafirkan', 'Vobkent tumani': 'Vabkent'},
    'UZ-FA': {'Bagʻdod tumani': 'Bagdad', 'Beshariq tumani': 'Besharik', 'Buvayda tumani': 'Buvayda', 'Dangʻara tumani': 'Dangara', 'Fargʻona shahri': 'Fergana city', 'Fargʻona tumani': 'Fergana', 'Furqat tumani': 'Furkat', "Marg'ilon shahri": 'Margilan city', 'Oltiariq tumani': 'Altiarik', 'Oʻzbekiston tumani': 'Uzbekistan', 'Qoʻqon shahri': 'Kokand city', 'Qoʻshtepa tumani': 'Kushtepa', 'Quva tumani': 'Kuva', 'Quvasoy shahri': 'Kuvasay city', 'Rishton tumani': 'Rishtan', 'Soʻx tumani': 'Sokh', 'Toshloq tumani': 'Tashlak', 'Uchkoʻprik tumani': 'Uchkuprik', 'Yozyovon tumani': 'Yazyavan'},
    'UZ-JI': {'Jizzax shahri': 'Dzhizak city', 'Arnasoy Tumani': 'Arnasay', 'Baxmal Tumani': 'Bakhmal', "Do'stlik Tumani": 'Dustlik', 'Forish Tumani': 'Farish', "G'allaorol Tumani": 'Gallyaaral', 'Mirzacho`l Tumani': 'Mirzachul', 'Paxtakor Tumani': 'Paxtakor', 'Sharof Rashidov Tumani': 'Sharof Rashidov', 'Yangiobod Tumani': 'Yangiabad', 'Zafarobod Tumani': 'Zafarabad', 'Zarbdor Tumani': 'Zarbdar', 'Zomin Tumani': 'Zaаmin'},
    'UZ-NG': {'Namangan shahri': 'Namangan city', 'Chortoq tumani': 'Chartak', 'Chust tumani': 'Chust', 'Kosonsoy tumani': 'Kasansay', 'Mingbuloq tumani': 'Mingbulak', 'Namangan tumani': 'Namangan', 'Norin tumani': 'Narin', 'Pop tumani': 'Pap', 'Toʻraqoʻrgʻon tumani': 'Turakurgan', 'Uchqoʻrgʻon tumani': 'Uchkurgan', 'Uychi tumani': 'Uychi', 'Yangiqoʻrgʻon tumani': 'Yangikurgan'},
    'UZ-NW': {"G'ozg'on shahri": 'Gazgan city', 'Karmana tumani': 'Karmana', 'Konimex tumani': 'Kanimekh', 'Navbahor tumani': 'Navbakhor', 'Navoiy shahri': 'Navoi city', 'Nurota tumani': 'Nurata', 'Qiziltepa tumani': 'Kiziltepa', 'Tomdi tumani': 'Tamdi', 'Uchquduq tumani': 'Uchkuduk', 'Xatirchi tumani': 'Khatirchi', 'Zarafshon shahri': 'Zarafshan city'},
    'UZ-QA': {'Chiroqchi tumani': 'Chirakchi', 'Dehqonobod tumani': 'Dehkanabad', 'Gʻuzor tumani': 'Guzar', 'Kasbi tumani': 'Kasbi', 'Kitob tumani': 'Kitab', "Ko'kdala tumani": 'Kukdala', 'Koson tumani': 'Kasan', 'Mirishkor tumani': 'Mirishkar', 'Muborak tumani': 'Mubarek', 'Nishon tumani': 'Nishan', 'Qamashi tumani': 'Kamashi', 'Qarshi shahri': 'Karshi city', 'Qarshi tumani': 'Karshi', 'Shahrisabz shahri': 'Shakhrisabz city', 'Shahrisabz tumani': 'Shakhrisabz', "Yakkabog' tumani": 'Yakkabag'},
    'UZ-QR': {'Beruniy rayonı': 'Beruniy', 'Bozataw rayonı': 'Bozatov', 'Ellikqala rayonı': 'Ellikkala', 'Kegeyli rayonı': 'Kegeyli', 'Moynaq rayonı': 'Muynak', 'Nókis qalası hákimiyatı': 'Nukus city', 'Nókis rayonı': 'Nukus', 'Qanlıkól rayonı': 'Kanlikul', 'Qaraózek rayonı': 'Karauzyak', 'Qońırat rayonı': 'Kungrad', 'Shomanay rayonı': 'Shumanay', 'Shımbay rayonı': 'Chimbay', 'Taqıyatas rayonı': 'Takhiatash', 'Taxtakópir rayonı': 'Takhtakupir', 'Tórtkúl rayonı': 'Turtkul', 'Xojeli rayonı': 'Khojeyli', 'Ámiwdárya rayonı': 'Amudarya'},
    'UZ-SA': {'Bulungʻur tumani': 'Bulungur', 'Ishtixon tumani': 'Ishtikhan', 'Jomboy tumani': 'Dzhambay', "Kattaqo'rg'on shahri": 'Kattakurgan city', "Kattaqo'rg'on tumani": 'Kattakurgan', 'Narpay tumani': 'Narpay', 'Nurobod tumani': 'Nurabad', 'Oqdaryo tumani': 'Akdarya', 'Past Dargʻom tumani': 'Pastdargom', 'Paxtachi tumani': 'Pakhtachi', 'Payariq tumani': 'Payarik', 'Qoʻshrabot tumani': 'Koshrabad', 'Samarqand shahri': 'Samarkand city', 'Samarqand tumani': 'Samarkand', 'Toyloq tumani': 'Taylak', 'Urgut tumani': 'Urgut'},
    'UZ-SI': {'Shirin shahri': 'Shirin city', 'Boyovut Tumani': 'Bayaut', 'Guliston Tumani': 'Gulistan', 'Guliston shahri': 'Gulistan city', 'Mirzaobod Tumani': 'Mirzaabad', 'Oqoltin Tumani': 'Akaltin', 'Sardoba Tumani': 'Sardoba', 'Sayxunobod Tumani': 'Saykhunabad', 'Sirdaryo Tumani': 'Sirdarya', 'Xovos Tumani': 'Khavas', 'Yangiyer shahri': 'Yangiyer city'},
    'UZ-SU': {'Termiz shahri': 'Termez city', 'Angor Tumani': 'Angor', 'Bandixon Tumani': 'Bandikhan', 'Boysun Tumani': 'Baysun', 'Denov Tumani': 'Denau', 'Jarqoʻrgʻon Tumani': 'Dzharkurgan', 'Muzrabot Tumani': 'Muzrabad', 'Oltinsoy Tumani': 'Altinsay', 'Qiziriq Tumani': 'Kizirik', 'Qumqoʻrgʻon tumani': 'Kumkurgan', 'Sariosiyo Tumani': 'Sariasiya', 'Sherobod Tumani': 'Sherabad', 'Shoʻrchi Tumani': 'Shurchi', 'Termiz Tumani': 'Termez', 'Uzun tumani': 'Uzun'},
    'UZ-TK': {'Bektemir Tumani': 'Bektemir', 'Chilonzor Tumani': 'Chilanzar', 'Mirobod Tumani': 'Mirabad', 'Mirzo Ulug‘bek Tumani': 'Mirzo Ulugbek', 'Olmazor Tumani': 'Almazar', 'Sergeli tumani': 'Sergeli', 'Shayhontohur Tumani': 'Shaykhantokhur', 'Uchtepa Tumani': 'Uchtepa', 'Yakkasaroy Tumani': 'Yakkasaray', 'Yangi Toshkent Tumani': 'Yangi Tashkent', 'Yangi hayot Tumani': 'Yangikhayot', 'Yashnobod Tumani': 'Yashnobod', 'Yunusobod Tumani': 'Yunusabad'},
    'UZ-TO': {'Angren shahri': 'Angren city', 'Bekobod Tumani': 'Bekabad', 'Bekobod shahri': 'Bekabad city', "Bo'ka Tumani": 'Buka', "Bo'stonliq Tumani": 'Bostanlik', 'Chinoz Tumani': 'Chinaz', 'Chirchiq shahri': 'Chirchik city', 'Nurafshon shahri': 'Nurafshon city', "O'rtachirchiq Tumani": 'Urtachirchik', 'Ohangaron Tumani': 'Akhangaran', 'Ohangaron shahri': 'Akhangaran city', 'Olmaliq shahri': 'Almalik city', 'Oqqoʻrgʻon Tumani': 'Akkurgan', 'Parkent Tumani': 'Parkent', 'Piskent Tumani': 'Pskent', 'Qibray Tumani': 'Kibray', 'Quyichirchiq Tumani': 'Kuyichirchik', 'Toshkent Tumani': 'Tashkent', "Yangiyo'l Tumani": 'Yangiyul', "Yangiyo'l shahri": 'Yangiyul city', 'Yuqorichirchiq Tumani': 'Yukarichirchik', 'Zangiota Tumani': 'Zangiata'},
    'UZ-XO': {'Urganch shahri': 'Urgench city', 'Xiva shahri': 'Khiva city', 'Bog‘ot Tumani': 'Bagat', 'Gurlan Tumani': 'Gurlen', 'Hazorasp Tumani': 'Khazarasp', 'Qoshkopir Tumani': 'Koshkupir', 'Showot Tumani': 'Shavat', 'Tuproqqalʼa Tumani': 'Tuprakkala', 'Urganch Tumani': 'Urgench', 'Xiva Tumani': 'Khiva', 'Xonqa Tumani': 'Khanka', 'Yangiariq Tumani': 'Yangiarik', 'Yangibozor Tumani': 'Yangibazar'},
}
# «county» qatlamida yoʻq shaharlar: OSM dagi oʻz obyekti. Jizzax va Namangan — qatlamdagi boʻsh joyga aynan tushadi; qolgan toʻrttasi tumanidan kesib olinadi
CITY = [('r15550186', 'Namangan shahri', 'UZ-NG'), ('w173931100', 'Jizzax shahri', 'UZ-JI'), ('r15352026', 'Termiz shahri', 'UZ-SU'),
        ('w110132970', 'Urganch shahri', 'UZ-XO'), ('w110260748', 'Xiva shahri', 'UZ-XO'), ('w140375240', 'Shirin shahri', 'UZ-SI')]
DROP = {('Davlatobod tumani', 'UZ-NG'), ('Yangi Namangan tumani', 'UZ-NG')}   # Namangan shahrining ichki tumanlari (stat.uz da alohida birlik emas)


def overture():
    """division_area qatlamidan Oʻzbekiston (keshda boʻlsa — tarmoqsiz)"""
    import pyarrow.parquet as pq
    if not os.path.exists(CACHE):
        import pyarrow.compute as pc, pyarrow.dataset as ds, pyarrow.fs as fs
        from urllib.parse import urlparse
        kw = dict(region='us-west-2', anonymous=True); px = os.environ.get('HTTPS_PROXY')
        if px:
            u = urlparse(px); kw['proxy_options'] = {'scheme': u.scheme or 'http', 'host': u.hostname, 'port': u.port}
            if u.username: kw['proxy_options'] |= {'username': u.username, 'password': u.password}
        if os.environ.get('SSL_CERT_FILE'): kw['tls_ca_file_path'] = os.environ['SSL_CERT_FILE']
        d = ds.dataset(f'overturemaps-us-west-2/release/{REL}/theme=divisions/type=division_area/', filesystem=fs.S3FileSystem(**kw), format='parquet')
        f = (pc.field('country') == 'UZ') | (pc.field('country').isin(list(NBR)) & (pc.field('subtype') == 'country'))
        pq.write_table(d.to_table(columns=['names', 'subtype', 'country', 'region', 'is_land', 'sources', 'geometry'], filter=f), CACHE)
    return pq.read_table(CACHE, columns=['names', 'subtype', 'country', 'region', 'is_land', 'sources', 'geometry']).to_pylist()


KX, KY = 111320 * math.cos(math.radians(41.3)), 110570
to_m = lambda g: shapely.transform(g, lambda a: np.c_[a[:, 0] * KX, a[:, 1] * KY])
to_q = lambda g: shapely.transform(g, lambda a: np.c_[np.round(a[:, 0] / KX * Q), np.round(a[:, 1] / KY * Q)])
geom = lambda r: to_m(shapely.make_valid(wkb.loads(r['geometry'])))
polys = lambda g: shapely.union_all([p for p in shapely.get_parts(shapely.make_valid(g)) if p.geom_type in ('Polygon', 'MultiPolygon') and p.area > 1e3])

rows = overture()
units = {(r['names']['primary'], r['region']): geom(r) for r in rows if r['country'] == 'UZ' and r['subtype'] == 'county'}
for k in DROP: del units[k]
for rid, name, reg in CITY:
    c = next(geom(r) for r in rows if any(s['record_id'].split('@')[0] == rid for s in r['sources']))
    for k, g in list(units.items()):
        if g.intersects(c) and g.intersection(c).area > 1e4: units[k] = polys(g.difference(c))
    units[(name, reg)] = c
miss = [k for k in units if k[0] not in KEY[k[1]]] + [(n, r) for r, d in KEY.items() for n in d if (n, r) not in units]
if miss: sys.exit(f'nomi mos kelmagan birliklar: {miss}')
keys = sorted(units, key=lambda k: (list(REG).index(k[1]), k[0]))

P = [polys(g) for g in shapely.coverage_clean([units[k] for k in keys], gap_width=300)]
uz = shapely.coverage_union_all(P); frame = to_m(shapely.box(*BOX))
near = [polys(shapely.intersection(geom(next(r for r in rows if r['country'] == c and r['subtype'] == 'country' and r['is_land'])), frame).difference(uz)) for c in NBR]
P = [polys(g) for g in shapely.coverage_clean(P + near, gap_width=300)]
S = [polys(to_q(g)) for g in shapely.coverage_simplify(P, TOL)]
if not shapely.coverage_is_valid(S): sys.exit('qoplama toza emas (kvantlashdan keyin)')
S, SN, P = S[:len(keys)], S[len(keys):], P[:len(keys)]
R = {r: shapely.coverage_union_all([s for s, k in zip(S, keys) if k[1] == r]) for r in REG}
C = shapely.coverage_union_all(S)

# ---------- topologiya: halqalar tarmoqlanish nuqtalarida yoylarga boʻlinadi, har yoy bir marta saqlanadi ----------
pt = lambda a: [(round(x), round(y)) for x, y in a]
# kvantlashdan keyin nol maydonli «teshik» (oʻzini kesgan chegara izi, 1 birlik² ≈ 90 m² dan kichik) qolishi mumkin — u tashlanadi
rings = lambda g: [[pt(r.coords) for r in (p.exterior, *(h for h in p.interiors if shapely.Polygon(h).area > 1))] for p in sorted(shapely.get_parts(g), key=lambda p: -p.area)]
L = {'c': [rings(C)], 'r': [rings(R[r]) for r in REG], 'd': [rings(s) for s in S], 'n': [rings(s) for s in SN]}
nb, node = {}, set()
for lay in L.values():
    for g in lay:
        for p in g:
            for r in p:
                q = r[:-1]
                for i, v in enumerate(q):
                    e = frozenset((q[i - 1], q[(i + 1) % len(q)]))
                    if nb.setdefault(v, e) != e: node.add(v)
arcs, idx = [], {}


def arc(a):
    if a in idx: return idx[a]
    b = a[::-1]
    if b in idx: return ~idx[b]
    idx[a] = len(arcs); arcs.append(a); return idx[a]


def ring(r):
    q = r[:-1]; cut = [i for i, v in enumerate(q) if v in node]
    if not cut: s = q.index(min(q)); q = q[s:] + q[:s]; return [arc(tuple(q + q[:1]))]
    q = q[cut[0]:] + q[:cut[0]]; cut = [i - cut[0] for i in cut] + [len(q)]; q = q + q[:1]
    return [arc(tuple(q[a:b + 1])) for a, b in zip(cut, cut[1:])]


enc = {}
for k, lay in L.items():
    if k == 'n': own = len(arcs)   # shundan keyingi yoylar faqat qoʻshni davlatlarniki
    enc[k] = [[[ring(r) for r in p] for p in g] for g in lay]
for i in range(own, len(arcs)):   # qoʻshnilar orasidagi chegara qoʻpolroq; yoy uchlari qimirlamaydi, shuning uchun topologiya saqlanadi
    a = arcs[i]
    if a[0] == a[-1] or len(a) < 3: continue
    m = shapely.LineString([(x / Q * KX, y / Q * KY) for x, y in a]).simplify(TOL_N)
    arcs[i] = tuple((round(x / KX * Q), round(y / KY * Q)) for x, y in m.coords)
delta = lambda a: [n for i, (x, y) in enumerate(a) for n in ((x, y) if not i else (x - a[i - 1][0], y - a[i - 1][1]))]
out = {'v': 2, 'src': f'OpenStreetMap (ODbL), Overture Maps {REL}', 'at': REL[:10], 'q': Q, 'a': [delta(a) for a in arcs], 'c': enc['c'][0],
       'r': [{'n': REG[r], 'g': g} for r, g in zip(REG, enc['r'])], 'd': [{'n': KEY[k[1]][k[0]], 'r': REG[k[1]], 'g': g} for k, g in zip(keys, enc['d'])],
       'n': [{'n': NBR[c], 'g': g} for c, g in zip(NBR, enc['n'])]}
s = json.dumps(out, ensure_ascii=False, separators=(',', ':'))
open(OUT, 'w', encoding='utf-8').write(s)
hd = max(shapely.hausdorff_distance(p, shapely.transform(q, lambda a: np.c_[a[:, 0] / Q * KX, a[:, 1] / Q * KY])) for p, q in zip(P, S))
hole = [round(shapely.Polygon(h).area / 1e6, 2) for p in shapely.get_parts(shapely.coverage_union_all(P)) for h in p.interiors]
print(f"{len(keys)} birlik, {len(REG)} viloyat; {len(arcs)} yoy, {sum(map(len, arcs))} nuqta; {len(s) / 1024:.0f} KB; eng katta chetlanish {hd:.0f} m; ichki anklav {hole} km²")
