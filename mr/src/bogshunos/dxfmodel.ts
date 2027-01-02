/**
 * Bogʻshunos · DXF modeli (22.12.2026, 3-bosqich «Albom va smeta»): reja rasm emas, qatlamlarga ajratilgan haqiqiy oʻlchamdagi obyektlar roʻyxati.
 *
 * Nega ikki qismda: hisob toʻrlari worker ichida, shuning uchun roʻyxat shu yerda yigʻiladi; faylni esa sahifa yozadi (dxf.ts), DXF kutubxonasi faqat
 * tugma bosilganda yuklanadi. Geometriya albomdagi bilan bir manbadan: qoplama, zonalar, ekish va tarmoqlar qayta hisoblanmaydi, boshqacha chizilmaydi.
 *
 * Koordinata: metr, X sharq, Y shimol. Hovli Master rejadan kelgan boʻlsa boshi Master reja loyihasiniki (asos), shuning uchun ikki DXF ustma-ust tushadi.
 */
import { garageInventory, garageRings } from './garaj';
import type { MPoly, Ring, Variant, XY } from './types';
import { PROG, STP, TIER, type AlbomSrc } from './reja';
import { TIER_ORD, ZONES, type ZoneKind } from './catalog';
import { FCATS, furnById } from './library';
import { asl, belgisiz, tarj, tilBilan } from './albomtil';
import { fmt } from './varaq';
import { orta } from './albomhovli';
import { balans } from './balans';
import { kesishma, mpArea } from './masofa';
import { bbox } from './grid';
import { nets, NET } from './nets';
import { paveOf } from './pave';
import { plant } from './planting';
import { applyTreeEdits } from './edits';
import { frame } from '../core/geo';

/** n — qatlam nomi (tanlangan tilda), c — chiziq rangi, lt — uzuq chiziq */
export interface DxfQatlam { n: string; c: number; lt?: 'uzuq' }
/**
 * q — qatlam raqami. pl — chiziq (w — eni; bal — balandligi, 3D koʻrinishda hajm boʻladi); mp — toʻldirilgan yuza (rings — tashqi chet va teshiklar,
 * chetsiz — kontur alohida chiziladi); ay — aylana; yoz — yozuv (chap — chapdan boshlanadi, aks holda markazda).
 */
export type DxfShakl =
  | { q: number; t: 'pl'; pts: XY[]; yopiq?: boolean; w?: number; bal?: number }
  | { q: number; t: 'mp'; rings: Ring[]; fill: number; chetsiz?: boolean }
  | { q: number; t: 'ay'; c: XY; r: number }
  | { q: number; t: 'yoz'; p: XY; s: string; h: number; chap?: boolean };
export interface DxfModel { qatlam: DxfQatlam[]; shakl: DxfShakl[] }

/** Qatlam: nomi (oʻzbekcha, «Guruh - nom»), chiziq rangi, uzuq chiziq */
type Qat = [n: string, c: number, lt?: 'uzuq'];
const QAVAT = 3;   // qavat balandligi, m (kesimdagi bilan bir xil, T)
const SIYOH = 0x1d1d1b, KUL = 0x9a978f, YOL = 0x8c7f6e, rang = (s: string): number => parseInt(s.slice(1), 16) || 0;
/** Mavjud daraxt taqdiri → qatlam */
const TAQDIR: Record<string, Qat> = { saqlanadi: ['Mavjud daraxtlar - saqlanadi', 0x4f7a45], yol_suriladi: ['Mavjud daraxtlar - saqlanadi, yoʻl suriladi', 0x7a3fa8], kochiriladi: ['Mavjud daraxtlar - koʻchiriladi', 0xb5651d], kesiladi: ['Mavjud daraxtlar - kesiladi', 0xd62828] };

/** asos — Master reja loyihasining koordinata boshi [uzunlik, kenglik]; berilmasa boshi hududning oʻzida */
export const dxfModel = (S: AlbomSrc, hov: boolean, asos?: [number, number]): DxfModel => tilBilan(S.til ?? 'uz', () => yig(S, hov, asos));

function yig(S: AlbomSrc, hov: boolean, asos?: [number, number]): DxfModel {
  const C = S.C, X = C.mrCtx, DO = S.D[S.chosen]!, V: Variant = DO.V, B0 = S.site.boundary, F0 = frame(S.site.origin), F1 = asos ? frame(asos) : null;
  const J = (p: XY): XY => (F1 ? F1.toLocal(F0.toGeo(p)) as XY : p), oz = (s: string) => belgisiz(tarj(s));
  const qatlam: DxfQatlam[] = [], shakl: DxfShakl[] = [], no = new Map<string, number>();
  /** Qatlam birinchi obyekti bilan yaratiladi: boʻsh qatlam chiqmaydi */
  const Q = ([nom, c, lt]: Qat): number => { const n = nom.split(' - ').map(oz).join(' - '); let i = no.get(n); if (i === undefined) { i = qatlam.push({ n, c, ...(lt ? { lt } : {}) }) - 1; no.set(n, i); } return i; };
  const pl = (q: Qat, g: XY[], o: { yopiq?: boolean; w?: number; bal?: number } = {}) => { if (g.length > 1) shakl.push({ q: Q(q), t: 'pl', pts: g.map(J), ...o }); };
  const yuza = (q: Qat, m: MPoly | undefined, fill: number, chetsiz = false) => { for (const pg of m ?? []) if (pg[0]?.length > 2 && mpArea([pg]) > 0.05) shakl.push({ q: Q(q), t: 'mp', rings: pg.filter(r => r.length > 2).map(r => r.map(J)), fill, ...(chetsiz ? { chetsiz } : {}) }); };
  const ay = (q: Qat, c: XY, r: number) => { shakl.push({ q: Q(q), t: 'ay', c: J(c), r }); };
  const yoz = (q: Qat, p: XY, s: string, h: number, chap = false) => { shakl.push({ q: Q(q), t: 'yoz', p: J(p), s: oz(s), h, ...(chap ? { chap } : {}) }); };
  const YOZ: Qat = ['Yozuvlar', SIYOH], KOCHA: Qat = ['Koʻchalar', KUL], SUV: Qat = ['Suv', 0x5b93ad], CHIZIQ: Qat = ['Maydoncha chiziqlari', 0x6b6862];

  /* atrof va yer yuzasi */
  for (const s of X?.streets ?? []) yuza(KOCHA, s.mp, rang(STP[s.part] ?? '#e3e0da'));
  if (!X) for (const r of C.roads) pl(KOCHA, r.g);
  for (const l of C.lakes) yuza(SUV, l, 0xcfe3f0);
  if (!X) for (const c of C.canals) pl(SUV, c);
  yuza(['Maysa', 0x7fa874], hov ? balans(C, DO, true).qoldiq : S.data.osm.filter(f => f.kind === 'pg' && f.k === 'landuse' && f.v === 'grass').flatMap(f => kesishma(f.g as MPoly, [[B0]])), 0xe4efd6);
  /* zonalar: ekiladigan joylar va maydonchalar alohida guruhda, nomi va yuzasi bilan */
  const nomlar: [XY, string, number][] = [];
  for (const [k, c, n0] of PROG) {
    if (k === 'yongin' || k === 'tadbir') continue; const ekin = !!ZONES[k as ZoneKind]?.hab, n = !hov ? n0 : k === 'sport_mavjud' ? 'Sport maydoni (Master reja)' : ZONES[k as ZoneKind]?.n ?? n0;
    yuza([`${ekin ? 'Ekish' : 'Maydonchalar'} - ${n}`, ekin ? 0x5f8f55 : YOL], V.prog[k], rang(c));
    for (const pg of V.prog[k] ?? []) { const m2 = mpArea([pg]); if (m2 < 8) continue; const o = orta(pg), h = Math.max(0.35, Math.min(0.9, 3.4 * o.r / oz(n).length)); nomlar.push([[o.c[0], o.c[1] + h * 0.8], n, h], [[o.c[0], o.c[1] - h * 0.8], `${fmt(m2)} m²`, h]); }
  }
  /* yongʻin yoʻli va yoʻlaklar: hovlida yaxlit qoplama, bogʻda har tur oʻz qatlamida; oʻqlar alohida, chunki joyida belgilash oʻqdan boshlanadi */
  yuza([ZONES.yongin.n, 0xc0503a, 'uzuq'], V.prog.yongin, rang(ZONES.yongin.c));
  if (V.pave?.length) yuza(['Yoʻlaklar', YOL], V.pave, 0xe0d1b2);
  else for (const t of TIER_ORD) { const P = V.paths.filter(p => p.tier === t).map(p => ({ g: p.g, tier: p.tier, w: p.w })); if (P.length) yuza([`Yoʻlaklar - ${TIER[t][1]}`, YOL], paveOf(P, {}, 0), rang(TIER[t][0])); }
  for (const p of V.paths) pl(['Yoʻlak oʻqlari', 0xb0483a, 'uzuq'], p.g);
  for (const b of V.bridges) pl(['Koʻpriklar', 0x6b5a48], b.g, { w: b.w });
  /* uylar: oq toʻldirma, konturi qavatlar balandligida koʻtariladi */
  for (const b of X?.blds ?? []) for (const pg of b.mp) {
    const q: Qat = ['Uylar', 0x4a4844]; yuza(q, [pg], 0xffffff, true); pl(q, pg[0], { yopiq: true, ...(b.fl ? { bal: b.fl * QAVAT } : {}) });
    if (b.fl) { const o = orta(pg); yoz(q, o.c, `${b.fl} qavat`, Math.max(0.8, Math.min(1.6, o.r * 0.3))); }
  }
  for (const m of C.blds) yuza(['Binolar', 0x4a4844], m, 0xf0eee9);
  if (!X) { const ich = new Set(C.blds.flat().map(pg => String(pg[0][0]))); for (const u of C.uylar) if (!ich.has(String(u.r[0]))) pl(['Atrofdagi binolar', KUL], u.r, { yopiq: true }); }
  /* maydoncha jihozlari va mebel */
  for (const k of X?.kit ?? []) { for (const pg of k.pg ?? []) pl(['Maydoncha jihozlari', 0x7a5b3a], pg[0], { yopiq: true }); if (k.ln) pl(CHIZIQ, k.ln); }
  for (const l of V.marks ?? []) pl(CHIZIQ, l);
  for (const s of V.safe ?? []) ay(['Xavfsizlik zonalari', 0xe2763c, 'uzuq'], s.p, s.r);
  for (const u of V.furn ?? []) {
    const f = furnById(u.id); if (!f) continue; const q: Qat = [`Jihozlar - ${FCATS[f.cat].n}`, rang(FCATS[f.cat].c)], c = Math.cos(u.a), s = Math.sin(u.a), w = f.w / 2, d = f.d / 2;
    if (f.shape === 'circle') ay(q, u.p, w); else pl(q, ([[-w, -d], [w, -d], [w, d], [-w, d]] as XY[]).map(([x, y]): XY => [u.p[0] + x * c - y * s, u.p[1] + x * s + y * c]), { yopiq: true });
  }
  for (const f of V.fixed ?? []) { const q: Qat = ['Saqlanadigan obyektlar', SIYOH]; ay(q, f.p, f.r); yoz(q, f.p, asl(f.name), 0.8); }
  /* ekish: mavjud daraxtlar taqdiri boʻyicha, yangi daraxt yetuk toji va tanasi bilan */
  const PL = applyTreeEdits(C, plant(C, S.A, DO, S.cls), S.edits ?? [], DO), TANA = 0.12;
  if (C.garageTrees?.length) for (const ring of garageRings(S.data)) pl(['Yer osti avtoturargohi', 0x245fa6, 'uzuq'], ring, { yopiq: true });
  for (const { tree: t, action } of garageInventory(C).rows) {
    const q: Qat = action === 'protect' ? ['Mavjud daraxtlar - Saqlanishi shart obyektlar', 0xa22078]
      : action === 'review' ? ['Mavjud daraxtlar - Tekshirilsin', 0x485c72] : TAQDIR[action];
    ay(q, t.p, Math.max(1.5, t.c / 2)); ay(q, t.p, TANA);
  }
  C.trees.forEach((t, i) => { const q = TAQDIR[PL.decisions[i]] ?? TAQDIR.saqlanadi; ay(q, t.p, Math.max(1.5, t.c / 2)); ay(q, t.p, TANA); });
  for (const t of PL.trees) { const q: Qat = ['Daraxtlar', 0x3f7a3a]; ay(q, t.p, t.crown / 2); ay(q, t.p, TANA); yoz(['Daraxtlar - yozuv', 0x2f5a2c], [t.p[0], t.p[1] - 0.55], asl(t.sp.lat), 0.35); }
  for (const s of PL.shrubs) { ay(['Butalar', 0x6f9a4a], s.p, hov ? 1.6 : 3); yoz(['Butalar - yozuv', 0x55752f], s.p, asl(`${s.sp.lat} × ${s.n}`), 0.3); }
  /* muhandislik tarmoqlari */
  const N = nets(C, S.A, DO, PL, S.data, S.site.kind, hov), nuqta = new Map<string, number>();   // bir nuqtadan chiqqan tarmoqlar yozuvi ustma-ust tushmaydi
  for (const r of N.routes) {
    const T = NET[r.kind], q: Qat = [`Tarmoqlar - ${T.n}`, rang(T.c), T.dash ? 'uzuq' : undefined]; for (const l of r.lines) pl(q, l);
    ay(q, r.src, 0.5); const k = `${Math.round(r.src[0] / 3)} ${Math.round(r.src[1] / 3)}`, i = nuqta.get(k) ?? 0; nuqta.set(k, i + 1); yoz(['Tarmoqlar - yozuv', 0x4a4844], [r.src[0], r.src[1] + 0.9 + i * 0.75], `Ulanish nuqtasi: ${T.n}`, 0.45);
  }
  for (const l of N.lamps) ay(['Yoritkichlar', 0xc08a00], l.p, l.kind === 'ustun' ? 0.25 : 0.15);
  /* kirishlar, zona nomlari va chegara eng ustida */
  for (const g of V.gates) { const q: Qat = ['Kirishlar', SIYOH]; ay(q, g.p, g.main ? 0.9 : 0.6); if (g.main) yoz(q, [g.p[0], g.p[1] + 1.5], 'Asosiy kirish', 0.6); }
  for (const [p, s, h] of nomlar) yoz(YOZ, p, s, h);
  pl(['Loyiha chegarasi', 0xe0261c], B0, { yopiq: true, w: 0.2 });
  /* sarlavha: chizma ostida */
  // sarlavha atrofdagi uylar va koʻchalardan ham pastda: hudud chetiga yaqin qoʻyilsa qoʻshni uy yozuvi ustiga tushadi
  const past = Math.min(...shakl.flatMap(x => (x.t === 'pl' ? x.pts : x.t === 'mp' ? x.rings.flat() : x.t === 'ay' ? [[x.c[0], x.c[1] - x.r] as XY] : [x.p])).map(p => p[1]));
  const b = bbox(B0), O = asos ?? S.site.origin, h = Math.max(0.7, Math.min(1.6, (b[2] - b[0]) / 70));
  [`${asl(S.site.name)}, ${V.name}`, `Birlik: metr. Koordinata boshi: ${asl(`WGS84 ${O[1].toFixed(6)}, ${O[0].toFixed(6)}`)}. X sharqqa, Y shimolga`, ...(asos ? ['Koordinatalar Master reja DXF fayli bilan bir xil: ikki fayl ustma-ust tushadi'] : []),
    'Konsepsiya bosqichi: oʻlchamlar ishchi chizmada aniqlanadi, tarmoqlar trassasi dastlabki', `Archemistry Lab, Bogʻshunos${S.date ? `, ${asl(S.date)}` : ''}`]
    .forEach((s, i) => { const x = J([b[0], 0])[0], y = past - 3 - i * h * 1.8; shakl.push({ q: Q(YOZ), t: 'yoz', p: [x, y], s: oz(s), h: i ? h * 0.7 : h, chap: true }); });
  return { qatlam, shakl };
}
