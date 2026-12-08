/**
 * 08.12 (egasi, 3-band «tavsiya boʻyicha»; `claude/hovli-balansi-tom-tahlil-08-12.md`): hovli balansi — yer osti avtoturargohi ustidagi maysa
 * (86-band hisobiga kiradi, 92-band) va yer usti stilobat tomi (sukutda kirmaydi; `settings.stGreen` — TALQIN, «koʻrib chiqish»).
 * `tests/fixtures/hovli/stilobat-1q.json` — Labda yaratilgan daha (220 × 160 m, «Blok + burchak minorasi», stilobat 1 qavat), binolar joylashgan.
 */
import { describe, it, expect } from 'vitest';
// @ts-ignore
import * as fs from 'node:fs';
import { importJSON } from '../../src/storage/db';
import { migrate, type Project } from '../../src/core/doc';
import { derive } from '../../src/core/derive';
import { landscape, greenBalance } from '../../src/core/landscape';
import { evaluateAll } from '../../src/norms/rules';
import { greenRows } from '../../src/core/sheet';

const mu = (): Project => importJSON(fs.readFileSync(new URL('../fixtures/etalon/etalon-mu.archemistry.json', import.meta.url), 'utf8'), () => 'etalon');
const st = (on = false): Project => { const d = migrate(JSON.parse(fs.readFileSync(new URL('../fixtures/hovli/stilobat-1q.json', import.meta.url), 'utf8'))); return on ? { ...d, settings: { ...d.settings, stGreen: true } } : d; };
const rule = (doc: Project, id: string) => evaluateAll(derive(doc), doc).find(r => r.id === id)!;

describe('hovli balansi: yer osti avtoturargohi va stilobat tomi', { timeout: 60_000 }, () => {
  it('yer osti avtoturargohi ustidagi maysa ajratiladi, hisob oʻzgarmaydi (92-band)', () => {
    const doc = mu(), g = greenBalance(doc, landscape(doc));
    expect(g.ugGreen).toBeGreaterThan(0.6 * g.yardGreen); expect(g.ugGreen).toBeLessThan(g.yardGreen);
    expect(g.share).toBeCloseTo(g.counted / g.base, 6); expect(g.stGreen).toBe(0); expect(g.stIn).toBe(false);
    expect(g.shareNoUg).toBeLessThan(g.share);
    const r = rule(doc, 'green-86');
    expect(r.status).toBe('pass');
    expect(r.note).toContain('Shundan yer osti avtoturargohi ustida'); expect(r.note).toContain('(> 7000)');
    expect(greenRows(doc).some(x => x.t.includes('yer osti avtoturargohi ustida'))).toBe(true);
  });
  it('yer usti stilobat tomi: sukutda kirmaydi, ulush alohida koʻrinadi', () => {
    const doc = st(), g = greenBalance(doc, landscape(doc));
    expect(g.stGreen).toBeGreaterThan(10000); expect(g.stIn).toBe(false);
    expect(g.share).toBeLessThan(0.3); expect(g.shareSt).toBeGreaterThan(0.3);
    const r = rule(doc, 'green-86');
    expect(r.status).toBe('fail'); expect(r.note).toContain('hisobga kirmadi'); expect(r.note).toContain('Ular bilan ulush');
    expect(greenRows(doc).find(x => x.t.startsWith('Stilobat tomi'))?.t).toContain('hisobga kirmaydi');
  });
  it('«Stilobat tomini hisobga olish» yoqilsa — kiradi, holat «koʻrib chiqish» (TALQIN)', () => {
    const off = st(), on = st(true), g0 = greenBalance(off, landscape(off)), g1 = greenBalance(on, landscape(on));
    expect(g1.stIn).toBe(true); expect(g1.share).toBeCloseTo(g0.shareSt, 6); expect(g1.counted - g0.counted).toBeCloseTo(g1.stGreen + g1.stPlay, 3);
    const r = rule(on, 'green-86');
    expect(r.value).toBeGreaterThan(30); expect(r.status).toBe('review'); expect(r.note).toContain('hisobga kiritildi'); expect(r.note).toContain('Usiz ulush');
    expect(greenRows(on).find(x => x.t.startsWith('Stilobat tomi'))?.t).toContain('hisobga kiritildi');
  });
  it('migratsiya: stGreen faqat true', () => {
    const d = st();
    expect(migrate({ ...d, settings: { ...d.settings, stGreen: 'ha' as never } }).settings.stGreen).toBeUndefined();
    expect(migrate({ ...d, settings: { ...d.settings, stGreen: true } }).settings.stGreen).toBe(true);
  });
});
