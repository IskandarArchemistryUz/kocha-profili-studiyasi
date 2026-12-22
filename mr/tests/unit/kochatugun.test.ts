/** Koʻcha uchi va chorraha kartasi (ui/kochatugun.ts): oʻrni va rasmdagi avtomobil izi */
import { describe, expect, it } from 'vitest';
import { chorrahaIzi, kartaJoy, uchIzi, yonalishlar, type Joy, type Yol } from '../../src/ui/kochatugun';
import type { Quti } from '../../src/ui/kochalenta';

const Q: Quti = { x0: 340, y0: 60, x1: 1380, y1: 780 }, W = 300, H = 150;
const yol = (...l: Joy[]): Yol => ({ l, w: 15, q: 6 });
const uzoq = (l: Joy[]): number => Math.max(...l.map(p => Math.hypot(...p)));

describe('karta oʻrni', () => {
  const ichida = (j: { x: number; y: number }): boolean => j.x >= Q.x0 && j.y >= Q.y0 && j.x + W <= Q.x1 && j.y + H <= Q.y1;
  const yopadi = (j: { x: number; y: number }, n: [number, number]): boolean => n[0] > j.x && n[0] < j.x + W && n[1] > j.y && n[1] < j.y + H;
  it('boʻsh joyda — oʻngda, oraliq G px; chetda — boshqa tomonda', () => {
    expect(kartaJoy([800, 400], 40, W, H, Q)).toEqual({ x: 840, y: 325, t: 'ong' });
    expect(kartaJoy([1340, 400], 40, W, H, Q).t).toBe('chap');
  });
  it('har qayerda: ichkarida va bosilgan nuqtani yopmaydi', () => {
    for (const x of [345, 420, 800, 1300, 1375]) for (const y of [65, 200, 420, 700, 775]) {
      const j = kartaJoy([x, y], 30, W, H, Q); expect(ichida(j)).toBe(true); expect(yopadi(j, [x, y])).toBe(false);
    }
  });
  it('koʻcha oʻngga ketsa — karta uni yopmaydigan tomonda', () => {
    expect(kartaJoy([800, 400], 30, W, H, Q, [[[800, 400], [1380, 400]]]).t).not.toBe('ong');
  });
});

describe('tugundan chiqadigan yoʻnalishlar', () => {
  it('uchi tugunda — bitta, oʻrtasidan oʻtsa — ikkita, uzoqdagi koʻcha — hisobga olinmaydi', () => {
    expect(yonalishlar([yol([0, 0], [0, -80])]).length).toBe(1);
    expect(yonalishlar([yol([-90, 0], [90, 0])]).length).toBe(2);
    expect(yonalishlar([yol([-90, 0], [90, 0]), yol([0, 0], [0, 70])]).length).toBe(3);
    expect(yonalishlar([yol([-90, 20], [90, 20])])).toEqual([]);
  });
  it('berk uchda yoʻnalish koʻcha ichiga qaraydi', () => {
    const [d] = yonalishlar([yol([0, -80], [0, 0])]); expect(d[0]).toBeCloseTo(0); expect(d[1]).toBeCloseTo(-1);
  });
});

describe('avtomobil izi', () => {
  const d: Joy = [0, 1];
  it('aylana, maydoncha, T: mashina kirib, burilib, koʻchaning boshqa tomonidan qaytadi', () => {
    for (const k of ['aylana', 'maydon', 'T']) { const l = uchIzi(k, d, 6), a = l[0], b = l[l.length - 1]; expect(a[1]).toBeCloseTo(-60); expect(b[1]).toBeCloseTo(-60); expect(a[0]).toBeGreaterThan(0); expect(b[0]).toBeCloseTo(-a[0]); }
  });
  it('burilish joyi yoʻq: iz uchda tugaydi', () => { const l = uchIzi('yoq', d, 6); expect(l.length).toBe(2); expect(Math.hypot(...l[1])).toBeLessThan(3); });
  it('aylanma: chapga burilish aylana boʻylab, soat miliga teskari; oddiy chorraha — ichkaridan', () => {
    const sh = yonalishlar([yol([-90, 0], [90, 0]), yol([0, -90], [0, 90])]), r = chorrahaIzi(sh, 6, 14), o = chorrahaIzi(sh, 6, 0);
    const ich = r.slice(1, -1); for (const p of ich) expect(Math.hypot(...p)).toBeCloseTo(14, 5);
    const a = ich.map(p => Math.atan2(p[1], p[0])); let s = 0; for (let i = 1; i < a.length; i++) { let q = a[i] - a[i - 1]; if (q < -Math.PI) q += 2 * Math.PI; expect(q).toBeGreaterThan(0); s += q; }
    expect(s).toBeGreaterThan(Math.PI); expect(s).toBeLessThan(2 * Math.PI);
    expect(uzoq(o.slice(1, -1))).toBeLessThan(8); expect(chorrahaIzi(sh.slice(0, 1), 6, 14)).toEqual([]);
  });
});
