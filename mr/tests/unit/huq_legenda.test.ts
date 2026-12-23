/** 23.12 (egasi): «Huquqiy rejim» sahifasida shartli belgilarning oxirgi qatorlari varaq chetida kesilib qolgan edi — hammasi varaq ichida boʻlsin */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
// @ts-ignore
import * as fs from 'node:fs';
import { importJSON } from '../../src/storage/db';
import { frame, type XY } from '../../src/core/geo';
import { huqPage, type GpSheet } from '../../src/chizmadon/albom/huquqiy';
import { PH, PW } from '../../src/chizmadon/albom/uslub';
import { setLang, tr as trI18n } from '../../src/i18n';

const doc = importJSON(fs.readFileSync(new URL('../fixtures/etalon/etalon-yt.archemistry.json', import.meta.url), 'utf8'), () => 'etalon');
const NOM = ['Qishloq xoʻjaligi zonasi', 'Aholi yashash joyi', 'Jamoat markazi', 'Sanoat hududi', 'Muhandislik va transport infratuzilmasi', 'Yashil hudud', 'Suv havzasi', 'Qabriston', 'Muhofaza sanitariya hududi', 'Koʻcha koridori, qizil chiziq'];
/** uchastka atrofini n xil zona yoʻlaklari bilan qoplaydi */
const bosh = (n: number): GpSheet => {
  const r = doc.site!.rings[0].map(frame(doc.origin).toLocal), xs = r.map(p => p[0]), x0 = Math.min(...xs) - 60, w = (Math.max(...xs) - Math.min(...xs) + 120) / n;
  return { zones: NOM.slice(0, n).map((cat, i) => ({ polys: [[[[x0 + i * w, -900], [x0 + (i + 1) * w, -900], [x0 + (i + 1) * w, 900], [x0 + i * w, 900]] as XY[]]], color: '#888888', cat, street: cat.startsWith('Koʻcha'), p: { zona: cat } })), src: 'sinov', date: '23.12.2026' } as unknown as GpSheet;
};
/** varaqdagi yozuvlar: [x, y, matn] */
const yozuv = (s: string) => [...s.matchAll(/<text\b([^>]*)>(.*?)<\/text>/gs)].filter(m => !/rotate/.test(m[1])).map(m => [Number(m[1].match(/\bx="([-\d.]+)"/)?.[1]), Number(m[1].match(/\by="([-\d.]+)"/)?.[1]), m[2].replace(/<[^>]*>/g, '')] as [number, number, string]);

describe('«Huquqiy rejim»: shartli belgilar varaqqa sigʻadi', () => {
  beforeAll(async () => { (globalThis as unknown as { document?: unknown }).document ??= { documentElement: {} }; await setLang('ru'); });
  afterAll(() => setLang('en'));
  for (const [til, tr] of [['uz', (s: string) => s], ['ru', trI18n]] as [string, (s: string) => string][]) for (const n of [1, 4, 7, 10]) it(`${til}, ${n} xil zona`, () => {
    const s = huqPage({ doc, gp: bosh(n) }, tr)!, T = yozuv(s), sar = T.find(t => t[2] === tr('Bosh reja zonalari'))!;
    expect(T.length).toBeGreaterThan(20); expect(Math.max(...T.map(t => t[1]))).toBeLessThanOrEqual(PH);
    const past = T.filter(t => t[1] > sar[1] && t[0] < PW - 560), oxirgi = past.find(t => t[2] === tr('Uchastka, loyiha binolari'))!;
    expect(oxirgi[1]).toBeLessThanOrEqual(PH - 4); for (const z of NOM.slice(0, n)) expect(past.map(t => t[2])).toContain(tr(z));
    // ustma-ust tushmaydi: bir qatordagi keyingi belgi oldingisining yozuvidan keyin
    for (const a of past) for (const b of past) if (a !== b && Math.abs(a[1] - b[1]) < 1 && b[0] > a[0]) expect(b[0] - a[0], `${a[2]} | ${b[2]}`).toBeGreaterThan(a[2].length * 3.6 + 20);
  });
});
