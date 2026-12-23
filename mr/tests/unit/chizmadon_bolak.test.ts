import { describe, it, expect } from 'vitest';
import { kes, ramkasiz, type Quti } from '../../src/chizmadon/qurilma/bolak';
import { joyYoz, joyOqi } from '../../src/chizmadon/qurilma/joy';

const W = 480, H = 340, B: Quti = [0, 0, W, H];
const varaq = (...q: Quti[]): Uint8Array => { const o = new Uint8Array(W * H); for (const [a, b, c, d] of q) for (let y = b; y < d; y++) for (let x = a; x < c; x++) o[y * W + x] = 1; return o; };
const ramka = ([a, b, c, d]: Quti): Quti[] => [[a, b, c, b + 1], [a, d - 1, c, d], [a, b, a + 1, d], [c - 1, b, c, d]];

describe('Chizmadon telefonda: varaqni oʻqiladigan boʻlaklarga ajratish', () => {
  it('butun varaqli sahifa boʻsh yoʻlaklar boʻyicha kesiladi, oʻqish tartibida', () => {
    expect(kes(varaq([20, 20, 200, 140], [260, 20, 460, 140], [20, 200, 460, 320]), W, H, B)).toEqual([[20, 20, 200, 140], [260, 20, 460, 140], [20, 200, 460, 320]]);
  });
  it('ramkali katta rejada chizmaning oʻzi ajraladi, ramka va kompas boʻlak emas', () => {
    const y = varaq(...ramka([90, 20, 470, 320]), [180, 90, 380, 260], [450, 24, 462, 36], [10, 24, 80, 74]);
    expect(kes(ramkasiz(y, W, B), W, H, B, 4, 0.05, false)).toEqual([[10, 24, 80, 74], [180, 90, 380, 260]]);
  });
  it('boʻsh varaqda boʻlak yoʻq', () => { expect(kes(varaq(), W, H, B)).toEqual([]); });
  it('izoh joyi: yozilib qayta oʻqiladi, 32 belgidan oshmaydi, begona matn oʻtmaydi', () => {
    const u = joyYoz(6, 'mr:albom:bosh-reja-juda-uzun-kalit', 0.588, 0.775); expect(u.length).toBeLessThanOrEqual(32); const j = joyOqi(u)!; expect([j.n, j.u, j.v]).toEqual([6, 0.588, 0.775]); expect(joyOqi('Blok 3')).toBeNull();
  });
});
