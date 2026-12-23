// @ts-ignore
import fs from 'node:fs';
import { mergeMr, mrCandidates, mrCtx } from '../../src/bogshunos/frommr';
import { context, analyze, type Ctx, type Analysis } from '../../src/bogshunos/analyze';
import { design, VARS, type DesignOut } from '../../src/bogshunos/design';
import { targets } from '../../src/bogshunos/od';
import { suggestHovli } from '../../src/bogshunos/dastur';
import { parkNorm } from '../../src/bogshunos/parknorm';
import { projNorm } from '../../src/core/projnorm';
import { fromRaw, type RawPack, type RawRels } from '../../src/bogshunos/raw';
import { h4Areas } from '../../src/bogshunos/nazorat';
import { frame } from '../../src/core/geo';
import type { Project } from '../../src/core/doc';
import type { BgData, BgSite, MPoly, XY } from '../../src/bogshunos/types';

/** Bogʻshunos sinovlari uchun yordamchi: etalon loyihadagi hovlini sahifadagi kabi (main.ts) yuklab, uch variantni hisoblaydi */
type LL = [number, number];
export const etalon = (f: string): Project => JSON.parse(fs.readFileSync(`tests/fixtures/etalon/${f}.archemistry.json`, 'utf8')).project;
export const OPT = { canalStrip: 12, shore: 10, noise: 40, s: [0.35, 0.45] as [number, number], k: 2 };

const pin = (q: XY, r: XY[]) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const a = r[i], b = r[j]; if ((a[1] > q[1]) !== (b[1] > q[1]) && q[0] < (b[0] - a[0]) * (q[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
const segD = (p: XY, a: XY, b: XY) => { const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy || 1e-9, t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L)); return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy); };
/** nuqtadan halqagacha masofa (ichida — 0) */
export const nuqtaHalqa = (p: XY, r: XY[]): number => { if (pin(p, r)) return 0; let m = Infinity; for (let i = 0; i < r.length; i++) m = Math.min(m, segD(p, r[i], r[(i + 1) % r.length])); return m; };
/** ikki halqa orasidagi eng kam masofa (kesishsa yoki ichida boʻlsa — 0) */
export const halqaHalqa = (A: XY[], B: XY[]): number => { let m = Infinity; for (const p of A) m = Math.min(m, nuqtaHalqa(p, B)); for (const p of B) m = Math.min(m, nuqtaHalqa(p, A)); return m; };
export const yuza = (mp: MPoly): number => { const a = (r: XY[]) => { let s = 0; for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length]; s += p[0] * q[1] - q[0] * p[1]; } return Math.abs(s) / 2; }; return mp.reduce((t, pg) => t + a(pg[0]) - pg.slice(1).reduce((u, h) => u + a(h), 0), 0); };

export interface Hovli { site: BgSite; data: BgData; C: Ctx; A: Analysis; cls: Uint8Array; pods: XY[]; pop: number; uylar: XY[][]; DO: Record<'A' | 'B' | 'C', DesignOut> }
/** Sahifadagi kabi (main.ts loadData), faqat OSM, daraxt reyestri va relyefsiz */
export async function hovliMalumot(doc: Project, id: string): Promise<{ site: BgSite; data: BgData; uylar: XY[][] }> {
  const c = mrCandidates(doc).find(x => x.id === id)!, X = (await mrCtx(doc, id))!, ring = c.ring as LL[];
  const o: LL = [+(ring.reduce((a, p) => a + p[0], 0) / ring.length).toFixed(7), +(ring.reduce((a, p) => a + p[1], 0) / ring.length).toFixed(7)], F = frame(o);
  const site = { name: c.name, place: 'Toshkent', origin: o, boundary: ring.map(p => F.toLocal(p) as XY), kind: 'turarjoy', tarixiy: false, rekonstruksiya: false, src: `MR ${id}`, ...(projNorm(doc) === 'UA' ? { ua: true } : {}) } as BgSite;
  const d: BgData = { at: '', osm: [], trees: [], dem: null, pop: [], popSrc: '', nets: [], tu: [] }; mergeMr(d, X, F);
  return { site, data: d, uylar: X.blds.map(b => b.ring.map(q => F.toLocal(q) as XY)) };
}
export async function hovli(doc: Project, id: string): Promise<Hovli> {
  const { site, data, uylar } = await hovliMalumot(doc, id), C = context(site, data), { A, cls } = analyze(site, data, C, OPT), T = targets(C, data);
  const pods = T.attr.filter(a => a.name.startsWith('Turar joy (podyezd')).map(a => a.p), pop = data.pop.reduce((s, c) => s + c.n, 0);
  const have = h4Areas({ bolalar: C.playgrounds.flat(), sport_mavjud: C.pitches.flat(), ...Object.fromEntries((C.mrZones ?? []).map(z => [z.k, z.mp])) });
  const N = parkNorm(site, true), prog = suggestHovli(pop, have, A.areaHa, { play: N.play, tab: N.playTab }).prog;
  const DO = Object.fromEntries(VARS.map(v => [v.id, design(C, A, T.attr, T.inner, v, { prog, kind: site.kind, hovli: true, pods })])) as Hovli['DO'];
  return { site, data, C, A, cls, pods, pop, uylar, DO };
}

/** Smeta va albom sinovlari uchun umumiy koʻrinish: hovli ham, bogʻ ham */
export type Maydon = Pick<Hovli, 'site' | 'data' | 'C' | 'A' | 'cls' | 'DO'>;
/** Repodagi 7 bogʻ namunasi (bogshunos_tarmoq sinovidagi kabi: relyef va aholi yoʻq) */
export function boglar(): { name: string; yukla: () => Maydon }[] {
  const TARIXIY = /skver|xiyobon|сквер|аллея|square|memorial|мемориал|yodgorlik|xotira/i, F = JSON.parse(fs.readFileSync('tests/fixtures/bogshunos/boglar.json', 'utf8')) as Record<string, { name: string; place: string; raw: RawPack; rels: RawRels; pop: [number, number, number][] }>;
  return Object.values(F).map(b => ({ name: b.name, yukla: () => { const { site, data } = fromRaw(b.raw, b.rels, b.pop, { kind: 'tuman', place: b.place }); (site as { tarixiy?: boolean }).tarixiy = TARIXIY.test(b.name);
    const C = context(site, data), { A, cls } = analyze(site, data, C, OPT), T = targets(C, data);
    return { site, data, C, A, cls, DO: Object.fromEntries(VARS.map(v => [v.id, design(C, A, T.attr, T.inner, v, { kind: site.kind, tarixiy: !!site.tarixiy })])) as Hovli['DO'] }; } }));
}
