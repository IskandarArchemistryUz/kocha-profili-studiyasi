/**
 * Jonli shamol oqimi zarralari (03.12): doira ichida teng sochilgan zarralar tezlik maydoni boʻyicha suriladi,
 * har biri qisqa iz qoldiradi. Reja (xarita) koʻrinishida 2D canvas ga chiziladi; maydon — windflow.windVelocity.
 */
import type { XY } from './windflow';

export class WindParts {
  readonly k = 12;
  readonly x: Float32Array; readonly y: Float32Array; readonly age: Float32Array; readonly life: Float32Array;
  /** iz nuqtalari (halqa bufer): n × k × 2 */
  readonly tr: Float32Array; readonly sp: Float32Array; readonly head: Uint16Array;
  private seed = 1;
  constructor(private vel: (x: number, y: number) => XY | null, readonly R: number, readonly n: number, private speed: number) {
    this.x = new Float32Array(n); this.y = new Float32Array(n); this.age = new Float32Array(n); this.life = new Float32Array(n);
    this.tr = new Float32Array(n * this.k * 2); this.sp = new Float32Array(n); this.head = new Uint16Array(n);
    for (let i = 0; i < n; i++) { this.spawn(i); this.age[i] = this.rnd() * this.life[i]; }
    for (let s = 0; s < this.k + 6; s++) this.step();   // birinchi kadrdanoq toʻliq izlar
  }
  private rnd(): number { let t = (this.seed += 0x6d2b79f5); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  private spawn(i: number): void {
    for (let t = 0; t < 6; t++) { const r = Math.sqrt(this.rnd()) * this.R, a = this.rnd() * Math.PI * 2; this.x[i] = Math.sin(a) * r; this.y[i] = Math.cos(a) * r; if (this.vel(this.x[i], this.y[i])) break; }
    this.age[i] = 0; this.life[i] = 1.6 + this.rnd() * 2.2; this.head[i] = 0; this.sp[i] = 0;
    for (let j = 0; j < this.k; j++) { const q = (i * this.k + j) * 2; this.tr[q] = this.x[i]; this.tr[q + 1] = this.y[i]; }
  }
  /** bitta qadam (1/30 s) */
  step(): void {
    const h = 1 / 30, R2 = this.R * this.R;
    for (let i = 0; i < this.n; i++) {
      this.age[i] += h; const v = this.vel(this.x[i], this.y[i]);
      if (!v || this.age[i] > this.life[i]) { this.spawn(i); continue; }
      const nx = this.x[i] + v[0] * this.speed * h, ny = this.y[i] + v[1] * this.speed * h;
      if (nx * nx + ny * ny > R2) { this.spawn(i); continue; }   // iz doiradan chiqmaydi
      this.x[i] = nx; this.y[i] = ny; this.sp[i] = Math.min(1, Math.hypot(v[0], v[1]) / 0.69);
      const hd = this.head[i] = (this.head[i] + 1) % this.k, q = (i * this.k + hd) * 2; this.tr[q] = nx; this.tr[q + 1] = ny;
    }
  }
  /** i-zarra izining j-nuqtasi (0 — eng eski) indeksi tr ichida */
  at(i: number, j: number): number { return (i * this.k + (this.head[i] + 1 + j) % this.k) * 2; }
}
