/** Ichki yoy devor, doira va oval xona bilan Master rejaga qaytish (yoydevor.js, mrulash.js) */
import { beforeAll, describe, expect, it } from 'vitest';
// @ts-ignore
import * as fs from 'node:fs';
import { importJSON } from '../../src/storage/db';
import type { Building, Project } from '../../src/core/doc';
import { binoRejasi, type SecPlan } from '../../src/core/apartments';
import { bkNatija, bkPaket, bkQabul, type BkPaket } from '../../src/core/binokor';
import { area } from '../../src/core/geo';
import { planChecks } from '../../src/core/sectionplan';
// @ts-ignore
import { yukla } from './binokor/yukla.mjs';

const doc0: Project = importJSON(fs.readFileSync(new URL('../fixtures/etalon/etalon-yt.archemistry.json', import.meta.url), 'utf8'), () => 'etalon');
const J = yukla() as (s: string) => any;
/** Binokorda: S — paketdan ochilgan loyiha, tahrir — amallar (JS matni, S ni oʻzgartiradi). Qaytadi: Master rejaga ketadigan natija */
const binokorda = (p: BkPaket, tahrir: string): any => JSON.parse(J(`(() => { const p = ${JSON.stringify(p)}; let S = MRU.yasa(p); const ox = Object.assign(MRU.chet(S), { r0: p.rj ? '' : MRU.rejaIzi(S) }), kv = () => MRU.guruhlar(S, 'L2').filter(g => g.t === 'kv'); ${tahrir}; return JSON.stringify(MRU.natija(S, p, ox, p.t + 1)); })()`));
const almash = (doc: Project, i: number, tahrir: string) => {
  const b = doc.buildings[i], pl = binoRejasi(doc, b.id)!, p = bkPaket(doc, b, pl, `B-${i + 1}`, 1)!, N = bkNatija(binokorda(p, tahrir))!, patch = bkQabul(doc, b, N)!, b2 = { ...b, ...patch } as Building, d2 = { ...doc, buildings: doc.buildings.map(x => (x.id === b.id ? b2 : x)) };
  return { b, pl, p, N, patch, b2, d2, pl2: binoRejasi(d2, b.id)! };
};
const kv = (pl: SecPlan) => pl.layout.plan!.apts, jami = (pl: SecPlan) => { const P = pl.layout.plan!; return [...P.apts.map(a => a.ring), ...P.rooms.map(q => q.ring), ...P.mop, ...P.stairs, ...P.lifts, ...P.rest].reduce((s, r) => s + area(r), 0); };

const maydon = (pl: SecPlan) => kv(pl).map(a => a.area).sort((a, b) => a - b), xato = (pl: SecPlan) => planChecks(pl.layout.plan!, 18, pl.layout.mods).filter(c => c.ok === false).map(c => c.id).sort();
// eng katta toʻrtburchak xonadon: chetlari va oʻrtasi
const UY = `const g = kv().filter(q => q.R[0].poly.length === 4).sort((a, b) => b.R[0].net - a.R[0].net)[0], r = g.R[0], X = r.poly.map(q => q.x), Y = r.poly.map(q => q.y), y0 = Math.min(...Y), y1 = Math.max(...Y), cx = Math.round((Math.min(...X) + Math.max(...X)) / 2), cy = Math.round((y0 + y1) / 2);`;

describe('Master reja ↔ Binokor: yoy devor, doira va oval xona', () => {
  let a0: ReturnType<typeof almash>;
  beforeAll(() => { a0 = almash(doc0, 1, ''); }, 120000);

  for (const [nom, d] of [['doira', '[1300, 1300]'], ['oval', '[1500, 1000]']]) it(`xonadon ichiga ${nom} xona qurilsa, xonadonlar soni, chegarasi va maydoni oʻzgarmaydi`, () => {
    const q = almash(doc0, 1, UY + `S = BP.apply(S, { a: 'devor+', l: 'L2', c: [cx, cy], d: ${d} }); const w = S.M.el.filter(e => e.yoy && e.level === 'L2').pop(); S = BP.apply(S, { a: 'eshik+', id: w.id, s: YOY.uzun(S.M, w) / 2 });`);
    const A = maydon(a0.pl), B = maydon(q.pl2); expect(B.length).toBe(A.length); B.forEach((v, i) => expect(Math.abs(v - A[i])).toBeLessThan(.3)); expect(Math.max(...kv(q.pl2).map(a => a.ring.length))).toBeLessThanOrEqual(8); expect(xato(q.pl2)).toEqual(xato(a0.pl)); expect(Math.abs(jami(q.pl2) - area(q.pl2.ring))).toBeLessThan(area(q.pl2.ring) * .01);
  });
  it('xonadon yoy devor bilan ikkiga boʻlinsa, Master rejada ham ikkita va chegarasi yoysimon', () => {
    const q = almash(doc0, 1, UY + `const x = cx + 1500; S = BP.apply(S, { a: 'devor+', l: 'L2', p: [x, y0], r: [x, y1], m: [x - 900, cy], erkin: 1 }); const yangi = BP.xonalar(S.M, 'L2').find(q => !q.name && q.net > 5), yol = MRU.guruhlar(S, 'L2').filter(q => q.t === 'y' || q.t === 'z').flatMap(q => q.R);
      const w = S.M.el.filter(e => e.cat === 'wall' && e.level === 'L2' && !e.arc).map(e => ({ e, g: BP.pos(S.M, e) })).flatMap(({ e, g }) => { const L = Math.hypot(g.b.x - g.a.x, g.b.y - g.a.y), u = { x: (g.b.x - g.a.x) / L, y: (g.b.y - g.a.y) / L }, R = []; for (let s = 700; s < L - 700; s += 100) { const P = { x: g.a.x + u.x * s, y: g.a.y + u.y * s }, A = { x: P.x - u.y * 300, y: P.y + u.x * 300 }, B = { x: P.x + u.y * 300, y: P.y - u.x * 300 }; if (inPoly(A, yangi.poly) && yol.some(q => inPoly(B, q.poly)) || inPoly(B, yangi.poly) && yol.some(q => inPoly(A, q.poly))) R.push({ id: e.id, s }); } return R; });
      S = BP.apply(S, { a: 'eshik+', id: w[Math.floor(w.length / 2)].id, s: w[Math.floor(w.length / 2)].s });`);
    expect(q.pl2.edited).toBe('binokor'); expect(kv(q.pl2).length).toBe(kv(a0.pl).length + 1); expect(jami(q.pl2)).toBeCloseTo(area(q.pl2.ring), 0);
    expect(kv(q.pl2).filter(a => a.ring.length > 8).length).toBe(2); expect(xato(q.pl2)).toEqual(xato(a0.pl)); for (const a of kv(q.pl2)) expect(a.mods.length).toBeGreaterThan(0);
  });
});
