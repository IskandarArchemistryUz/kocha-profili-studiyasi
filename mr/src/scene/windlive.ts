/**
 * Master reja · «Quyosh va shamol» (17.12, egasi: «binoni suring — shamol darhol qayta hisoblanadi»): jonli shamol oqimi.
 * Joyshunos «Zich oqim» modeli (windflow — bino balandligi boʻyicha pana bilan, windgpu — zarralar videokartada),
 * tanlangan hisob yoʻnalishi boʻyicha. Binolar oʻzgarsa muharrir qayta chaqiradi (bir necha oʻn ms).
 * LBM (Lawson) hisobining oʻrnini bosmaydi: sxematik, tahrir paytida tez koʻrish uchun. Yadroga (core) tegmaydi.
 */
import * as THREE from 'three';
import { WindGpu, gpuSupport, gpuCount, velTexData } from '../joyshunos/windgpu';
import { windVelocity, type XY } from '../joyshunos/windflow';
import { LOW_END } from '../core/device';

export interface LiveIn {
  /** sahna prizmalari (mahalliy m): asos halqasi va tepa sathi */
  prisms: { ring: XY[]; top: number }[];
  H: (x: number, y: number) => number;
  /** maydon markazi (mahalliy m) va radiusi */
  cx: number; cy: number; R: number;
  /** qayerdan esadi (°) va shu yoʻnalish oʻrtacha tezligi (m/s) */
  deg: number; v: number;
  dark: boolean;
}
/** Zarra rangi: jonli oqim (Joyshunos FLOW_COLS[0]) */
const COL = '#2f8a5f';

export class WindLive {
  readonly root = new THREE.Group();
  private gpu: WindGpu | null = null;
  private readonly kind: 'float' | 'half' | null;
  constructor(private ren: THREE.WebGLRenderer) { this.kind = LOW_END ? null : gpuSupport(ren); this.root.name = 'jonli-shamol'; }
  /** videokarta koʻtara oladimi (WebGL2 + suzuvchi tekstura; kuchsiz qurilmada — yoʻq) */
  get ok(): boolean { return !!this.kind; }
  get count(): number { return this.gpu?.count ?? 0; }
  /** necha marta qayta hisoblangan (sinov va kuzatish uchun) */
  builds = 0;
  set(o: LiveIn): void {
    if (!this.kind) return;
    this.builds++;
    const { cx, cy, R } = o, Hl = (x: number, y: number) => o.H(x + cx, y + cy), blds: XY[][] = [], hts: number[] = [];
    for (const p of o.prisms) {
      if (p.ring.length < 3) continue;
      blds.push(p.ring.map(([x, y]) => [x - cx, y - cy] as XY));
      hts.push(Math.max(3, p.top - Math.min(...p.ring.map(q => o.H(q[0], q[1])))));
    }
    const VN = 256, vel = velTexData(windVelocity(blds, o.deg, R, hts), R, VN, Hl);
    const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches || (globalThis.devicePixelRatio ?? 1) > 2;
    this.gpu ??= new WindGpu(this.ren, this.kind);
    // Master reja rejasida loyiha koʻrinib tursin: Joyshunosdagidan siyrakroq, ingichka va shaffofroq iz
    this.gpu.build({ R, H: Hl, flows: [{ col: COL, share: 1, v: o.v, vel }], show: [0], count: Math.round(gpuCount(R, coarse, false) * 0.6), dark: o.dark, vn: VN, look: { w: 0.9, op: 0.4 } });
    this.gpu.setField('none');
    if (this.gpu.root.parent !== this.root) this.root.add(this.gpu.root);
    this.root.position.set(cx, 0, -cy);
  }
  /** har kadrda: zarralar bir qadam; true — qayta chizish kerak */
  step(dt: number): boolean { if (!this.gpu || !this.gpu.count) return false; this.gpu.step(dt); return true; }
  dispose(): void { this.gpu?.dispose(); this.gpu = null; this.root.removeFromParent(); }
}
