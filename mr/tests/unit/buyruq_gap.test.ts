/**
 * Ushlangan obyektga aytiladigan qisqa gap (agent/buyruq/oddiy.ts) — AI siz oʻqiladi, shuning uchun jadval bilan qoʻriqlanadi:
 * har jumla uchun kutilgan amal, savol yoki null (tushunilmadi, AI ga beriladi). Oynadagi tayyor gaplar ham shu yerda: bosilgani doim tushunilishi shart.
 */
import { describe, expect, it } from 'vitest';
// @ts-ignore
import * as fs from 'node:fs';
import { boshqasi, oddiy, type Nima, type ObTur } from '../../src/agent/buyruq/oddiy';
import { fakt, qulf, type Manba, type Ushlangan } from '../../src/agent/buyruq/nima';
import { holat, qotir, tekshir } from '../../src/agent/buyruq/yadro';
import { importJSON } from '../../src/storage/db';
import { setUserProfiles } from '../../src/core/profiles';
import type { XY } from '../../src/core/geo';
import type { Project } from '../../src/core/doc';
import { kichik } from '../../src/agent/buyruq/kichik';

const F = new URL('../fixtures/', import.meta.url), oqi = (f: string): string => fs.readFileSync(new URL(f, F), 'utf8');
type Qator = [ObTur, string, Record<string, unknown>[] | null, Partial<Nima>?];
const bir = (v: unknown): unknown => (Array.isArray(v) ? v.map(bir) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, x]) => [k, bir(x)])) : v);
const natija = (s: string, q: Nima): unknown => { const r = oddiy(s, q); return r && bir('amallar' in r ? r.amallar : [{ amal: 'savol', s: r.savol }]); };

describe('buyruq: qisqa gap', () => {
  const J = JSON.parse(oqi('buyruq/jumla.json')) as Qator[];
  it('jadvaldagi har jumla kutilgan amalga aylanadi', () => {
    expect(J.length).toBeGreaterThan(170);
    expect(J.map(([tur, s, , q]) => [tur, s, natija(s, { tur, ...q })])).toEqual(J.map(([tur, s, k]) => [tur, s, k && bir(k)]));
  });
  it('apostrof turi va kirill yozuvi farq qilmaydi', () => {
    const q: Nima = { tur: 'bino' }, k = natija('2 qavat qoʻsh', q); expect(k).toEqual([{ amal: 'qavat', n: 2, tur: 'farq' }]);
    for (const s of ['2 qavat qo\'sh', '2 qavat qo‘sh', '2 qavat qo’sh', '2 QAVAT QOʻSH', '2 қават қўш', 'ikki qavat qoʻshing']) expect([s, natija(s, q)]).toEqual([s, k]);
  });
  it('bitta notanish soʻz boʻlsa ham taxmin qilinmaydi', () => { for (const s of ['2 qavat qoʻsh va zoʻr boʻlsin', 'binoni Parijga oʻxshat', 'narxini hisobla', '', '   ', 'a'.repeat(300)]) expect([s, oddiy(s, { tur: 'bino' })]).toEqual([s, null]); });
  it('savol variantlari toʻliq buyruq: bosilsa, qayta soʻramaydi', () => {
    const r = oddiy('sur', { tur: 'bino' }); expect(r && 'savol' in r && r.variant.length).toBeGreaterThan(1);
    if (r && 'savol' in r) for (const v of r.variant) { expect(v.nom).not.toBe(''); expect(v.amallar.length).toBeGreaterThan(0); expect(v.amallar[0].amal).toBe('sur'); }
  });
  it('boshqa obyektga tegishli gap taniladi', () => { expect(boshqasi('velo yoʻlak qoʻsh', { tur: 'bino' })).toBe('kocha'); expect(boshqasi('2 qavat qoʻsh', { tur: 'kocha' })).toBe('bino'); });
});

describe('buyruq: oynadagi tayyor gaplar', () => {
  const manba = (doc: Project): Manba => { const H = holat(doc), id = new Map(H.binolar.map(b => [b.nom, b.id])), kv: XY[] = [[0, 0], [20, 0], [20, 12], [0, 12]];
    return { dahalar: () => H.dahalar.map(d => ({ nom: d.nom, ga: d.ga, vazifa: d.vazifa, ring: d.ring, bino: d.bino.map(n => id.get(n)!) })), bino: n => ({ id: n, h: 9, ring: kv, ichida: n % 2 === 1 }), yol: n => ({ id: n, en: 7, nom: 'Bobur koʻchasi', pts: [[0, 0], [90, 0]] }) }; };
  for (const nom of ['etalon-mu', 'etalon-yt', 'sintetik-4bino']) it(`${nom}: har obyektning har tayyor gapi tushuniladi va yadro qabul qiladi`, () => {
    const doc = importJSON(oqi(`etalon/${nom}.archemistry.json`), () => 'x'); setUserProfiles(doc.profiles ?? []); qotir(doc); const M = manba(doc), H = holat(doc), o: XY = [0, 0], U: Ushlangan[] = [
      ...doc.buildings.flatMap(b => [{}, { qavat: 1, devor: 0 }, { qavat: b.floors, devor: 1 }].map(x => ({ tur: 'bino' as const, ids: [b.id], nuqta: o, z: 0, ...x }))),
      { tur: 'bino', ids: doc.buildings.slice(0, 3).map(b => b.id), nuqta: o, z: 0 },
      ...doc.streets.map(s => ({ tur: 'kocha' as const, ids: [s.id], nuqta: o, z: 0 })), ...M.dahalar().map(d => ({ tur: 'daha' as const, ids: [d.nom], nuqta: o, z: 0 })),
      { tur: 'atrof', ids: [1], nuqta: o, z: 0 }, { tur: 'atrof', ids: [2], nuqta: o, z: 0 }, { tur: 'yol', ids: [7], nuqta: o, z: 0 }];
    let n = 0; for (const u of U) {
      const f = fakt(doc, u, M)!; expect(f, JSON.stringify(u)).not.toBe(null); expect(f.nom).not.toMatch(/undefined|NaN|null/); expect(f.izoh).not.toMatch(/undefined|NaN|null|Infinity/); expect(f.tayyor.length, f.nom).toBeGreaterThan(0); expect(new Set(f.tayyor).size, f.nom).toBe(f.tayyor.length);
      for (const s of f.tayyor) { n++; const r = oddiy(s, f.nima); expect(r && 'amallar' in r, `${f.nom}: ${s}`).toBe(true); if (r && 'amallar' in r && u.tur !== 'yol') for (const a of r.amallar) expect(() => tekshir(a, H, qulf(u)), `${f.nom}: ${s}`).not.toThrow(); }
    }
    expect(n).toBeGreaterThan(20);
  }, 60_000);
  it('obyekt rejada qolmagan boʻlsa — oyna ochilmaydi', () => { const doc = importJSON(oqi('etalon/sintetik-4bino.archemistry.json'), () => 'x'); expect(fakt(doc, { tur: 'bino', ids: ['yoq'], nuqta: [0, 0], z: 0 }, manba(doc))).toBe(null); });
});

it('gap ichida qisqartma kichraymaydi', () => { expect(['Maktab', 'MTM (bogʻcha)', 'Turar joy'].map(kichik)).toEqual(['maktab', 'MTM (bogʻcha)', 'turar joy']); });
