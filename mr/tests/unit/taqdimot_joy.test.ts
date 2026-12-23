import { describe, it, expect } from 'vitest';
// @ts-ignore
import * as fs from 'node:fs';
import { importJSON } from '../../src/storage/db';
import type { Project } from '../../src/core/doc';
import type { XY } from '../../src/core/geo';
import { kesimOraliq } from '../../src/scene/rakurslar';
import { hajmlar, joylar } from '../../src/taqdimot/joylar';
import { sahnaga, Tosiq, yol } from '../../src/taqdimot/parvoz';
import { derazalar } from './taq_bino';

/* Koʻrinishlar tanlovi: matnda faqat loyihada bor narsa, relyefda koʻz balandligi yerdan, kamera devor ichida qolmaydi (22.12.2026) */
const och = (f: string): Project => importJSON(fs.readFileSync(`tests/fixtures/etalon/${f}.archemistry.json`, 'utf8'), () => f);
const joy = (d: Project, id: string, m = {}) => joylar(d, m).find(j => j.id === id)!;
const gap = (s: string) => s.split(/[.?!](?=\s|$)/).filter(x => x.trim()).length;

describe('Mijozga taqdimot · koʻrinishlar tanlovi', () => {
  it('matndagi sonlar loyihadan: maydon, binolar soni, koʻcha eni, qavatlar', () => {
    const d = och('etalon-yt');
    expect(joy(d, 'qush').matn).toMatch(/\b8\b/); expect(joy(d, 'qush').matn).toMatch(/\b40\b/);
    expect(joy(d, 'kocha').nom).toMatch(/\b(15|20)\b/); expect(joy(d, 'detal').nom).toMatch(/\b9\b/);
  });
  it('loyihada yoʻq narsa yozilmaydi: bogʻcha olib tashlansa — gapi ham, koʻcha boʻlmasa — koʻrinishi ham yoʻq', () => {
    const d = och('etalon-yt'), siz = { ...d, buildings: d.buildings.filter(b => b.use !== 'mtm') };
    expect(gap(joy(d, 'qush').matn)).toBe(2); expect(gap(joy(siz, 'qush').matn)).toBe(1);
    expect(joylar(och('sintetik-4bino')).some(j => j.id === 'kocha')).toBe(false);
  });
  it('turar joy boʻlmagan loyihada balkon va derazadan manzara yoʻq', () => {
    const d = och('etalon-yt'), ofis = { ...d, buildings: d.buildings.map(b => ({ ...b, use: 'ofis' as const })) }, l = joylar(ofis, { deraza: derazalar(ofis) });
    expect(l.length).toBeGreaterThanOrEqual(6); expect(l.some(j => j.id === 'balkon' || j.id === 'ichkari')).toBe(false);
  });
  it('derazadan manzara: hovli tomondagi 3-qavat derazasi; u tom ichida boʻlsa yoki pastda doʻkon boʻlsa — eng yaqin turar qavat; xona chizilmaydi', () => {
    const d = och('etalon-yt'), q = (o = {}) => { const x = { ...d, buildings: d.buildings.map(b => (b.use === 'turar' ? { ...b, ...o } : b)) } as Project, j = joy(x, 'ichkari', { deraza: derazalar(x) }); expect(j.old).toBeUndefined(); return j.oyna!.qavat; };
    expect(q()).toBe(3); expect(q({ floors: 3, nonRes: 0, roof: 'ikki', roofF: 1 })).toBe(2); expect(q({ floors: 5, nonRes: 3 })).toBe(4); expect(q({ floors: 2, nonRes: 0 })).toBe(2);
    expect(joy(d, 'ichkari')).toBeUndefined();   // derazalar roʻyxatisiz bu koʻrinish boʻlmaydi
  });
  it('relyefda past kameralar shu joydagi yerdan 1,6 m, balkon va deraza oʻz qavatida', () => {
    const d = och('etalon-yt'), H = (x: number, y: number) => 12 + x * 0.03 - y * 0.02;
    for (const id of ['kocha', 'hovli', 'kirish']) { const j = joy(d, id, { H }); expect(j.p[2] - H(j.p[0], j.p[1]), id).toBeCloseTo(1.6, 1); }
    for (const id of ['balkon', 'ichkari']) { const a = joy(d, id, { deraza: derazalar(d) }), b = joy(d, id, { H, deraza: derazalar(d, { H }) }); expect(b.p[2] - a.p[2], id).toBeGreaterThan(5); expect(b.p[2] - a.p[2], id).toBeLessThan(20); }
  });
  it('qiya yerda bino kesimi: kadr shu joydagi yerdan, yer chizigʻi eng past joyidan, tepasi eng baland kesilgan tomdan hisoblanadi', () => {
    const d = och('etalon-yt'), H = (x: number, y: number) => 400 + x * 0.06 + y * 0.02, a = joy(d, 'kesimp'), b = joy(d, 'kesimp', { H }), { a: p, b: q, yer, tepa } = b.kesim!;
    expect(b.p[2] - H(b.t[0], b.t[1])).toBeCloseTo(a.p[2], 1);                                    // kamera kesim joyidagi yerdan, loyiha markazidagi yerdan emas
    const L = Math.hypot(q[0] - p[0], q[1] - p[1]), kes = kesimOraliq(p, q, hajmlar(d, H)).filter(x => Math.abs((x.s0 + x.s1) / 2 - L / 2) < 90), sath = (s: number) => H(p[0] + (q[0] - p[0]) * s / L, p[1] + (q[1] - p[1]) * s / L);
    expect(kes.length).toBeGreaterThan(1); for (const o of kes) for (const s of [o.s0, o.s1]) expect(yer).toBeLessThanOrEqual(sath(s) + 0.01);
    expect(yer).toBeGreaterThan(Math.min(...kes.flatMap(o => [sath(o.s0), sath(o.s1)])) - 1); expect(tepa).toBeCloseTo(Math.max(...kes.map(o => hajmlar(d, H)[o.i].tepa)), 3);
  });
});

describe('Mijozga taqdimot · loyiha atrofidagi mavjud binolar', () => {
  const quti = (x0: number, y0: number, x1: number, y1: number): XY[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  // loyihada 20 m li uy, undan 20 m janubda — keng va ikki baravar baland qoʻshni bino
  const uy = { id: 'a', r: quti(0, 0, 20, 10), asos: 0, tepa: 20 }, T = new Tosiq([uy], [], () => 0, [{ ring: quti(-30, -34, 50, -20), top: 45 }]);
  it('kamera qoʻshni bino ichidan ham oʻtmaydi', () => {
    const hol = { yaw: 0, pit: 0, tv: 0.5, sy: 0, uz: 0 }, y = yol({ ...hol, p: sahnaga([10, -60, 1.6]) }, { ...hol, p: sahnaga([10, -6, 8]) }, T);
    for (let t = 0; t <= 1; t += 0.01) { const { p } = y.at(t); if (p.y < 45 && p.x > -30 && p.x < 50 && -p.z > -34 && -p.z < -20) expect.fail(`${Math.round(t * 100)} % da qoʻshni bino ichida`); }
  });
  it('«tomlar ustida» degani loyiha tomlariga qarab, qoʻshni minoraga qarab emas', () => { expect(T.tepa).toBe(20); });
});
