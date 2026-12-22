import { describe, it, expect } from 'vitest';
// @ts-ignore
import * as fs from 'node:fs';
import { importJSON } from '../../src/storage/db';
import { bLevels } from '../../src/core/levels';
import { frame, type XY } from '../../src/core/geo';
import { pogonalar } from '../../src/taqdimot/deraza';
import { joylar, type Nuqta } from '../../src/taqdimot/joylar';
import { joyHol, Tosiq, yol } from '../../src/taqdimot/parvoz';
import { derazalar } from './taq_bino';

/* Mijozga taqdimot — ekransiz tekshiriladigan qabul shartlari (22.12.2026): bitta namunada emas, toʻrt xil loyihada
   (Yangi Toshkent, Murad Buildings, Olmaota, koʻchasiz 4 bino). Brauzer sinovlari: tests/e2e/taqdimot_1_korinish.spec.ts. */
const ichida = ([x, y]: XY, r: XY[]) => { let q = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > y) !== (r[j][1] > y) && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) q = !q; return q; };
const och = (f: string) => {
  const doc = importJSON(fs.readFileSync(`tests/fixtures/etalon/${f}.archemistry.json`, 'utf8'), () => f);
  const b = doc.buildings.map(x => ({ id: x.id, r: x.footprint.map(frame(doc.origin).toLocal), tepa: bLevels(doc.settings, x).top }));
  return { doc, bino: ([x, y, h]: Nuqta) => b.find(q => h < q.tepa && ichida([x, y], q.r))?.id ?? '' };
};

for (const f of ['etalon-yt', 'etalon-mu', 'etalon-olmaota', 'sintetik-4bino']) describe(`Mijozga taqdimot · ${f}`, () => {
  it('6–10 koʻrinish loyihaning oʻzidan; kamera bino ichida emas, koʻcha va hovlida koʻz yerdan 1,6 m', () => {
    const { doc, bino } = och(f), l = joylar(doc, { deraza: derazalar(doc) });
    expect(l.length).toBeGreaterThanOrEqual(6); expect(l.length).toBeLessThanOrEqual(10); expect(new Set(l.map(j => j.nom)).size).toBe(l.length);
    for (const j of l) { expect(j.matn.length, j.id).toBeGreaterThan(20); expect(bino(j.p), j.id).toBe(''); }
    for (const j of l.filter(q => ['kocha', 'hovli', 'kirish'].includes(q.id))) expect(j.p[2], j.id).toBeCloseTo(1.6, 1);
    for (const id of ['hovli', 'ichkari']) expect(l.some(j => j.id === id), id).toBe(true);
  });

  it('har ikki qoʻshni koʻrinish orasida uchish 6 soniyagacha, bino ichidan oʻtmaydi', () => {
    const { doc, bino } = och(f), l = joylar(doc, { deraza: derazalar(doc) }), tosiq = new Tosiq(pogonalar(doc));
    for (let i = 1; i < l.length; i++) {
      const y = yol(joyHol(l[i - 1]), joyHol(l[i]), tosiq), nom = `${l[i - 1].id} → ${l[i].id}`; expect(y.T, nom).toBeLessThanOrEqual(6);
      for (let u = 0; u <= 1; u += 0.01) { const { p } = y.at(u), b = bino([p.x, -p.z, p.y]); if (b) expect.fail(`${nom}: ${Math.round(u * 100)} % da ${b} binosi ichida`); }
    }
  });
});
