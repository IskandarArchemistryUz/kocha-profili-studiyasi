import { test, expect } from 'vitest';
// @ts-ignore
import * as fs from 'node:fs';
import polygonClipping from 'polygon-clipping';
import { migrate } from '../../src/core/doc';
import { computePlan } from '../../src/core/plan';
import { limitZones } from '../../src/core/limits';
import { parcelVariants, splitByZones } from '../../src/core/parcels';

/** 09.12 (egasi: D-10.2 da «SMZ chegarasi boʻyicha ajratish» chiqmadi): bir nechta SMZ zonasi birlashtirilganda polygon-clipping
 *  xato berardi va tugma jimgina yashirinardi. Tasodifiy obyektlar (qabriston, issiqxona) bilan: chegarani kesib oʻtgan har parsel ajraladi. */
const P = (rs: number[][][]) => rs.map(r => r.map(p => [p[0], p[1]] as [number, number]));
const ar = (mp: any) => mp.reduce((t: number, pl: any) => t + pl.reduce((u: number, r: any, k: number) => { let a = 0; for (let i = 0; i < r.length; i++) { const [x1, y1] = r[i], [x2, y2] = r[(i + 1) % r.length]; a += x1 * y2 - x2 * y1; } return u + (k ? -1 : 1) * Math.abs(a / 2); }, 0), 0);
test('SMZ chegarasini kesgan parsel doim ajraladi (koʻp zona)', { timeout: 120_000 }, () => {
  const base: any = JSON.parse(fs.readFileSync('tests/fixtures/g1-yunusobod.json', 'utf8')).project;
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const o = base.origin, mx = 111320 * Math.cos(o[1] * Math.PI / 180), g = (a: number, b: number) => [o[0] + a / mx, o[1] + b / 111132];
  let tot = 0, miss = 0;
  for (let it = 0; it < 12; it++) {
    const n = 1 + Math.floor(rnd() * 8), lim: any[] = [];
    for (let k = 0; k < n; k++) { const cx = (rnd() - 0.5) * 900, cy = (rnd() - 0.5) * 900, w = 10 + rnd() * 40, h = 10 + rnd() * 40;
      lim.push({ id: 'r' + k, kind: rnd() < 0.5 ? 'qabriston' : 'issiqxona', status: 'saqlanadi', src: 'qolda', rings: [[g(cx, cy), g(cx + w, cy), g(cx + w, cy + h), g(cx, cy + h)]] }); }
    const doc: any = migrate({ ...JSON.parse(JSON.stringify(base)), limits: lim }), z = limitZones(doc); if (!z.soft.length) continue;
    for (const b of computePlan(doc).blocks) for (const v of parcelVariants(b.rings, 5000, 0)) for (const c of v.cells) {
      let rest: any = [P(c)]; for (const s of z.soft) for (const q of s.polys) { try { rest = polygonClipping.difference(rest, P(q)); } catch { /* */ } }
      const outA = ar(rest), inA = ar([P(c)]) - outA; if (inA <= 30 || outA <= 30) continue;
      tot++; if (!splitByZones(c, z.soft.flatMap(s => s.polys))) miss++;
    }
  }
  expect(tot).toBeGreaterThan(50);
  expect(miss).toBe(0);
});
