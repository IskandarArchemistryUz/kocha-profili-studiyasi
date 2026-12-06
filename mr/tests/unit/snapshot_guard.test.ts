/**
 * Qoʻriqchi: `derive()` qayta chaqiruvlari (A2 — «bitta hisob», 06.12.2026; `claude/topshiriq-etalon-zanjir-06-12.md`, 2-ish).
 * Panel, varaq, SWOT va Excel bitta hisobdan oʻqishi kerak; har qoʻshimcha `derive(` — sonlar farqi (04.12 sinovi 25, 29, 32, 43) va sekinlik.
 * A2 (06.12): barcha chaqiruvlar `deriveMemo()` ga oʻtdi (hujjat obyekti boʻyicha kesh) — toʻgʻridan-toʻgʻri `derive(` 0 ta; qayta koʻpaymasin.
 */
import { describe, it, expect } from 'vitest';
// @ts-ignore
import * as fs from 'node:fs';

/** fayl → ruxsat etilgan eng koʻp toʻgʻridan-toʻgʻri `derive(` chaqiruvi (`deriveMemo(` sanalmaydi) */
const MAX: Record<string, number> = { 'src/ui/editor.ts': 0, 'src/core/sheet.ts': 0, 'src/core/stagesheet.ts': 0 };
const count = (rel: string): number => (fs.readFileSync(new URL(`../../${rel}`, import.meta.url), 'utf8').match(/\bderive\(/g) ?? []).length;

describe('bitta hisob — ui/ va varaqlarda toʻgʻridan-toʻgʻri derive() yoʻq (deriveMemo)', () => {
  for (const [rel, max] of Object.entries(MAX)) it(`${rel}: ≤ ${max}`, () => { expect(count(rel), `${rel} da derive() chaqiruvlari koʻpaydi — snapshotdan oʻqing`).toBeLessThanOrEqual(max); });
  it('boshqa ui/ va *sheet* fayllarida derive() yoʻq', () => {
    const dirs = ['src/ui', 'src/core'], bad: string[] = [];
    for (const d of dirs) for (const f of fs.readdirSync(new URL(`../../${d}/`, import.meta.url)) as string[]) {
      const rel = `${d}/${f}`;
      if (!f.endsWith('.ts') || rel in MAX) continue;
      if (d === 'src/core' && !/sheet/.test(f)) continue;
      if (count(rel) > 0) bad.push(rel);
    }
    expect(bad).toEqual([]);
  });
});
