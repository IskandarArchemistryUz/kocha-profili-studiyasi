/**
 * Seysmik boʻlmalar — QMQ 2.01.03-19 «Seysmik hududlarda qurilish» (egasi, 30.10).
 * 3.1.3: bino 3.1.1 talablariga javob bermasa yoki tarhdagi oʻlchamlari 3.1-jadvaldan katta boʻlsa — antiseysmik choklar bilan
 * boʻlmalarga ajratiladi. 3.7.2: choklar orasidagi masofa 3.1-jadvaldan oshmaydi.
 * 3.1.1: bino tarhda geometrik toʻgʻri shakllardan iborat; chiqib turgan qism — tosh/gʻisht 2 m, monolit/panel/karkas 6 m gacha;
 * bir boʻlmada qavatlar farqi 6 m (ikki qavat) gacha. 3.2.3: bikrlik yadroli bino/boʻlma 24 m dan uzun boʻlsa — kamida 2 yadro.
 * 3.1-jadval, «Bino (boʻlma) uzunligi, m» ustuni (7 / 8 / 9 ball) — asl matndan (33-bet):
 *   2-qator — yaxlit temirbeton, yirik panelli devorlar: 60 / 45 / 36;
 *   1.2.2 б — bogʻlamli yoki rama-bogʻlamli yaxlit temirbeton karkas: 100 / 80 / 60;
 *   1.2.2 е/ж — toʻldiruvchili (tosh, blok, gʻisht) karkas: 80 / 60 / 40;
 *   4 — qoʻlda terilgan kompleks konstruksiyali devorlar, oliy va I toifa: 80 / 60 / 40;
 *   5 — qoʻlda terilgan sopol/beton tosh, gʻisht, oliy va I toifa: 40 / 30 / 20.
 */
import polygonClipping from 'polygon-clipping';
import { area, obb2, signedArea, type XY } from './geo';
import { splitAtReflex } from './roof';
import type { Building, ConstructSys } from './doc';
import seisData from '../data/seysmik_punktlar.json';
import { demoRow } from './demography';
import { planNorm, pnStar } from './plannorm';
import type { NormSet } from '../norms/sets';

/**
 * 04.11 (egasi): seysmiklik shahar boʻyicha — QMQ 2.01.03-19, 1-ilova (majburiy, 99–108-betlar): «Ҳудуднинг қабул қилинган
 * сейсмиклиги ва сейсмик таъсирларнинг такрорийлиги кўрсатилган … аҳоли пунктлари рўйхати». Jadvalda 7 / 8 / 9 / 9* ball
 * uchun zilzila takrorlanish davri (yil) berilgan; punktning seysmikligi — qiymati bor eng yuqori ustun (3-ilova, 4-band:
 * «мумкин бўлган зилзиланинг максимал интенсивлиги»). «6 бал.» deb yozilganlari — 6. «*» — SMT xaritasi bor (1-izoh);
 * 9* — ZMEB zonasi (2-izoh): hujjatda ball 9, chegaralar 3.1-jadvalning 9* ustunidan (core/seiszona). Qiymat II toifa grunt uchun (1.5-band); maydon
 * seysmikligi grunt toifasiga qarab ±1 ball (1.6-band, 1.1-jadval). Matn PDF dan koʻchirilgan — Mingbuloq va Uchquduq
 * qatorlarida qiymat oʻqilmadi, ular roʻyxatda yoʻq.
 */
export interface SeisPlace { /** viloyat kodi (stat.uz, 4 xona) */ r: string; /** nomi (oʻzbekcha, lotin) */ n: string; ru: string; /** ball */ b: number; /** 9* (ZMEB) */ z?: 1; /** SMT xaritasi bor (*) */ m?: 1 }
export const SEIS_PLACES = (seisData as { rows: SeisPlace[] }).rows;
export const seisKey = (p: SeisPlace): string => `${p.r}:${p.n}`;
export const seisByKey = (k: string | undefined): SeisPlace | null => (k ? SEIS_PLACES.find(p => seisKey(p) === k) ?? null : null);
/** x → h: stat.uz «Shaxrixon», «Marxamat» deb yozadi, 1-ilovada — Shahrixon (9*), Marhamat */
const norm = (s: string) => s.toLowerCase().replace(/\(.*?\)/g, '').replace(/[ʻʼ'‘’`]/g, '').replace(/\s+/g, '').replace(/x/g, 'h').trim();
/** Tumandan (stat.uz kodi) aholi punkti: shahar yoki tuman markazi nomi mos kelsa; Toshkent shahri — 1-ilovada Toshkent viloyati roʻyxatida */
export function seisForDistrict(code: string): SeisPlace | null {
  const reg = code.startsWith('1726') ? '1727' : code.slice(0, 4);
  const name = code.startsWith('1726') ? 'Toshkent' : (demoRow(code)?.name ?? '').replace(/\s*(shahri|tumani)\s*$/i, '').replace(/shahri$/i, '');
  if (!name || code.length === 4 && !code.startsWith('1726')) return null;
  const k = norm(name);
  return SEIS_PLACES.find(p => p.r === reg && norm(p.n) === k) ?? null;
}

export interface SysDef { id: ConstructSys; name: string; /** 3.1-jadval qatori */ row: string; /** boʻlma uzunligi, m: 7 / 8 / 9 ball */ len: [number, number, number]; /** chiqib turgan qism, m (3.1.1) */ proj: number; /** bikrlik yadrosi qoidasi (3.2.3) tegishli */ core: boolean }
export const SYS: Record<ConstructSys, SysDef> = {
  monolit: { id: 'monolit', name: 'Monolit temirbeton devorlar / yirik panel', row: '2-qator', len: [60, 45, 36], proj: 6, core: false },
  karkas: { id: 'karkas', name: 'Monolit karkas (bogʻlamli, rama-bogʻlamli)', row: '1.2.2 б', len: [100, 80, 60], proj: 6, core: true },
  toldirgich: { id: 'toldirgich', name: 'Toʻldiruvchili karkas (gʻisht, blok)', row: '1.2.2 е/ж', len: [80, 60, 40], proj: 6, core: true },
  gisht: { id: 'gisht', name: 'Gʻisht devorlar (qoʻlda terilgan, I toifa)', row: '5-qator', len: [40, 30, 20], proj: 2, core: false },
};
/**
 * 04.11 (audit): 3.1-jadval «>9» ustuni va balandlik (qavatlar soni) chegaralari — asl matndan (33–34-betlar), ustunlar 7 / 8 / 9 / >9 ball:
 *   2 б (yaxlit temirbeton devorlar, qadam 4,2–6,6 m): 80(20) / 65(16) / 50(12) / 12(3); uzunlik >9 — 36;
 *   1.2.2 б (bogʻlamli karkas): 56(16) / 42(12) / 33(9) / 15(4); uzunlik >9 — 40;
 *   1.2.2 е (toʻldiruvchili karkas, II tur): 38(10) / 24(7) / 19(5) / 12(3); uzunlik >9 — 24;
 *   5 (qoʻlda terilgan gʻisht, oliy va I toifa): 22(5) / 18(4) / 12(3) / — (>9 da qoʻllanmaydi).
 * 24.12: beshinchi ustun — 9* (ZMEB zona): 2 б — 9(2), 1.2.2 б — 12(3), 1.2.2 е va 5 — qoʻllanmaydi; uzunlik 30 / 30 / 18 / —.
 * 2-izoh: 8 va 9 ballda shifoxona va maktab ≤ 3 qavat, bolalar bogʻchasi ≤ 2; 9 dan yuqori — uchalasi ≤ 2 qavat; 9* — bir qavat.
 */
export const SYS_HT: Record<ConstructSys, { h: (number | null)[]; f: (number | null)[]; len9p: number | null; len9s: number | null }> = {
  monolit: { h: [80, 65, 50, 12, 9], f: [20, 16, 12, 3, 2], len9p: 36, len9s: 30 },
  karkas: { h: [56, 42, 33, 15, 12], f: [16, 12, 9, 4, 3], len9p: 40, len9s: 30 },
  toldirgich: { h: [38, 24, 19, 12, null], f: [10, 7, 5, 3, null], len9p: 24, len9s: 18 },
  gisht: { h: [22, 18, 12, null, null], f: [5, 4, 3, null, null], len9p: null, len9s: null },
};
/** 9* ustuni amal qiladimi: punkt ZMEB zonada va maydon bali 9 yoki undan yuqori (tadqiqot bilan pasaytirilgan ball — oʻz ustuni) */
const col9s = (ball: number): boolean => ball >= 9 && pnStar();
/* ---- 19.12.2026: Ukraina toʻplami — ДБН В.1.1-12:2025 (01.07.2026 dan amalda, 2014-yil tahriri oʻrnida), Г ilova ---- */
export const UA_SEIS_SRC = 'ДБН В.1.1-12:2025';
/**
 * Г.1-jadval, qavatlar soni chegarasi (6 / 7 / 8 / 9 ball; null — «нс»: seysmik boʻlmagan hududdek). Tizimlar mosligi:
 *   monolit — 3-qator (yaxlit temirbeton devorlar); karkas — 2-qator (temirbeton diafragma yoki bikrlik yadroli karkas);
 *   toldirgich — 2-qator, «рамний із діафрагмами зі штучної кладки» (toʻldirma bilan ishlaydigan karkas; 5-qatordagi каркасно-кам’яні — boshqa tizim); gisht — 8-qator (gʻisht va kichik donali devorlar).
 * 3-izoh: balandlik ≤ 3,3·n + 2,0 m. Yirik panelli uylar (4-qator) — 7/8/9 ballda 20 / 16 / 10 — bu yerda alohida tizim yoʻq.
 */
export const SYS_UA: Record<ConstructSys, { name: string; row: string; f: (number | null)[] }> = {
  monolit: { name: 'Monolit temirbeton devorlar', row: 'табл. Г.1, 3', f: [null, 24, 20, 12] },
  karkas: { name: 'Monolit karkas (diafragma yoki yadroli)', row: 'табл. Г.1, 2', f: [null, 16, 12, 9] },
  toldirgich: { name: 'Toʻldiruvchili karkas (gʻisht, blok)', row: 'табл. Г.1, 2', f: [null, 9, 7, 5] },
  gisht: { name: 'Gʻisht devorlar', row: 'табл. Г.1, 8', f: [9, 4, 3, 2] },
};
export const uaStoreyH = (n: number): number => Math.round((3.3 * n + 2) * 10) / 10;
/** Chiqib turgan qism chegarasi, m: QMQ 3.1.1; DBN da son yoʻq (Г.1.5 — konstruktor bahosi) — null */
export const projLimit = (sys: ConstructSys, set: NormSet = planNorm()): number | null => set === 'UA' ? null : (SYS[sys] ?? SYS.monolit).proj;
/** jointScheme uchun: chegara yoʻq — ichki burchakdan majburiy chok qoʻyilmaydi */
export const projCut = (sys: ConstructSys, set: NormSet = planNorm()): number => projLimit(sys, set) ?? Infinity;
export const sysName = (sys: ConstructSys, set: NormSet = planNorm()): string => set === 'UA' ? SYS_UA[sys].name : SYS[sys].name;
/** Boʻlma uzunligi chegarasi, m (ball 7–9 va >9 — 10; 7 dan kichik — NSTT: cheklanmagan) */
export function lenLimit(sys: ConstructSys, ball: number, set: NormSet = planNorm()): number | null {
  if (set === 'UA') return ball < 7 ? null : ball >= 9 ? 60 : 80;   // Г.1.3: 7 va 8 ball — 80 m, 9 ball — 60 m
  const d = SYS[sys] ?? SYS.monolit; if (ball < 7) return null;
  if (col9s(ball)) return SYS_HT[sys]?.len9s ?? 0;
  if (ball > 9) return SYS_HT[sys]?.len9p ?? 0;   // gʻisht devorlar >9 ballda — qoʻllanmaydi (0)
  return d.len[Math.max(0, Math.min(2, Math.round(ball) - 7))];
}
/** Balandlik (m) va qavatlar soni chegarasi; null — NSTT (cheklanmagan); h/f = null — bu tizim shu ballda qoʻllanmaydi */
export function heightLimit(sys: ConstructSys, ball: number, set: NormSet = planNorm()): { h: number | null; f: number | null } | null {
  if (set === 'UA') {
    if (ball > 9) return { h: null, f: null };   // Г.1-jadval 9 ballgacha
    const n = (SYS_UA[sys] ?? SYS_UA.monolit).f[Math.max(0, Math.round(ball) - 6)]; return ball < 6 || n == null ? null : { h: uaStoreyH(n), f: n };
  }
  if (ball < 7) return null;
  const t = SYS_HT[sys] ?? SYS_HT.monolit, i = col9s(ball) ? 4 : ball > 9 ? 3 : Math.max(0, Math.min(2, Math.round(ball) - 7));
  return { h: t.h[i], f: t.f[i] };
}
/**
 * 04.11 (Murad Buildings sinovi, 4-band): ShNQ 2.01.06-25 «Seysmik hududlarda baland binolarni loyihalash» (QVUJKX vazirining
 * 15.08.2025 dagi 01/2-38-son buyrugʻi, AV 13.10.2025 da 375-son bilan roʻyxatga olingan) — yangidan quriladigan baland binolar
 * (2-bob: «balandligi 70 m dan baland») chiziqsiz hisob asosida loyihalanadi; 5-jadval (balandlik sinflari, BBS) — SLS 1, 1a, 2, 2a uchun
 * H ≤ 100 m; 6–7-jadvallar — monolit temir-beton. Shu sababli monolit binoda QMQ 2.01.03-19, 3.1-jadval chegarasidan baland,
 * lekin ≤ 100 m — «mos emas» emas, «koʻrib chiqish» (alohida seysmik hisob). null — tizim ShNQ 2.01.06-25 doirasida emas.
 * 24.12: 9* zonada bu yoʻl yoʻq — 3.1-jadval chegarasidan (9 m) baland bino «mos emas»; chegarani oʻzgartirish — faqat 5-izohdagi MTSH bilan.
 */
export function tallMax(sys: ConstructSys, set: NormSet = planNorm(), ball = 9): number | null { return set !== 'UA' && sys === 'monolit' && !col9s(ball) ? 100 : null; }
/** 2-izoh: ijtimoiy binolar qavatlari chegarasi (null — cheklov yoʻq) */
export function socialFloorLimit(use: string, ball: number, set: NormSet = planNorm()): number | null {
  // ДБН В.2.2-3:2018, 6.9 — maktab ≤ 3 (yirik shaharda 4, seysmik hududda emas); ДБН В.2.2-4:2026, 7.1.4 — bogʻcha 2, seysmik hududda ≤ 2 (3 — qoʻshimcha shartlar bilan)
  if (set === 'UA') return use === 'maktab' ? 3 : use === 'mtm' ? 2 : null;
  if (col9s(ball)) return use === 'maktab' || use === 'mtm' ? 1 : null;
  if (ball > 9) return use === 'maktab' || use === 'mtm' ? 2 : null;
  if (ball >= 8) return use === 'maktab' ? 3 : use === 'mtm' ? 2 : null;
  return null;
}

export interface BlockShape { /** eng katta oʻlcham (OBB), m */ len: number; /** chiqib turgan qismlar, m (toʻrtburchakda boʻsh) */ proj: number[]; /** toʻgʻri toʻrtburchakmi (OBB toʻldirilishi ≥ 92 %) */ rect: boolean }
/**
 * Boʻlma uzunligi, m. Uchlari qiya blokda (parallelogramm, trapetsiya) — eng uzun fasad boʻylab, chekka nuqtalar orasida emas: 42 × 15 m li, uchlari 30°
 * qiya blokda boʻylama oʻqlar 42 m, chekka nuqtalar orasi 50,7 m (egasi, L7.67 va L7.69: qiya uch oxirgi kvartiraga qoʻshiladi). Boshqa shaklda — OBB uzunligi
 */
export function faceLen(r: XY[]): number {
  const L = obb2(r).L, q = r.filter((p, i) => { const a = r[(i - 1 + r.length) % r.length], b = r[(i + 1) % r.length]; return Math.abs((p[0] - a[0]) * (b[1] - p[1]) - (p[1] - a[1]) * (b[0] - p[0])) > 0.02 * Math.hypot(b[0] - a[0], b[1] - a[1]); });
  if (q.length !== 4) return L;
  const e = q.map((p, i): XY => [q[(i + 1) % 4][0] - p[0], q[(i + 1) % 4][1] - p[1]]), l = e.map(v => Math.hypot(v[0], v[1])), k = l[0] + l[2] >= l[1] + l[3] ? 0 : 1, a = e[k], c = e[k + 2];
  return Math.abs(a[0] * c[1] - a[1] * c[0]) < 0.02 * l[k] * l[k + 2] ? Math.max(l[k], l[k + 2]) : L;
}
/**
 * Kontur shakli: uzunligi va chiqib turgan qismlari (L, T, U qanotlari — asosiy qanotdan tashqariga qancha chiqadi).
 * 06.12: chiqish — har ichki (botiq) burchakda uchrashgan ikki qirraning qisqasi (splitBlocks bilan bir xil taʼrif): 48 × 36 L (qanot 15) — 21;
 * burchak 21 × 21 — 6; 33 × 21 L, qoʻl 5,9 — 5,9. Avval splitAtReflex ning qaysi burchakdan kesishiga bogʻliq edi (5,9 oʻrniga 18 chiqardi).
 * 23.12 (egasi, K7 va K10): yoysimon yoki salgina egilgan fasadda (burilish ≤ BEND) qanot yoʻq — ketma-ket bukilishlar bitta egri chiziq, chiqishi
 * vatardan eng uzoq nuqtasigacha (yoy balandligi). strict — har ichki burchak qanot hisoblanadi (generator bunday joyda seksiyalarni birlashtirmaydi).
 */
const BEND = 30 * Math.PI / 180;
export function blockShape(r0: XY[], strict = false): BlockShape {
  const r = signedArea(r0) < 0 ? [...r0].reverse() : r0, o = obb2(r), fill = area(r) / Math.max(1e-6, o.L * o.S);
  if (fill >= 0.92 || r.length < 5) return { len: faceLen(r), proj: [], rect: fill >= 0.92 };
  const n = r.length, proj: number[] = [], v = (k: number) => r[(k % n + n) % n];
  const slight = (k: number) => { const a = v(k - 1), b = v(k), c = v(k + 1), x = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]), y = (b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1]); return !strict && x < -1e-6 && Math.atan2(-x, y) <= BEND + 1e-6; };
  for (let i = 0; i < n; i++) {
    const a = v(i - 1), b = r[i], c = v(i + 1);
    if ((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]) >= -1e-6) continue;   // qavariq burchak
    if (slight(i)) {
      if (slight(i - 1)) continue; let j = i; while (slight(j + 1)) j++;   // bitta egri chiziqning hamma sinishlari
      const q = v(j + 1), L = Math.hypot(q[0] - a[0], q[1] - a[1]) || 1, h = Math.max(...Array.from({ length: j - i + 1 }, (_, k) => { const p = v(i + k); return Math.abs((p[0] - a[0]) * (q[1] - a[1]) - (p[1] - a[1]) * (q[0] - a[0])) / L; }));
      if (h > 0.3) proj.push(Math.round(h * 10) / 10); continue;
    }
    const stub = Math.min(Math.hypot(b[0] - a[0], b[1] - a[1]), Math.hypot(c[0] - b[0], c[1] - b[1]));
    if (stub > 0.3) proj.push(Math.round(stub * 10) / 10);
  }
  return { len: o.L, proj, rect: false };
}

export interface BlockCheck { len: number; limit: number | null; lenOk: boolean; proj: number; projLim: number; projOk: boolean; rect: boolean }
/**
 * Avtoturargoh — yongʻin boʻlmasi qavat maydoni (egasi 01.11: «normalarda boʻlsa top, yoʻq boʻlsa mantiqan yondosh»):
 * ShNQ 2.01.02-04 ga 1-son oʻzgartirish (baland binolar), 4.12-band — stilobat qismidagi yongʻindan himoya boʻlmasi qavati
 * «odatda, 3000 m² dan katta boʻlmasligi»; 4.13-band — yer osti qismidagi avtoturargohlar qavati «odatda, 3000 m² dan oshmasligi».
 * Oddiy binolar uchun 4.3-band SNiP 21-02-99 «Стоянки автомобилей» ga havola qiladi (matni papkada yoʻq) — shuning uchun
 * eng yaqin mavjud qiymat 3000 m² qabul qilindi (oʻxshashlik boʻyicha).
 */
export const FIRE_COMP_ANDOZA = 3000;
/**
 * ShNQ 2.08.02-23, 44-band: 1-tipli (REI 150) yongʻinga qarshi devorlar orasidagi qavat maydoni, m² — 2-ilova:
 *  2-jadval (jamoat binolari, konstruktiv yongʻin xavfi sinfi CO; ustunlar 1 / 2 / 3–5 / 6–9 / 10–16 qavat):
 *   I — 6000 / 5000 / 5000 / 5000 / 2500;  II — 6000 / 4000 / 4000 / 4000 / 2200;
 *  3-jadval, savdo korxonalari (I, II; ≤ 5 qavat): bir qavatli 3500, ikki qavatli 3000, 3–5 qavatli 2500;
 *  izohlar: I va II darajali, avtomatik yongʻin oʻchirish tizimi boʻlsa — ikki barobargacha oshirish mumkin.
 * Olovbardoshlik darajasi — taxmin: monolit / monolit karkas — I, qolganlari — II. Avtoturargoh — 3000 m² (FIRE_COMP_ANDOZA izohi).
 */
export function fireComp(use: string, floors: number, sys: ConstructSys): { area: number; src: string; norm: boolean } {
  if (use === 'avtoturargoh') return { area: FIRE_COMP_ANDOZA, src: 'ShNQ 2.01.02-04, 1-son oʻzgartirish, 4.12–4.13 (baland binolar; oddiy binolarga oʻxshashlik boʻyicha — SNiP 21-02-99 matni yoʻq)', norm: false };
  const deg = sys === 'monolit' || sys === 'karkas' ? 'I' : 'II';
  if (use === 'savdo') { const a = floors <= 1 ? 3500 : floors === 2 ? 3000 : 2500; return { area: a, src: `ShNQ 2.08.02-23, 2-ilova, 3-jadval (savdo, ${deg})`, norm: true }; }
  const T = deg === 'I' ? [6000, 5000, 5000, 5000, 2500] : [6000, 4000, 4000, 4000, 2200];
  const i = floors <= 1 ? 0 : floors === 2 ? 1 : floors <= 5 ? 2 : floors <= 9 ? 3 : 4;
  return { area: T[i], src: `ShNQ 2.08.02-23, 2-ilova, 2-jadval (${deg}, CO)`, norm: true };
}
/** Antiseysmik chok bilan ajratilgan boʻlmalar: ichki (botiq) burchaklardan toʻgʻri toʻrtburchak qismlar (3.1.3) */
export function jointBlocks(ring: XY[], maxLen?: number | null, maxArea?: number, avoid: XY[][] = [], proj?: number | null): XY[][] {
  return jointScheme(ring, maxLen, maxArea, avoid, proj).parts;
}
/**
 * Avtomatik choklar sxemasi (31.10, egasi: «stilobatlar… avtomat choklar sxemasini ishlab chiqish kerak»):
 * 1) ichki burchaklardan toʻgʻri toʻrtburchak qismlar (3.1.3); 2) har qism uzun oʻqi boʻylab n = max(⌈L / maxLen⌉, ⌈A / maxArea⌉)
 * teng boʻlakka (3.7.2: choklar orasi 3.1-jadvaldan oshmaydi; maydon — yongʻin boʻlmasi, andoza). Chok chizigʻi `avoid`
 * konturlarini (stilobat ustidagi minoralar) kesmasligi uchun eng yaqin boʻsh joyga suriladi; joy boʻlmasa — oʻz oʻrnida.
 * Chok = antiseysmik chok + yongʻinga qarshi devor (bitta chiziq; andoza yechim).
 */
export function jointScheme(ring: XY[], maxLen?: number | null, maxArea?: number, avoid: XY[][] = [], proj?: number | null): { parts: XY[][]; cuts: [XY, XY][] } {
  const r = signedArea(ring) < 0 ? [...ring].reverse() : ring;
  // 06.12 (egasi, 1-misol: L qoʻli 5,9 m — chok chizilgan, reja bitta yadro): proj berilsa — 3.1.1 boʻyicha chiqib turgan qism
  // (ichki burchakdagi ikki qirraning qisqasi) ≤ proj boʻlgan burchakda chok YOʻQ — bitta boʻlma; kattasida — har ichki burchakdan
  // (U, T — bir nechta). proj berilmasa — avvalgi yoʻl: birinchi ichki burchakdan bitta kesim
  const w = proj != null ? splitBlocks(r, proj) : r.length >= 5 ? splitAtReflex(r) : null;
  const base = w && w.length > 1 ? w : [r];
  const cuts: [XY, XY][] = [];
  if (base.length > 1) for (let i = 0; i < base.length; i++) for (let j = i + 1; j < base.length; j++) { const sh = sharedEdge(base[i], base[j]); if (sh) cuts.push(sh); }
  if (!maxLen && !maxArea) return { parts: base, cuts };
  const parts: XY[][] = [];
  for (const q of base) {
    const o = obb2(q), U = o.U, V: XY = [-U[1], U[0]], A = area(q);
    const pu = (p: XY) => p[0] * U[0] + p[1] * U[1], pv = (p: XY) => p[0] * V[0] + p[1] * V[1];
    const u0 = Math.min(...q.map(pu)), u1 = Math.max(...q.map(pu)), v0 = Math.min(...q.map(pv)), v1 = Math.max(...q.map(pv));
    // toʻr: har ikki yoʻnalishda uzunlik chegarasi, maydon oshsa — kattaroq katak tomoni boʻyicha qoʻshimcha chok
    let nu = maxLen ? Math.max(1, Math.ceil(Math.min(u1 - u0, faceLen(q)) / maxLen - 0.001)) : 1, nv = maxLen ? Math.max(1, Math.ceil((v1 - v0) / maxLen - 0.001)) : 1;
    if (maxArea) while (A / (nu * nv) > maxArea && nu * nv < 400) { if ((u1 - u0) / nu >= (v1 - v0) / nv) nu++; else nv++; }
    if (nu * nv <= 1 || nu * nv > 400) { parts.push(q); continue; }
    const tu = pick(u0, u1, nu, maxLen, avoid.map(a => a.map(pu))), tv = pick(v0, v1, nv, maxLen, avoid.map(a => a.map(pv)));
    const eu = [u0, ...tu, u1], ev = [v0, ...tv, v1];
    for (let a = 0; a < eu.length - 1; a++) {
      const strip = clipU(q, U, eu[a], eu[a + 1]); if (strip.length < 3) continue;
      for (let b = 0; b < ev.length - 1; b++) { const piece = clipU(strip, V, ev[b], ev[b + 1]); if (piece.length >= 3 && area(piece) > 1) parts.push(piece); }
    }
    const P = (u: number, v: number): XY => [U[0] * u + V[0] * v, U[1] * u + V[1] * v];
    for (const t of tu) cuts.push([P(t, v0), P(t, v1)]);
    for (const t of tv) cuts.push([P(u0, t), P(u1, t)]);
  }
  return { parts, cuts };
}
/**
 * Bir oʻq boʻyicha n − 1 chok oʻrni: teng boʻlinish nuqtasiga eng yaqin, ustidagi binolarni (avoid proyeksiyalari) eng kam kesadigan joy —
 * nomzodlar: teng boʻlinish nuqtasi va binolar chetlari (seksiyalar orasidagi chok). Qoʻshni boʻlma maxLen dan oshmasligi shart.
 */
function pick(a: number, b: number, n: number, maxLen: number | null | undefined, av: number[][]): number[] {
  if (n <= 1) return [];
  const iv = av.map(xs => [Math.min(...xs), Math.max(...xs)] as [number, number]).filter(([x0, x1]) => x1 > a && x0 < b);
  const cross = (t: number) => iv.filter(([x0, x1]) => t > x0 + 0.3 && t < x1 - 0.3).length;
  const step = (b - a) / n, out: number[] = [];
  let prev = a;
  for (let k = 1; k < n; k++) {
    const t0 = a + step * k, lo = Math.max(prev + 3, maxLen ? t0 - step * 0.4 : t0 - step * 0.4), hi = Math.min(b - 3, maxLen ? prev + maxLen : t0 + step * 0.4, t0 + step * 0.4);
    let best = t0, bs = cross(t0) * 1000;
    for (const c of iv.flatMap(([x0, x1]) => [x0, x1])) { if (c < lo || c > hi) continue; const sc = cross(c) * 1000 + Math.abs(c - t0); if (sc < bs) { bs = sc; best = c; } }
    out.push(best); prev = best;
  }
  // oxirgi boʻlma chegaradan oshsa — teng boʻlinish
  if (maxLen && [a, ...out, b].some((x, k, e) => k && x - e[k - 1] > maxLen + 0.05)) return Array.from({ length: n - 1 }, (_, k) => a + step * (k + 1));
  return out;
}
/**
 * QMQ 2.01.03-19, 3.1.1: «chiqib turgan qism» — ichki (botiq) burchakda uchrashgan ikki qirraning qisqasi (L qoʻlining chuqurligi;
 * 48 × 36 L, qanot 15 — 21 m; burchak 21 × 21 — 6 m; 33 × 21 L, qoʻl 5,9 — 5,9 m). Chiqish ≤ proj — bu burchakdan chok qoʻyilmaydi
 * (3.1.1 ruxsati: tosh/gʻisht 2 m, monolit/panel/karkas 6 m — SYS[].proj); kattasida — 3.1.3 boʻyicha shu burchakdan kesim.
 * Kesim: ichki burchakka kelgan qirra yoʻnalishida yarim tekislik (roof.splitAtReflex bilan bir xil), qolgan boʻlaklar yana tekshiriladi.
 */
export function splitBlocks(r: XY[], proj: number, depth = 0): XY[][] | null {
  const best = bestSplit(r, proj, depth, new Map());
  return best.length > 1 ? best : null;
}
/**
 * 07.12 (egasi, 07-misol Z: chok oʻrta qismning yuqori qanotga tutashgan chizigʻida; 10-misol: burchak seksiyasi L — qoʻli ≤ 6 m):
 * har ichki burchakdagi kesim nomzodlari — ikki qirra davomi va har biri 0 yoki proj (6 m) ga kesilayotgan qoʻl tomon surilgan;
 * eng kam boʻlma, teng boʻlsa — chiqishi ≤ proj boʻlgan L boʻlma (burchak seksiyasi bitta boʻlmada) va boʻlmalar maydoni tengroq.
 * Kesim qoʻlni toʻla kesadi (yarim tekislik bilan, polygon-clipping); surilgan kesimdan keyin qoʻlning qolgani ≥ 6 m.
 * 22.12 (tezlik): kesimlar qaysi tartibda qilinsa ham bir xil boʻlaklar chiqadi — boʻlakning eng yaxshi boʻlinishi shu chaqiriqda eslab qolinadi
 * (konsolli T va U konturda 8–16 ta ichki burchak bor, usiz hisob daqiqalarga choʻzilardi).
 */
function bestSplit(r0: XY[], proj: number, depth: number, seen: Map<string, XY[][]>): XY[][] {
  const k = `${depth}|${r0.join(';')}`; let v = seen.get(k); if (!v) seen.set(k, v = bestSplit0(r0, proj, depth, seen)); return v;
}
function bestSplit0(r0: XY[], proj: number, depth: number, seen: Map<string, XY[][]>): XY[][] {
  const t = tidy(r0), r = signedArea(t) < 0 ? [...t].reverse() : t, n = r.length;
  if (n < 5 || depth > 3) return [r];
  const A0 = area(r);
  const half = (pt: XY, nr: XY, s: number): XY[][] => {
    const d: XY = [-nr[1], nr[0]], F = 1e4, b: XY[] = [[pt[0] - d[0] * F, pt[1] - d[1] * F], [pt[0] + d[0] * F, pt[1] + d[1] * F], [pt[0] + d[0] * F + nr[0] * s * F, pt[1] + d[1] * F + nr[1] * s * F], [pt[0] - d[0] * F + nr[0] * s * F, pt[1] - d[1] * F + nr[1] * s * F]];
    const cl = (q: XY[]) => [[...q, q[0]].map(p => [p[0], p[1]] as [number, number])];
    try { return polygonClipping.intersection(cl(r) as never, cl(b) as never).map(pp => tidy((pp[0] as [number, number][]).slice(0, -1) as XY[])).filter(q => q.length >= 3 && area(q) > 1); } catch { return []; }
  };
  const reflex = (q0: XY[]) => { const q = signedArea(q0) < 0 ? [...q0].reverse() : q0, m = q.length; return q.some((b, k) => { const a = q[(k - 1 + m) % m], c = q[(k + 1) % m]; return (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]) < -1e-6; }); };
  const score = (parts: XY[][]) => { const as = parts.map(area); return parts.length * 1000 - (parts.length > 1 && parts.some(reflex) ? 100 : 0) + (Math.max(...as) / Math.max(1, Math.min(...as))) * 10; };
  let best: XY[][] | null = null, bs = Infinity, over = false;
  for (let i = 0; i < n; i++) {
    const a = r[(i - 1 + n) % n], b = r[i], c = r[(i + 1) % n];
    if ((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]) >= -1e-6) continue;   // qavariq burchak
    const stub = Math.min(Math.hypot(b[0] - a[0], b[1] - a[1]), Math.hypot(c[0] - b[0], c[1] - b[1]));
    if (stub <= proj + 0.05) continue;   // 3.1.1: kichik chiqish — chok yoʻq
    over = true;
    for (const [p0, oth] of [[a, c], [c, a]] as [XY, XY][]) {
      const L = Math.hypot(b[0] - p0[0], b[1] - p0[1]) || 1, d: XY = [(b[0] - p0[0]) / L, (b[1] - p0[1]) / L], nr: XY = [-d[1], d[0]];
      const so = Math.sign((oth[0] - b[0]) * nr[0] + (oth[1] - b[1]) * nr[1]) || 1;
      const ext = Math.max(...r.map(p => ((p[0] - b[0]) * nr[0] + (p[1] - b[1]) * nr[1]) * so));
      for (const off of proj > 0 ? [0, proj] : [0]) {
        if (off > 0 && ext < off + 6) continue;
        const pt: XY = [b[0] + nr[0] * so * off, b[1] + nr[1] * so * off];
        const P1 = half(pt, nr, so), P2 = half(pt, nr, -so);
        if (!P1.length || !P2.length || [...P1, ...P2].some(q => area(q) < 30) || Math.abs([...P1, ...P2].reduce((s2, q) => s2 + area(q), 0) - A0) > 0.01 * A0) continue;
        const parts = [...P1, ...P2].flatMap(q => bestSplit(q, proj, depth + 1, seen)), sc = score(parts);
        if (sc < bs) { bs = sc; best = parts; }
      }
    }
  }
  return over && best ? best : [r];
}
/** takroriy va bir chiziqda yotgan uchlarni olib tashlash */
function tidy(r: XY[]): XY[] {
  const q = r.slice();
  for (let changed = true, g = 0; changed && g < 50 && q.length > 3; g++) {
    changed = false;
    for (let k = 0; k < q.length; k++) {
      const a = q[(k - 1 + q.length) % q.length], b = q[k], c = q[(k + 1) % q.length];
      if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 1e-6 || Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) < 1e-6) { q.splice(k, 1); changed = true; break; }
    }
  }
  return q;
}
/** Koʻpburchakni u ∈ [a, b] tasmaga qirqish (Sutherland–Hodgman, ikki yarim tekislik) */
function clipU(r: XY[], U: XY, a: number, b: number): XY[] {
  const half = (pts: XY[], f: (p: XY) => number): XY[] => {
    const out: XY[] = [];
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i], q = pts[(i + 1) % pts.length], fp = f(p), fq = f(q);
      if (fp >= 0) out.push(p);
      if ((fp >= 0) !== (fq >= 0)) { const t = fp / (fp - fq); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); }
    }
    return out;
  };
  const pu = (p: XY) => p[0] * U[0] + p[1] * U[1];
  return half(half(r, p => pu(p) - a), p => b - pu(p));
}
/** Ikki qismning umumiy qirrasi (chok chizigʻi) */
function sharedEdge(a: XY[], b: XY[]): [XY, XY] | null {
  for (let i = 0; i < a.length; i++) {
    const p = a[i], q = a[(i + 1) % a.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L < 0.5) continue;
    const u: XY = [(q[0] - p[0]) / L, (q[1] - p[1]) / L];
    for (let j = 0; j < b.length; j++) {
      const c = b[j], d = b[(j + 1) % b.length];
      const off = (x: XY) => Math.abs((x[0] - p[0]) * u[1] - (x[1] - p[1]) * u[0]);
      if (off(c) > 0.05 || off(d) > 0.05) continue;
      const t = (x: XY) => (x[0] - p[0]) * u[0] + (x[1] - p[1]) * u[1], lo = Math.max(0, Math.min(t(c), t(d))), hi = Math.min(L, Math.max(t(c), t(d)));
      if (hi - lo > 0.5) return [[p[0] + u[0] * lo, p[1] + u[1] * lo], [p[0] + u[0] * hi, p[1] + u[1] * hi]];
    }
  }
  return null;
}
/** joint — bino chok bilan boʻlmalarga ajratilgan: har boʻlma alohida tekshiriladi, natija — eng yomoni */
export function checkBlock(ring: XY[], sys: ConstructSys, ball: number, joint = false, opt: { area?: number; avoid?: XY[][] } = {}, set: NormSet = planNorm()): BlockCheck {
  if (joint) { const parts = jointBlocks(ring, lenLimit(sys, ball, set), opt.area, opt.avoid, projCut(sys, set)); if (parts.length > 1) { const cs = parts.map(p => checkBlock(p, sys, ball, false, {}, set)); const bad = (c: BlockCheck) => (c.projOk ? 0 : 2) + (c.lenOk ? 0 : 1); return cs.reduce((a, c) => bad(c) > bad(a) || (bad(c) === bad(a) && c.len > a.len) ? c : a); } }
  const sh = blockShape(ring), pm = projCut(sys, set), limit = lenLimit(sys, ball, set), proj = sh.proj.length ? Math.max(...sh.proj) : 0;
  return { len: Math.round(sh.len * 10) / 10, limit, lenOk: limit == null || sh.len <= limit + 0.05, proj, projLim: pm, projOk: proj <= pm + 0.05, rect: sh.rect };
}

/** Stilobatmi (generator stilobati) */
export const isPodium = (b: Building): boolean => b.gen?.kind === 'stilobat';
/**
 * Bino uchun chok sxemasi parametrlari: stilobat — yongʻin boʻlmasi maydoni (andoza) va ustidagi minoralar (chok ular ostidan oʻtmaydi:
 * ShNQ 2.01.02-04, 6.16–6.17 — yongʻinga qarshi devor binoning butun balandligiga), boshqa binolar — faqat 3.1-jadval uzunligi.
 */
export function jointOpt(b: Building, all: Building[], toLocal: (p: [number, number]) => XY, sys: ConstructSys = 'monolit'): { area?: number; avoid?: XY[][] } {
  if (!isPodium(b)) return {};
  const grp = b.gen?.grp, avoid = all.filter(o => o !== b && (o.z0 ?? 0) > 0 && o.gen?.grp === grp).map(o => o.footprint.map(toLocal));
  return { area: fireComp(b.use, b.floors, sys).area, avoid };
}
