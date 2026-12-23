import { describe, expect, it } from 'vitest';
// @ts-ignore
import fs from 'node:fs';
import { boglar, etalon, hovli, OPT, type Maydon } from './bog_lib';
import { oqi } from './svg_lib';
import { buildAlbom } from '../../src/bogshunos/albom';
import { albomTili, hozirgiTil, kalit, tarj, tilBilan, yoqlar, type AlbomTil } from '../../src/bogshunos/albomtil';
import { analyze, context } from '../../src/bogshunos/analyze';
import { TIERS, ZONES } from '../../src/bogshunos/catalog';
import { ELEM } from '../../src/bogshunos/dastur';
import { design, VARS } from '../../src/bogshunos/design';
import { FAUNA_CITE, GUILDS, HAB } from '../../src/bogshunos/fauna';
import { bbox } from '../../src/bogshunos/grid';
import { FURN } from '../../src/bogshunos/library';
import { GRP, mergePrices, PRICE0 } from '../../src/bogshunos/narx';
import { h4Areas, qc } from '../../src/bogshunos/nazorat';
import { NET } from '../../src/bogshunos/nets';
import { targets } from '../../src/bogshunos/od';
import { parkNorm } from '../../src/bogshunos/parknorm';
import { reyestrNomi, turNomi } from '../../src/bogshunos/turlar';
import { SPECIES } from '../../src/bogshunos/species';
import { fmt } from '../../src/bogshunos/varaq';

/**
 * Qabul sinovi: albom varaqlari uch tilda (22.12.2026, 3-bosqich «Albom va smeta»). Buyurtmachi va ekspert ruscha yoki inglizcha varaq soʻraydi,
 * tarjimasiz qolgan bitta satr ham butun hujjatga ishonchni pasaytiradi. Shuning uchun:
 *  1) kutubxonadagi har nom (jihoz, qoplama, zona, narx, tarmoq, tur) ikki tilda bor — foydalanuvchi keyin qoʻshgan element ham tarjimasiz chiqmaydi;
 *  2) toʻliq maʼlumotli hovli va bogʻ albomida lugʻatda yoʻq satr qolmaydi, oʻzbekcha «ʻ» harfi uchramaydi.
 */
const TIL: AlbomTil[] = ['ru', 'en'];
const yoq = (t: AlbomTil, s: string[]): string[] => tilBilan(t, () => { yoqlar(); s.filter(Boolean).forEach(tarj); return yoqlar(); });
/** Lotin yozuvida qoladigan atoqli nomlar: xizmat nomi, oʻzbekcha tur nomi yoʻq joyda reyestr nomi, «soʻri» — tarjimasi yoʻq mahalliy jihoz */
const NOMLAR = /Bogʻshunos|[Ss]oʻri/g;

describe('Albom tili: kutubxona nomlari', () => {
  /** smeta varagʻida manba shunday yoziladi (smetavaraq.ts): bosh harf bilan, sanasi oxirida; narxi yoʻq bandda — sababi */
  const manba = (p: (typeof PRICE0)[number]): string => { const s = p.src.charAt(0).toUpperCase() + p.src.slice(1); return p.p == null ? `${s}.` : s + (p.at ? `, ${p.at.replace(/^(\d{4})-(\d{2})$/, '$2.$1')}` : ''); };
  const R: Record<string, string[]> = {
    'jihoz va uskuna': FURN.map(f => f.n), 'yoʻl turi': Object.values(TIERS).map(t => t.n), zona: Object.values(ZONES).map(z => z.n), 'dastur elementi': Object.values(ELEM).map(e => e.n),
    'narx bandi': PRICE0.flatMap(p => [p.n, p.u]), 'narx manbasi': PRICE0.map(manba), 'smeta boʻlimi': Object.values(GRP), tarmoq: Object.values(NET).map(n => n.n), 'yashash muhiti': Object.values(HAB).map(h => h.n),
    'fauna guruhi': GUILDS.flatMap(g => [g.n, g.act]), 'fauna manbasi': [FAUNA_CITE.join(' · ')], variant: VARS.flatMap(v => [v.name, v.desc]),
  };
  for (const t of TIL) it.each(Object.keys(R))(`${t}: %s`, k => { expect(R[k].length).toBeGreaterThan(0); expect(yoq(t, R[k])).toEqual([]); });
  it('daraxt reyestridagi har tur nomi ruscha va inglizcha', () => { const o: string[] = []; for (const t of TIL) tilBilan(t, () => { for (const k of Object.keys(SPECIES)) if (/[ʻʼ]/.test(reyestrNomi(k)) || (t === 'ru' && !/[а-яё]/i.test(reyestrNomi(k)) && reyestrNomi(k) !== SPECIES[k][0])) o.push(`${t}: ${k} → ${reyestrNomi(k)}`); }); expect(o).toEqual([]); });
  it('ekiladigan tur: lotincha nomdan har tilda tushunarli nom', () => { expect(tilBilan('uz', () => turNomi({ lat: 'Platanus orientalis', ru: 'Платан восточный' }))).toMatch(/chinor/i); expect(tilBilan('ru', () => turNomi({ lat: 'Platanus orientalis', ru: 'Платан восточный' }))).toMatch(/Платан/); expect(tilBilan('en', () => turNomi({ lat: 'Platanus orientalis', ru: 'Платан восточный' }))).toMatch(/plane/i); });
});

describe('Albom tili: qoidalar', () => {
  it('interfeys tili → albom tili: oʻzbek va rus oʻzi, qolgani ingliz', () => { expect(['uz', 'ru', 'en', 'kk', 'tr', 'az', 'uk', 'es', 'pt', 'fr'].map(albomTili)).toEqual(['uz', 'ru', 'en', 'en', 'en', 'en', 'en', 'en', 'en', 'en']); });
  it('son yozuvi: ruscha va oʻzbekcha «12 500,5», inglizcha «12,500.5»; foiz belgisi inglizchada songa yopishadi', () => {
    const s = (t: AlbomTil, x: string) => tilBilan(t, () => tarj(x)).replace(/\u00a0/g, ' ');
    expect(s('ru', `${fmt(12500.5, 1)} m²`)).toBe('12 500,5 м²'); expect(s('en', `${fmt(12500.5, 1)} m²`)).toBe('12,500.5 m²'); expect(s('uz', `${fmt(12500.5, 1)} m²`)).toBe('12 500,5 m²'); expect(s('en', '60,2 %')).toBe('60.2%');
  });
  it('xato chiqsa ham til joyiga qaytadi (keyingi albom begona tilda chiqmaydi)', () => { expect(() => tilBilan('ru', () => { throw new Error('x'); })).toThrow(); expect(hozirgiTil()).toBe('uz'); });
  it('lugʻat fayli: bitta kalit — bitta qator, takror yoʻq, oʻrinbosarlar soni teng, inglizchada kirill harfi yoʻq', () => {
    const raw = fs.readFileSync('src/bogshunos/albomtil.json', 'utf8') as string, J = JSON.parse(raw) as Record<string, [string, string]>, q = raw.split('\n').filter(x => x.startsWith(' "')), xato: string[] = [];
    expect(q.length).toBe(Object.keys(J).length);
    for (const [k, [ru, en]] of Object.entries(J)) { const n = (k.match(/#/g) ?? []).length + (k.match(/@/g) ?? []).length;
      if (!ru || !en) xato.push(`boʻsh: ${k}`); if (/[а-яё]/i.test(en)) xato.push(`inglizchada kirill: ${en}`); if (k !== kalit(k)) xato.push(`kalitda son: ${k}`);
      for (const t of [ru, en]) { const b = [...t.matchAll(/\{(\d+)\}/g)].map(x => +x[1]); if (b.some(i => i < 1 || i > n)) xato.push(`{n} chegaradan tashqari: ${t}`); if (!b.length && (t.match(/#|@/g) ?? []).length !== n) xato.push(`oʻrinbosar soni: ${k} → ${t}`); } }
    expect(xato).toEqual([]);
  });
});

/* ---- toʻliq maʼlumotli hudud: relyef, mavjud tarmoqlar, texnik shartlar, mavjud daraxtlar, dastur topshirigʻi ---- */
function boyit(site: Maydon['site'], data: Maydon['data'], qiya: number): void {
  const b = bbox(site.boundary), st = 5, x0 = b[0] - 60, y0 = b[1] - 60, nx = Math.ceil((b[2] - b[0] + 120) / st) + 1, ny = Math.ceil((b[3] - b[1] + 120) / st) + 1, z = new Float32Array(nx * ny);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) z[j * nx + i] = 430 + j * st * qiya + 3 * Math.sin(i * st / 60) * Math.cos(j * st / 45);
  data.dem = { x0, y0, step: st, nx, ny, z: Array.from(z), src: 'AWS Terrain Tiles (Terrarium, SRTM ~30 m) — sirt modeli, P' };
  const y = (b[1] + b[3]) / 2; data.nets = [{ kind: 'suv', g: [[b[0], y], [b[2], y]], src: 'x', exist: true }] as unknown as typeof data.nets;
  data.tu = [['suv', 12, 'm³/soat'], ['kanal', 10, 'm³/soat'], ['elektr', 60, 'kVt'], ['sugorish', 20, 'm³/soat'], ['aloqa', 1, 'port']].map(([kind, cap, unit], i) => ({ kind, p: [b[0] + (b[2] - b[0]) * (i + 1) / 6, b[1]], cap, unit })) as unknown as typeof data.tu;
  const T = ['Yuksak aylant', 'Sharq chinori', 'Oq tut', 'Archa', 'Kashtan'], D = [55, 30, 45, 18, 60];
  for (let i = 0; i < 24; i++) data.trees.push({ p: [b[0] + (b[2] - b[0]) * ((i % 6) + 0.5) / 6, b[1] + (b[3] - b[1]) * (Math.floor(i / 6) + 0.5) / 4], sp: T[i % 5], d: D[i % 5], c: 5, h: 8, v: true } as unknown as (typeof data.trees)[number]);
}
const BRIEF = { goal: '', budget: 5000, users: ['bolalar', 'oila', 'yoshlar', 'keksalar', 'sport', 'mgn', 'sayyoh', 'ishchi'], keep: '' };
const tekshir = (M: Maydon, joy: string): void => { for (const t of TIL) for (const v of ['A', 'B', 'C'] as const) {
  yoqlar(); const A = buildAlbom({ site: M.site, data: M.data, C: M.C, A: M.A, cls: M.cls, D: M.DO, chosen: v, date: '22.12.2026', til: t, prices: mergePrices(undefined), brief: BRIEF } as unknown as Parameters<typeof buildAlbom>[0]);
  expect(yoqlar().map(kalit), `${joy} ${v} ${t}: lugʻatda yoʻq`).toEqual([]); expect(hozirgiTil()).toBe('uz');
  const nom = M.site.name, matn = A.flatMap(s => oqi(s.svg).matn.map(x => `${s.id}: ${x.s}`)).filter(x => !x.includes(nom)), uz = matn.filter(x => /[ʻʼ]/.test(x.replace(NOMLAR, '')));
  expect(uz, `${joy} ${v} ${t}: oʻzbekcha qolgan`).toEqual([]); for (const s of A) expect(s.title, s.id).not.toMatch(/[ʻʼ]/);
} };
describe('Albom tili: toʻliq maʼlumotli albom', () => {
  it('hovli (relyef, tarmoq, texnik shart va mavjud daraxt bilan)', async () => {
    const H = await hovli(etalon('etalon-yt'), 'hovli:1'); boyit(H.site, H.data, 0.08);
    const C = context(H.site, H.data), { A, cls } = analyze(H.site, H.data, C, OPT), T = targets(C, H.data), N = parkNorm(H.site, true), have = h4Areas({ bolalar: C.playgrounds.flat(), sport_mavjud: C.pitches.flat(), ...Object.fromEntries((C.mrZones ?? []).map(z => [z.k, z.mp])) }); void have;
    const DO = Object.fromEntries(VARS.map(v => [v.id, design(C, A, T.attr, T.inner, v, { kind: H.site.kind, hovli: true, pods: H.pods })])) as Maydon['DO']; for (const d of Object.values(DO)) d.V.qc = qc(C, A, d, { norm: N, hovli: true, pop: H.pop, pods: H.pods });
    tekshir({ ...H, C, A, cls, DO }, 'hovli');
  }, 60000);
  it('bogʻ (relyef, tarmoq, texnik shart va mavjud daraxt bilan)', () => {
    const M = boglar()[0].yukla(); boyit(M.site, M.data, 0.03);
    const C = context(M.site, M.data), { A, cls } = analyze(M.site, M.data, C, OPT), T = targets(C, M.data), DO = Object.fromEntries(VARS.map(v => [v.id, design(C, A, T.attr, T.inner, v, { kind: M.site.kind })])) as Maydon['DO'];
    for (const d of Object.values(DO)) d.V.qc = qc(C, A, d, { norm: parkNorm(M.site, false), hovli: false, pop: 0 });
    tekshir({ ...M, C, A, cls, DO }, 'bogʻ');
  }, 90000);
});
