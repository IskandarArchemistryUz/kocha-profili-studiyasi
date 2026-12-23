/**
 * Birinchi ochilishdagi bir martalik ishora: sahnadagi haqiqiy binoning konturi qalamdek chiziladi va vinoskada «Binoni bosib turing» deyiladi.
 * Obyekt oynasining oʻz chizgʻisi bilan chiziladi — odam nima chiqishini oldindan koʻradi. Birinchi bosishda yoki bir necha soniyadan keyin ketadi.
 */
import { h } from '../../ui/dom';
import type { Ekran, Kontur, P3, Shakl } from './kontur';

const NS = 'http://www.w3.org/2000/svg', KALIT = 'mr-ushla-korildi', KOP = 2, QIYA = 1.638, BAL = 62, CHIZ = 760, TURADI = 9000;
const oqi = (): number => { try { return +(localStorage.getItem(KALIT) ?? 0) || 0; } catch { return KOP; } };
const yoz = (n: number): void => { try { localStorage.setItem(KALIT, String(n)); } catch { /* xotira yopiq */ } };
/** Hali koʻrsatilishi kerakmi: koʻpi bilan ikki marta, odam oʻzi ushlab koʻrgan boʻlsa — boshqa chiqmaydi */
export const ishoraKerak = (): boolean => oqi() < KOP;
export const ishoraOrgandi = (): void => { if (oqi() < KOP) yoz(9); };

export class Ishora {
  readonly el: HTMLElement;
  private sim = document.createElementNS(NS, 'path'); private nq = h('i', { class: 'oq-nq' }); private karta: HTMLElement; private t = 0; private yopiq = false; private chap = false;
  constructor(private sahna: HTMLElement, private ekran: Ekran, private kontur: Kontur, private shakl: Shakl, private p: P3, private joy: { x0: number; x1: number }, sarlavha: string, izoh: string, private tamom: () => void) {
    const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('class', 'oq-s'); this.sim.setAttribute('pathLength', '1'); svg.append(this.sim);
    this.karta = h('div', { class: 'oq-k oq-ish' }, h('div', { class: 'oq-u' }, h('b', {}, sarlavha), h('span', { class: 'oq-iz' }, izoh)), h('div', { class: 'oq-c' }));
    this.el = h('div', { class: 'oq', role: 'status' }, svg, this.nq, this.karta);
  }
  och(): void {
    this.kontur.chiz(this.shakl, CHIZ); window.addEventListener('pointerdown', this.ber, true); window.addEventListener('keydown', this.ber, true);
    this.t = window.setTimeout(() => { this.sahna.after(this.el); const a = this.ekran([this.p])[0]; const w = BAL / QIYA + this.karta.offsetWidth; this.chap = !!a && a.x + w > this.joy.x1 && a.x - w >= this.joy.x0; this.karta.style.setProperty('--tomon', this.chap ? '100%' : '0%'); this.kuzat(); this.el.classList.add('kir'); yoz(oqi() + 1); this.t = window.setTimeout(this.ber, TURADI); }, CHIZ - 60);
  }
  /** Kamera oʻzgardi */
  kuzat(): void {
    const a = this.ekran([this.p])[0]; if (!a || !this.el.isConnected) return; const kx = a.x + (this.chap ? -1 : 1) * BAL / QIYA, y = a.y - BAL, w = this.karta.offsetWidth;
    this.nq.style.translate = `${a.x.toFixed(1)}px ${a.y.toFixed(1)}px`; this.sim.setAttribute('d', `M${a.x.toFixed(1)} ${a.y.toFixed(1)}L${kx.toFixed(1)} ${y.toFixed(1)}`); this.karta.style.translate = `${Math.round(this.chap ? kx - w : kx)}px ${Math.round(y - this.karta.offsetHeight + 1)}px`;
  }
  private readonly ber = (): void => this.yop();
  yop(): void { if (this.yopiq) return; this.yopiq = true; clearTimeout(this.t); window.removeEventListener('pointerdown', this.ber, true); window.removeEventListener('keydown', this.ber, true); this.kontur.qayt(); this.el.classList.remove('kir'); this.el.classList.add('ket'); setTimeout(() => this.el.remove(), 170); this.tamom(); }
}
