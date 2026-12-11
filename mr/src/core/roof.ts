/**
 * Tom va fasad materiallari: turlari, qiya tom geometriyasi va quyosh panellari salohiyati.
 * Qiya tom istalgan qavariq dogʻda quriladi (chetlari dogʻ uchlarida); botiq dogʻ qavariq qismlarga boʻlinadi (roofParts).
 */
import { area, obb2, type XY } from './geo';
import { skeletonRoof } from './roofsk';
import { offsetEdges } from './tiers';
import { ShapeUtils, Vector2 } from 'three';

/**
 * 10.12 (PROTOTIP, egasi: Kopengagen namunalari — tik tom ichida 1–2 qavat): tom ichidagi qavatlar (roofF).
 * Binoning yuqori roofF qavati devor emas, tom ichida: ikki/toʻrt nishabli — tizma balandligi roofF · qavat + 1,8 m (nishab shundan,
 * 6 m cheklovsiz); mansarda — pastki tik qiyalik (70°) roofF qavat balandligida, ustida past toʻrt nishabli qopqoq (1 m).
 * Mansardada sukut 1. Qavatlar soni (floors) oʻzgarmaydi — TIK hozircha toʻliq qavat sifatida (PROTOTIP: tom ostidagi
 * ≥ 1,6 m balandlikdagi qism hisobi keyingi bosqich).
 */
export const roofFloors = (b: { roof?: Roof; roofF?: number; floors: number }): number => {
  const sh = shapeOf(b.roof); if (sh !== 'ikki' && sh !== 'tort' && sh !== 'mansard') return 0;
  const f = b.roofF ?? (sh === 'mansard' ? 1 : 0); return Math.max(0, Math.min(2, b.floors - 1, Math.round(f)));
};
export const roofRise = (rf: number, fh: number, sh: RoofShape): number => sh === 'mansard' ? rf * fh : rf > 0 ? rf * fh + 1.8 : 0;
export const MANSARD_DEG = 70;

export type Roof = 'tekis' | 'yashil' | 'quyosh' | 'ikki' | 'tort' | 'bir' | 'mansard';
export type Mat = 'suvoq' | 'gisht' | 'keramogranit' | 'tosh' | 'kompozit' | 'fibrotsement' | 'metall' | 'shisha' | 'beton' | 'yogoch' | 'terrakota' | 'koshin';

export const ROOFS: { id: Roof; name: string }[] = [
  { id: 'tekis', name: 'Tekis' }, { id: 'yashil', name: 'Yashil' }, { id: 'quyosh', name: 'Quyosh panelli' },
  { id: 'ikki', name: 'Ikki nishabli' }, { id: 'tort', name: 'Toʻrt nishabli' }, { id: 'bir', name: 'Bir nishabli' },
  { id: 'mansard', name: 'Mansardali' },
];
/**
 * Fasad qoplamasi (tashqi qatlam). 07.12 (egasi): roʻyxat Toshkent amaliyoti boʻyicha — keng tarqalganidan;
 * «alyukobond» — savdo belgisi, umumiy nomi «alyuminiy kompozit panel» (`claude/topshiriq-material-tom-07-12.md`, 2-boʻlim).
 * Ganch — ichki pardoz, fasad materiali emas (roʻyxatda yoʻq). hint — plitka ustidagi qisqa izoh.
 */
/**
 * 07.12 (egasi: «shtukaturka boʻlsa rangi har xil boʻlishi mumkin-ku»): rang — materialdan alohida parametr (Building.col).
 * paint: 'erkin' — boʻyaladigan (suvoq, kompozit, metall, fibrotsement, koshin sirlari): istalgan rang, pal — tavsiyalar;
 * 'palitra' — tabiiy material (gʻisht, tosh, keramogranit, beton, yogʻoch, terrakota, shisha): faqat oʻz tonlari.
 */
export type Paint = 'erkin' | 'palitra';
export const MATS: { id: Mat; name: string; color: number; hint: string; paint: Paint; pal: number[] }[] = [
  { id: 'suvoq', name: 'Suvoq', color: 0xf1ebe1, hint: 'Fasad suvogʻi, dekorativ shtukaturka', paint: 'erkin', pal: [0xf4efe6, 0xe9e2d3, 0xdccfb7, 0xd9b98f, 0xc9a27e, 0xe3c7b8, 0xc8ccc4, 0xb9c3c6, 0x9fa8a3, 0x8f8a83, 0x5e5d5b, 0xffffff] },
  { id: 'gisht', name: 'Gʻisht', color: 0xc07a5e, hint: 'Pishiq gʻisht, klinker', paint: 'palitra', pal: [0xc07a5e, 0xa85f45, 0x8a4a38, 0xd2ae7c, 0xe3cda5, 0x9a9089, 0x5a4b44] },
  { id: 'keramogranit', name: 'Keramogranit', color: 0xd9d4cb, hint: 'Ventfasad plitalari', paint: 'palitra', pal: [0xebe7df, 0xd9d4cb, 0xbdb7ad, 0x93908a, 0x5f5c58, 0x3e3c3a, 0xcdb397, 0xa4876a] },
  { id: 'tosh', name: 'Tosh', color: 0xdcd1bc, hint: 'Tabiiy tosh: travertin, marmar, granit', paint: 'palitra', pal: [0xdcd1bc, 0xece4d2, 0xf1efea, 0xd2b48c, 0xa9a6a1, 0xb08a7a] },
  { id: 'kompozit', name: 'Kompozit panel', color: 0xd6d9dc, hint: 'Alyuminiy kompozit panel (xalq orasida — alyukobond)', paint: 'erkin', pal: [0xf2f2f0, 0xd6d9dc, 0xb7bcc1, 0x8a9096, 0x4a4e53, 0x2b2d30, 0xa8875a, 0xb06a45, 0x2f5f8a, 0xa33a32, 0x3f6b4f] },
  { id: 'fibrotsement', name: 'Fibrotsement', color: 0xc2bfb8, hint: 'Fibrotsement va fibrobeton plitalar', paint: 'erkin', pal: [0xc2bfb8, 0xe6e3dc, 0x9c9892, 0x5d5b58, 0xb9876b, 0x8d9a8a] },
  { id: 'metall', name: 'Metall', color: 0xa7afb6, hint: 'Kasseta, profil list, perforatsiyali panel', paint: 'erkin', pal: [0xa7afb6, 0xd2d6da, 0x6d737a, 0x3b3f44, 0x8a4b2a, 0xb06a45, 0x9aa3a8] },
  { id: 'shisha', name: 'Shisha', color: 0xa9c2d1, hint: 'Vitraj, strukturali oynalash', paint: 'palitra', pal: [0xa9c2d1, 0x9fbfb4, 0x8d959b, 0x9b8a78, 0x7f9fc0, 0xc3ced4] },
  { id: 'beton', name: 'Beton', color: 0xcfcdc8, hint: 'Ochiq (arxitektura) betoni', paint: 'palitra', pal: [0xcfcdc8, 0xb8b5ae, 0x9e9b95, 0xdad2c3, 0x7b7873] },
  { id: 'yogoch', name: 'Yogʻoch', color: 0xc49a6c, hint: 'Yogʻoch, termoyogʻoch, HPL', paint: 'palitra', pal: [0xc49a6c, 0xd9bf98, 0xa77a50, 0x7a5a3c, 0x9c968c] },
  { id: 'terrakota', name: 'Terrakota', color: 0xd08a63, hint: 'Keramik panel, baget', paint: 'palitra', pal: [0xd08a63, 0xb86b48, 0xa75b3f, 0xc9a07a, 0xd9b391] },
  { id: 'koshin', name: 'Koshin', color: 0x3f86a8, hint: 'Sirlangan sopol — aksent uchun', paint: 'erkin', pal: [0x3f86a8, 0x2e9aa8, 0x2b5fa5, 0x1f3f8a, 0x3d8b5f, 0xd8b04a, 0xeef0ee] },
];
/**
 * 07.12 (egasi, T3): tom shakli va qoplamasi — alohida. roof — shakl (tekis / ikki / toʻrt / bir nishabli);
 * roofUse — tomning BOʻSH qismidagi ulushlar (0–1): pv — quyosh panellari, green — yashil, terr — foydalaniladigan (terrasa).
 * Eski «yashil» / «quyosh» qiymatlari ham oʻqiladi (roofUseOf) va faylda shaklga koʻchiriladi (migrate).
 * Yashil va terrasa — faqat tekis tomda (ShNQ 2.03.10-24, 268-band: foydalaniladigan va yashil tom nishabi 1–5 %); quyosh — har qanday tomda.
 */
export type RoofShape = 'tekis' | 'ikki' | 'tort' | 'bir' | 'mansard';
export type GreenType = 'ekstensiv' | 'intensiv';
export interface RoofUse { pv?: number; green?: number; terr?: number; gt?: GreenType }
export interface RoofUseN { pv: number; green: number; terr: number; gt: GreenType }
export const shapeOf = (r?: Roof): RoofShape => r === 'ikki' || r === 'tort' || r === 'bir' || r === 'mansard' ? r : 'tekis';
const c01 = (v: unknown) => typeof v === 'number' && isFinite(v) ? Math.max(0, Math.min(1, v)) : 0;
/** Ulushlar: 0–1, yigʻindi ≤ 1 (oshsa — mutanosib kamaytiriladi); qiya tomda yashil va terrasa yoʻq */
export function normRoofUse(u: RoofUse | null | undefined, flat: boolean): RoofUseN {
  let pv = c01(u?.pv), green = flat ? c01(u?.green) : 0, terr = flat ? c01(u?.terr) : 0;
  const s = pv + green + terr; if (s > 1) { pv /= s; green /= s; terr /= s; }
  const r = (x: number) => Math.round(x * 100) / 100;
  return { pv: r(pv), green: r(green), terr: r(terr), gt: u?.gt === 'intensiv' ? 'intensiv' : 'ekstensiv' };
}
export function roofUseOf(b: { roof?: Roof; roofUse?: RoofUse }): RoofUseN {
  const u = b.roofUse ?? (b.roof === 'quyosh' ? { pv: 1 } : b.roof === 'yashil' ? { green: 1 } : {});
  return normRoofUse(u, shapeOf(b.roof) === 'tekis');
}
/** Hujjatga yoziladigan koʻrinish: boʻsh boʻlsa — undefined */
export function packRoofUse(u: RoofUseN): RoofUse | undefined {
  const o: RoofUse = {}; if (u.pv) o.pv = u.pv; if (u.green) o.green = u.green; if (u.terr) o.terr = u.terr; if (u.green && u.gt === 'intensiv') o.gt = 'intensiv';
  return Object.keys(o).length ? o : undefined;
}
export const isRoofUse = (v: unknown): v is RoofUse => !!v && typeof v === 'object' && !Array.isArray(v);

/** Qiya tom tizmasining eng katta balandligi, m: keng binolarda nishab shunga koʻra yassilanadi */
export const ROOF_RISE_MAX = 6;
export const isRoof = (v: unknown): v is Roof => ROOFS.some(r => r.id === v);
export const isMat = (v: unknown): v is Mat => MATS.some(m => m.id === v);
/** 08.12 (egasi: «bir binoda ikki material»): binoning pastki qismi — asos (podium) oʻz materiali bilan; f — asos qavatlari soni
 *  (yoʻq boʻlsa — noturar qavatlar, ular ham yoʻq boʻlsa 1). Tana — binoning asosiy materiali (mat). */
export interface MatBase { mat: Mat; f?: number }
export const isMatBase = (v: unknown): v is MatBase => !!v && typeof v === 'object' && isMat((v as MatBase).mat) && ((v as MatBase).f === undefined || (Number.isFinite((v as MatBase).f) && (v as MatBase).f! >= 1 && (v as MatBase).f! <= 6));
/** Asos qavatlari soni: asos yoʻq yoki bino 1 qavatli — 0; aks holda 1 … qavatlar − 1 */
export function baseFloors(b: { base?: MatBase; nonRes?: number; floors: number }): number {
  if (!b.base || b.floors < 2) return 0;
  return Math.max(1, Math.min(b.floors - 1, Math.round(b.base.f ?? ((b.nonRes ?? 0) > 0 ? b.nonRes! : 1))));
}
/** Hujjatdagi rang: «#rrggbb» */
export const isHexCol = (v: unknown): v is string => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);
export const hexStr = (c: number): string => '#' + c.toString(16).padStart(6, '0');
/** Bino devori rangi: oʻz rangi (col) yoki material rangi; material yoʻq — suvoq */
export function wallColor(b: { mat?: Mat; col?: string }): number {
  if (isHexCol(b.col)) return parseInt(b.col.slice(1), 16);
  return (MATS.find(m => m.id === b.mat) ?? MATS[0]).color;
}
/** Material almashganda rang saqlanadimi: boʻyaladigan materialda — ha; tabiiyda — faqat oʻsha material palitrasida boʻlsa */
export function keepCol(col: string | undefined, mat: Mat): string | undefined {
  if (!isHexCol(col)) return undefined;
  const M = MATS.find(m => m.id === mat); if (!M) return undefined;
  return M.paint === 'erkin' || M.pal.includes(parseInt(col.slice(1), 16)) ? col.toLowerCase() : undefined;
}

/** Qiya tom boʻlagi: tris — tom yuzalari, walls — fronton va baland tomondagi devor (bino devori rangida); x, y — mahalliy, z — tom asosidan */
export interface RoofPart { tris: number[]; walls: number[]; h: number }

/**
 * Qavariq dogʻ uchun qiya tom (toʻgʻri toʻrtburchak shart emas — trapetsiya, parallelogramm, qiya burchakli seksiya ham),
 * yoki null (botiq shakl — roofParts uni qismlarga boʻladi). Tom chetlari aynan dogʻ uchlarida turadi (OBB emas).
 *  ikki/toʻrt: tizma — toʻrtburchakda qisqa qarama-qarshi qirralar oʻrtalari orasida, boshqa shaklda — OBB uzun oʻqi boʻylab;
 *              har qirra tizmaga proyeksiyasi bilan bogʻlanadi; ikki nishablida tik uchburchaklar — frontonlar (devor);
 *  bir: eng uzun qirra past, qarshi tomoni baland (≤ 4 m); baland tomonlarda devor.
 */
export function pitchedRoof(r0: XY[], kind: 'ikki' | 'tort' | 'bir', pitchDeg = kind === 'bir' ? 10 : 30, rise?: number): RoofPart | null {
  let r = simplify(signedA(r0) < 0 ? r0.slice().reverse() : r0.slice()); const n = r.length; if (n < 3) return null;
  for (let i = 0; i < n; i++) { const a = r[(i - 1 + n) % n], b = r[i], c = r[(i + 1) % n]; if ((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]) < -1e-6) return null; }   // botiq
  const { U, L, S } = obb2(r); if (L < 2 || S < 2) return null;
  const t = Math.tan(pitchDeg * Math.PI / 180), tris: number[] = [], walls: number[] = [];
  const tri = (o: number[], a: [XY, number], b: [XY, number], c: [XY, number]) => {   // nol yuzali (buzilgan) uchburchak — tashlanadi (normal NaN boʻlmasin)
    const ux = b[0][0] - a[0][0], uy = b[0][1] - a[0][1], uz = b[1] - a[1], vx = c[0][0] - a[0][0], vy = c[0][1] - a[0][1], vz = c[1] - a[1];
    if (Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) < 1e-6) return;
    for (const [p, z] of [a, b, c]) o.push(p[0], p[1], z);
  };
  const E = (i: number) => Math.hypot(r[(i + 1) % n][0] - r[i][0], r[(i + 1) % n][1] - r[i][1]);
  if (kind === 'bir') {
    let k = 0; for (let i = 1; i < n; i++) if (E(i) > E(k)) k = i;
    const a = r[k], b = r[(k + 1) % n], el = E(k) || 1, nx = -(b[1] - a[1]) / el, ny = (b[0] - a[0]) / el;
    const d = r.map(p => Math.max(0, (p[0] - a[0]) * nx + (p[1] - a[1]) * ny)), dm = Math.max(...d) || 1, h = rise ?? Math.min(dm * t, 4), z = d.map(x => x / dm * h);
    for (let i = 1; i < n - 1; i++) tri(tris, [r[0], z[0]], [r[i], z[i]], [r[i + 1], z[i + 1]]);
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; if (z[i] < 0.01 && z[j] < 0.01) continue;
      if (z[j] > 0.01) tri(walls, [r[i], 0], [r[j], 0], [r[j], z[j]]); if (z[i] > 0.01) tri(walls, [r[i], 0], [r[j], z[j]], [r[i], z[i]]); }
    return { tris, walls, h };
  }
  // tizma
  let R0: XY, R1: XY, w: number;
  if (n === 4) {
    const s02 = E(0) + E(2), s13 = E(1) + E(3), e = s02 <= s13 ? 0 : 1;   // qisqa qarama-qarshi juftlik — uchlar (fronton)
    const m = (i: number): XY => [(r[i][0] + r[(i + 1) % 4][0]) / 2, (r[i][1] + r[(i + 1) % 4][1]) / 2];
    R0 = m(e + 2); R1 = m(e); w = (E(e) + E(e + 2)) / 2;
  } else {
    const V: XY = [-U[1], U[0]];
    let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
    for (const p of r) { const u = p[0] * U[0] + p[1] * U[1], v = p[0] * V[0] + p[1] * V[1]; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
    const vm = (v0 + v1) / 2, P = (u: number): XY => [U[0] * u + V[0] * vm, U[1] * u + V[1] * vm];
    // tizma chizigʻi dogʻ ichida qayerdan qayergacha (qavariq — bitta oraliq)
    let ta = Infinity, tb = -Infinity;
    for (let i = 0; i < n; i++) { const p = r[i], q = r[(i + 1) % n], vp = p[0] * V[0] + p[1] * V[1] - vm, vq = q[0] * V[0] + q[1] * V[1] - vm; if ((vp <= 0) === (vq <= 0) && Math.abs(vp) > 1e-9 && Math.abs(vq) > 1e-9) continue; const k = Math.abs(vp - vq) < 1e-9 ? 0 : vp / (vp - vq), x: XY = [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k], u = x[0] * U[0] + x[1] * U[1]; ta = Math.min(ta, u); tb = Math.max(tb, u); }
    if (!(tb > ta)) { ta = u0; tb = u1; }
    R0 = P(ta); R1 = P(tb); w = S;
  }
  // keng binoda (savdo markazi, sport zali, 20 m dan chuqur) 30° tom ~20 m gacha koʻtarilib noreal boʻlardi — tizma ≤ 6 m
  // (oddiy turar seksiyalar, chuqurligi ≤ 20 m, oʻzgarmaydi)
  const h = rise ?? Math.min(w / 2 * t, ROOF_RISE_MAX), dx = R1[0] - R0[0], dy = R1[1] - R0[1], RL = Math.hypot(dx, dy) || 1;
  if (kind === 'tort') { const sh = Math.min(w / 2, RL / 2); R0 = [R0[0] + dx / RL * sh, R0[1] + dy / RL * sh]; R1 = [R1[0] - dx / RL * sh, R1[1] - dy / RL * sh]; }
  if (n === 4) {   // toʻrtburchak (istalgan): uchlar e va e+2 — fronton yoki qiyalik, boʻylama qirralar — ikki qiyalik
    const s02 = E(0) + E(2), s13 = E(1) + E(3), e = s02 <= s13 ? 0 : 1, Q = (i: number) => r[(e + i) % 4];
    tri(kind === 'ikki' ? walls : tris, [Q(0), 0], [Q(1), 0], [R1, h]); tri(kind === 'ikki' ? walls : tris, [Q(2), 0], [Q(3), 0], [R0, h]);
    tri(tris, [Q(1), 0], [Q(2), 0], [R0, h]); tri(tris, [Q(1), 0], [R0, h], [R1, h]);
    tri(tris, [Q(3), 0], [Q(0), 0], [R1, h]); tri(tris, [Q(3), 0], [R1, h], [R0, h]);
    return { tris, walls, h };
  }
  const ex = R1[0] - R0[0], ey = R1[1] - R0[1], E2 = ex * ex + ey * ey;
  const proj = (p: XY): XY => { if (E2 < 1e-9) return R0; const k = Math.max(0, Math.min(1, ((p[0] - R0[0]) * ex + (p[1] - R0[1]) * ey) / E2)); return [R0[0] + ex * k, R0[1] + ey * k]; };
  const same = (a: XY, b: XY) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-6;
  /** tik uchburchak (fronton): uchala nuqtaning tarhdagi proyeksiyasi bir chiziqda */
  const vertical = (a: XY, b: XY, c: XY) => Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) < 1e-3 * Math.max(1, Math.hypot(b[0] - a[0], b[1] - a[1]) ** 2);
  for (let i = 0; i < n; i++) {
    const p = r[i], q = r[(i + 1) % n], Rp = proj(p), Rq = proj(q);
    const o = kind === 'ikki' && vertical(p, q, Rq) ? walls : tris;
    tri(o, [p, 0], [q, 0], [Rq, h]);
    if (!same(Rp, Rq)) tri(kind === 'ikki' && vertical(p, Rq, Rp) ? walls : tris, [p, 0], [Rq, h], [Rp, h]);
  }
  return { tris, walls, h };
}

/**
 * Murakkab dogʻ (L, T, U shakl) uchun: ichki (botiq) uchlardan qirra davomi boʻyicha kesib, toʻrtburchak qismlarga boʻlinadi
 * va har qismga alohida tom quriladi. Boʻlib boʻlmasa — null (tekis tom).
 */
export function roofParts(r: XY[], kind: 'ikki' | 'tort' | 'bir' | 'mansard', rise?: number, gable = false): RoofPart[] | null {
  if (kind === 'mansard') { const m = (gable ? mansardRoof(r, rise && rise > 0 ? rise : 3, true) : null) ?? mansardRoof(r, rise && rise > 0 ? rise : 3); return m ? [m] : roofParts(r, 'tort', rise); }
  // toʻrtburchak (qavariq) — aniq usul; boshqa shakl (L, T, U, xoch, koʻpburchak) — yaxlit skelet tom (ichki burchakda endova)
  const q = simplify(signedA(r) < 0 ? r.slice().reverse() : r.slice());
  if (kind !== 'bir' && !(q.length === 4 && isConvex(q))) { const sk = rise ? skeletonRoof([q], kind, 89, rise) : skeletonRoof([q], kind, 30, ROOF_RISE_MAX); if (sk) return [sk]; }
  const one = pitchedRoof(r, kind, undefined, rise); if (one) return [one];
  const out: RoofPart[] = [];
  const rec = (q: XY[], depth: number): boolean => {
    const pr = pitchedRoof(q, kind, undefined, rise); if (pr) { out.push(pr); return true; }
    if (depth > 3 || area(q) < 30) return false;
    const pieces = splitAtReflex(q); if (!pieces) return false;
    return pieces.every(x => rec(x, depth + 1));
  };
  return rec(r, 0) && out.length ? out : null;
}

/** Mansarda: pastki tik qiyalik (MANSARD_DEG) h balandlikkacha, ustida past toʻrt nishabli qopqoq (1 m). Siljitib boʻlmasa — null */
export function mansardRoof(r0: XY[], h: number, gable = false): RoofPart | null {
  const r = simplify(signedA(r0) < 0 ? r0.slice().reverse() : r0.slice()), n = r.length; if (n < 3) return null;
  // 11.12: gable — zamonaviy mansarda: toretslar (qisqa uchlar, < 16 m) — tik gʻisht devor, qolgan qirralar — juda tik (78°) toʻq qiyalik; tepasi tekis
  const lens = r.map((a, k) => Math.hypot(r[(k + 1) % n][0] - a[0], r[(k + 1) % n][1] - a[1])), lmax = Math.max(...lens);
  let longE = lens.map(l => !gable || l >= Math.min(16, 0.6 * lmax));
  const inset = h / Math.tan((gable ? 78 : MANSARD_DEG) * Math.PI / 180);
  let q = offsetEdges(r, r.map((_, k) => longE[k] ? inset : 0));
  if (gable && (!q || q.length !== n)) { longE = lens.map(() => true); q = offsetEdges(r, r.map(() => inset)); }   // murakkab dogʻ — hamma tomoni qiya
  if (!q || q.length !== n) return null;
  const tris: number[] = [];
  const vw: number[] = [];   // gable: qisqa uchlar — tik devor
  for (let k = 0; k < n; k++) { const a = r[k], b = r[(k + 1) % n], c = q[(k + 1) % n], d = q[k]; (longE[k] ? tris : vw).push(a[0], a[1], 0, b[0], b[1], 0, c[0], c[1], h, a[0], a[1], 0, c[0], c[1], h, d[0], d[1], h); }
  const cap = gable ? null : skeletonRoof([q], 'tort', 18, 2.0);   // zamonaviy — tepasi tekis (egasi, 11.12)   // ustki past nishab (~18°, ≤ 2 m)
  if (cap) for (let i = 0; i < cap.tris.length; i += 3) tris.push(cap.tris[i], cap.tris[i + 1], cap.tris[i + 2] + h);
  else for (const [i, j, k] of ShapeUtils.triangulateShape(q.map(p => new Vector2(p[0], p[1])), [])) tris.push(q[i][0], q[i][1], h, q[j][0], q[j][1], h, q[k][0], q[k][1], h);   // tekis tepa (botiq dogʻda ham)
  const walls: number[] = vw; if (cap && gable) for (let i = 0; i < cap.walls.length; i += 3) walls.push(cap.walls[i], cap.walls[i + 1], cap.walls[i + 2] + h);
  return { tris, walls, h: h + (cap ? cap.h : 0) };
}

/** Birinchi botiq uchdan oldingi qirra davomi boʻyicha ikkiga boʻlish */
export function splitAtReflex(r0: XY[]): XY[][] | null {
  const r = signedA(r0) < 0 ? r0.slice().reverse() : r0, n = r.length;
  for (let i = 0; i < n; i++) {
    const a = r[(i - 1 + n) % n], b = r[i], c = r[(i + 1) % n];
    if ((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]) >= -1e-6) continue; // qavariq
    // kesuvchi toʻgʻri chiziq: a→b yoʻnalishida b orqali
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L, nx = -uy, ny = ux;
    const side = (s: number) => { const out: XY[] = []; for (let k = 0; k < n; k++) { const p = r[k], q = r[(k + 1) % n], dp = ((p[0] - b[0]) * nx + (p[1] - b[1]) * ny) * s, dq = ((q[0] - b[0]) * nx + (q[1] - b[1]) * ny) * s; if (dp >= -1e-9) out.push(p); if ((dp >= -1e-9) !== (dq >= -1e-9)) { const t = dp / (dp - dq); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); } } return simplify(out); };
    const A1 = side(1), A2 = side(-1);
    // yarim tekislik kesimi botiq shaklda bir nechta boʻlak berishi mumkin — faqat oddiy holatni qabul qilamiz (maydon yigʻindisi saqlansa)
    if (A1.length >= 3 && A2.length >= 3 && Math.abs(area(A1) + area(A2) - area(r)) < 0.02 * area(r) && area(A1) > 10 && area(A2) > 10) return [A1, A2];
  }
  return null;
}
/** takroriy va bir chiziqda yotgan uchlarni olib tashlash */
function simplify(r: XY[]): XY[] {
  let q = r.slice();
  for (let changed = true, g = 0; changed && g < 50 && q.length > 3; g++) {
    changed = false;
    for (let k = 0; k < q.length; k++) {
      const a = q[(k - 1 + q.length) % q.length], b = q[k], c = q[(k + 1) % q.length];
      if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 1e-6 || Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) < 1e-6) { q.splice(k, 1); changed = true; break; }
    }
  }
  return q;
}
const isConvex = (r: XY[]) => r.every((b, i) => { const a = r[(i - 1 + r.length) % r.length], c = r[(i + 1) % r.length]; return (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]) >= -1e-6; });
const signedA = (r: XY[]) => { let s = 0; for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length]; s += p[0] * q[1] - q[0] * p[1]; } return s / 2; };

/* 07.12 (H1): quyosh panellari hisobi — core/quyosh.ts (ShNQ 2.04.15-23, 93-band; tomning boʻsh qismidan) */
