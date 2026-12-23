/**
 * Hovlidagi ochiq joylar ilovaga ulangan (22.12.2026) — qabul testlari: generator, hujjat, izohlar, hovli rejasi va saqlash bitta rejaga tayanadi.
 * Reja sifati alohida: hovli_joylari.test.ts. Meʼyor: ShNQ 2.07.01-23, 407-band (29-jadval, talab), 418-band (30-jadval, masofa), 414-band
 * (chiqish burchakdan ≥ 20 m); ShNQ 2.07.06-24, 106-band (kirish yoʻli 5,5 m).
 */
import { describe, it, expect } from 'vitest';
import { generate, DEFAULT_GEN, type GenParams, type GenResult } from '../../src/core/generator';
import { sizeGarage } from '../../src/core/garagedoc';
import { derive } from '../../src/core/derive';
import { blankProject, type Garage, type Project } from '../../src/core/doc';
import { exportJSON, importJSON } from '../../src/storage/db';
import { apply } from '../../src/core/commands';
import { landscape, landscapeCached } from '../../src/core/landscape';
import { repairGen } from '../../src/core/normfix';
import { frame, type XY } from '../../src/core/geo';
import { RULES } from '../../src/norms/rules';
import { hit, inR, ringD } from './parkyol_check';

const R = (x0: number, y0: number, x1: number, y1: number): XY[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const H3 = 3, cen = (q: XY[]): XY => [q.reduce((t, p) => t + p[0], 0) / q.length, q.reduce((t, p) => t + p[1], 0) / q.length];
/** yoʻl daha chegarasigacha yetadimi: chegarada yotgan ≥ 5 m qirra */
const reaches = (ways: XY[][], B: XY[]) => ways.some(w => w.some((a, i) => { const b = w[(i + 1) % w.length]; return Math.hypot(b[0] - a[0], b[1] - a[1]) > 5 && ringD(a, B) < 0.05 && ringD(b, B) < 0.05; }));
const gen = (block: XY[], g: Partial<GenParams>, use = 'turar'): GenResult => generate(block, { ...DEFAULT_GEN, parking: 'yer_usti', parkNorm: true, ...g }, H3, { use, aptNet: 65, netToGross: 0.75 });

describe('generator: hovlidagi joylar yangi rejadan', () => {
  for (const [nm, block, g, use, least] of [['perimetr', R(0, 0, 160, 140), { typology: 'perimetr' }, 'turar', 40], ['qatorlar', R(0, 0, 160, 120), { typology: 'qatorlar' }, 'turar', 40], ['savdo markazi', R(0, 0, 200, 150), { typology: 'savdo_blok', maxF: 2 }, 'savdo', 200]] as const) it(`${nm}: joylar soni, izoh va chizma bir xil; yoʻl koʻchagacha yetadi`, () => {
    const r = gen(block, g as Partial<GenParams>, use), p = r.parking!, n = r.notes.join('\n');
    expect(p.spaces).toBe(p.stalls!.length); expect(p.spaces).toBeGreaterThanOrEqual(least); expect(p.spaces).toBeLessThanOrEqual(p.need!);
    expect(n).toContain(`Avtoturargoh (Yer usti): ${p.spaces} joy (`); expect(n).toContain(`Talab: ${p.need} joy (29-jadval`);
    expect(n).toMatch(/Kirish yoʻli: [\d,]+ m, eni 5,5 m \(ShNQ 2\.07\.06-24, 106-band\); chiqish kvartal burchagidan ≥ 20 m \(ShNQ 2\.07\.01-23, 414-band\)/);
    expect(reaches(p.aisles!, block)).toBe(true); expect(p.drive!.length).toBeGreaterThan(0); expect(reaches(p.drive!.map(i => p.aisles![i]), block)).toBe(true);
    for (const q of p.stalls!) for (const s of r.sections) expect(hit(q, s.ring)).toBe(false);
  }, 30_000);
  it('hovliga kirish yoʻq (yopiq kichik perimetr): joy chizilmaydi, sababi izohda', () => {
    const r = gen(R(0, 0, 70, 70), { typology: 'perimetr', setback: 3 }), closed = !r.parking; if (!closed) expect(reaches(r.parking!.aisles!, R(0, 0, 70, 70))).toBe(true);
    else expect(r.notes.join('\n')).toMatch(/Hovliga avtomobil kira olmaydi|hovlida joy yoʻq/);
  }, 30_000);
});

/** 160 × 130 m daha, janubda koʻcha, ikki qatorda toʻrt uy; hovli oʻrtasi boʻsh */
const mk = (o: { floors?: number; site?: 'kocha' | 'qoshni'; use?: string } = {}): { d: Project; g: Garage; fr: ReturnType<typeof frame>; block: XY[]; A: XY[] } => {
  let d = blankProject('t'); const fr = frame(d.origin), G = (r: XY[]) => r.map(fr.toGeo), block = R(0, 0, 160, 130), A = R(5, 5, 155, 125);
  d = apply(d, { type: 'setSite', rings: [G(block)] } as never);
  if (o.site) d = { ...d, siteEdges: o.site };
  d = apply(d, { type: 'setZones', zones: [{ id: 'z1', at: fr.toGeo([80, 65]), use: 'turar' }] } as never);
  d = apply(d, { type: 'replaceGroup', grp: 'z1', sections: [[8, 8], [92, 8], [8, 107], [92, 107]].map(([x, y]) => ({ footprint: G(R(x, y, x + 60, y + 15)), floors: o.floors ?? 9, nonRes: 0, use: o.use ?? 'turar', kind: 'oddiy' })), garage: { kind: 'yer_usti', ring: G(A), levels: 1, spaces: 0, need: 999, module: 'p90' } } as never);
  return { d, g: d.garages[0], fr, block, A };
};
const put = (x: ReturnType<typeof mk>) => { const S = sizeGarage(x.d, x.g, { A: x.A, levels: 1, fit: true })!, patch = S.patch!; return { S: { ...S, patch }, e: apply(x.d, { type: 'updateGarage', id: x.g.id, patch } as never) }; };

describe('hujjat: hovlidagi joylar yakuniy binolardan (sizeGarage)', () => {
  it('talab — panel bilan bir xil, joylar — chizmadan, 30-jadval qoidasi «mos», yoʻl koʻchagacha', () => {
    const x = mk(), { S, e } = put(x), P = S.patch, D = derive(e);
    expect(P.need).toBe(D.parkingReq); expect(P.spaces).toBe(P.stalls!.length); expect(P.levels).toBe(1); expect(P.spaces!).toBeGreaterThanOrEqual(50); expect(D.parkingProv).toBe(P.spaces);
    expect(S.notes.join('\n')).toContain(`Avtoturargoh (Yer usti): ${P.spaces} joy (`); expect(S.notes.join('\n')).toContain(`Talab: ${P.need} joy (29-jadval`);
    expect(RULES.find(r => r.id === 'park-30')!.evaluate(D, e).status).toBe('pass');
    const g = e.garages[0]; expect(reaches(g.aisles!.map(q => q.map(x.fr.toLocal)), x.block)).toBe(true); expect(g.drive!.length).toBeGreaterThan(0); expect(g.islands).toEqual(P.islands); expect(g.trees).toEqual(P.trees); expect(g.sweeps).toEqual(P.sweeps);
  }, 30_000);
  it('binolar pasaysa — talab ham, joylar ham qayta hisoblanadi', () => {
    const a = put(mk({ floors: 9 })).S.patch, b = put(mk({ floors: 1 })).S.patch; expect(b.need!).toBeLessThan(a.need!); expect(b.spaces!).toBeLessThanOrEqual(b.need!); expect(b.spaces).toBe(b.stalls!.length);
  }, 30_000);
  it('boshqa tomonlar qoʻshni hudud boʻlsa — chiqish faqat koʻcha tomonidan', () => {
    const x = mk({ site: 'qoshni' }), N = sizeGarage(x.d, x.g, { A: x.A, levels: 1, fit: true })!; expect(N.patch).toBeNull(); expect(N.notes.join('\n')).toMatch(/Hovliga avtomobil kira olmaydi/);
    const d = apply(x.d, { type: 'addStreet', axis: [[-60, -5], [220, -5]].map(p => x.fr.toGeo(p as XY)), profile: 'otish-8' } as never), y = { ...x, d }, { S } = put(y), W = S.patch.aisles!.map(q => q.map(x.fr.toLocal));
    const cuts = W.flatMap(w => w.filter((a, i) => { const b = w[(i + 1) % w.length]; return Math.hypot(b[0] - a[0], b[1] - a[1]) > 5 && ringD(a, x.block) < 0.05 && ringD(b, x.block) < 0.05; })); expect(cuts.length).toBeGreaterThan(0); expect(cuts.every(p => Math.abs(p[1]) < 0.05)).toBe(true);
  }, 30_000);
  it('saqlab qayta ochilganda koʻkalamzor, daraxt, qoplama, nogironlar joyi va kirish yoʻli yoʻqolmaydi', () => {
    const x = mk(), { e } = put(x), G = (r: XY[]) => r.map(x.fr.toGeo), g0 = { ...e.garages[0], islands: [G(R(20, 60, 22.5, 65.5))], trees: G([[21, 62]]), sweeps: [G([[30, 60], [31, 62], [33, 63]])], cover: 'beton' as const, acc: [0, 1] }, d = { ...e, garages: [g0] }, g = importJSON(exportJSON(d), () => 'e').garages[0];
    for (const k of ['islands', 'trees', 'sweeps', 'cover', 'acc', 'drive', 'stalls', 'aisles'] as const) expect(g[k], k).toEqual(JSON.parse(JSON.stringify(g0[k])));
  }, 30_000);
});

describe('hovli rejasi: turargohlar orasidagi joy hovlida qoladi', () => {
  it('maydoncha, daraxt va maysa turargoh hamda kirish yoʻliga tushmaydi; yongʻin yoʻlagi kirish yoʻlidan foydalana oladi', () => {
    const x = mk({ floors: 12 }), { e } = put(x), y = landscape(e).filter(q => !q.z)[0], g = e.garages[0], L = (qs: [number, number][][]) => qs.map(q => q.map(x.fr.toLocal)), S = L(g.stalls!), W = L(g.aisles!);
    for (const q of y.play) for (const s of [...S, ...W]) expect(hit(q.ring, s, 0.05), q.kind).toBe(false);
    for (const t of y.trees) expect([...S, ...W].some(s => inR(t, s))).toBe(false);
    for (const p of y.green) for (const s of S) expect(inR(cen(s), p[0]) && !p.slice(1).some(h => inR(cen(s), h))).toBe(false);
  }, 30_000);
  it('ikki alohida turargoh oralig‘i — hovli: maysa yoki maydoncha bor', () => {
    const x = mk(), G = (r: XY[]) => r.map(x.fr.toGeo), row = (x0: number, y0: number, n: number) => Array.from({ length: n }, (_, i) => G(R(x0 + i * 2.5, y0, x0 + (i + 1) * 2.5, y0 + 5.5)));
    // chapda va oʻngda bittadan turargoh, oralig‘i 70 m
    const e = apply(x.d, { type: 'updateGarage', id: x.g.id, patch: { spaces: 20, stalls: [...row(12, 62, 10), ...row(123, 62, 10)], aisles: [G(R(12, 56, 37, 62)), G(R(123, 56, 148, 62))] } } as never), y = landscape(e).filter(q => !q.z)[0];
    const at: XY = [80, 65], on = y.green.some(p => inR(at, p[0]) && !p.slice(1).some(h => inR(at, h))) || y.play.some(q => inR(at, q.ring)) || y.paths.some(p => inR(at, p[0])); expect(on).toBe(true);
  }, 30_000);
});

/** egasi (10.12): «Yengil bolsin ogirlashib ketmasin» — hovli obodonlashtirilishi generatsiyada bir marta, tayyor avtoturargoh bilan hisoblanadi */
describe('yengillik: garaj oʻlchamidan oldin hovli hisoblanmaydi', () => {
  it('sizeGarage: talab toʻliq hisobniki bilan bir xil, hovli esa hisoblanmagan', () => {
    const x = mk(), S = sizeGarage(x.d, x.g, { A: x.A, levels: 1, fit: true })!;
    expect(x.d.settings.yards).toBe(true); expect(landscapeCached(x.d)).toBeNull(); expect(S.patch!.need).toBe(derive(x.d).parkingReq);
  }, 30_000);
  it('repairGen: koʻcha koridoridagi avtomatik bino olinadi, hovli esa hisoblanmagan', () => {
    const x = mk(), G = (p: XY) => x.fr.toGeo(p), d = apply(x.d, { type: 'addStreet', axis: [G([8, -40]), G([8, 170])], profile: 'otish-8' } as never);
    expect(derive(d).streetOverlap.map(o => o.bid).sort()).toEqual([x.d.buildings[0].id, x.d.buildings[2].id].sort());
    const e = { ...d, settings: { ...d.settings } }, r = repairGen({ ...e, garages: [...e.garages] }); expect(r.removed).toBe(2); expect(r.doc.buildings.map(b => b.id)).toEqual([x.d.buildings[1].id, x.d.buildings[3].id]);
    expect(landscapeCached(r.doc)).toBeNull();
  }, 30_000);
});
