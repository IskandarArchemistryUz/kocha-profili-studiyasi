/**
 * 07.12 (etalon-mu, Mirzo Ulugʻbek): chegarada tugagan koʻcha qiya chegarada ingichka «ip» qoldirmasin — ikki daha bitta kvartal
 * boʻlib hisoblanmasin. Beshburchak lot, ikki koʻcha (oʻqlari aynan chegarada tugaydi): avval 3 kvartal (shimoli-sharq va janubi-sharq
 * sharqiy chegara boʻyidagi bir necha sm lik ip orqali birlashgan), endi 4.
 */
import { describe, it, expect } from 'vitest';
// @ts-ignore
import * as fs from 'node:fs';
import { importJSON } from '../../src/storage/db';
import { computePlan, reachOut } from '../../src/core/plan';
import { frame, type XY } from '../../src/core/geo';

const LOC: XY[] = [[-130, -110], [135, -120], [140, 60], [60, 115], [-125, 100]];
/** a→b chiziq bilan uchastka qirralarining kesishmalari (oʻq aynan chegarada tugashi uchun) */
function cross(a: XY, b: XY, R: XY[]): XY[] {
  const out: XY[] = [];
  for (let i = 0; i < R.length; i++) {
    const p = R[i], q = R[(i + 1) % R.length], d = (b[0] - a[0]) * (q[1] - p[1]) - (b[1] - a[1]) * (q[0] - p[0]); if (Math.abs(d) < 1e-9) continue;
    const t = ((p[0] - a[0]) * (q[1] - p[1]) - (p[1] - a[1]) * (q[0] - p[0])) / d, u = ((p[0] - a[0]) * (b[1] - a[1]) - (p[1] - a[1]) * (b[0] - a[0])) / d;
    if (u >= 0 && u <= 1) out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
  }
  return out;
}

describe('kvartallar: chegaradagi koʻcha oxiri', () => {
  /** Labning oʻzi chiqargan geometriya (Mirzo Ulugʻbek, 07.12: 1-qadam koordinata + beshburchak, 2-qadam «Barselona» toʻri) — aynan shu sonlar */
  const SITE: [number, number][] = [[69.3334446, 41.3390052], [69.3366152, 41.3389148], [69.3366751, 41.3405426], [69.3357179, 41.34104], [69.3335044, 41.3409044]];
  const AX: [number, number][][] = [[[69.33665392684152, 41.33996721323282], [69.33347698165092, 41.34003361524096]], [[69.3351000037038, 41.34100214739654], [69.33502486177946, 41.33896014364951]]];
  const base = () => importJSON(fs.readFileSync(new URL('../fixtures/etalon/sintetik-4bino.archemistry.json', import.meta.url), 'utf8'), () => 't');
  const lot = (doc: ReturnType<typeof base>, site: [number, number][], axes: [number, number][][]) =>
    ({ ...doc, origin: [69.335, 41.34], site: { rings: [site] }, streets: axes.map((axis, i) => ({ id: `s${i}`, axis, profile: 'mahalla-15' })), zones: [], parcels: [], buildings: [], garages: [] }) as unknown as typeof doc;

  it('Mirzo Ulugʻbek loti: ikki koʻcha — 4 kvartal (sharqiy chegara boʻyidagi ip orqali birlashmaydi)', () => {
    const P = computePlan(lot(base(), SITE, AX));
    expect(P.blocks.length).toBe(4);
    for (const b of P.blocks) expect(b.area).toBeGreaterThan(9000);
    // koʻcha maydoni (qizil chiziqlar orasi, uchastka ichida) — oʻzgarmaydi: uzaytma faqat kesish uchun
    expect(Math.round(P.corridorArea)).toBe(7165);
  });

  it('xuddi shu shakl mahalliy metrda (oʻqlar chegaraga aniq qoʻyilgan) — ham 4 kvartal', () => {
    const doc = base(), fr = frame([69.335, 41.34]);
    const V = cross([5, -500], [9, 500], LOC), H = cross([-500, 4], [500, -3], LOC);
    expect(V.length).toBe(2); expect(H.length).toBe(2);
    const P = computePlan(lot(doc, LOC.map(fr.toGeo) as [number, number][], [V, H].map(a => a.map(fr.toGeo) as [number, number][])));
    expect(P.blocks.length).toBe(4);
  });

  it('reachOut: uchastka ichida tugagan oʻq oʻzgarmaydi; chegaradagisi tashqariga, botiq chegarada qayta kirmaydi', () => {
    const sq: XY[][] = [[[0, 0], [100, 0], [100, 100], [0, 100]]];
    const inner: XY[] = [[50, 20], [50, 80]];
    expect(reachOut(inner, sq, 7.5)).toBe(inner);
    const e = reachOut([[50, 50], [50, 100]], sq, 7.5);
    expect(e[1][1]).toBeCloseTo(108.5, 1);   // perpendikulyar: half + 1 m
    // botiq: «U» shakl — chap «oyoq» ning ichki qirrasida tugagan oʻq oʻng «oyoq» ga (x = 70) kirmasdan toʻxtaydi
    const U: XY[][] = [[[0, 0], [100, 0], [100, 100], [70, 100], [70, 40], [30, 40], [30, 100], [0, 100]]];
    const g = reachOut([[10, 70], [30, 70]], U, 50);
    expect(g[1][0]).toBeGreaterThan(30); expect(g[1][0]).toBeLessThanOrEqual(70);
  });
});
