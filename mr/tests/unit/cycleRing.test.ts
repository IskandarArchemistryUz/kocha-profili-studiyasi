import { describe, expect, it } from 'vitest';
import type { XY } from '../../src/core/geo';
import { profileById, type Part } from '../../src/core/profiles';
import type { EndShape } from '../../src/core/streetends';
import { cycleRing } from '../../src/scene/cycleRing';
import { roundLayout } from '../../src/scene/roundRoads';
import { Buf, inRings } from '../../src/scene/streets3d';

type Ray = ReturnType<typeof roundLayout>['arms'][number] & { throatHalf?: number };
const shape = (r: number): EndShape => ({ kind: 'halqa', at: [0,0], carriage: [[r,0]], outer: [[r+9,0]], island: [[r-8,0]] });
const street = (a: number, p = 'mahalla-15', reversed = false, len = 90) => {
  const axis: XY[] = [[0,0], [len*Math.cos(a),len*Math.sin(a)]];
  return { id: p+a, axis: reversed ? axis.reverse() : axis, parts: profileById(p).parts };
};
const layout = (p = 'tuman-40', r = 22, angle = 0, other = Math.PI/2) => {
  const arms: Ray[] = roundLayout(shape(r), [street(angle,p), street(angle + other), street(angle + Math.PI,p,true), street(angle + other + Math.PI)]).arms;
  arms.forEach(b => { b.len = Math.max(b.len, r + 18); });
  return arms;
};
function draw(arms: Ray[], w = 1.5, r = 22) {
  const path = new Buf(() => 0, 0.13), marks = new Buf(() => 0, 0.14);
  const ok = cycleRing(shape(r), arms, w, path, marks);
  const covers = (p: XY, buf = path) => {
    const a = buf.p;
    for (let i = 0; i < a.length; i += 9) {
      if (inRings(p, [[0,3,6].map(j => [a[i+j],-a[i+j+2]] as XY)])) return true;
    }
    return false;
  };
  return { path, marks, ok, covers };
}

describe('Tashqi velohalqa', () => {
  for (const [name, d, w] of [['tuman-40',9.75,1.5], ['magistral-45',14.5,2], ['s-r2b',4.15,1.8]] as const)
    it(name + ' — ikkala tomondagi haqiqiy en, teskari va qiya oʻqda ham', () => {
      const arms = layout(name,22,0.39), before = JSON.stringify(arms);
      const { ok, covers, path, marks } = draw(arms,w);
      expect(ok).toBe(true);
      for (const arm of arms.filter(b => b.street.parts.some(p => p.k === 'velo'))) {
        for (const sign of [-1,1]) {
          for (const offset of [d - w/2 + 0.01,d,d + w/2 - 0.01])
            expect(covers(arm.at(arm.len-0.01,sign*offset))).toBe(true);
          expect(covers(arm.at(arm.len-0.01,sign*(d+w/2+0.01)))).toBe(false);
          expect(covers(arm.at(arm.len-0.01,sign*(d-w/2-0.01)))).toBe(false);
        }
      }
      expect(JSON.stringify(arms)).toEqual(before);
      for (const a of [path.p, marks.p]) {
        expect(a.length).toBeGreaterThan(0);
        expect(a.length%9).toBe(0);
        expect(a.every(Number.isFinite)).toBe(true);
      }
    });

  it('360° davom etadi, ichki yoʻl va zebraning joyini egallamaydi', () => {
    const { covers, marks } = draw(layout());
    for (let i = 0; i < 360; i++) {
      const a = i*Math.PI/180;
      const at = (r: number): XY => [r * Math.cos(a),r * Math.sin(a)];
      expect(covers(at(27.75))).toBe(true);
      expect(covers(at(26.9))).toBe(false);
    }
    expect(covers([0,29])).toBe(false);
    expect(covers([26,0])).toBe(false);
    expect(covers([27.2,0.7],marks)).toBe(true);
    expect(covers([28.3,0.7],marks)).toBe(true);
    expect(covers([27.75,0.7],marks)).toBe(false);
  });

  it('bir tomonli assimetrik kesim yoʻnalish bilan almashadi', () => {
    const parts: Part[] = [{ k:'trotuar',w:3 },{ k:'qatnov',w:7 },{ k:'velo',w:2 },{ k:'trotuar',w:3 }];
    const arms = roundLayout(shape(22), [0,Math.PI].map((a,i) => ({ ...street(a,undefined,!!i), parts }))).arms;
    arms.forEach(b => { b.len = 40; });
    const { ok,covers } = draw(arms,2);
    expect(ok).toBe(true);
    for (const x of [-39.97,39.97]) {
      expect(covers([x,3.5])).toBe(true);
      expect(covers([x,-3.5])).toBe(false);
    }
  });

  it('tor sektor yoki yoʻl juda qisqa boʻlsa notoʻgʻri yelka chizmaydi', () => {
    const arms = layout();
    arms.find(a => a.a === 0)!.len = 26;
    expect(draw(arms).ok).toBe(false);
    expect(draw(layout('magistral-45',22,0,0.39),2).ok).toBe(false);
    expect(draw(layout('tuman-40',22,0,1.11)).ok).toBe(true);
  });

  it('avtomobil yoʻlisiz mustaqil veloyoʻlni halqaga ulaydi', () => {
    const separate: Ray = {
      street: street(0,'s-bikep'),half: 2.5, lo: 0, hi:0, count:0, end:0, a:0,
      at: (x,y) => [x,y], throatHalf:0, len:42,
    };
    const { ok,covers,marks } = draw([separate],3);
    expect(ok).toBe(true);
    expect(covers([41,1.48])).toBe(true);
    expect(covers([41,-1.48])).toBe(true);
    expect(covers([41,1.55])).toBe(false);
    expect(covers([27.4,0.72],marks)).toBe(false);
  });
});
