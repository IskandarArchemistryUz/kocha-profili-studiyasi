/**
 * Liftlar soni va sigʻimi — ShNQ 2.08.01-24 «Turar joy obyektlarini loyihalash», 9-bob va 6-ilova (asl matn, 06.12.2026 tahlili).
 *
 *  222 — «Yuqori qavat polining sathi yer sathidan 13 m va undan koʻp boʻlgan turar joy obyektlarida lift qurilmalarini oʻrnatish lozim»;
 *  224 — liftlar 6-ilovaga muvofiq; 228 — «Balandligi 28 m dan yuqori boʻlgan turar joy obyektlarida yoʻlovchi liftlarining biri
 *        yongʻin-qutqaruv boʻlimlarini tashishga moʻljallangan boʻlishi lozim» (GOST 34305-2017); 226, 9-jadval — shaxta oʻlchamlari:
 *        450 kg — 1700×1600, 630 kg — 1850×1850, 1000 kg — 2000×2600 mm; 229 — lift oldi: 400 kg — 1,5; 630 — 1,6; 1000 — 2,1 m.
 *  6-ilova «Liftlarning minimal soni»: 9 qavatgacha — 1 (630 yoki 1000 kg, 1,0 m/s, qavatda kvartiralar ≤ 600 m²);
 *        10–12 — 2 (400, 630 yoki 1000; ≤ 600 m²); 13–16 — 2 (≤ 500 m²).
 *        2-izoh: jadval «1 yashovchiga 16–18 m² yashash maydoni, qavat balandligi 3,0 m, lift harakati intervali 81–100 sekund»
 *        hisobidan tuzilgan; 3-izoh: koʻrsatkichlar farq qilsa «liftlar soni, tezligi va yuk koʻtaruvchanligi hisoblab oʻrnatiladi»;
 *        5-izoh: yoʻlakli uyda har 100 kvartiraga bitta lift.
 *  Qamrov (kirish qismi): balandligi ≤ 50 m va ≤ 16 qavat — 17+ qavatda jadval yoʻq, faqat hisob (3-izoh).
 *
 * Hisob (17+ qavat yoki jadval shartlaridan chetlanganda) — «aylanma vaqt» usuli: GOST R 52941-2008 (ISO 4190-6:1984)
 * «Лифты пассажирские. Проектирование систем вертикального транспорта в жилых зданиях», A-ilova; ISO 8100-32:2020, 2-jadval
 * (turar joy: 5 daqiqalik koʻtarish qobiliyati ≥ 6 % aholi, interval ≤ 60 s); CIBSE Guide D, 3-bob. Mezon: interval ≤ 100 s
 * (6-ilova 2-izoh asosi) VA koʻtarish qobiliyati ≥ 6 % (ISO) — ikkalasini qanoatlantiradigan eng kichik liftlar soni.
 *
 * Egasi qarori (06.12, 17:33): lift shart boʻlgan binoda sukut — 2 lift (eskizlardagidek); «meʼyor minimumi» — 6-ilova jadvali.
 */
import { pnUA } from './plannorm';

export type LiftPref = 'ikki' | 'norma';

export interface LiftRule {
  /** liftlar soni (0 — lift shart emas, 222-band) */ n: number;
  /** har liftning yuk koʻtaruvchanligi, kg (birinchisi — yongʻin lifti boʻlsa 1000) */ kg: number[];
  /** yongʻin-qutqaruv lifti kerak (228-band, > 28 m) */ fire: boolean;
  /** meʼyor minimumi (6-ilova yoki hisob) — sukutdan farqli boʻlishi mumkin */ min: number;
  /** jadval oʻrniga hisob (3-izoh): 17+ qavat yoki qavat maydoni jadval chegarasidan katta */ calc: boolean;
  /** hisob natijasi (calc boʻlsa) */ traffic?: LiftTraffic;
  /** 6-ilova qavat maydoni chegarasi, m² (jadval qatori) */ areaCap: number | null;
  src: string;
}

export interface LiftInput {
  /** binoning qavatlari (6-ilova ustuni) */ floors: number;
  /** yuqori qavat polining sathi yer sathidan, m (222-band) */ topZ: number;
  /** qavatdagi kvartiralarning umumiy maydoni, m² (6-ilova oxirgi ustuni); yoʻq — tekshirilmaydi */ floorArea?: number;
  /** sukut: 'ikki' */ pref?: LiftPref;
  /** hisob uchun: qavat balandligi, m (sukut 3,0 — 6-ilova 2-izoh) */ floorH?: number;
  /** hisob uchun: qavatdagi aholi (yashovchilar), kishi; yoʻq — floorArea / 18 (2-izoh: 1 yashovchiga 16–18 m²) */ popPerFloor?: number;
  /** hisob uchun: turar qavatlar soni (sukut — floors − 1: 1-qavat noturar) */ resFloors?: number;
}

/**
 * Lift shaxtasi oʻlchami rejada, m (9-jadval + devorlar 0,2 m): w — eshik devori boʻylab, d — eshikka perpendikulyar (chuqurligi).
 * 07.12 (egasi eskizi: «katta liftni koʻndalang qoʻyib, eshigini uzun tomonga»): 1000 kg — shaxta 2000 × 2600 mm koʻndalang
 * (kabina 2100 × 1100, eshik keng tomonda): rejada 3,0 × 2,4 m — 630 kg (1850 × 1850 → 2,2 × 2,2) bilan birga zina yonida 5,2 m.
 * TALQIN: yongʻin-qutqaruv lifti (228-band) zambil kiritish uchun eshik eni ishlab chiqaruvchi bilan tasdiqlanadi.
 */
export function liftDim(kg: number): { w: number; d: number } {
  return kg >= 1000 ? { w: 3.0, d: 2.4 } : { w: 2.2, d: 2.2 };
}
/** Lift oldi maydonchasi eni, m (229-band) */
export const liftHallW = (kg: number) => (kg >= 1000 ? 2.1 : kg >= 630 ? 1.6 : 1.5);

/**
 * 19.12 — Ukraina: ДБН В.2.2-15:2019 (Зм. 1). 7.4 — yuqori turar qavat poli 1-qavat polidan 12 m va undan baland boʻlsa lift majburiy (> 8 m — tavsiya);
 * 7.6 va Б.1-jadval — liftlar soni va qavatdagi kvartiralar maydoni chegarasi; 7.13 — > 47 m da yongʻin lifti ≥ 1000 kg.
 * 1-qavat poli sathi kirishda berilmaydi — yer sathidan olinadi (xavfsiz tomon). 400 kg lift oʻrniga 630 kg chiziladi (jadvaldan kam emas).
 */
function liftRuleUA(i: LiftInput): LiftRule {
  const D = 'ДБН В.2.2-15:2019', pref = i.pref ?? 'ikki', floors = Math.max(1, Math.round(i.floors));
  if (i.topZ < 12 - 1e-6) return { n: 0, kg: [], fire: false, min: 0, calc: false, areaCap: null, src: `${D}, 7.4: yuqori qavat poli < 12 m — lift majburiy emas${i.topZ > 8 ? ' (> 8 m — tavsiya etiladi)' : ''}` };
  const fire = i.topZ > 47 + 1e-6, A = i.floorArea;
  let min: number, areaCap: number | null, calc = false, traffic: LiftTraffic | undefined;
  if (floors <= 9) { min = 1; areaCap = 600; } else if (floors <= 17) { min = 2; areaCap = 600; } else if (floors <= 19) { min = 2; areaCap = 450; } else if (floors <= 25) { min = A != null && A > 350.5 ? 4 : 3; areaCap = min === 3 ? 350 : 450; } else { min = 3; areaCap = null; calc = true; }
  if (areaCap != null && A != null && A > areaCap + 0.5) calc = true;
  if (calc) {
    traffic = liftTraffic({ floors: i.resFloors ?? floors - 1, floorH: i.floorH ?? 3.0, popPerFloor: i.popPerFloor ?? (A != null ? A / 18 : 0), kg: fire ? 1000 : 630, speed: floors > 17 ? 1.6 : 1.0 });
    min = Math.max(min, traffic.n);
  }
  const n = pref === 'ikki' ? Math.max(2, min) : min, kg = Array.from({ length: n }, (_, k) => (k === 0 && fire ? 1000 : 630));
  const src = calc
    ? `${D}, 7.6 — jadval chegarasidan tashqari: hisob (interval ≤ 100 s, 5 daqiqada ≥ 6 % aholi); ДСТУ ISO 4190-6 diagrammasi bilan tasdiqlanadi`
    : `${D}, 7.6, Б.1-jadval: ${floors <= 9 ? '9 qavatgacha — 1' : floors <= 17 ? '10–17 qavat — 2' : floors <= 19 ? '18–19 qavat — 2' : `20–25 qavat — ${min}`} lift${pref === 'ikki' && min < 2 ? '; sukut — 2 (egasi, 06.12)' : ''}${fire ? '; 7.13 — bittasi yongʻin lifti (1000 kg)' : ''}`;
  return { n, kg, fire, min, calc, ...(traffic ? { traffic } : {}), areaCap, src };
}

export function liftRule(i: LiftInput): LiftRule {
  if (pnUA()) return liftRuleUA(i);
  const pref = i.pref ?? 'ikki', floors = Math.max(1, Math.round(i.floors));
  // 222-band: yuqori qavat poli < 13 m — lift shart emas
  if (i.topZ < 13 - 1e-6) return { n: 0, kg: [], fire: false, min: 0, calc: false, areaCap: null, src: 'ShNQ 2.08.01-24, 222-band: yuqori qavat poli < 13 m — lift shart emas' };
  const fire = i.topZ > 28 + 1e-6;   // 228-band
  // 6-ilova jadvali
  let min: number, areaCap: number | null, calc = false, traffic: LiftTraffic | undefined;
  if (floors <= 9) { min = 1; areaCap = 600; } else if (floors <= 12) { min = 2; areaCap = 600; } else if (floors <= 16) { min = 2; areaCap = 500; } else { min = 2; areaCap = null; calc = true; }
  if (areaCap != null && i.floorArea != null && i.floorArea > areaCap + 0.5) calc = true;   // 3-izoh
  if (calc) {
    const pop = i.popPerFloor ?? (i.floorArea != null ? i.floorArea / 18 : 0);   // 2-izoh: 16–18 m² / yashovchi (katta qiymat — kam odam, xavfsiz tomon emas; 18 — jadval asosi)
    traffic = liftTraffic({ floors: i.resFloors ?? floors - 1, floorH: i.floorH ?? 3.0, popPerFloor: pop, kg: fire ? 1000 : 630, speed: floors > 16 ? 1.6 : 1.0 });
    min = Math.max(min, traffic.n);
  }
  const n = pref === 'ikki' ? Math.max(2, min) : min;
  const kg: number[] = []; for (let k = 0; k < n; k++) kg.push(k === 0 && fire ? 1000 : 630);
  const src = calc
    ? `ShNQ 2.08.01-24, 6-ilova, 3-izoh — hisob (GOST R 52941-2008 / ISO 8100-32:2020): interval ≤ 100 s, 5 daqiqada ≥ 6 % aholi${floors > 16 ? '; 17+ qavat — ShNQ qamrovidan tashqari' : ''}`
    : `ShNQ 2.08.01-24, 224-band, 6-ilova: ${floors <= 9 ? '9 qavatgacha — 1' : floors <= 12 ? '10–12 qavat — 2' : '13–16 qavat — 2'} lift${pref === 'ikki' && min < 2 ? '; sukut — 2 (egasi, 06.12)' : ''}${fire ? '; 228-band — bittasi yongʻin lifti (1000 kg)' : ''}`;
  return { n, kg, fire, min, calc, ...(traffic ? { traffic } : {}), areaCap, src };
}

/* ---------------- hisob: aylanma vaqt (round-trip time) ---------------- */
export interface LiftTraffic {
  /** kerakli liftlar soni (interval ≤ 100 s va ≥ 6 % uchun eng kichigi, 1–8) */ n: number;
  /** bitta liftning aylanma vaqti, s */ rtt: number;
  /** n lift bilan interval, s */ interval: number;
  /** n lift bilan 5 daqiqada koʻtariladigan yoʻlovchilar, kishi */ hc5: number;
  /** aholiga nisbatan, % */ hc5pct: number;
  /** bino aholisi (turar qavatlar), kishi */ pop: number;
  /** kabinadagi yoʻlovchilar (hisobda), kishi */ P: number;
  /** komfort darajasi (ISO 8100-32: interval ≤ 60 s) bajarildimi */ comfort: boolean;
}
export interface TrafficInput { /** xizmat qilinadigan qavatlar (birinchi qavatdan yuqoridagilar) */ floors: number; floorH: number; popPerFloor: number; kg: number; /** m/s */ speed: number }
/**
 * Klassik ertalabki chas-pik (up-peak) hisobi (GOST R 52941-2008 A-ilova; CIBSE Guide D 3-bob; Barney):
 *   RTT = 2·H·t_v + (S + 1)·t_s + 2·P·t_p,   H = N − Σ_{i=1}^{N−1} (i/N)^P — kutilayotgan eng yuqori toʻxtash qavati,
 *   S = N·(1 − (1 − 1/N)^P) — kutilayotgan toʻxtashlar soni, t_v = qavat balandligi / tezlik, t_s — bir toʻxtash vaqti
 *   (eshik ochilish-yopilishi + tezlanish-sekinlanish; 1,0 m/s: 7 s; 1,6 m/s: 8 s), t_p = 1,0 s — bir yoʻlovchining kirish/chiqish
 *   vaqti; P — kabina sigʻimining 80 % (630 kg — 8 kishi → 6; 1000 kg — 13 → 10). t_s, t_p — ANDOZA, 6-ilova jadvaliga moslab
 *   kalibrlangan: 9 qavat, 600 m² kvartira (≈ 20 yashovchi/qavat), 630 kg, 1,0 m/s — bitta lift, interval ≈ 94 s (jadval asosi 81–100 s).
 *   Interval = RTT / L; HC5 = 300·P·L / RTT (5 daqiqada koʻtariladigan yoʻlovchilar).
 */
export function liftTraffic(t: TrafficInput): LiftTraffic {
  const N = Math.max(1, t.floors), cap = t.kg >= 1000 ? 13 : t.kg >= 630 ? 8 : 5, P = Math.max(1, Math.round(cap * 0.8));
  const tv = t.floorH / Math.max(0.5, t.speed), ts = t.speed >= 1.5 ? 8 : 7, tp = 1.0;
  let H = N; for (let i = 1; i < N; i++) H -= Math.pow(i / N, P);
  const S = N * (1 - Math.pow(1 - 1 / N, P));
  const rtt = 2 * H * tv + (S + 1) * ts + 2 * P * tp;
  const pop = Math.max(1, t.popPerFloor * N);
  let n = 1;
  for (; n < 8; n++) { const int = rtt / n, hc = 300 * P * n / rtt; if (int <= 100 + 1e-6 && hc / pop >= 0.06 - 1e-9) break; }
  const interval = rtt / n, hc5 = 300 * P * n / rtt;
  return { n, rtt: Math.round(rtt), interval: Math.round(interval), hc5: Math.round(hc5), hc5pct: Math.round(hc5 / pop * 1000) / 10, pop: Math.round(pop), P, comfort: interval <= 60 };
}
