/**
 * 22.12.2026 — DBN 2-toʻplam, 7-qabul testi (egasi tasdiqladi: «Hammasi maʼqul»): pana (укриття) talabi har bir uy boʻyicha.
 * «50 kishilik binoda talab chiqmaydi, 51 kishilik binoda chiqadi».
 * Закон України № 3038-VI, ст. 31 ч. 10 (№ 4778-IX tahririda): «багатоквартирних будинків … на яких постійно перебуватимуть понад 50 фізичних осіб» —
 * chegara uchastkadagi jami aholi emas, bitta uy boʻyicha.
 */
import { describe, it, expect } from 'vitest';
// @ts-ignore — node tiplari mr/ da ulanmagan (etalon.test.ts bilan bir xil)
import * as fs from 'node:fs';
import { importJSON } from '../../src/storage/db';
import type { Building, Project } from '../../src/core/doc';
import type { Derived } from '../../src/core/derive';
import { frame, type XY } from '../../src/core/geo';
import { UA_RULES } from '../../src/norms/ua';
import { tepRows } from '../../src/core/tep';
import { derive } from '../../src/core/derive';
import { LANGS, setLang, tr } from '../../src/i18n';

const base = ((): Project => { const p = importJSON(fs.readFileSync(new URL('../fixtures/ua/ua-namuna.archemistry.json', import.meta.url), 'utf8'), () => 'p_ua_pana'); return { ...p, settings: { ...p.settings, normSet: 'UA' } }; })();
/** toʻgʻri toʻrtburchak bino: x — gʻarbiy devori, w — uzunligi, m (eni 12 m) */
const B = (id: string, x: number, w: number, o: Partial<Building> = {}): Building => {
  const fr = frame(base.origin), y = 0, R: XY[] = [[x, y], [x + w, y], [x + w, y + 12], [x, y + 12]];
  return { id, footprint: R.map(fr.toGeo), floors: 5, nonRes: 0, use: 'turar', ...o };
};
const doc = (bs: Building[]): Project => ({ ...base, buildings: bs });
const rule = UA_RULES.find(r => r.id === 'ua-shelter-618')!;
/** aholi uylar oʻrtasida yashash maydoniga mutanosib taqsimlanadi: bir xil qavatda — uzunligiga */
const run = (population: number, bs: Building[]) => rule.evaluate({ population, apartments: population / 2.5 } as Derived, doc(bs));

describe('Pana — har bir uy boʻyicha (3038-VI, ст. 31 ч. 10: «понад 50 фізичних осіб»)', () => {
  it('50 kishilik uyda talab chiqmaydi, 51 kishilik uyda chiqadi: 31 m², belgilangani — faqat ikkinchi uy', () => {
    expect(run(50, [B('a', 0, 50)]).status).toBe('na');
    const r1 = run(51, [B('a', 0, 51)]); expect(r1.status).toBe('review'); expect(r1.value).toBe(31);
    const r = run(101, [B('a', 0, 50), B('b', 100, 51)]);
    expect(r.status).toBe('review'); expect(r.value).toBe(31); expect(r.limit).toBe('≥ 31'); expect(r.where?.bids).toEqual(['b']);
  });
  it('har birida 40 kishi boʻlgan oʻnta alohida uy (jami 400) → na: chegara bitta uyga tegishli', () => {
    const r = run(400, Array.from({ length: 10 }, (_, i) => B(`u${i}`, i * 60, 40)));
    expect(r.status).toBe('na'); expect(r.note).toContain('40'); expect(r.note).toContain('ст. 31 ч. 10');
  });
  it('devori umumiy ikki seksiya (30 + 30) — bitta uy: 60 kishi, 36 m²', () => {
    const r = run(60, [B('a', 0, 30), B('b', 30, 30)]);
    expect(r.status).toBe('review'); expect(r.value).toBe(36); expect([...(r.where?.bids ?? [])].sort()).toEqual(['a', 'b']);
  });
  it('bitta stilobat ustidagi ikki minora (30 + 30) — bitta uy; stilobatning oʻzida aholi yoʻq', () => {
    const pod = B('st', -5, 110, { floors: 1, nonRes: 1, use: 'savdo', gen: { grp: 'g', kind: 'stilobat' } });
    const r = run(60, [pod, B('a', 0, 30, { z0: 1 }), B('b', 70, 30, { z0: 1 })]);
    expect(r.status).toBe('review'); expect(r.value).toBe(36);
    // stilobatsiz — ikki alohida uy
    expect(run(60, [B('a', 0, 30), B('b', 70, 30)]).status).toBe('na');
  });
  it('yakka va bloklangan uylar aholisi koʻp kvartirali uyga qoʻshilmaydi', () => {
    // 40 kishi seksiyada (16 xonadon) + 20 ta taunhaus (50 kishi): jami 90, uyda 40
    const th = Array.from({ length: 20 }, (_, i) => B(`t${i}`, 100 + i * 6, 6, { floors: 2, gen: { grp: 't', kind: 'taunhaus' } }));
    const r = rule.evaluate({ population: 90, apartments: 36 } as Derived, doc([B('a', 0, 40), ...th]));
    expect(r.status).toBe('na'); expect(r.note).toContain('40');
  });
  it('bir nechta katta uy: talab — ular aholisining yigʻindisidan; kichik uylar soni izohda', () => {
    const r = run(230, [B('a', 0, 100), B('b', 150, 90), B('c', 300, 40)]);
    expect(r.value).toBe(Math.ceil(190 * 0.6)); expect([...(r.where?.bids ?? [])].sort()).toEqual(['a', 'b']);
    expect(r.note).toContain('190 × 0,6'); expect(r.note).toMatch(/50 kishidan koʻp yashaydigan uylar: 2 ta, qolgan koʻp kvartirali uylar: 1 ta/);
  });
  it('TEP jadvalida ham shu son', () => {
    const p = doc([B('a', 0, 50), B('b', 100, 51)]), d = { ...derive(p), population: 101, apartments: 40.4 };
    const row = tepRows(d, p).find(x => x.name === 'Pana: asosiy xona talabi')!;
    expect(row.v).toBe(31); expect(row.note).toContain('51 × 0,6 m²');
    const no = tepRows({ ...d, population: 100, apartments: 40 }, doc([B('a', 0, 50), B('b', 100, 50)])).find(x => x.name === 'Pana: asosiy xona talabi');
    expect(no).toBeUndefined();
  });
  it('izohlar 10 tilda: bir nechta uy boʻlganda ham tarjima toʻliq', async () => {
    const notes = [run(230, [B('a', 0, 100), B('b', 150, 90), B('c', 300, 40)]).note!, run(80, [B('a', 0, 40), B('b', 100, 40)]).note!];
    (globalThis as any).document ??= { documentElement: {} };   // setLang <html lang> ni yozadi (i18n.test.ts bilan bir xil)
    for (const l of LANGS) {
      await setLang(l.id);
      for (const n of notes) { const o = tr(n); if (l.id !== 'uz') expect(o, l.id).not.toMatch(/uylar|kishi\b|yashovchi|talab yoʻq/); }
    }
    await setLang('uz');
  });
});
