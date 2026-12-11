/** 11.12 (Qizgʻaldoq/Rohat sinovi Q11, sinov-tia Q3–Q5, Q7): TIK varagʻi — pastki yarim (sharshara, 1 m²), yon ustun, yorliqlar. */
import { describe, it, expect } from 'vitest';
// @ts-ignore
import * as fs from 'node:fs';
import { importJSON } from '../../src/storage/db';
import { derive } from '../../src/core/derive';
import { projectEstimate, feasQuantities } from '../../src/core/cost';
import { feasibility } from '../../src/core/feas';
import { tia } from '../../src/core/tia';
import { feasSheet } from '../../src/core/feassheet';
import { tiaSheet, tiaXlsxRows, rentabLabel } from '../../src/core/tiasheet';

const tr = (s: string) => s;
const run = (land?: number) => {
  const doc = importJSON(fs.readFileSync('tests/fixtures/etalon/etalon-mu.archemistry.json', 'utf8'), () => 't');
  const D = derive(doc), set = doc.settings.cost ?? {}, e = projectEstimate(doc, D, set, {});
  const f = feasibility(e, feasQuantities(doc, D), { ...(set.feas ?? {}), ...(land == null ? {} : { land }) });
  return { e, f, t: tia(e, f) };
};

describe('TIK varagʻi (11.12)', () => {
  it('pastki yarim va yon ustun toʻldirilgan: sharshara, 1 m² koʻrsatkichlari, usul va ishonch', () => {
    const { f, t } = run();
    const sh = tiaSheet({ t, f }, tr), body = sh.body(0, 0, 380, 250);
    expect(body).toContain('id="TIA_sharshara"'); expect(body).toContain('Tushumdan foydagacha');
    expect(body).toContain('id="TIA_m2"'); expect(body).toContain('id="TIA_m2_xarajat"'); expect(body).toContain('id="TIA_m2_zarar"');
    expect(sh.side).toBeTypeOf('function');
    const side = sh.side!(0, 0, 60, 250);
    expect(side).toContain('id="TIA_izohlar"'); expect(side).toContain('Hisob uchun boshlangʻich maʼlumotlar'); expect(side).toContain('Smetaga kirmagan'); expect(side).toContain('Koʻchirish va buzish');
    expect(side).not.toContain('Ishonch:'); expect(side).not.toContain('Usul');
    expect(tiaSheet({ t, f }, tr).body(0, 0, 380, 250)).not.toContain('243');   // 11.12: QQS manbasi (Soliq kodeksi) albomda yoʻq
    const body2 = tiaSheet({ t, f }, tr).body(0, 0, 380, 250);
    for (const s of ['taxminiy', 'toʻliq emas', 'TIK darajasi', 'namuna', ' · M<', ' · P<', 'band narxsiz']) expect(body2).not.toContain(s);
  }, 120_000);

  it('joy yetmasa pastki bloklar chizilmaydi (varaq chetidan chiqmaydi)', () => {
    const { f, t } = run();
    const body = tiaSheet({ t, f }, tr).body(0, 0, 380, 120);
    expect(body).not.toContain('id="TIA_sharshara"'); expect(body).not.toContain('id="TIA_m2"');
  }, 120_000);

  it('Q3: yer toʻlovi bor — rentabellik maxraji «xarajat + yer»; 0 — oddiy yorliq', () => {
    const a = run(5e10), b = run(0);
    expect(rentabLabel(a.f.land)).toBe('Rentabellik (foyda ÷ (xarajat + yer))'); expect(rentabLabel(0)).toBe('Rentabellik (foyda ÷ xarajat)');
    expect(tiaSheet({ t: a.t, f: a.f }, tr).body(0, 0, 380, 250)).toContain('Rentabellik (foyda ÷ (xarajat + yer))');
    expect(tiaXlsxRows(a.t, a.f, a.e.rate, tr).rows.some(r => r[0] === 'Rentabellik (foyda ÷ (xarajat + yer))')).toBe(true);
    expect(tiaSheet({ t: b.t, f: b.f }, tr).body(0, 0, 380, 250)).toContain('Rentabellik (foyda ÷ xarajat)');
    expect(feasSheet(a.f, tr).body(0, 0, 380, 250)).toContain('Foyda ÷ (xarajat + yer)');
    expect(feasSheet(b.f, tr).body(0, 0, 380, 250)).not.toContain('(xarajat + yer)');
  }, 120_000);

  it('Q4: 10 % dan kichik ulush — bir kasr bilan; Q5: jami ostida «smeta va sotuv xarajati»', () => {
    const { f, t } = run();
    const body = tiaSheet({ t, f }, tr).body(0, 0, 380, 250), small = t.lines.find(l => l.share > 0 && l.share < 0.1)!;
    expect(small).toBeTruthy();
    expect(body).toMatch(new RegExp(`data-tia="${small.k}"[\\s\\S]*?>\\d+,\\d %<`));
    if (f.sales) expect(body).toContain('smeta va sotuv xarajati');
  }, 120_000);
});
