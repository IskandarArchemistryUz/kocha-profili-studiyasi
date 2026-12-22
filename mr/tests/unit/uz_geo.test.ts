import { describe, it, expect, beforeAll } from 'vitest';
import GEOJ from '../../public/chizmadon/uz-geo.json';
import WORLDJ from '../../public/chizmadon/world.json';
import { dName, geoLod, rName, resolve, setGeo, setWorld, UZ_R, type Area, type Geom, type LL, type UzGeo, type UzTopo } from '../../src/chizmadon/location';
import { hududPage, hudBlok, hudK, hudWaitPage } from '../../src/chizmadon/albom/hudud';
import { albomPlans } from '../../src/chizmadon/albom';
import { buildAlbum } from '../../src/chizmadon/album';
import { familyById, paginate, type Material } from '../../src/chizmadon/autolayout';
import { LAYOUTS } from '../../src/chizmadon/layouts';
import { setLang } from '../../src/i18n';
import { siteMaterials } from '../../src/chizmadon/materials';

/**
 * 22.12 (egasi: «hudud, tuman, respublika geometriyasi bir-birini ichiga toʻliq tushmayapti … viloyat ichiga Toshkent qoʻyilsa qiyshiq boʻlib
 * notoʻgʻri ustiga tushib qoladi, Toshkent ustiga Toshkent tumani kelesini qoʻysang ham»). Sabab: davlat, viloyat va tuman chegaralari uch xil
 * manbadan, har biri alohida soddalashtirilgan edi. Endi bitta topologiya: har chegara yoyi faylda bir marta, hamma daraja oʻsha yoyga havola qiladi.
 */
const T = GEOJ as unknown as UzTopo;
let G: UzGeo;
beforeAll(() => { (globalThis as { document?: unknown }).document ??= { documentElement: {} }; void setLang('uz'); G = setGeo(JSON.parse(JSON.stringify(GEOJ))); setWorld(JSON.parse(JSON.stringify(WORLDJ)) as Area[]); });
const ids = (g: number[][][]) => g.flat(2), abs = (i: number) => (i < 0 ? ~i : i);
const polys = (g: Geom): LL[][][] => (g.type === 'Polygon' ? [g.coordinates] : g.coordinates);
/** teng yuzali proyeksiyadagi maydon, km² — hamma daraja uchun bir xil formula */
const km2 = (g: Geom): number => { const R = 6371.0088, D = Math.PI / 180; let A = 0; for (const p of polys(g)) p.forEach((r, k) => { let s = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) s += (r[i][0] - r[j][0]) * D * (Math.sin(r[i][1] * D) + Math.sin(r[j][1] * D)); A += (k ? -1 : 1) * Math.abs(s / 2); }); return A * R * R; };

describe('Oʻzbekiston chegaralari — bitta topologiya', () => {
  it('14 viloyat va shahar, 207 tuman va shahar; hammasining oʻzbekcha nomi bor', () => {
    expect(T.v).toBe(2); expect(G.r).toHaveLength(14); expect(G.d).toHaveLength(207);
    for (const r of G.r) { expect(UZ_R[r.n], r.n).toBeTruthy(); expect(G.d.some(d => d.r === r.n), r.n).toBe(true); }
    for (const d of G.d) expect(dName(d.n), d.n).toMatch(/ (tumani|shahri)$/);
  });
  it('viloyat chegarasi aynan oʻz tumanlari yoylaridan, davlat chegarasi — viloyatlarnikidan yigʻilgan', () => {
    for (const r of T.r) { const own = new Set(T.d.filter(d => d.r === r.n).flatMap(d => ids(d.g).map(abs))); for (const i of ids(r.g)) expect(own.has(abs(i)), `${r.n}: yoy ${i}`).toBe(true); }
    const reg = new Set(T.r.flatMap(r => ids(r.g).map(abs))); for (const i of ids(T.c)) expect(reg.has(abs(i)), `davlat: yoy ${i}`).toBe(true);
  });
  it('davlat chegarasidagi yoy bitta tumanda, ichki yoy roppa-rosa ikki tumanda (oraliq ham, ustma-ustlik ham yoʻq)', () => {
    const use = new Map<number, number>(); for (const d of T.d) for (const i of ids(d.g)) use.set(abs(i), (use.get(abs(i)) ?? 0) + 1);
    const davlat = new Set(ids(T.c).map(abs));
    for (const [k, n] of use) expect(n, `yoy ${k}`).toBe(davlat.has(k) ? 1 : 2);
  });
  it('maydonlar: tumanlar yigʻindisi = viloyat, viloyatlar yigʻindisi = davlat (447–450 ming km²)', () => {
    let all = 0;
    for (const r of G.r) { const a = km2(r.g), s = G.d.filter(d => d.r === r.n).reduce((t, d) => t + km2(d.g), 0); expect(Math.abs(s - a) / a, r.n).toBeLessThan(1e-6); all += a; }
    const c = km2(G.c); expect(Math.abs(all - c) / c).toBeLessThan(1e-6); expect(c).toBeGreaterThan(445000); expect(c).toBeLessThan(451000);
  });
  it('siyrak nusxada ham (kichik masshtab) qoʻshni shakllar aynan mos: maydonlar yigʻindisi buzilmaydi', () => {
    for (const tol of [500, 2000]) { const L = geoLod(tol)!, c = km2(L.c), s = L.d.reduce((t, d) => t + km2(d.g), 0); expect(L).not.toBe(G); expect(Math.abs(s - c) / c, `${tol} m`).toBeLessThan(1e-6); }
  });
  it('tayanch nuqtalar oʻz tumani va viloyatida', () => {
    const P: [string, number, number, string, string][] = [
      ['Keles yonidagi uchastka', 41.3861, 69.2048, 'Toshkent tumani', 'Toshkent viloyati'], ['Yunusobod', 41.3667, 69.289, 'Yunusobod tumani', 'Toshkent shahri'], ['Chilonzor', 41.275, 69.204, 'Chilonzor tumani', 'Toshkent shahri'],
      ['Yangi Toshkent', 41.26, 69.46, 'Yangi Toshkent tumani', 'Toshkent shahri'], ['Chirchiq', 41.4689, 69.5822, 'Chirchiq shahri', 'Toshkent viloyati'], ['Registon', 39.6547, 66.9758, 'Samarqand shahri', 'Samarqand viloyati'],
      ['Ark', 39.7776, 64.4107, 'Buxoro shahri', 'Buxoro viloyati'], ['Ichan qalʼa', 41.3783, 60.3639, 'Xiva shahri', 'Xorazm viloyati'], ['Termiz', 37.2242, 67.2783, 'Termiz shahri', 'Surxondaryo viloyati'],
      ['Namangan', 40.9983, 71.6726, 'Namangan shahri', 'Namangan viloyati'], ['Fargʻona', 40.3864, 71.7864, 'Fargʻona shahri', 'Fargʻona viloyati'], ['Moʻynoq', 43.7683, 59.0214, 'Moʻynoq tumani', 'Qoraqalpogʻiston Respublikasi']];
    for (const [nom, la, lo, t, v] of P) { const R = resolve(la, lo); expect(dName(R.dis!.n), nom).toBe(t); expect(rName(R.reg!.n), nom).toBe(v); }
  });
});

describe('Albom: «Hudud va iqlim» sahifasi', () => {
  const tr = (s: string) => s, page = (la: number, lo: number, site: LL[][] = [], ha: number | null = null) => hududPage({ R: resolve(la, lo), site, ha }, tr, 'h')!;
  /** oyna ichidagi yoʻllar soni va sahifadagi yozuvlar */
  const texts = (s: string) => [...s.matchAll(/<text x="([-\d.]+)" y="([-\d.]+)" font-size="([\d.]+)"[^>]*?(text-anchor="(\w+)")?[^>]*>([^<]+)<\/text>/g)].map(m => m[6].replace(/&amp;/g, '&'));
  it('Toshkent tumanidagi uchastka: uchta oyna — davlat, viloyat, tuman; Toshkent shahri va tuman nomi yozilgan', () => {
    const d = 0.006, s = page(41.3861, 69.2048, [[[69.2048 - d, 41.3861 - d], [69.2048 + d, 41.3861 - d], [69.2048 + d, 41.3861 + d], [69.2048 - d, 41.3861 + d]]], 69.2), t = texts(s);
    expect(s).not.toMatch(/NaN|undefined|Infinity/);
    expect((s.match(/<clipPath /g) ?? []).length).toBe(3);
    for (const x of ['Oʻzbekiston Respublikasi', 'Toshkent viloyati', 'Toshkent tumani', 'Uchastka, 69,2 ga']) expect(t, x).toContain(x);
    expect(t.some(x => x.includes('Toshkent shahri')), 'viloyat ichidagi shahar nomi').toBe(true);
    expect(t.filter(x => /^M 1:[\d\s\u00a0]+000$/.test(x)).length).toBe(3);   // har oynaning oʻz masshtabi
  });
  it('istalgan hududda buzilmaydi: 14 viloyat markazi va chet el (ikki oyna)', () => {
    for (const [la, lo] of [[40.7821, 72.3442], [39.7776, 64.4107], [42.4531, 59.6103], [37.2242, 67.2783], [43.7683, 59.0214], [41.26, 69.46]]) { const s = page(la, lo); expect(s).not.toMatch(/NaN|undefined|Infinity/); expect((s.match(/<clipPath /g) ?? []).length).toBe(3); }
    for (const [la, lo] of [[50.45, 30.52], [-33.87, 151.21], [43.24, 76.9]]) { const s = page(la, lo); expect(s).not.toMatch(/NaN|undefined|Infinity/); expect((s.match(/<clipPath /g) ?? []).length).toBe(2); expect(texts(s)).toContain('Qoʻshni davlatlar'); }
  });
  const R = () => resolve(41.3861, 69.2048), hud = (): Material => ({ id: 'p:page:a:hud', name: 'Hudud va iqlim', title: 'Hudud va iqlim', role: 'page', visible: true, accent: null, scale: 1, render: () => '<g data-xarita="1"/>' });
  const mats = (sets: Parameters<typeof siteMaterials>[1] = {}) => [hud(), ...siteMaterials(R, sets)];
  it('faqat «Loyiha albomi» maketida ishlatiladi: unda uchta alohida xarita oʻrniga bitta sahifa, boshqa maketlar oʻzgarmagan', () => {
    const on = (id: string) => paginate(familyById(id), mats()).pages.flatMap(p => [...p.assign.values()].map(e => e.id));
    const la = on('la'); expect(la).toContain('p:page:a:hud'); expect(la.filter(x => /^loc/.test(x))).toEqual([]);
    for (const f of LAYOUTS.families.filter(x => !x.seq)) expect(on(f.id), f.id).not.toContain('p:page:a:hud');
  });
  /** «Hudud va iqlim» varagʻi: katak → material */
  const varaq = (sets: Parameters<typeof siteMaterials>[1] = {}, force: Record<number, string> = {}) => {
    const A = buildAlbum({ fam: familyById('la'), fmt: 'A3L', pal: 'arch', mats: mats(sets), R: R(), force }), P = A.pages.filter(p => /^la-(hudud|site)$/.test(p.fill.page.id));
    return { A, P, ids: P.map(p => [...p.fill.assign.values()].map(e => e.id)), svg: P[0].svg.replace(/&#39;/g, "'") };
  };
  it('quyosh yoʻli, pasport va xulosa — xaritalar ostida oʻz kataklarida: tanlanadi, almashtiriladi, oʻchiriladi', () => {
    const v = varaq(); expect(v.P).toHaveLength(1); expect(v.P[0].fill.page.id).toBe('la-hudud');
    expect(v.ids[0].sort()).toEqual(['izoh', 'p:page:a:hud', 'pass', 'sun']);
    expect(v.svg).not.toMatch(/NaN|undefined|Infinity/);
    for (const t of ['Quyosh yoʻli', '22-iyun', 'Hudud pasporti', 'Toshkent tumani', 'Loyihaga xulosa']) expect(v.svg, t).toContain(t);
    // joylashuv xaritalari va ularning belgilari shu varaqda hisoblanadi («joy topilmadi» emas), belgilar matn katagiga tushib qolmaydi
    expect(v.P[0].fill.incl?.filter(x => /^(loc\d|legend)$/.test(x)).sort()).toEqual(['legend', 'loc0', 'loc1', 'loc2']);
    // oʻchirilgan boʻlak varaqdan ketadi, qolganlari joyida
    expect(varaq({ izoh: { visible: false } }).ids[0].sort()).toEqual(['p:page:a:hud', 'pass', 'sun']);
  });
  it('xulosa matni qoʻlda tahrirlangan boʻlsa, varaqda oʻsha matn turadi; uzun matn katakdan chiqmaydi', () => {
    const v = varaq({ izoh: { text: 'Hudud markazda, transport bilan yaxshi bogʻlangan.', title: 'Mening xulosam' } });
    expect(v.svg).toContain('Hudud markazda, transport'); expect(v.svg).toContain('Mening xulosam'); expect(v.svg).toContain('qoʻlda tahrirlangan'); expect(v.svg).not.toContain('Loyihaga xulosa');
    const r = v.P[0].cells.find(c => c.el === 'izoh')!.r, H = hudK(v.P[0].cells.find(c => c.el === 'p:page:a:hud')!.r);
    const b = hudBlok({ kind: 'note', title: 'x', text: 'Uzun qoʻlda yozilgan xulosa matni. '.repeat(40) }, r, H, R(), s => s)!, ys = [...b.matchAll(/ y="([\d.]+)"/g)].map(m => Number(m[1]) * H.k);
    expect(Math.max(...ys)).toBeLessThanOrEqual(r.h);
  });
  it('chet eldagi joy: dunyo xaritasi hali yuklanmagan yoki nuqta dengizda boʻlsa ham pasport chiziladi, varaq yiqilmaydi', () => {
    const r = varaq().P[0].cells.find(c => c.el === 'pass')!.r, H = { k: 0.32, x: 14 }, el = { kind: 'passport', title: 'Hudud pasporti' };
    // tarmoq hali javob bermagan: davlat nomi oʻrnida «—» (oldin varaq yigʻish xato bilan toʻxtab, tanlangan joy almashmay qolardi)
    const kutish = hudBlok(el, r, H, { ...resolve(-33.87, 151.21), country: null, cn: '—' }, s => s)!;
    expect(kutish).toContain('33.8700° S'); expect(kutish).toContain('>—</text>');
    const den = resolve(0, -30); expect(den.country).toBeNull(); expect(hudBlok(el, r, H, den, s => s)).toContain('Okean');
    expect(hudWaitPage(s => s, den)).toContain('Okean');   // «yuklanmoqda…» boʻlib qolib ketmaydi
  });
  it('xaritalar Chizmadonda tanlangan joydan chiziladi: loyiha nuqtasidan boshqa joyda uchastka chegarasi oʻrnida nuqta', () => {
    const S = (origin: LL, rings?: LL[][]) => albomPlans(() => null, s => s, { joy: () => ({ origin, site: rings ? { rings } : undefined }) }).find(p => p.id === 'p:page:a:hud')!.get()!.svg;
    const sam = S([66.96, 39.65]); expect(sam).toContain('Samarqand viloyati'); expect(sam).not.toMatch(/Toshkent tumani|NaN|undefined/);
    expect(S([151.21, -33.87])).toContain('Avstraliya');
  });
  it('eski hudud varagʻi qoʻlda oʻzgartirilib qotirilgan albomda oʻsha varaq qoladi, yangi sahifa ikkinchi marta qoʻshilmaydi', () => {
    const v = varaq({}, { 0: 'la-site' });
    expect(v.P.map(p => p.fill.page.id)).toEqual(['la-site']); expect(v.A.pages.flatMap(p => [...p.fill.assign.values()].map(e => e.id))).not.toContain('p:page:a:hud');
    expect(v.ids[0]).toEqual(expect.arrayContaining(['loc0', 'loc1', 'loc2', 'sun', 'pass', 'izoh']));
  });
});
