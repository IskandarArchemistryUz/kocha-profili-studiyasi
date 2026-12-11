/**
 * Seksiya generatori — aniqlik koʻrsatkichi («99 %», 06.12.2026; `claude/master-reja-99-tahlil-06-12.md` 4-boʻlim 3-band,
 * `claude/kvartira-reja-tahlil-06-12.md` 10-boʻlim sinov talablari).
 *
 * Toʻplam (korpus) — uch qism, hammasi deterministik:
 *   1. `etalon-yt` — jonli loyiha p_36cbbfd2a4af ning 39 turar seksiyasi (fixtures/etalon);
 *   2. egasining 4 misoli (06.12) — qoʻshni binolari bilan;
 *   3. sintetik katalog — seksiya turlari (oddiy, torets, sayoz, chuqur, uzun, burchak 90°, minora, qiyshiq uch, qiyshiq burchak) × qavatlar.
 *
 * Seksiya «toza» = (a) `sectionChecks` da birorta `ok: false` yoʻq VA (b) egasi koʻrgan sifat nuqsonlari yoʻq:
 *   q-yadro  — seksiyalar (zina-lift yadrolari) soni seysmik boʻlmalar va uzunlik talab qilganidan koʻp emas («bitta seksiya = bitta yadro»);
 *   q-texnik — kvartiraga aylanmagan maydon (texnik xona + qoldiq) yadro texnik xonasidan tashqari ≤ 15 m² («texnik» 30–40 m² boʻsh joylar);
 *   q-xona   — xona soni maydonga mos: netto ≥ ShNQ 2.08.01-24, 1-jadval (1x 28, 2x 48, 3x 64, 4x 80 m²) («3 xonali 55,9 m²»).
 * `ok: null` («koʻrib chiqish») toza hisoblanadi, lekin alohida sanaladi.
 *
 * Toʻsiq (ratchet): `fixtures/seksiya/aniqlik.expected.json` — oxirgi tasdiqlangan holat. Sinov yiqiladi, agar
 *   — umumiy aniqlik pasaysa, yoki
 *   — biror tekshiruv boʻyicha nuqsonli seksiyalar soni oshsa (bitta koʻrsatkichni tuzatib, boshqasini buzish — #877 holati).
 * Yaxshilansa: `SEKSIYA_WRITE=1 npx vitest run tests/unit/seksiya_aniqlik` — expected qayta yoziladi, PR matnida yangi foiz.
 * Hisobot: `SEKSIYA_REPORT=1` — har seksiya qatori konsolga.
 */
import { describe, it, expect } from 'vitest';
// @ts-ignore
import * as fs from 'node:fs';
import { importJSON } from '../../src/storage/db';
import { blankProject, type Project } from '../../src/core/doc';
import { frame, area, type XY } from '../../src/core/geo';
import { planApartments, type SecPlan } from '../../src/core/apartments';
import { sectionChecks, sectionPlan } from '../../src/core/floorplan';

const ENV = (globalThis as unknown as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {};
const EXP = new URL('../fixtures/seksiya/aniqlik.expected.json', import.meta.url);
const ORIGIN: [number, number] = [69.44106, 41.291];

/** ShNQ 2.08.01-24, 1-jadval — kvartiraning eng kichik umumiy maydoni (yozgi xonalarsiz), m² */
const MIN_NET: Record<number, number> = { 1: 28, 2: 48, 3: 64, 4: 80, 5: 96, 6: 114 };
/** kvartira yalpi → netto (floorplan.ts bilan bir xil) */
const NET = 0.85;
/** yadro yonidagi texnik xona (elektr, quvurlar) — qoldiq hisobiga kirmaydi; undan ortigʻi — nuqson */
const REST_MAX = 15;
/** seksiya uzunligi chegarasi: L₁ = 2,8 + 2 × (D + 3), D = 25 (< 28 m) / 12 (≥ 28 m) — ShNQ 2.08.01-24, 173–175 (#884) */
const secLen = (hTop: number) => 2.8 + 2 * ((hTop >= 28 ? 12 : 25) + 3);

type Case = { id: string; part: 'etalon' | 'misol' | 'katalog'; plan: SecPlan; doc: Project };

// ---------- korpus ----------
function fromLocal(name: string, items: { f: number; ring: XY[]; blind?: number[]; target?: boolean }[]): Project {
  const doc = blankProject(name); doc.origin = ORIGIN; doc.settings.aptMix = [45, 35, 15, 5];
  const fr = frame(doc.origin);
  doc.buildings = items.map((x, i) => ({ id: (x.target === false ? 'n' : 'B') + i, footprint: x.ring.map(p => fr.toGeo(p as never)), floors: x.f, nonRes: 1, use: 'turar' as never,
    ...(x.blind ? { gen: { grp: 'g', kind: 'qator', blind: x.blind } } : {}) })) as never;
  return doc;
}
const rect = (L: number, D: number, x0 = 0, y0 = 0): XY[] => [[x0, y0], [x0 + L, y0], [x0 + L, y0 + D], [x0, y0 + D]];
/** L: tashqi a × b, qanot eni w (ichki burchak yuqori oʻngda) */
const ell = (a: number, b: number, w: number, x0 = 0, y0 = 0): XY[] => [[x0, y0], [x0 + a, y0], [x0 + a, y0 + w], [x0 + w, y0 + w], [x0 + w, y0 + b], [x0, y0 + b]];
/** qiyshiq uch: toʻgʻri toʻrtburchakning oʻng toretsi deg ° ga ogʻgan */
const skewEnd = (L: number, D: number, deg: number): XY[] => { const d = D * Math.tan(deg * Math.PI / 180); return [[0, 0], [L, 0], [L + d, D], [0, D]]; };
/** qiyshiq burchak: birinchi qanot x boʻylab (a), ikkinchisi tashqi qirrasi boʻyicha b, ichki burchak deg ° (> 90°), qanot eni w */
const skewL = (a: number, b: number, w: number, deg: number): XY[] => {
  const t = (180 - deg) * Math.PI / 180, ux = Math.cos(t), uy = Math.sin(t);   // ikkinchi qanot yoʻnalishi; ichki tomon normali (uy, −ux)
  const e: XY = [b * ux, b * uy], ein: XY = [e[0] + w * uy, e[1] - w * ux];
  const s = (w + w * ux) / uy, ic: XY = [w * uy + s * ux, w];                   // y = w chizigʻi × ikkinchi qanot ichki qirrasi
  return ([[0, 0], [a, 0], [a, w], ic, ein, e] as XY[]).map(p => [Math.round(p[0] * 100) / 100, Math.round(p[1] * 100) / 100] as XY);
};

function katalog(): Project[] {
  const out: Project[] = [];
  const one = (nm: string, f: number, ring: XY[], blind?: number[]) => out.push(fromLocal(nm, [{ f, ring, blind }]));
  for (const D of [12.5, 15, 16.5]) for (const L of [24, 30, 36, 42, 54]) for (const f of [5, 9, 12]) one(`oddiy ${L}x${D} ${f}q`, f, rect(L, D));
  for (const L of [30, 36, 42]) { one(`torets ${L}x15 9q (bir uch berk)`, 9, rect(L, 15), [1]); one(`qator ${L}x15 9q (ikki uch berk)`, 9, rect(L, 15), [1, 3]); }
  for (const [a, b, w] of [[27, 27, 15], [33, 21, 15], [36, 30, 15], [30, 24, 12.5]] as const) for (const f of [7, 9]) one(`burchak ${a}x${b} q${w} ${f}q`, f, ell(a, b, w));
  for (const s of [21, 24]) for (const f of [12, 16]) one(`minora ${s}x${s} ${f}q`, f, rect(s, s));
  for (const L of [30, 36, 42]) one(`qiyshiq uch ${L}x15 20° 9q`, 9, skewEnd(L, 15, 20));
  for (const deg of [110, 120]) one(`qiyshiq burchak ${deg}° 33/33 q15 9q`, 9, skewL(33, 33, 15, deg));
  // 10.12 (egasi): oʻtkir burchak, uzun qanotlar — burchak seksiyasi + qoʻl seksiyalari
  for (const deg of [110, 120]) one(`qiyshiq burchak ${deg}° 45/45 q15 9q`, 9, skewL(45, 45, 15, deg));
  return out;
}

/** egasining 4 misoli (06.12, `claude/topshiriq-kvartira-reja-qayta-tahlil-06-12.md`) */
function misollar(): Project {
  const BAD: [number, XY[]][] = [[7, [[-99.9, -118.5], [-66.9, -118.5], [-66.7, -97.6], [-81.7, -97.6], [-81.7, -103.5], [-99.9, -103.5]]], [7, [[-87.7, 103.5], [-81.7, 103.5], [-81.7, 95.3], [-66.7, 95.3], [-66.7, 118], [-87.7, 118.5]]], [8, [[-153.8, 76.7], [-138.8, 76.7], [-138.8, 118.5], [-149.8, 118.5], [-153.8, 113.4]]], [7, [[-39.8, -118.5], [-5.3, -118.5], [-5.3, -103.5], [-39.8, -103.5]]]];
  const NEAR: [number, XY[]][] = [[4, [[-81.7, -97.6], [-66.7, -97.6], [-66.7, -69.7], [-81.7, -69.7]]], [4, [[-81.7, 72.7], [-66.7, 72.7], [-66.7, 95.3], [-81.7, 95.3]]], [9, [[-110.2, 103.5], [-87.7, 103.5], [-87.7, 118.5], [-110.2, 118.5]]], [9, [[-138.6, 103.5], [-110.2, 103.5], [-110.2, 118.5], [-138.6, 118.5]]], [4, [[-39.8, -103.2], [-24.8, -103.2], [-24.8, -65.4], [-39.8, -65.4]]]];
  return fromLocal('misollar', [...BAD.map(([f, ring]) => ({ f, ring })), ...NEAR.map(([f, ring]) => ({ f, ring, target: false }))]);
}

function korpus(): Case[] {
  const cases: Case[] = [];
  const et = importJSON(fs.readFileSync(new URL('../fixtures/etalon/etalon-yt.archemistry.json', import.meta.url), 'utf8'), () => 'etalon');
  for (const p of planApartments(et)) cases.push({ id: 'etalon/' + p.bid, part: 'etalon', plan: p, doc: et });
  const mi = misollar(), names = ['1-misol L 33×21', '2-misol L 21×23', '3-misol 15×42', '4-misol 34,5×15'];
  for (const p of planApartments(mi)) if (p.bid.startsWith('B')) cases.push({ id: 'misol/' + names[+p.bid.slice(1)] + '#' + cases.length, part: 'misol', plan: p, doc: mi });
  for (const d of katalog()) for (const p of planApartments(d)) cases.push({ id: 'katalog/' + d.name + '#' + cases.length, part: 'katalog', plan: p, doc: d });
  return cases;
}

// ---------- sifat tekshiruvlari ----------
type Row = { id: string; part: string; fails: string[]; reviews: string[]; apts: number; cores: number; rest: number };
function judge(c: Case): Row {
  const P = sectionPlan(c.plan), ch = sectionChecks(c.plan, c.doc.settings.floorHeight ?? 3);
  const fails = ch.filter(x => x.ok === false).map(x => x.id), reviews = ch.filter(x => x.ok === null).map(x => x.id);
  // q-yadro: ruxsat etilgan seksiyalar = seysmik boʻlmalar soni, har boʻlma uzunligi L₁ dan oshsa ⌈L / L₁⌉
  const hTop = (c.plan.z0 + c.plan.f1 - 1) * (c.doc.settings.floorHeight ?? 3);
  const blocks = c.plan.grid?.blocks ?? [{ ring: c.plan.ring }];
  const allowedLen = blocks.reduce((t, b) => t + Math.max(1, Math.ceil(obbLong(b.ring) / secLen(hTop) - 1e-6)), 0);
  // 11.12: qavatdagi kvartiralar ≤ 500 m² (28 m dan baland) / ≤ 550 m² (190-band sharti bilan, egasi 08.12) — chuqur (18 m) binoda uzunlik
  // ruxsat berganidan koʻp seksiya kerak boʻladi; ruxsat — ikkalasining kattasi
  // bitta seksiya kamaysa — uning zina va liftlari oʻrni kvartiraga oʻtadi (seksiyalar soni shu maydonga yetarli boʻlishi kerak)
  const coreA = P.sections.length > 1 ? [...P.stairs, ...P.lifts].reduce((t, q) => t + area(q), 0) / P.sections.length : 0;
  const allowedArea = Math.ceil((P.apts.reduce((t, a) => t + (a.net ?? a.area * NET), 0) + (P.sections.length - 1) * coreA * NET) / (hTop >= 28 ? 500 : 550) - 1e-6);
  const allowed = Math.max(allowedLen, allowedArea);
  const cores = P.sections.length || 1;
  if (cores > allowed) fails.push('q-yadro');
  // q-texnik: kvartiraga aylanmagan maydon (yadro texnik xonasi — har seksiyada bittasi — hisobga olinmaydi)
  const tech = P.rooms.filter(r => r.kind === 'texnik').map(r => area(r.ring)).sort((a, b) => b - a);
  const perSecTech = new Map<number, number>(); for (const r of P.rooms) if (r.kind === 'texnik') perSecTech.set(r.sec, Math.min(perSecTech.get(r.sec) ?? Infinity, area(r.ring)));
  const coreTech = [...perSecTech.values()].reduce((t, v) => t + Math.min(v, 6), 0);
  const rest = Math.max(0, tech.reduce((t, v) => t + v, 0) + P.rest.reduce((t, q) => t + area(q), 0) - coreTech);
  if (rest > REST_MAX) fails.push('q-texnik');
  // q-xona: 1-jadval
  // 07.12: sof maydon — rejada hisoblangan boʻlsa (chegaraviy kvartira, ichki reja xonalari yigʻindisi — 34-band), aks holda yalpi × 0,85 (ANDOZA)
  if (P.apts.some(a => a.rooms >= 1 && (a.net ?? a.area * NET) < (MIN_NET[Math.min(6, a.rooms)] ?? 0) - 0.05)) fails.push('q-xona');
  // 10.12 (egasi: «kvartiralarni boʻlishni nuqsonlarsiz 99 % ga chiqarsak»): boʻlish nuqsonlari
  // q-ombor: ombor / texnik xona devori oʻqlarga (konstruktiv toʻr boʻlmalari) va konturga na parallel, na tik — «diagonal boʻyicha boʻlingan ombor»
  const dirs: XY[] = [...(c.plan.grid?.blocks ?? []).flatMap(bk => [bk.U, bk.V] as XY[]), ...c.plan.ring.map((p, i) => { const q = c.plan.ring[(i + 1) % c.plan.ring.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [(q[0] - p[0]) / l, (q[1] - p[1]) / l] as XY; })];
  const along = (d: XY) => dirs.some(u => { const c2 = Math.abs(d[0] * u[0] + d[1] * u[1]); return c2 > 0.998 || c2 < 0.06; });
  if (dirs.length && P.rooms.some(r => r.ring.some((p, i) => { const q = r.ring[(i + 1) % r.ring.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); return l >= 0.5 && !along([(q[0] - p[0]) / l, (q[1] - p[1]) / l]); }))) fails.push('q-ombor');
  // q-seksiya: bir nechta seksiyali binoda seksiya qavat maydoni (haqiqiy konturlar) ≥ 275 m² va ≥ 4 kvartira (egasi 09.12, 10.12)
  if (P.sections.length > 1 && P.sections.some((sc, k) => { const g = sc.apts.reduce((t, i) => t + area(P.apts[i].ring), 0) + [...sc.mop, ...sc.stairs, ...sc.lifts].reduce((t, q) => t + area(q), 0) + P.rooms.filter(r => r.sec === k).reduce((t, r) => t + area(r.ring), 0); return sc.apts.length && (sc.apts.length < 4 || g < 275 - 0.5); })) fails.push('q-seksiya');
  return { id: c.id, part: c.part, fails, reviews, apts: P.apts.length, cores, rest: Math.round(rest) };
}
function obbLong(r: XY[]): number {
  let best = Infinity, bestL = 0;
  for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l < 1e-6) continue;
    const ux = (q[0] - p[0]) / l, uy = (q[1] - p[1]) / l; let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
    for (const s of r) { const a = s[0] * ux + s[1] * uy, b = -s[0] * uy + s[1] * ux; a0 = Math.min(a0, a); a1 = Math.max(a1, a); b0 = Math.min(b0, b); b1 = Math.max(b1, b); }
    if ((a1 - a0) * (b1 - b0) < best) { best = (a1 - a0) * (b1 - b0); bestL = Math.max(a1 - a0, b1 - b0); } }
  return bestL;
}

type Summary = { n: number; clean: number; pct: number; parts: Record<string, { n: number; clean: number }>; byCheck: Record<string, number>; reviews: Record<string, number> };
function summarize(rows: Row[]): Summary {
  const s: Summary = { n: rows.length, clean: 0, pct: 0, parts: {}, byCheck: {}, reviews: {} };
  for (const r of rows) { const ok = !r.fails.length; if (ok) s.clean++;
    const p = s.parts[r.part] ??= { n: 0, clean: 0 }; p.n++; if (ok) p.clean++;
    for (const f of new Set(r.fails)) s.byCheck[f] = (s.byCheck[f] ?? 0) + 1;
    for (const f of new Set(r.reviews)) s.reviews[f] = (s.reviews[f] ?? 0) + 1; }
  s.pct = Math.round(1000 * s.clean / Math.max(1, s.n)) / 10;
  s.byCheck = Object.fromEntries(Object.entries(s.byCheck).sort()); s.reviews = Object.fromEntries(Object.entries(s.reviews).sort());
  return s;
}

describe('seksiya generatori — aniqlik', () => {
  it('korpus aniqligi pasaymaydi va hech bir tekshiruv yomonlashmaydi', () => {
    const rows = korpus().map(judge), s = summarize(rows);
    if (ENV.SEKSIYA_REPORT === '1') console.log(rows.map(r => `${r.fails.length ? '✗' : '✓'} ${r.id}  kv=${r.apts} yadro=${r.cores} qoldiq=${r.rest}  ${r.fails.join(',')}${r.reviews.length ? '  ?? ' + r.reviews.join(',') : ''}`).join('\n'));
    console.log(`Seksiya aniqligi: ${s.clean} / ${s.n} = ${s.pct} % · ` + Object.entries(s.parts).map(([k, v]) => `${k} ${v.clean}/${v.n}`).join(' · ') + ' · nuqsonlar: ' + JSON.stringify(s.byCheck));
    expect(s.n).toBeGreaterThanOrEqual(100);
    if (ENV.SEKSIYA_WRITE === '1' || !fs.existsSync(EXP)) { fs.writeFileSync(EXP, JSON.stringify(s, null, 2) + '\n'); return; }
    const e = JSON.parse(fs.readFileSync(EXP, 'utf8')) as Summary;
    expect(s.n, 'korpus oʻzgardi — SEKSIYA_WRITE=1 bilan qayta yozing').toBe(e.n);
    expect(s.clean, `aniqlik pasaydi: ${s.pct} % < ${e.pct} %`).toBeGreaterThanOrEqual(e.clean);
    const worse = Object.entries(s.byCheck).filter(([k, v]) => v > (e.byCheck[k] ?? 0)).map(([k, v]) => `${k}: ${e.byCheck[k] ?? 0} → ${v}`);
    expect(worse, 'bir tekshiruv yaxshilanib, boshqasi yomonlashdi').toEqual([]);
  }, 600000);
});
