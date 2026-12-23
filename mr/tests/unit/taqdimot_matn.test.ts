import { beforeAll, describe, it, expect } from 'vitest';
// @ts-ignore
import * as fs from 'node:fs';
import { importJSON } from '../../src/storage/db';
import type { Project } from '../../src/core/doc';

/* Mijoz oʻqiydigan matn (22.12.2026): har ibora lugʻatda butun kalit boʻlib turadi. Kalit boʻlmasa, tr() soʻzma-soʻz terib tarjima qiladi
   yoki oʻzbekcha qoldiradi — ish oynasida chidasa boʻladi, mijoz ekranida yoʻq. Yetti tilda tarjima borligini i18n_tillar tekshiradi. */
const lugat: Record<string, unknown> = JSON.parse(fs.readFileSync('src/i18n/strings.json', 'utf8')).strings;
let I: typeof import('../../src/i18n'), J: typeof import('../../src/taqdimot/joylar');
beforeAll(async () => { (globalThis as any).document = { documentElement: {} }; I = await import('../../src/i18n'); J = await import('../../src/taqdimot/joylar'); });

describe('Mijozga taqdimot · matn', () => {
  it('oynadagi har ibora lugʻatda butun kalit', () => {
    const iboralar = new Set<string>();
    for (const f of fs.readdirSync('src/taqdimot').filter((x: string) => x.endsWith('.ts'))) {
      const s: string = fs.readFileSync(`src/taqdimot/${f}`, 'utf8');
      for (const m of s.matchAll(/\bt[rf]\('((?:[^'\\]|\\.)*)'/g)) iboralar.add(m[1]);
      for (const m of (/const QISQA[^{]*\{([^}]*)\}/.exec(s)?.[1] ?? '').matchAll(/'([^']*)'/g)) iboralar.add(m[1]);
    }
    expect(iboralar.size).toBeGreaterThan(60);
    expect([...iboralar].filter(k => !lugat[k])).toEqual([]);
  });
  it('menyudagi qator ham', () => {
    const s: string = fs.readFileSync('src/ui/editor.ts', 'utf8'), q = s.split('\n').find(x => x.includes("'data-t': 'mijozga'"))!;
    const l = [...q.matchAll(/\btr\('([^']*)'/g)].map(m => m[1]);
    expect(l.length).toBeGreaterThanOrEqual(2); expect(l.filter(k => !lugat[k])).toEqual([]);
  });
  it('sanoqda «ta» faqat oʻzbekchada: ruscha va turkchada «625 шт. рабочих мест», «625 adet» emas, sonning oʻzi', async () => {
    const D = { siteHa: 8, apartments: 1273, population: 2673, yardGreen: 18070, greenShareTotal: 0.37, jobs: 625 }, soni = () => { const r = J.raqamlar(D).map(x => x.son.replace(/\s/g, ' ')); return [r[1], r[5]]; };
    for (const l of ['ru', 'uk', 'tr', 'kk', 'az', 'en'] as const) { await I.setLang(l); expect(soni().join(' | '), l).toMatch(/^1[ ,]273 \| 625$/); }
    await I.setLang('uz'); expect(soni()).toEqual(['1 273 ta', '625 ta']);
  });
  it('son birligidan ajralib keyingi qatorga tushmaydi', () => {
    expect(J.yaxlit('Одно из зданий: 29,7 м.')).toBe('Одно из зданий: 29,7\u00a0м.'); expect(J.yaxlit('Hovlilarda 18 070 m² maysa va 152 ta daraxt bor.')).toBe('Hovlilarda 18 070\u00a0m² maysa va 152\u00a0ta daraxt bor.');
    expect(J.yaxlit('3-qavatdan manzara')).toBe('3-qavatdan manzara');
  });
  it('bitta binoli loyihada «hammasi» deyilmaydi', () => {
    void I.setLang('uz');
    const d: Project = importJSON(fs.readFileSync('tests/fixtures/etalon/etalon-yt.archemistry.json', 'utf8'), () => 'x');
    const eng = d.buildings.reduce((a, b) => (b.floors > a.floors ? b : a)), bir = { ...d, buildings: [eng] };
    const m = J.joylar(bir).find(j => j.id === 'qush')!.matn;
    expect(m).toContain(`${eng.floors} qavatli bitta bino`); expect(m).not.toMatch(/hammasi|1 ta bino/);
    expect(J.joylar(d).find(j => j.id === 'qush')!.matn).toContain('40 ta bino');
  });
});
