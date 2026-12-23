/**
 * 22.12.2026 (egasi, «Mijozga taqdimot», 2-bosqich): derazaga quyosh qachon tushishi va kunning istalgan paytidagi yorugʻlik.
 * Vaqt Labning oʻz insolyatsiya hisobidan olinadi (core/apartments windowSun, core/sun): Master rejadagi raqam bilan bir xil.
 * Sof modul.
 */
import { Color, Vector3 } from 'three';
import { windowSun } from '../core/apartments';
import type { LngLat } from '../core/doc';
import type { XY } from '../core/geo';
import { placeOf, seasonDate } from '../core/place';
import { localToUtc, sunPosition, type Prism, type SunStep } from '../core/sun';
import { tr } from '../i18n';
import type { Oyna } from './deraza';
import { silliq } from './parvoz';

export type Fasl = 'qish' | 'bahor' | 'yoz';
export const FASLLAR: Fasl[] = ['qish', 'bahor', 'yoz'];
/** Labdagi quyosh hisobi yili, qadami (daqiqa) va eng past quyosh balandligi (gradus) — ui/editor runApts bilan bir xil */
const YIL = 2026, QADAM = 10, PAST = 3;
/** Shimoliy yarimshardagi oy va kun; janubda yarim yilga suriladi */
const KUN: Record<Fasl, [number, number]> = { qish: [12, 22], bahor: [3, 22], yoz: [6, 22] };
const RAD = Math.PI / 180;

/** Quyoshga qaragan birlik vektor (sahna oʻqlari). alt — balandlik, az — azimut, gradus */
export const nurga = (alt: number, az: number): Vector3 => new Vector3(Math.sin(az * RAD) * Math.cos(alt * RAD), Math.sin(alt * RAD), -Math.cos(az * RAD) * Math.cos(alt * RAD));
/** Derazadan tashqari hamma koʻrinishda quyosh shu yerda: janubi-gʻarbda, 42° */
export const ODATIY = nurga(42, 225);
const ILIQ = new Color('#ffd2a0'), OQ = new Color('#fff9ef');
/** Quyosh balandligiga qarab: kuch — toʻgʻri nur, osmon — taralgan yorugʻlik, tun — 0 kunduzi, 1 qorongʻi */
export function yoruglik(v: Vector3): { kuch: number; osmon: number; rang: Color; tun: number } {
  const alt = Math.asin(Math.min(1, Math.max(-1, v.y))) / RAD; return { kuch: 1.9 * silliq(-1, 9, alt), osmon: 1.25 + 0.8 * silliq(-4, 16, alt), rang: ILIQ.clone().lerp(OQ, silliq(3, 24, alt)), tun: 1 - silliq(-7, 2.5, alt) };
}
/** Daqiqa → «14:05» */
export const soat = (d: number): string => { const m = Math.round(d) % 1440; return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`; };

/** Yozuv uchun oraliqlar: hisobning bir qadamlik uzilishi (tomdagi ustqurma soyasi kabi) aytilmaydi. Slayderda va hisobda u bor */
export function yozuvga(l: [number, number][]): [number, number][] {
  const r: [number, number][] = []; for (const [a, b] of l) { const e = r[r.length - 1]; if (e && a - e[1] <= QADAM) e[1] = b; else r.push([a, b]); } return r;
}

export class Quyosh {
  /** Soat slayderi oraligʻi, daqiqa: hamma faslda bir xil, eng uzun kunni qoplaydi */
  readonly dan: number; readonly gacha: number;
  private tz: string; private south: boolean;
  private kunlar = new Map<Fasl, [number, number]>();
  /** joy — uzunlik va kenglik; prizma — soya beradigan hamma bino (Scene3D.prisms) */
  constructor(private joy: LngLat, private prizma: Prism[]) {
    const q = placeOf(joy[0], joy[1]); this.tz = q.tz; this.south = q.south;
    const l = FASLLAR.map(f => this.kun(f)); this.dan = Math.max(0, Math.floor(Math.min(...l.map(k => k[0])) / 30) * 30); this.gacha = Math.min(1440, Math.ceil((Math.max(...l.map(k => k[1])) + 45) / 30) * 30);
  }
  private oykun(f: Fasl): [number, number] { return seasonDate(...KUN[f], this.south); }
  joyi(f: Fasl, d: number): { alt: number; az: number } { return sunPosition(localToUtc(YIL, ...this.oykun(f), d / 60, this.tz), this.joy[1], this.joy[0]); }
  /** Quyosh chiqishi va botishi, daqiqa (qutb kunida — toʻliq sutka) */
  kun(f: Fasl): [number, number] {
    let k = this.kunlar.get(f); if (k) return k; const l = Array.from({ length: 289 }, (_, i) => i * 5).filter(d => this.joyi(f, d).alt > -0.8); k = l.length ? [l[0], l[l.length - 1]] : [720, 720]; this.kunlar.set(f, k); return k;
  }
  /** «22-mart» */
  sana(f: Fasl): string { return { 3: tr('22-mart'), 6: tr('22-iyun'), 9: tr('22-sentabr'), 12: tr('22-dekabr') }[this.oykun(f)[0]]!; }

  /** Derazaga quyosh tushadigan paytlar: [dan, gacha] daqiqada, vaqt tartibida */
  oraliqlar(o: Oyna, f: Fasl): [number, number][] {
    const p: XY = [o.p[0] + o.n[0] * 0.3, o.p[1] + o.n[1] * 0.3], z = o.p[2] + 1.2, az = (Math.atan2(o.n[0], o.n[1]) / RAD + 360) % 360, l: (SunStep & { d: number })[] = [];
    for (let d = 0; d < 1440; d += QADAM) { const q = this.joyi(f, d); if (q.alt > PAST) l.push({ ...q, dt: 0, d }); }
    // deraza orqasidagi va undan past binolar natijaga taʼsir qilmaydi
    const P = this.prizma.filter(q => q.top > z && q.ring.some(([x, y]) => (x - p[0]) * o.n[0] + (y - p[1]) * o.n[1] > 0)), out: [number, number][] = [];
    // windowSun faqat jami vaqtni beradi. Har qadamga 1, 2, 4, 8… «vaqt» berilsa, jamidan qaysi qadamlarda quyosh tushgani aniq oʻqiladi
    for (let i = 0; i < l.length; i += 20) {
      const jam = windowSun([p], [z], [az], P, l.slice(i, i + 20).map((s, k) => ({ ...s, dt: 2 ** k }))).total[0];
      l.slice(i, i + 20).forEach((s, k) => { if (!(jam >> k & 1)) return; const e = out[out.length - 1]; if (e && e[1] === s.d) e[1] += QADAM; else out.push([s.d, s.d + QADAM]); });
    }
    return out;
  }
  /** Deraza birinchi ochilgandagi soat: eng uzun quyoshli paytning oʻrtasi, tushmasa — 12:00 */
  boshi(o: Oyna, f: Fasl): number { const l = this.oraliqlar(o, f).sort((a, b) => b[1] - b[0] - a[1] + a[0])[0]; return l ? Math.round((l[0] + l[1]) / 10) * 5 : 720; }
}
