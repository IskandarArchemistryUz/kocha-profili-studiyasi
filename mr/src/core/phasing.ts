/**
 * 12.11 (eski navbat, 6-band): qurilish navbatlarini taklif qilish. Norma: ShNQ 2.07.01-23, 195 va 410-bandlar (navbatlab qurish).
 * Usul (AMALIYOT, egasi tasdiqlagan — `claude/albom-boblar-kcap-06-11.md`, `claude/cheklovlar-navbat-narx-arxitektura.md` 6-boʻlim):
 *  1) infratuzilma birinchi — loyiha koʻchalari 1-navbatda (binolar navbatiga bogʻlanmaydi);
 *  2) har parselga kirish — mavjud koʻchadan yoki oldingi navbat koʻchasidan: tashqi chegaraga (mavjud koʻchaga) yaqin kvartallardan ichkariga;
 *  3) qurilish transporti aholi yashayotgan parsellar orqali oʻtmaydi — keyingi navbatlar oldingilarning ortida (ichkarida) emas, loyiha koʻchalari orqali;
 *  4) ijtimoiy obyektlar (maktab, MTM, poliklinika) uy bilan bir navbatda — 1-navbatda;
 *  5) har navbatda umumiy maydon (GFA) taxminan teng.
 * Kvartal — bir butun (bitta navbatda); kvartallar navbatlar sonidan kam boʻlsa — binolar alohida.
 */
import type { Project } from './doc';
import { frame, centroid, area, type XY } from './geo';
import { computePlan, pointIn } from './plan';
import { useDef } from './uses';

const segD = (p: XY, a: XY, b: XY) => { const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy, t = L ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L)) : 0; return Math.hypot(a[0] + dx * t - p[0], a[1] + dy * t - p[1]); };

export interface StagePlan { stage: Map<string, number>; groups: { ids: string[]; gfa: number; dist: number; social: boolean; stage: number }[] }

/** Binolarni n navbatga taqsimlash (n = 2…5) */
export function proposeStages(doc: Project, n: number): StagePlan {
  n = Math.max(1, Math.min(5, Math.round(n)));
  const fr = frame(doc.origin), plan = computePlan(doc), site = doc.site?.rings[0].map(fr.toLocal) ?? null;
  const bs = doc.buildings.filter(b => b.floors > 0);
  const byKey = new Map<string, typeof bs>();
  for (const b of bs) { const c = centroid(b.footprint.map(fr.toLocal)), bi = plan.blocks.findIndex(k => pointIn(c, k.rings)); const key = bi >= 0 ? `k${bi}` : `b${b.id}`; byKey.set(key, [...(byKey.get(key) ?? []), b]); }
  const edgeDist = (p: XY) => { if (!site) return 0; let m = Infinity; for (let i = 0; i < site.length; i++) m = Math.min(m, segD(p, site[i], site[(i + 1) % site.length])); return m; };
  // kvartallar navbatlar sonidan kam boʻlsa (masalan, butun uchastka bitta kvartal) — har bino alohida guruh
  let keys = [...byKey.values()];
  if (keys.filter(g => !g.every(b => useDef(b.use).group === 'Ijtimoiy')).length < n) keys = bs.map(b => [b]);
  const groups = keys.map(g => {
    const rs = g.map(b => b.footprint.map(fr.toLocal)), gfa = g.reduce((t, b, i) => t + Math.abs(area(rs[i])) * b.floors, 0);
    const dist = Math.min(...rs.flatMap(r => r.map(edgeDist)));
    const social = g.every(b => useDef(b.use).group === 'Ijtimoiy');
    return { ids: g.map(b => b.id), gfa, dist, social, stage: 1 };
  });
  const res = groups.filter(g => !g.social).sort((a, b) => a.dist - b.dist || b.gfa - a.gfa);
  const tot = res.reduce((t, g) => t + g.gfa, 0) || 1; let acc = 0;
  for (const g of res) { g.stage = Math.min(n, Math.floor((acc + g.gfa / 2) / (tot / n)) + 1); acc += g.gfa; }
  const stage = new Map<string, number>();
  for (const g of groups) for (const id of g.ids) { const b = bs.find(x => x.id === id)!; stage.set(id, useDef(b.use).group === 'Ijtimoiy' ? 1 : g.stage); }
  return { stage, groups };
}

/** 06.12 (B4, E4): navbat — iqtisodiy navbat ham. Foydalanuvchi navbat belgilamagan boʻlsa (barcha bino `stage` boʻsh) — taklif oʻzi ishlaydi:
 *  navbatlar soni yalpi maydondan (`STAGE_GFA0`), taqsimot — `proposeStages`. Qoʻlda belgilangan navbat (birorta binoda `stage` ≥ 2) hamma joyda ustun.
 *  Bitta manba: panel, pul oqimi, «Qurilish navbati» varagʻi va albom bir xil xaritadan oʻqiydi (`stagePlan`). */
export const STAGE_GFA0 = { m2: 40_000, src: 'Namuna (P): bir navbat ≈ 40 ming m² yalpi maydon (≈ 400–500 xonadon), 2 yil qurilish — oʻrta quruvchi quvvati; Toshkent manbasi yoʻq, kompaniya oʻz navbatlarini belgilaydi' };
/** Taklif qilinadigan navbatlar soni (1–5) — yalpi maydondan */
export const autoStageCount = (gfa: number): number => Math.max(1, Math.min(5, Math.ceil(gfa / STAGE_GFA0.m2)));

export interface StageEff {
  /** bino id → navbat (1–5) */
  map: Map<string, number>;
  /** taklif — qoʻlda belgilanmagan va navbatlar soni tanlanmagan (`flow.phases`) */
  auto: boolean;
  /** navbatlar soni */
  n: number;
  /** navbatlar: raqam, binolar soni, yalpi maydon */
  list: { st: number; n: number; gfa: number }[];
}
const EFF = new WeakMap<Project, StageEff>();
/** Amaldagi navbatlar — qoʻlda yoki taklif (hujjat obyekti boʻyicha kesh, `deriveMemo` kabi) */
export function stagePlan(doc: Project): StageEff {
  let e = EFF.get(doc); if (e) return e;
  const fr = frame(doc.origin), bs = doc.buildings.filter(b => b.floors > 0);
  const gfaOf = (b: Project['buildings'][number]) => Math.abs(area(b.footprint.map(fr.toLocal))) * b.floors;
  const manual = bs.some(b => (b.stage ?? 1) >= 2), ph = doc.settings.cost?.feas?.flow?.phases, chosen = typeof ph === 'number' && ph >= 1 && ph <= 5 ? Math.round(ph) : null;
  const map = new Map<string, number>();
  if (manual) for (const b of bs) map.set(b.id, Math.max(1, Math.min(5, Math.round(b.stage ?? 1))));
  else {
    const n = chosen ?? autoStageCount(bs.reduce((t, b) => t + gfaOf(b), 0));
    if (n > 1) for (const [id, st] of proposeStages(doc, n).stage) map.set(id, st); else for (const b of bs) map.set(b.id, 1);
  }
  const used = [...new Set(map.values())].sort((a, b) => a - b);
  const list = used.map(st => { const xs = bs.filter(b => map.get(b.id) === st); return { st, n: xs.length, gfa: xs.reduce((t, b) => t + gfaOf(b), 0) }; });
  e = { map, auto: !manual && chosen == null, n: Math.max(1, used.length), list };
  EFF.set(doc, e); return e;
}
/** Binoning amaldagi navbati (1–5) */
export const stageOfEff = (doc: Project, b: { id?: string; stage?: number }): number => (b.id != null ? stagePlan(doc).map.get(b.id) : undefined) ?? Math.max(1, Math.min(5, Math.round(b.stage ?? 1)));

/** 06.12 (sinov): navbat boʻyicha xonadonlar — butun loyiha rejasidan, bino id boʻyicha (qism-loyihadan qayta hisoblansa seksiyalar
 *  boshqacha boʻlinadi va yigʻindi umumiy sondan farq qiladi: etalon-yt 1 326 ↔ 1 265). Yakka uy / taunhaus — 1 xonadon. */
export function stageApts(doc: Project, plans: { bid: string; layout: { apts: unknown[] }; f0: number; f1: number; up?: { f0: number; f1: number; layout: { apts: unknown[] } }[] }[]): Map<number, number> {
  const M = stagePlan(doc).map, out = new Map<number, number>();
  for (const p of plans) { const st = M.get(p.bid) ?? 1; out.set(st, (out.get(st) ?? 0) + (p.up?.length ? p.layout.apts.length * Math.max(0, p.up[0].f0 - p.f0) + p.up.reduce((t, u) => t + u.layout.apts.length * (u.f1 - u.f0), 0) : p.layout.apts.length * (p.f1 - p.f0))); }
  for (const b of doc.buildings) if ((b.gen?.kind === 'uy' || b.gen?.kind === 'taunhaus') && b.floors > 0 && useDef(b.use).res > 0) { const st = M.get(b.id) ?? 1; out.set(st, (out.get(st) ?? 0) + 1); }
  return out;
}
