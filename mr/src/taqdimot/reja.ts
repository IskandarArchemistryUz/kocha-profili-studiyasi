/**
 * 22.12.2026 («Mijozga taqdimot», 1-bosqich): kichik reja — loyiha izi, koʻrish nuqtalari va kameraning jonli qarashi.
 * Nuqta bosilsa, oʻsha koʻrinishga uchiladi. Koordinatalar — mahalliy metr, shimol tepada.
 */
import type { Project } from '../core/doc';
import { frame, type XY } from '../core/geo';
import { profileById, profileWidth } from '../core/profiles';
import type { Joy, Nuqta } from './joylar';

export interface RejaModel { x0: number; x1: number; y0: number; y1: number; hudud: XY[][]; kochalar: { a: XY[]; w: number }[]; binolar: XY[][] }

/** Reja chegarasi: uchastka va hamma bino, chetida hoshiya; tomonlar nisbati 1…1,45 — tor uchastkada ham oyna choʻzilib ketmaydi */
export function rejaModel(doc: Project): RejaModel {
  const L = frame(doc.origin).toLocal, hudud = (doc.site?.rings ?? []).slice(0, 1).map(r => r.map(L)), binolar = doc.buildings.filter(b => b.floors > 0 && b.footprint.length > 2).map(b => b.footprint.map(L));
  const l = [...hudud, ...binolar].flat(), xs = l.map(p => p[0]), ys = l.map(p => p[1]); let x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const chet = Math.max(6, (x1 - x0 + y1 - y0) * 0.02), w0 = x1 - x0 + chet * 2, h0 = y1 - y0 + chet * 2, w = Math.max(w0, h0), h = Math.max(h0, w0 / 1.45), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  x0 = cx - w / 2; x1 = cx + w / 2; y0 = cy - h / 2; y1 = cy + h / 2;
  return { x0, x1, y0, y1, hudud, binolar, kochalar: doc.streets.map(s => ({ a: s.axis.map(L), w: profileWidth(profileById(s.profile)) })) };
}
/** Belgilar oʻlchami: 350 m li rejada 1 */
const masshtab = (m: RejaModel): number => (m.x1 - m.x0) / 350;
/** Nuqtaning rejadagi joyi: kamera rejadan tashqarida boʻlsa — chetida turadi */
export function nuqtaTop(m: RejaModel, [x, y]: Nuqta): XY { const c = 11 * masshtab(m); return [Math.min(m.x1 - c, Math.max(m.x0 + c, x)), Math.min(m.y1 - c, Math.max(m.y0 + c, y))]; }

export interface Quti { x0: number; x1: number; y0: number; y1: number }
export const tegadi = (a: Quti, b: Quti): boolean => Math.min(a.x1, b.x1) > Math.max(a.x0, b.x0) && Math.min(a.y1, b.y1) > Math.max(a.y0, b.y0);
/** Nom yozuvi: dx, dy — nuqtadan surilishi (belgi birligida, y pastga), qolgani — egallagan joyi, m */
export interface Yozuv extends Quti { dx: number; dy: number; tomon: 'start' | 'middle' | 'end' }
/** Yozuvning nuqtaga nisbatan sakkiz oʻrni, afzallik tartibida: [dx, dy, tomon] */
const ORIN: [number, number, Yozuv['tomon']][] = [[13, 4, 'start'], [-13, 4, 'end'], [0, 22, 'middle'], [0, -14, 'middle'], [9, 18, 'start'], [-9, 18, 'end'], [9, -10, 'start'], [-9, -10, 'end']];
/** Kattalashgan rejadagi nomlar: bir-biriga va nuqtalarga tegmaydigan birinchi oʻrin olinadi, boʻlmasa nom yozilmaydi (nuqta baribir bosiladi) */
export function yozuvlar(m: RejaModel, nuqtalar: XY[], nomlar: string[]): (Yozuv | null)[] {
  const k = masshtab(m), band = nuqtalar.map(([x, y]) => ({ x0: x - 8 * k, x1: x + 8 * k, y0: y - 8 * k, y1: y + 8 * k }));
  return nuqtalar.map(([x, y], i) => {
    const w = nomlar[i].length * 6.9 + 4;
    for (const [dx, dy, tomon] of ORIN) {
      const l = tomon === 'start' ? dx - 2 : tomon === 'end' ? dx - w + 2 : -w / 2, q = { x0: x + l * k, x1: x + (l + w) * k, y0: y - (dy + 4) * k, y1: y - (dy - 11) * k };
      if (q.x0 < m.x0 || q.x1 > m.x1 || q.y0 < m.y0 || q.y1 > m.y1 || band.some(b => tegadi(b, q))) continue;
      band.push(q); return { dx, dy, tomon, ...q };
    }
    return null;
  });
}

const NS = 'http://www.w3.org/2000/svg';
const el = (nom: string, xos: Record<string, string | number>, ota: Element): SVGElement => { const e = document.createElementNS(NS, nom); for (const [k, v] of Object.entries(xos)) e.setAttribute(k, String(v)); ota.append(e); return e; };
const yolD = (r: XY[]): string => 'M' + r.map(p => `${p[0].toFixed(1)} ${(-p[1]).toFixed(1)}`).join('L');

export class Reja {
  private koz: SVGElement;
  private men: SVGElement;
  private belgi: (SVGElement | null)[];
  private i = -2;
  constructor(quti: HTMLElement, private m: RejaModel, joylar: Joy[], nom: string, bekatga: (i: number) => void) {
    const { x0, x1, y0, y1 } = m, k = masshtab(m), s = document.createElementNS(NS, 'svg') as SVGSVGElement;
    s.setAttribute('viewBox', `${x0} ${-y1} ${x1 - x0} ${y1 - y0}`); s.setAttribute('role', 'img'); s.setAttribute('aria-label', nom); quti.append(s);
    for (const r of m.hudud) el('path', { d: yolD(r) + 'Z', class: 'tq-r-yer' }, s);
    for (const q of m.kochalar) el('path', { d: yolD(q.a), class: 'tq-r-kocha', 'stroke-width': q.w }, s);
    el('path', { d: m.binolar.map(r => yolD(r) + 'Z').join(''), class: 'tq-r-bino' }, s);
    this.koz = el('path', { class: 'tq-r-koz' }, s);
    const g = el('g', {}, s), joyi = joylar.map(j => nuqtaTop(m, j.p)), kor = joylar.map(j => !j.akso && j.id !== 'qush');   // butun loyihani koʻrsatadigan koʻrinishlarning rejada nuqtasi yoʻq
    const nomlar = joylar.filter((_, i) => kor[i]), yozuv = new Map(yozuvlar(m, joyi.filter((_, i) => kor[i]), nomlar.map(j => j.qisqa)).map((y, i) => [nomlar[i], y]));
    this.belgi = joylar.map((j, i) => {
      if (!kor[i]) return null;
      const [x, y] = joyi[i], a = Math.atan2(j.p[1] - j.t[1], j.t[0] - j.p[0]) * 180 / Math.PI, e = el('g', { transform: `translate(${x.toFixed(1)} ${(-y).toFixed(1)}) scale(${k.toFixed(3)})`, class: 'tq-r-nuqta' }, g), z = yozuv.get(j);
      el('path', { d: 'M0 -7.4L12.4 0L0 7.4Z', transform: `rotate(${a.toFixed(1)})`, class: 'tq-r-yon' }, e); el('circle', { r: 7 }, e);
      if (z) el('text', { x: z.dx, y: z.dy, 'text-anchor': z.tomon }, e).textContent = j.qisqa; return e;
    });
    this.men = el('circle', { r: 6.4 * k, class: 'tq-r-men' }, s);
    s.addEventListener('click', ev => {
      const c = s.getScreenCTM(); if (!c) return; const p = new DOMPoint(ev.clientX, ev.clientY).matrixTransform(c.inverse()); let eng = -1, d = Math.max(9 * k, 24 / c.a);
      joyi.forEach((q, i) => { if (!this.belgi[i]) return; const u = Math.hypot(q[0] - p.x, -q[1] - p.y); if (u < d) { d = u; eng = i; } }); if (eng >= 0) bekatga(eng);
    });
  }
  /** iz — kamera koʻrayotgan yer boʻlagi, p — kamera joyi, i — tanlangan koʻrinish (−1 — yoʻq) */
  yangila(iz: XY[], p: Nuqta, i: number): void {
    const { x0, x1, y0, y1 } = this.m, w = x1 - x0, c = (v: number, a: number, b: number): number => Math.min(b, Math.max(a, v)), [x, y] = nuqtaTop(this.m, p);
    this.koz.setAttribute('d', yolD(iz.map(q => [c(q[0], x0 - w, x1 + w), c(q[1], y0 - w, y1 + w)])) + 'Z'); this.men.setAttribute('cx', x.toFixed(1)); this.men.setAttribute('cy', (-y).toFixed(1));
    if (i !== this.i) { this.i = i; this.belgi.forEach((e, k) => e?.classList.toggle('joriy', k === i)); }
  }
}
