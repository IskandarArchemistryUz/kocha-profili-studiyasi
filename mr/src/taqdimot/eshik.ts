/**
 * 22.12.2026 («Mijozga taqdimot», 1-bosqich): kirish eshiklari. Oʻrni — loyihadagi kirish nuqtalari (core/landscape: turar joy seksiyasining
 * hovli tomoni), Lab sahnasida ular yerdagi belgi boʻlib turadi. Bu yerda — oddiy portal, ikki tabaqali eshik va soyabon.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { XY } from '../core/geo';
import type { Hajm } from './joylar';
import type { Qism } from './model';

type Quti = [en: number, boy: number, chuq: number, x: number, y: number, z: number];
/** Boʻlaklar, m: x — devor boʻylab, y — yerdan, z — devordan tashqariga */
const BOLAK: { rang: number; nur?: boolean; q: Quti[] }[] = [
  { rang: 0xefece5, q: [[0.16, 2.62, 0.34, -1.04, 1.31, 0.17], [0.16, 2.62, 0.34, 1.04, 1.31, 0.17], [1.92, 0.16, 0.34, 0, 2.54, 0.17], [2.6, 0.1, 1.2, 0, 2.67, 0.6], [2.24, 0.1, 1, 0, 0.05, 0.5]] },   // ustunlar, tepa, soyabon, ostona
  { rang: 0x2c3033, q: [[1.92, 2.36, 0.08, 0, 1.28, 0.04]] },   // rom
  { rang: 0x64777f, nur: true, q: [[0.84, 2.1, 0.03, -0.46, 1.25, 0.095], [0.84, 2.1, 0.03, 0.46, 1.25, 0.095]] },   // oyna
];

/** Nuqtadan 2 m ichidagi eng yaqin devor: undagi nuqta va tashqi normal */
function devor(p: XY, hj: Hajm[]): { q: XY; n: XY } | null {
  let d = 2, j: { q: XY; n: XY } | null = null;
  for (const { r } of hj) {
    const s = r.reduce((y, a, i) => { const b = r[(i + 1) % r.length]; return y + a[0] * b[1] - b[0] * a[1]; }, 0) > 0 ? 1 : -1;
    r.forEach((a, i) => {
      const b = r[(i + 1) % r.length], x = b[0] - a[0], y = b[1] - a[1], L = Math.hypot(x, y); if (L < 1) return;
      const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * x + (p[1] - a[1]) * y) / (L * L))), q: XY = [a[0] + x * t, a[1] + y * t], m = Math.hypot(p[0] - q[0], p[1] - q[1]);
      if (m < d) { d = m; j = { q, n: [y / L * s, -x / L * s] }; }
    });
  }
  return j;
}

export function eshiklar(nuqta: XY[], hj: Hajm[], H: (x: number, y: number) => number = () => 0): Qism[] {
  const joy = nuqta.map(p => devor(p, hj)).filter(j => j != null); if (!joy.length) return [];
  const mat = new Float32Array(joy.length * 16), m = new THREE.Matrix4();
  joy.forEach(({ q, n }, i) => m.makeRotationY(Math.atan2(n[0], -n[1])).setPosition(q[0], H(q[0], q[1]), -q[1]).toArray(mat, i * 16));
  return BOLAK.map(({ rang, nur, q }) => ({
    tur: 'nusxa', geo: mergeGeometries(q.map(([a, b, c, x, y, z]) => new THREE.BoxGeometry(a, b, c).translate(x, y, z))), rasm: null, rang, shaffof: 1, tartib: 0, soya: !nur, yuza: null, atrof: false, nur, nusxa: { soni: joy.length, mat, rang: null },
  }));
}
