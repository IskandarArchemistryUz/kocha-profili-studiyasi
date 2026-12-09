/**
 * 09.12 (egasi): atrof hududini xaritada toʻrtburchak yoki doira bilan belgilash.
 * Shakl sahnada chiziladi (setPreview + tutqichlar + oʻlcham yozuvi); burchak / chet tutqichini surib kengaytiriladi,
 * markaz tutqichi — koʻchirish. Shakl geografik markaz va metr oʻlchamlarda saqlanadi (loyiha markazi koʻchsa ham joyida qoladi).
 * Narx: core/boundary.ts ctxAreaPrice (400 ga gacha bepul).
 */
import { frame, type XY } from '../core/geo';
import type { LngLat } from '../core/doc';
import { ctxAreaPrice } from '../core/boundary';
import type { Scene3D } from '../scene/scene';
import { fmt } from './dom';
import { tr, tf } from '../i18n';

export type CAShape = 'rect' | 'circle';
export interface CAState { shape: CAShape; c: LngLat; hw: number; hh: number; r: number }
/** brauzerda yuklanadigan eng katta yarim oʻlcham (areaFrame zaxirasi 80 m bilan CTX_R_MAX = 6000 ichida) */
export const CA_MAX_HALF = 5900, CA_MIN_HALF = 100;
const CIRCLE_N = 72;

const clampH = (v: number) => Math.max(CA_MIN_HALF, Math.min(CA_MAX_HALF, v));

/** Shakl → geografik halqa (toʻrtburchak — 4 nuqta, doira — 72 nuqta) */
export function caRing(s: CAState): LngLat[] {
  const fr = frame(s.c);
  if (s.shape === 'rect') return ([[-s.hw, -s.hh], [s.hw, -s.hh], [s.hw, s.hh], [-s.hw, s.hh]] as XY[]).map(p => fr.toGeo(p));
  return Array.from({ length: CIRCLE_N }, (_, i) => { const a = i / CIRCLE_N * Math.PI * 2; return fr.toGeo([Math.cos(a) * s.r, Math.sin(a) * s.r]); });
}
export function caHa(s: CAState): number { return s.shape === 'rect' ? 4 * s.hw * s.hh / 1e4 : Math.PI * s.r * s.r / 1e4; }
export function caPrice(s: CAState): number { return ctxAreaPrice(caHa(s)); }
const km = (m: number) => `${fmt(m / 1000, m < 10000 ? 1 : 0)} km`;
/** «1,9 × 1,4 km» yoki «r 1,2 km» */
export function caSize(s: CAState): string { return s.shape === 'rect' ? `${fmt(2 * s.hw / 1000, 1)} × ${km(2 * s.hh)}` : `r ${km(s.r)}`; }
export function caPriceText(n: number): string { return n ? tf('${n} tanga', { n: fmt(n) }) : tr('bepul'); }

/** Saqlangan chegara halqasidan shaklni tiklash: 4 nuqtali oʻqqa parallel — toʻrtburchak, 72 nuqtali teng masofali — doira; boshqasi — null */
export function caFromRing(ring: LngLat[]): CAState | null {
  if (ring.length !== 4 && ring.length !== CIRCLE_N) return null;
  const c: LngLat = [ring.reduce((a, p) => a + p[0], 0) / ring.length, ring.reduce((a, p) => a + p[1], 0) / ring.length], fr = frame(c), P = ring.map(p => fr.toLocal(p));
  if (ring.length === 4) {
    const xs = P.map(p => p[0]), ys = P.map(p => p[1]), hw = (Math.max(...xs) - Math.min(...xs)) / 2, hh = (Math.max(...ys) - Math.min(...ys)) / 2;
    if (!P.every(p => Math.abs(Math.abs(p[0]) - hw) < 2 && Math.abs(Math.abs(p[1]) - hh) < 2)) return null;
    return { shape: 'rect', c, hw, hh, r: Math.max(hw, hh) };
  }
  const d = P.map(p => Math.hypot(p[0], p[1])), r = d.reduce((a, x) => a + x, 0) / d.length;
  if (d.some(x => Math.abs(x - r) > Math.max(2, r * 0.01))) return null;
  return { shape: 'circle', c, hw: r, hh: r, r };
}

type Hit = 'move' | 'r' | 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw';
interface Drag { kind: Hit | 'new'; p0: XY; s0: CAState; o: LngLat; shape: CAShape }

export class CtxArea {
  state: CAState | null = null;
  /** foydalanuvchi shaklni oʻzgartirgan (aks holda — sukut kvadrat, ekran markaziga ergashadi) */
  touched = false;
  /** shakl tugmasi bosilgan: keyingi sudrash yangi shakl chizadi */
  drawing: CAShape | null = null;
  private on = false;
  private drag: Drag | null = null;
  private off: (() => void) | null = null;

  constructor(private scene: Scene3D, private host: HTMLElement, private origin: () => LngLat,
    private cb: { live: () => void; done: () => void }) {}

  get visible(): boolean { return this.on; }

  show(on: boolean): void {
    if (on === this.on) { if (on) this.paint(); return; }
    this.on = on;
    if (on) { this.attach(); this.paint(); }
    else { this.off?.(); this.off = null; this.drag = null; this.drawing = null; this.host.style.cursor = ''; this.clear(); }
  }
  set(s: CAState | null, touched = this.touched): void { this.state = s ? { ...s, hw: clampH(s.hw), hh: clampH(s.hh), r: clampH(s.r) } : null; this.touched = touched; if (this.on) this.paint(); }
  /** sukut shakli (foydalanuvchi tegmagan) ekran markaziga ergashadi */
  follow(c: LngLat): void { if (!this.state || this.touched || this.drag) return; this.state = { ...this.state, c }; if (this.on) this.paint(); }
  setShape(k: CAShape): void {
    const s = this.state;
    if (s && s.shape !== k) this.state = k === 'circle' ? { ...s, shape: k, r: clampH(Math.sqrt(4 * s.hw * s.hh / Math.PI)) } : { ...s, shape: k, hw: clampH(s.r * Math.sqrt(Math.PI) / 2), hh: clampH(s.r * Math.sqrt(Math.PI) / 2) };
    this.drawing = k; this.host.style.cursor = this.on ? 'crosshair' : '';
    if (this.on) this.paint();
  }
  /** Tez oʻlcham: toʻrtburchak — yarim tomon, doira — radius (metr) */
  quick(half: number, c: LngLat): void {
    const k = this.state?.shape ?? 'rect', h = clampH(half);
    this.state = { shape: k, c: this.state?.c ?? c, hw: h, hh: h, r: h }; this.touched = true; this.drawing = null; this.host.style.cursor = '';
    if (this.on) this.paint();
  }

  private clear(): void { this.scene.setPreview([]); this.scene.setHandles([]); this.scene.setDragLabel(null); this.scene.setOutsideDim(null); }

  /** tutqichlar (mahalliy XY, loyiha markazi tizimida) */
  private handles(fr: ReturnType<typeof frame>, s: CAState): { k: Hit; p: XY }[] {
    const c = fr.toLocal(s.c);
    if (s.shape === 'circle') return [{ k: 'move', p: c }, ...([[1, 0], [-1, 0], [0, 1], [0, -1]] as XY[]).map(d => ({ k: 'r' as Hit, p: [c[0] + d[0] * s.r, c[1] + d[1] * s.r] as XY }))];
    const H: [Hit, number, number][] = [['ne', 1, 1], ['nw', -1, 1], ['se', 1, -1], ['sw', -1, -1], ['n', 0, 1], ['s', 0, -1], ['e', 1, 0], ['w', -1, 0]];
    return [{ k: 'move', p: c }, ...H.map(([k, x, y]) => ({ k, p: [c[0] + x * s.hw, c[1] + y * s.hh] as XY }))];
  }

  paint(): void {
    const s = this.state; if (!this.on) return;
    if (!s) { this.clear(); return; }
    const fr = frame(this.origin()), ring = caRing(s).map(p => fr.toLocal(p)), hs = this.handles(fr, s), c = fr.toLocal(s.c);
    this.scene.setOutsideDim(ring);   // 09.12 (egasi): hududdan tashqari xiraroq
    this.scene.setPreview([], false, false, [ring]);   // faqat chiziq (doirada 72 ta nuqta belgisi koʻrinmasin)
    this.scene.setHandles(hs.filter(x => x.k !== 'move').map(x => x.p), [c]);
    const top: XY = s.shape === 'rect' ? [c[0], c[1] + s.hh] : [c[0], c[1] + s.r];
    this.scene.setDragLabel(top, `${caSize(s)} · ${fmt(caHa(s), caHa(s) < 100 ? 1 : 0)} ga · ${caPriceText(caPrice(s))}`, 'past');
  }

  private hit(e: PointerEvent): Hit | null {
    const s = this.state; if (!s) return null;
    const fr = frame(this.origin());
    let best: Hit | null = null, bd = 14;
    for (const x of this.handles(fr, s)) { const d = this.scene.screenDist(x.p, e.clientX, e.clientY); if (d < bd) { bd = d; best = x.k; } }
    return best;
  }

  private attach(): void {
    const host = this.host;
    const down = (e: PointerEvent) => {
      if (!this.on || e.button !== 0) return;
      const k: Hit | 'new' | null = this.drawing ? 'new' : this.hit(e); if (!k) return;
      const p = this.scene.pick(e.clientX, e.clientY); if (!p) return;
      e.stopPropagation(); e.preventDefault();
      try { host.setPointerCapture(e.pointerId); } catch { /* */ }
      this.scene.setOrbit(false);
      const o = this.origin(), shape = this.drawing ?? this.state?.shape ?? 'rect';
      this.drag = { kind: k, p0: p, o, shape, s0: this.state ?? { shape, c: frame(o).toGeo(p), hw: CA_MIN_HALF, hh: CA_MIN_HALF, r: CA_MIN_HALF } };
    };
    const move = (e: PointerEvent) => {
      const D = this.drag;
      if (!D) { if (this.on && !this.drawing) host.style.cursor = (() => { const k = this.hit(e); return !k ? '' : k === 'move' ? 'move' : k === 'r' ? 'ew-resize' : k.length === 2 ? (k === 'ne' || k === 'sw' ? 'nesw-resize' : 'nwse-resize') : k === 'n' || k === 's' ? 'ns-resize' : 'ew-resize'; })(); return; }
      const p = this.scene.pick(e.clientX, e.clientY); if (!p) return;
      e.stopPropagation();
      const fr = frame(D.o), s0 = D.s0, c0 = fr.toLocal(s0.c);
      let s: CAState;
      if (D.kind === 'new') {
        if (D.shape === 'circle') { const r = Math.hypot(p[0] - D.p0[0], p[1] - D.p0[1]); s = { shape: 'circle', c: fr.toGeo(D.p0), hw: r, hh: r, r }; }
        else s = { shape: 'rect', c: fr.toGeo([(p[0] + D.p0[0]) / 2, (p[1] + D.p0[1]) / 2]), hw: Math.abs(p[0] - D.p0[0]) / 2, hh: Math.abs(p[1] - D.p0[1]) / 2, r: 0 };
      } else if (D.kind === 'move') s = { ...s0, c: fr.toGeo([c0[0] + p[0] - D.p0[0], c0[1] + p[1] - D.p0[1]]) };
      else if (D.kind === 'r') s = { ...s0, r: Math.hypot(p[0] - c0[0], p[1] - c0[1]) };
      else {
        // qarama-qarshi tomon joyida qoladi
        let x0 = c0[0] - s0.hw, x1 = c0[0] + s0.hw, y0 = c0[1] - s0.hh, y1 = c0[1] + s0.hh;
        const k = D.kind;
        if (k.includes('e')) x1 = Math.max(p[0], x0 + 2 * CA_MIN_HALF); if (k.includes('w')) x0 = Math.min(p[0], x1 - 2 * CA_MIN_HALF);
        if (k.includes('n')) y1 = Math.max(p[1], y0 + 2 * CA_MIN_HALF); if (k.includes('s')) y0 = Math.min(p[1], y1 - 2 * CA_MIN_HALF);
        if (x1 - x0 > 2 * CA_MAX_HALF) { if (k.includes('e')) x1 = x0 + 2 * CA_MAX_HALF; else x0 = x1 - 2 * CA_MAX_HALF; }
        if (y1 - y0 > 2 * CA_MAX_HALF) { if (k.includes('n')) y1 = y0 + 2 * CA_MAX_HALF; else y0 = y1 - 2 * CA_MAX_HALF; }
        s = { ...s0, c: fr.toGeo([(x0 + x1) / 2, (y0 + y1) / 2]), hw: (x1 - x0) / 2, hh: (y1 - y0) / 2 };
      }
      this.state = { ...s, hw: clampH(s.hw), hh: clampH(s.hh), r: clampH(s.r) }; this.touched = true;
      this.paint(); this.cb.live();
    };
    const up = (e: PointerEvent) => {
      if (!this.drag) return;
      this.drag = null; this.drawing = null; this.host.style.cursor = '';
      this.scene.setOrbit(true); try { host.releasePointerCapture(e.pointerId); } catch { /* */ }
      this.paint(); this.cb.done();
    };
    host.addEventListener('pointerdown', down, true); host.addEventListener('pointermove', move, true); host.addEventListener('pointerup', up, true);
    this.off = () => { host.removeEventListener('pointerdown', down, true); host.removeEventListener('pointermove', move, true); host.removeEventListener('pointerup', up, true); };
  }
}
