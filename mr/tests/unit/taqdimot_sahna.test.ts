/** 22.12 («Mijozga taqdimot», 1-bosqich): taqdimot sahnasining hisoblari — kadr ekranga sigʻishi, chuqurlik oraligʻi, bino kesimi tekisligi */
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { KADR } from '../../src/taqdimot/joylar';
import { yerKesimi } from '../../src/taqdimot/model';
import { kadr, kesimTekis, oraliq } from '../../src/taqdimot/sahna';
import type { Hol } from '../../src/taqdimot/parvoz';
import { kesimOraliq } from '../../src/scene/rakurslar';

const hol = (o: Partial<Hol> = {}): Hol => ({ p: new THREE.Vector3(0, 60, 0), yaw: 0, pit: 0, tv: 0.4, sy: 0, uz: 0, ...o });

describe('Taqdimot sahnasi hisoblari', () => {
  it('render kadri (16:9) har qanday ekranni toʻldiradi: chetida boʻsh joy qolmaydi, kesilgan qismini surib koʻrsa boʻladi', () => {
    for (const [e, b] of [[1440, 900], [1024, 498], [390, 480], [844, 390], [1600, 900], [3440, 1440]]) {
      const h = hol(), k = kadr(h, e, b), T = h.tv * KADR;
      expect(k.hw / k.hh, `${e} × ${b}`).toBeCloseTo(e / b, 6);
      expect(k.hw).toBeLessThanOrEqual(T + 1e-9); expect(k.hh).toBeLessThanOrEqual(h.tv + 1e-9); expect(Math.min(T - k.hw, h.tv - k.hh)).toBeCloseTo(0, 9);
      expect([k.ox, k.oy]).toEqual([T - k.hw, h.tv - k.hh].map(v => Math.max(0, v)));
    }
    const k = kadr({ ...hol(), zum: 0.5 }, 1600, 900); expect(k.hh).toBeCloseTo(0.2, 9); expect(k.ox).toBeCloseTo(0.2 * KADR, 9);   // yaqinlashtirilganda kadr ichida yurish mumkin
  });

  it('koʻrish oraligʻi yerdan balandlikka bogʻliq: tepalikdagi hovlida ham oldingi narsa kesilmaydi', () => {
    expect(oraliq(hol({ p: new THREE.Vector3(0, 1.6, 0) }), 200, 0)[0]).toBeCloseTo(0.22, 6);
    expect(oraliq(hol({ p: new THREE.Vector3(0, 81.6, 0) }), 200, 80)[0]).toBeCloseTo(0.22, 6);
    expect(oraliq(hol({ p: new THREE.Vector3(0, 184, 0) }), 200, 0)[0]).toBeGreaterThan(5);
    for (const R of [80, 200, 900]) { const [a, z] = oraliq(hol({ uz: 30000 }), R, 0); expect(30000 - a).toBeGreaterThan(R * 1.5); expect(z - 30000).toBeGreaterThan(R * 1.5); }
  });

  it('kesim tekisligi chiziqning chap tomonini qoldiradi; toʻliq ochilmaganda hech narsa kesilmaydi', () => {
    // chiziq gʻarbdan sharqqa: chap — shimol (sahnada −z). Eng uzoq bino janubga 40 m
    const k = { a: [0, 10] as [number, number], b: [50, 10] as [number, number] }, nuq = (x: number, y: number) => new THREE.Vector3(x, 5, -y), t = (s: number) => kesimTekis(k, s, 40, new THREE.Plane());
    expect(t(1).distanceToPoint(nuq(20, 12))).toBeCloseTo(2, 6); expect(t(1).distanceToPoint(nuq(20, 7))).toBeCloseTo(-3, 6);
    expect(t(0).distanceToPoint(nuq(20, 10 - 40))).toBeGreaterThanOrEqual(0); expect(t(0.5).distanceToPoint(nuq(20, 10 - 40))).toBeLessThan(0);
  });

  it('qiya yerda kesimdagi yer yuzasi sathga ergashadi, kesim ochilganda kameraga qarab turadi va pastida boʻsh joy qolmaydi', () => {
    const k = { a: [-300, 40] as [number, number], b: [280, 160] as [number, number] }, H = (x: number, y: number) => 400 + x * 0.06 + 3 * Math.sin(y / 25), m = yerKesimi(k, H), g = m.geometry, P = g.attributes.position, O = g.attributes.normal, L = Math.hypot(580, 120);
    const ust: [number, number][] = [], v = new THREE.Vector3(), kes = kesimTekis(k, 1, 0, new THREE.Plane()); let past = Infinity;
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i); const d = kes.distanceToPoint(v), f = H(v.x, -v.z) - v.y; expect(d).toBeGreaterThan(0); expect(d).toBeLessThan(0.1);           // qoladigan tomonda, kesim yuzasining oʻzida
      expect(v.set(O.getX(i), O.getY(i), O.getZ(i)).dot(kes.normal)).toBeCloseTo(-1, 5); past = Math.min(past, P.getY(i));                                    // yuzi olib tashlangan tomonga, yaʼni kameraga
      if (f < 5) { expect(f).toBeGreaterThan(0); expect(f).toBeLessThan(0.1); ust.push([((P.getX(i) + 300) * 580 + (-P.getZ(i) - 40) * 120) / L, P.getY(i)]); }
    }
    ust.sort((x, y) => x[0] - y[0]); expect(ust[0][0]).toBeCloseTo(0, 0); expect(ust.at(-1)![0]).toBeCloseTo(L, 0); for (let i = 1; i < ust.length; i++) expect(ust[i][0] - ust[i - 1][0]).toBeLessThan(5);
    expect(Math.min(...ust.map(x => x[1])) - past).toBeGreaterThan(50);
    const [p, q, r] = [0, 1, 2].map(i => new THREE.Vector3().fromBufferAttribute(P, g.index ? g.index.getX(i) : i)); expect(q.sub(p).cross(r.sub(p)).normalize().dot(kes.normal)).toBeCloseTo(-1, 5);   // uchburchak tartibi ham shu tomonga
  });

  it('bino qiya kesilganda kesim yuzasi fasad boʻylab ketadi, devordan chiqib qolmaydi', () => {
    const bino = (al: number): [number, number][] => ([[-7, -20], [7, -20], [7, 20], [-7, 20]] as const).map(([x, y]) => [x * Math.cos(al) - y * Math.sin(al), x * Math.sin(al) + y * Math.cos(al)]);
    const chetga = (p: [number, number], r: [number, number][]): number => Math.min(...r.map((a, i) => { const b = r[(i + 1) % r.length], x = b[0] - a[0], y = b[1] - a[1]; return Math.abs((p[0] - a[0]) * y - (p[1] - a[1]) * x) / Math.hypot(x, y); }));
    for (const al of [0, 0.2, -0.35, 0.6]) {
      const r = bino(al), [o] = kesimOraliq([-100, 0], [100, 0], [{ r }]);   // chiziqning chap tomoni (y > 0) qoladi
      for (const chuq of [0, 2, 4.5]) for (const [s, k] of [[o.s0, o.o0], [o.s1, o.o1]]) expect(chetga([-100 + s + k * chuq, chuq], r), `${al} rad, ${chuq} m`).toBeLessThan(1e-6);
    }
  });
});
