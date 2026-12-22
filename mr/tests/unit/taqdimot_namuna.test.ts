import { describe, it, expect } from 'vitest';
// @ts-ignore
import * as fs from 'node:fs';
import { importJSON } from '../../src/storage/db';
import { planApartments, windowPoints, windowSun } from '../../src/core/apartments';
import { sectionPlan } from '../../src/core/floorplan';
import { aptInterior } from '../../src/core/aptplan';
import { bLevels } from '../../src/core/levels';
import { daySteps } from '../../src/core/sun';
import { frame } from '../../src/core/geo';

/* Mijozga taqdimot (22.12.2026): brauzer sinovlari kvartirani Labning oʻz hisobi bilan solishtiradi. Hisob bu yerda qilinadi va
   `tests/fixtures/taqdimot/etalon-yt.json` jadvaliga yoziladi (Playwright `src/` dagi JSON li modullarni yuklay olmaydi).
   Generator yaxshilanib raqamlar siljisa: `TAQ_WRITE=1 npx vitest run tests/unit/taqdimot_namuna.test.ts`. */
declare const process: { env: Record<string, string | undefined> };
const FAYL = 'tests/fixtures/taqdimot/etalon-yt.json';

function jadval() {
  const doc = importJSON(fs.readFileSync('tests/fixtures/etalon/etalon-yt.archemistry.json', 'utf8'), () => 'e');
  const plans = planApartments(doc), y = (v: number, k = 1) => Math.round(v * 10 ** k) / 10 ** k;
  const bino = plans.map(p => doc.buildings.find(b => b.id === p.bid)!), L = bino.map(b => bLevels(doc.settings, b));
  // quyosh: «Kvartiralar» qadamidagi hisobning oʻzi — 22-mart, 10 daqiqalik qadam, balandligi 3° dan yuqori
  const pts = windowPoints(plans), mod = pts.map(q => plans[q.sec].layout.mods[q.m]);
  const prizma = doc.buildings.map(b => ({ ring: b.footprint.map(frame(doc.origin).toLocal), top: bLevels(doc.settings, b).top }));
  const sun = windowSun(mod.map(m => m.p), pts.map(q => L[q.sec].at(q.f) + 1.2), mod.map(m => m.az), prizma, daySteps(2026, 3, 22, doc.origin[1], doc.origin[0], 10, 3));
  const run = new Map(pts.map((q, i) => [`${q.sec}|${q.f}|${q.m}`, sun.run[i]]));
  const kv: unknown[] = [], ichkisiz: unknown[] = [], soni: Record<string, number> = {};
  plans.forEach((pl, s) => {
    const n = pl.f1 - pl.f0, A = sectionPlan(pl)!.apts, bor: number[] = [];
    const joy = (k: number, f: number) => {
      const a = pl.layout.apts[k], m = (a.living ?? a.mods).map(i => pl.layout.mods[i]).find(q => !q.blind) ?? pl.layout.mods[a.mods[0]];
      return { bino: doc.buildings.indexOf(bino[s]) + 1, qavat: f + 1, tartib: k + 1, oyna: [y(m.p[0]), y(m.p[1]), y(L[s].at(f) + 1.6)], tomon: Math.round(m.az) };
    };
    A.forEach((a, k) => {
      soni[a.rooms] = (soni[a.rooms] ?? 0) + n;
      const I = aptInterior(a, pl.layout.mods); if (!I) ichkisiz.push(joy(k, pl.f0)); else if (!I.simple && I.entry) bor.push(k);
    });
    // har seksiyadan bitta kvartira: tartibi va qavati seksiya raqamiga qarab almashadi (past va baland qavatlar, har xil tomon)
    if (!bor.length) return; const k = bor[s % bor.length], f = pl.f0 + (s * 3 + 1) % n, a = A[k], l = pl.layout.apts[k], I = aptInterior(a, pl.layout.mods)!;
    kv.push({ ...joy(k, f), xona: a.rooms, maydon: y(l?.area ?? a.area * .85), xonalar: I.rooms.length, quyosh: Math.round(Math.max(0, ...(l?.living ?? a.mods).map(m => run.get(`${s}|${f}|${m}`) ?? 0)) * 60) });
  });
  return { kvartiralar: kv, ichkisiz, soni };
}

describe('Taqdimot namunasi', () => {
  it('jadvaldagi xona soni, maydon va quyosh Labning hozirgi hisobi bilan bir xil', () => {
    const j = jadval(), qator = (l: unknown[]) => '[\n' + l.map(x => '    ' + JSON.stringify(x)).join(',\n') + '\n  ]';
    if (process.env.TAQ_WRITE) fs.writeFileSync(FAYL, `{\n  "soni": ${JSON.stringify(j.soni)},\n  "ichkisiz": ${qator(j.ichkisiz)},\n  "kvartiralar": ${qator(j.kvartiralar)}\n}\n`);
    expect(JSON.parse(fs.readFileSync(FAYL, 'utf8'))).toEqual(JSON.parse(JSON.stringify(j)));
  }, 60_000);
});
