import { describe, it, expect } from 'vitest';
// @ts-ignore
import * as fs from 'node:fs';
import { importJSON } from '../../src/storage/db';
import { aksoDoc, muqovaKadr, umumiyKadr, yirikKadr, KATTA, YW, type AksoDoc } from '../../src/chizmadon/albom/akso';
import { axoGround, axoXY, bestKadr, insideR, kadrScale, quyoshAz, type AxoKadr, type P3 } from '../../src/core/axokadr';
import { PH, PW, pxmm } from '../../src/chizmadon/albom/uslub';
import { kattaDoc } from './kattadoc';

/**
 * 22.12 (egasi: «aksonometriyada aniq chiroyli koʻrinmayapti model … komponovkani olishda sal yirikroq qilish kerak; katta masshtabdagi
 * obyektlarda deyarli bir nimani ilgʻash qiyin boʻlib qolyapti»). Oldin kamera doim 225° / 39° dan qarardi va model kadr enining 55–80 % i edi.
 */
const DIR = new URL('../fixtures/etalon/', import.meta.url);
const files = (fs.readdirSync(DIR) as string[]).filter(f => f.endsWith('.archemistry.json'));
const RATIO = PW / PH;
/** chetdagi daraxt uchi (sahnadagi eng baland daraxt: tana 5,3 + toj 1,6 × 3,3 m) — u ham kadrda boʻlishi kerak */
const DARAXT = 10.5;
const pts = (D: AksoDoc): P3[] => [...D.site.flat().flatMap(p => [[p[0], p[1], 0], [p[0], p[1], DARAXT]] as P3[]), ...D.blds.flatMap(b => b.r.flatMap(p => [[p[0], p[1], b.z0], [p[0], p[1], b.z1]] as P3[]))];
const span = (K: AxoKadr, P: P3[]) => { const q = P.map(p => axoXY(K, p)), xs = q.map(p => p[0]), ys = q.map(p => p[1]); return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) }; };

describe('Albom aksonometriyasi kadri (22.12)', () => {
  const ochish = (f: string) => importJSON(fs.readFileSync(new URL(f, DIR), 'utf8'), () => 'etalon');
  for (const [nom, doc] of [...files.map(f => [f.replace('.archemistry.json', ''), ochish(f)] as const), ['katta mavze (etalon-mu × 9)', kattaDoc(ochish('etalon-mu.archemistry.json'))] as const]) {
    const D = aksoDoc(doc)!;
    it(`${nom}: model kadrdan chiqmaydi va uni toʻldiradi (eni yoki boʻyi ≥ 94 %)`, () => {
      for (const [K, pad] of [[umumiyKadr(D), 0.022], [muqovaKadr(D, 2.2), 0.03]] as [AxoKadr, number][]) {
        const s = span(K, pts(D));
        expect(s.x0).toBeGreaterThan(pad - 0.002); expect(s.y0).toBeGreaterThan(pad - 0.002);
        expect(s.x1).toBeLessThan(1 - pad + 0.002); expect(s.y1).toBeLessThan(1 - pad + 0.002);
        expect(Math.max(s.x1 - s.x0, s.y1 - s.y0)).toBeGreaterThan(1 - 2 * pad - 0.001);
      }
    });
    it(`${nom}: chetdagi daraxt toji kadr chetida kesilmaydi`, () => {
      for (const K of [umumiyKadr(D), muqovaKadr(D, 2.2)]) for (const p of D.site.flat()) { const q = axoXY(K, [p[0], p[1], DARAXT]); expect(q[1]).toBeGreaterThan(0); }
    });
    it(`${nom}: oldingi doimiy burchakdan (225° / 39°) yirikroq yoki teng, kamera quyosh tomonda`, () => {
      const K = umumiyKadr(D), S = pts(D), k0 = span({ az: 225, tilt: 39, c: [0, 0, 0], w: 1, h: 1 / RATIO }, S);
      const eski = Math.max(k0.x1 - k0.x0, k0.y1 - k0.y0) / 0.956;   // shu burchakda model sigʻadigan eng kichik kadr eni, m
      expect(K.w).toBeLessThanOrEqual(eski);
      expect(Math.abs(((K.az - 180 + 540) % 360) - 180)).toBeLessThanOrEqual(70);
      expect(K.tilt).toBeGreaterThanOrEqual(35); expect(K.tilt).toBeLessThanOrEqual(48);
    });
    it(`${nom}: katta hududda «yirik koʻrinish» — standart masshtabda, umumiydan ≥ 2 marta yirik, asosan uchastka ichida`, () => {
      const K = umumiyKadr(D), Y = yirikKadr(D, K);
      expect(K.w > KATTA, 'faqat 9 marta takrorlangani katta').toBe(nom.startsWith('katta'));
      if (K.w <= KATTA) { expect(Y).toBeNull(); return; }
      expect(Y).not.toBeNull(); const { K: B, N } = Y!;
      expect([200, 250, 500, 750, 1000, 1500, 2000, 2500, 3000, 4000, 5000]).toContain(N);
      expect(kadrScale(B, YW / pxmm())).toBeCloseTo(N, 3);   // chizgʻich bilan oʻlchasa ham aynan shu masshtab
      expect(kadrScale(K, PW / pxmm()) / N).toBeGreaterThan(2);
      let ins = 0; for (let i = 0; i < 20; i++) for (let j = 0; j < 12; j++) if (insideR(axoGround(B, (i + 0.5) / 20, (j + 0.5) / 12), D.site)) ins++;
      expect(ins / 240).toBeGreaterThan(0.55);
      const C = yirikKadr(D, K, true);   // ikkinchi boʻlak birinchisi bilan ustma-ust emas
      if (C) { const a = axoXY(B, C.K.c); expect(Math.abs(a[0] - 0.5) + Math.abs(a[1] - 0.5)).toBeGreaterThan(0.3); }
    });
  }
  it('yerdagi nuqta kadrga va orqaga aynan qaytadi', () => {
    const K: AxoKadr = { az: 200, tilt: 40, c: [30, -20, 0], w: 400, h: 230 };
    for (const [x, y] of [[0.1, 0.2], [0.5, 0.5], [0.9, 0.85]]) { const g = axoGround(K, x, y), q = axoXY(K, [g[0], g[1], 0]); expect(q[0]).toBeCloseTo(x, 9); expect(q[1]).toBeCloseTo(y, 9); }
  });
  it('janubiy yarimsharda kamera shimoldan qaraydi; quyosh kameraning yonida va geografik tomonda', () => {
    const r: [number, number][] = [[0, 0], [60, 0], [60, 14], [0, 14]], M = { site: [[[-40, -40], [100, -40], [100, 60], [-40, 60]] as [number, number][]], blds: [{ r, z0: 0, z1: 30 }] };
    const N = bestKadr(M, RATIO), S = bestKadr(M, RATIO, { south: true });
    expect(Math.cos(N.az * Math.PI / 180)).toBeLessThan(0); expect(Math.cos(S.az * Math.PI / 180)).toBeGreaterThan(0);
    const q = quyoshAz(N, M.blds), d = Math.abs(((q - N.az + 540) % 360) - 180); expect(d).toBeCloseTo(62, 6);
  });
});
