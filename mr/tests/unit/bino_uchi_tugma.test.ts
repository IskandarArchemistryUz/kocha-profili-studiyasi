// 23.12 (egasi, L7 va L2.3): 8-qadamdagi ogohlantirish va tugmalar. Uchi rejaga kirmagan binolar va oʻrta qanotlar sanaladi (endIssues),
// oʻrta qanot bino konturidan olib tashlanadi (dropWing)
import { describe, it, expect, beforeAll } from 'vitest';
import { blankProject, type Project } from '../../src/core/doc';
import { frame, area, signedArea, type XY } from '../../src/core/geo';
import { planApartments, clearAptCaches } from '../../src/core/apartments';
import { fitEnds, endIssues, dropWing } from '../../src/core/fitends';

const box = (x0: number, y0: number, x1: number, y1: number): XY[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const L = (a: number, b: number, D: number): XY[] => [[0, 0], [a, 0], [a, D], [D, D], [D, b], [0, b]];
/** 66 m li E: umurtqa va uch qanot, oʻrtadagisi 15 × 24 m */
const E: XY[] = [[0, 0], [66, 0], [66, 39], [51, 39], [51, 15], [40.5, 15], [40.5, 39], [25.5, 39], [25.5, 15], [15, 15], [15, 39], [0, 39]];
function docOf(floors: number, ...rings: XY[][]): Project {
  const doc: Project = blankProject('b'); doc.origin = [69.44106, 41.291]; doc.settings.aptMix = [45, 35, 15, 5] as never; const fr = frame(doc.origin);
  doc.buildings = rings.map((r, k) => ({ id: k ? `n${k}` : 'B', footprint: r.map(p => fr.toGeo(p as never)), floors, nonRes: 1, use: 'turar' })) as never;
  clearAptCaches(); return doc;
}
/** nuqtadan a→b kesmagacha masofa */
const segDist = (p: XY, a: XY, b: XY): number => { const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy))); return Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dy * t); };
const local = (doc: Project, r: Project['buildings'][number]['footprint']): XY[] => r.map(frame(doc.origin).toLocal) as XY[];

describe('endIssues: rejaga kirmagan bino uchlari', () => {
  it('L 33 × 33 m, ikki tomonda qoʻshni: bitta bino va boʻsh uchining maydoni; chok surilgach roʻyxat boʻsh', () => {
    const doc = docOf(5, L(33, 33, 15), box(33, 0, 53, 15), box(0, 33, 15, 53)), q = endIssues(doc);
    expect(q.ends.map(x => x.bid)).toEqual(['B']); expect(q.ends[0].area).toBeGreaterThan(150); expect(q.ends[0].area).toBeLessThan(200); expect(q.wings).toEqual([]);
    expect(endIssues({ ...doc, buildings: fitEnds(doc).buildings }).ends).toEqual([]);
  });
  it('burchakdan 8 m chiqqan burchak seksiyasi (Olmaota): reja 6 m gacha boradi, ortigʻi ~2 m × 15 m', () => {
    const q = endIssues(docOf(9, L(23, 23, 15), box(23, 0, 53, 15), box(0, 23, 15, 53)));
    expect(q.ends.length).toBe(1); expect(q.ends[0].area).toBeGreaterThanOrEqual(30); expect(q.ends[0].area).toBeLessThan(35);
  });
  it('qanotlar eni 4–15 sm farq qilsa ham (qoʻlda chizilgan yoki import qilingan bino) uch topiladi, chok yon devor chizigʻida qoladi', () => {
    // seksiya zanjiri enlar farqiga 15 sm gacha yoʻl qoʻyadi: reja chizigʻi bino devoridan shuncha siljishi mumkin
    for (const w of [15.04, 15.07, 15.14]) {
      const A: XY[] = [[0, 0], [33, 0], [33, w], [15, w], [15, 33], [0, 33]], doc = docOf(5, A, box(33, 0, 53, w), box(0, 33, 15, 53)), q = endIssues(doc);
      expect(q.ends.map(x => x.bid), `${w}`).toEqual(['B']); expect(q.ends[0].area).toBeGreaterThan(150); expect(q.ends[0].area).toBeLessThan(200);
      const f = fitEnds(doc); expect(f.moves.length, `${w}`).toBe(1);
      // chokning yangi nuqtalari asl yon devorlar chizigʻida, umumiy maydon oʻsha
      const old = doc.buildings.map(b => local(doc, b.footprint)), now = f.buildings.map(b => local(doc, b.footprint));
      for (const r of now) for (const p of r) expect(Math.min(...old.flatMap(o => o.map((a, i) => segDist(p, a, o[(i + 1) % o.length])))), `${w} ${p}`).toBeLessThan(0.006);
      expect(now.reduce((t, r) => t + area(r), 0)).toBeCloseTo(old.reduce((t, r) => t + area(r), 0), 0);
      expect(endIssues({ ...doc, buildings: f.buildings }).ends).toEqual([]);
    }
  }, 20000);
  it('toʻla rejalangan bino, qoʻlda tahrirlangan reja — ogohlantirish yoʻq', () => {
    expect(endIssues(docOf(9, box(0, 0, 36, 15)))).toEqual({ ends: [], wings: [] });
    const d = docOf(5, L(33, 33, 15), box(33, 0, 53, 15), box(0, 33, 15, 53)); (d.buildings[0] as { planEdit?: unknown }).planEdit = { key: 'x', apts: [], rooms: [] }; clearAptCaches();
    expect(endIssues(d).ends).toEqual([]);
  });
});
describe('dropWing: rejaga kirmagan oʻrta qanot', () => {
  it('E shakl: qanot roʻyxatda, olib tashlangach U qoladi (8 burchak, 24 m li qanotsiz), xonadonlar soni oʻsha', () => {
    const doc = docOf(9, E), q = endIssues(doc), n = planApartments(doc)[0].layout.apts.length;
    expect(q.wings).toEqual([{ bid: 'B', area: 360 }]);
    const r = local(doc, dropWing(doc, 'B')!); expect(r.length).toBe(8); expect(area(r)).toBeCloseTo(area(E) - 360, 0);
    const d2 = { ...doc, buildings: doc.buildings.map(b => ({ ...b, footprint: dropWing(doc, 'B')! })) } as Project; clearAptCaches();
    expect(endIssues(d2)).toEqual({ ends: [], wings: [] }); expect(planApartments(d2)[0].layout.apts.length).toBe(n);
  });
  it('kontur aylanish yoʻnalishi saqlanadi (import qilingan bino soat mili boʻyicha)', () => {
    for (const r of [E, [...E].reverse()]) { const doc = docOf(9, r); expect(Math.sign(signedArea(local(doc, dropWing(doc, 'B')!)))).toBe(Math.sign(signedArea(r))); }
  });
  it('burilgan va uchastka chetidagi bino: qanot oʻz joyidan kesiladi', () => {
    const k = 17 * Math.PI / 180, rot = E.map(([x, y]): XY => [140 + x * Math.cos(k) - y * Math.sin(k), -90 + x * Math.sin(k) + y * Math.cos(k)]), doc = docOf(9, rot);
    const r = local(doc, dropWing(doc, 'B')!); expect(r.length).toBe(8); expect(area(r)).toBeCloseTo(area(E) - 360, 0);
    // qolgan 8 burchakning hammasi asl konturning burchagi: yangi nuqta paydo boʻlmaydi
    for (const p of r) expect(Math.min(...rot.map(q => Math.hypot(p[0] - q[0], p[1] - q[1])))).toBeLessThan(0.02);
  });
  it('pogʻonali bino: tugma taklif qilinmaydi (pogʻonalar kontur qirralariga bogʻlangan)', () => {
    const doc = docOf(9, E); (doc.buildings[0] as { tiers?: unknown }).tiers = [{ from: 7, inset: 3 }]; clearAptCaches(); expect(endIssues(doc)).toEqual({ ends: [], wings: [] });
  }, 20000);
  it('oʻrta qanoti yoʻq bino — null', () => { expect(dropWing(docOf(9, box(0, 0, 36, 15)), 'B')).toBeNull(); expect(dropWing(docOf(9, E), 'yoʻq')).toBeNull(); });
});
describe('tugma va ogohlantirish matnlari 10 tilda', () => {
  let I: typeof import('../../src/i18n');
  beforeAll(async () => { (globalThis as { document?: unknown }).document = { documentElement: {} }; I = await import('../../src/i18n'); });
  const K = ['Bino uchi rejaga sigʻmagan: 24 ta bino, ortigʻi 1 440 m²', 'Bu qism boʻsh qoladi yoki seksiya tekshiruvdan oʻtmaydi. Chok surilsa, ortiqcha uch qoʻshni seksiyaga oʻtadi; qoʻshnisi yoʻq uch qisqaradi.', 'Bino uchlarini moslash',
    'Avtomatik moslab boʻlmadi. «Hajmlar» qadamida seksiya uzunligini oʻzgartiring.', 'Oʻrta qanot rejaga kirmagan', 'Qanot asosiy korpusga yopishgan: u yerdagi xonadonlarga yorugʻlik tushirmaydi yoki alohida seksiyaga yetmaydi. Olib tashlansa, hovli kengayadi.',
    'Qanotni olib tashlash', '3-bino, 360 m²', 'Bino uchlari moslandi', '24 ta chok surildi', '2 ta bino qisqardi', 'xonadonlar soni: 2 813 → 3 069', 'Oʻrta qanot olib tashlandi'];
  it('hech bir tilda oʻzbekcha qolmaydi', async () => {
    for (const l of ['en', 'ru', 'es', 'pt', 'fr', 'az', 'uk', 'tr', 'kk'] as const) { await I.setLang(l); for (const k of K) { const t = I.tr(k); expect(t, `${l}: ${k}`).not.toBe(k); expect(t, `${l}: ${k}`).not.toMatch(/bino\b|seksiyaga|qanot(ni)? |chok |xonadon|qisqar/i); } }
    await I.setLang('uz');
  });
});
