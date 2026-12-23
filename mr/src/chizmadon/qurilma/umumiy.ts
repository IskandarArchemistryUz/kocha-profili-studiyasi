/**
 * Chizmadon: telefon va planshet ekranlariga umumiy qism (23.12.2026, egasi: «Barcha servizlarga … kerak app»). Asos — tasdiqlangan prototip.
 * Albom, maket, tekshiruv, eksport — ui.ts niki; bu yerda bogʻlanish (ChzHost), varaq suratlari, boʻlaklar va belgilar.
 */
import { tr } from '../../i18n';
import { h } from '../../ui/dom';
import { IK as IK0 } from '../../ui/telefon/qism';
import { kes, ramkasiz, siyohi, toyingan, type Quti } from './bolak';
import type { Check9 } from '../check';
import type { Belgi } from '../model';
import { MUQOVA_ID, XULOSA_ID, HUDUD_ID } from '../albom/tartib';

export type Nuqta = [number, number];
export interface Katak { id: string; nom: string; tur: string; r: Quti }
export interface VaraqM { kalit: string; nom: string; w: number; h: number; id: string; erkin: boolean }
export interface Kadr { z: number; cx: number; cy: number }
export interface ChzHost {
  root: HTMLElement; nom(): string; joy(): string; soni(): number; varaq(i: number): VaraqM;
  /** varaqning toʻliq SVG si; imzo — mazmuni oʻzgarganini bildiradi */ svg(i: number, old: string): string; imzo(i: number): string;
  /** maket kataklari, varaq ulushida */ kataklar(i: number): Katak[];
  joriy(): number; bor(i: number): void;
  korilgan(k: string): boolean; korildi(k: string, b: boolean): void; belgilar(): Belgi[]; belgi(b: Belgi | null, c?: number): void;
  tekshir(i: number, ulush: number | null): Check9[];
  darajalar(): { id: string; nom: string }[]; daraja(): string; darajaQoy(id: string): void;
  /** imzo muqovaga vektor chiziq boʻlib tushadi (PDF da ham); null — olib tashlash */ imzola(s: Nuqta[][] | null): void; imzolangan(): Nuqta[][] | null;
  pdf(): Promise<void>; rasm(i: number): Promise<{ blob: Blob; nom: string } | null>;
  /** planshet */ ochir(i: number): void; olibTashla(i: number, id: string): void; ochirilgan(): { id: string; nom: string }[]; qaytar(id: string): void; olcham(id: string): number | null; olchamQoy(id: string, v: number): void; /** reja yoki rasmning kadr ichidagi koʻrinishi: kattaligi va siljishi (null — kadri yoʻq material) */ kadr(id: string): Kadr | null; kadrQoy(id: string, v: Kadr): void; formatlar(): { id: string; nom: string }[]; format(): string; formatQoy(id: string): void; taxrir(): boolean; orqaga(): void;
  jamoa(): { id: string; ulash(): Promise<void> } | null;
  toliq(): void; chiqish(): void;
}
export interface ChzEkran { yangila(): void; dispose(): void }

export const IK = {
  ...IK0,
  varaq: '<path d="M6 3.5h8.5L19 8v12.5H6zM14 3.5V8.5h5"/>', ulash: '<path d="M12 15V4M8 7.5 12 3.5l4 4M6 11.5v7.5h12v-7.5"/>', imzo: '<path d="M3 17c3-1 6-10 8-10s-2 9 0 9 3-4 4.5-4 .5 3.5 2.5 3.5H21M4 21h16"/>',
  diqqat: '<path d="M12 4l9 16H3zM12 10v4M12 17v.5"/>', orqaga: '<path d="M9 7 4.5 11.5 9 16M4.5 11.5H15a4.5 4.5 0 0 1 0 9h-3"/>', ochir: '<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/>', katta: '<path d="M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5"/>',
  rasm: '<path d="M4 5h16v14H4zM4 16l5-5 4 4 2-2 5 5"/><circle cx="15.5" cy="9" r="1.5"/>',
};
export const chek = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);

/** albom boblari — varaq tartibidagi mavzu (chizgʻichda bob boshi balandroq, devorda sarlavha) */
const BOB: [string, RegExp][] = [
  ['Muqova va xulosa', new RegExp(`^(${MUQOVA_ID}|${XULOSA_ID}|title)$`)], ['Joylashuv va hudud', new RegExp(`^(${HUDUD_ID}|p:page:a:(joy|huq)|p:plan:vaziyat|loc\\d|legend|pass|sun|day|temp|izoh)$`)],
  ['Transport va xizmat radiuslari', /^p:(plan:(transport|svc:.*)|transportbal|page:a:kocha)$/], ['Bosh reja va zonalar', /^p:(plan(:(bosh|fn|qavat|figura|landshaft|navbat|yashil))?|navbatlar|yashilbal|page:a:hovli)$/],
  ['Tahlil va cheklovlar', /^p:(plan:.*|balans|yermassa|page:a:quyosh)$/], ['Xonadonlar va uylar', /^p:(apt\w*:.*|uy:.*|page:a:kv)$/], ['Aksonometriya va kesimlar', /^p:((axo|cut|sec):.*|scene)$/], ['Boshqa xizmatlardan', /^i:/], ['Aholi, iqtisod va meʼyorlar', /^p:/],
];
export const bobi = (v: VaraqM): string => (v.erkin ? 'Erkin varaqlar' : BOB.find(b => b[1].test(v.id))?.[0] ?? 'Boshqa materiallar');

/* ---------- varaq suratlari: birma-bir, joriysiga yaqinidan boshlab; chizgʻich, devor, boʻlaklar va tekshiruv shu suratdan ---------- */
const EN = 480;
export interface Surat { cv: HTMLCanvasElement; ulush: number; bol: Quti[] }
export interface Suratlar { ol(i: number): Surat | null; tayyor(): number; yangila(): void; dispose(): void }
export function suratlar(H: ChzHost, keldi: (i: number) => void): Suratlar {
  const M = new Map<string, { im: string; s: Surat }>(); let tirik = true, band = false, tm = 0;
  const kalit = (i: number): string => H.varaq(i).kalit, yangi = (i: number): boolean => M.get(kalit(i))?.im === H.imzo(i);
  async function yasa(i: number): Promise<void> {
    const v = H.varaq(i), im = H.imzo(i), H2 = Math.max(1, Math.round(EN * v.h / v.w));
    const u = URL.createObjectURL(new Blob([H.svg(i, `m${i}`).replace(/ width="[\d.]+mm" height="[\d.]+mm"/, ` width="${EN}" height="${H2}"`)], { type: 'image/svg+xml' })), g = new Image();
    try {
      g.src = u; await g.decode(); const cv = document.createElement('canvas'); cv.width = EN; cv.height = H2; const c = cv.getContext('2d', { willReadFrequently: true })!; c.fillStyle = '#fff'; c.fillRect(0, 0, EN, H2); c.drawImage(g, 0, 0, EN, H2);
      const px = c.getImageData(0, 0, EN, H2).data, K = H.kataklar(i), s: Surat = { cv, ulush: toyingan(px), bol: [] };
      if (K.length === 1) {
        // butun varaqli sahifa boʻsh yoʻlaklar boʻyicha, bitta katta reja — ramkasiz: legenda va chizmaning oʻzi
        const r = K[0].r, q: Quti = [Math.max(0, Math.floor(r[0] * EN) - 1), Math.max(0, Math.floor(r[1] * H2) - 1), Math.min(EN, Math.ceil(r[2] * EN) + 1), Math.min(H2, Math.ceil(r[3] * H2) + 1)], y = siyohi(px);
        s.bol = (K[0].tur === 'page' ? kes(y, EN, H2, q) : kes(ramkasiz(y, EN, q), EN, H2, q, 4, 0.05, false)).map(b => [b[0] / EN, b[1] / H2, b[2] / EN, b[3] / H2]);
      }
      M.set(v.kalit, { im, s });
    } catch { const cv = document.createElement('canvas'); cv.width = 4; cv.height = 3; M.set(v.kalit, { im, s: { cv, ulush: -1, bol: [] } }); }
    URL.revokeObjectURL(u);
  }
  async function yur(): Promise<void> {
    if (band || !tirik) return; band = true;
    try { for (;;) { const n = H.soni(), p = H.joriy(); let i = -1; for (let d = 0; d < n && i < 0; d++) for (const q of [p + d, p - d]) if (q >= 0 && q < n && !yangi(q)) { i = q; break; } if (i < 0 || !tirik) break; await yasa(i); if (!tirik) break; if (i < H.soni()) keldi(i); await new Promise(r => setTimeout(r, 24)); } }
    finally { band = false; }
  }
  const yangila = (): void => { clearTimeout(tm); tm = window.setTimeout(() => void yur(), 60); }; yangila();
  return { ol: i => (i < H.soni() ? M.get(kalit(i))?.s ?? null : null), tayyor: () => { let n = 0; for (let i = 0; i < H.soni(); i++) if (yangi(i)) n++; return n; }, yangila, dispose: () => { tirik = false; clearTimeout(tm); M.clear(); } };
}
/** oʻqiladigan boʻlaklar: kataklar yoki suratdan kesilgan qismlar; nomi — boʻlakdagi birinchi qalin yozuv (varaq ekranda chizilgan boʻlsa) */
export function bolaklar(H: ChzHost, S: Suratlar, i: number, chizma: SVGSVGElement | null, nomlar: Map<string, string[]>): Katak[] {
  const K = H.kataklar(i); if (K.length !== 1) return K; const B = S.ol(i)?.bol ?? [], reja = K[0].tur !== 'page'; if (B.length < (reja ? 1 : 2)) return K;
  const kat = (r: Quti): number => (r[2] - r[0]) * (r[3] - r[1]), eng = reja ? B.reduce((m, r, j) => (kat(r) > kat(B[m]) ? j : m), 0) : -1;
  const k = `${H.varaq(i).kalit}|${H.imzo(i)}`; let n = nomlar.get(k);
  if (!n && chizma) {
    const R = chizma.getBoundingClientRect(), T = R.width ? [...chizma.querySelectorAll('text')].map(t => { const r = t.getBoundingClientRect(), s = getComputedStyle(t); return { x: (r.left + r.right) / 2, y: (r.top + r.bottom) / 2, l: r.left, t: r.top, q: +s.fontWeight >= 600, m: (t.textContent ?? '').replace(/\s+/g, ' ').trim() }; }) : [];
    if (T.length) { n = B.map(b => { const L = T.filter(t => t.m.length > 2 && /\p{L}{3}/u.test(t.m) && t.x > R.left + b[0] * R.width && t.x < R.left + b[2] * R.width && t.y > R.top + b[1] * R.height - 1 && t.y < R.top + b[3] * R.height + 1).sort((a, z) => a.t - z.t || a.l - z.l), q = L.find(t => t.q) ?? L[0]; return !q ? '' : q.m.length > 44 || /\. \p{Lu}/u.test(q.m) || (!q.q && q.m.length > 34 && !/ M 1:/.test(q.m)) ? tr('Xulosa matni') : q.m; }); nomlar.set(k, n); }
  }
  const L = B.map((r, j) => ({ id: K[0].id, nom: j === eng ? K[0].nom : reja ? tr('Shartli belgilar') : n?.[j] ?? '', tur: K[0].tur, r }));
  return reja ? [L[eng], ...L.filter((_, j) => j !== eng)] : L;
}

/** boʻlakning kichik surati */
export function bolakRasm(S: Suratlar, i: number, r: Quti, w: number, hh: number): HTMLCanvasElement {
  const c = h('canvas', { class: 'chb', width: Math.round(w * 2), height: Math.round(hh * 2), style: `width:${w}px;height:${hh}px` }) as HTMLCanvasElement, s = S.ol(i)?.cv, g = c.getContext('2d')!; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
  if (s) { const [x, y, x1, y1] = r, bw = (x1 - x) * s.width, bh = (y1 - y) * s.height, k = Math.min(c.width / bw, c.height / bh) * 0.94; g.drawImage(s, x * s.width, y * s.height, bw, bh, (c.width - bw * k) / 2, (c.height - bh * k) / 2, bw * k, bh * k); } return c;
}
/** qalam belgilari: chiziqlar varaq ulushida saqlanadi, yaqinlashtirilganda ham qalinligi oʻzgarmaydi */
export const NS = 'http://www.w3.org/2000/svg';
export function belgiYol(l: Nuqta[], b: number): string { return l.map((p, i) => `${i ? 'L' : 'M'}${(p[0] * 1000).toFixed(1)} ${(p[1] * b).toFixed(1)}`).join(''); }
export function belgiSvg(b: number): SVGSVGElement { const s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', `0 0 1000 ${b}`); s.setAttribute('class', 'kqz'); return s; }
export function belgilarChiz(e: HTMLElement, H: ChzHost, i: number, yopiq: (c: number) => boolean): void {
  e.querySelectorAll('.kqz:not(.yangi)').forEach(x => x.remove()); const v = H.varaq(i), b = 1000 * v.h / v.w;
  for (const q of H.belgilar()) { if (q.k !== v.kalit || yopiq(q.c)) continue; const s = belgiSvg(b); s.style.color = q.r; s.dataset.belgi = String(q.c); for (const l of q.s) { const p = document.createElementNS(NS, 'path'); p.setAttribute('d', belgiYol(l, b)); s.append(p); } e.append(s); }
}
