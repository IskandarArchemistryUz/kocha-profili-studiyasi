/**
 * Bogʻshunos · reja qatlamlari (22.12.2026): atrof, zonalar, yoʻllar, jihozlar, daraxtlar. Bogʻ va hovli albomlari bitta chizmadan foydalanadi.
 */
import type { BgData, BgSite, MPoly, Ring, Variant, XY } from './types';
import type { Ctx, Analysis } from './analyze';
import type { DesignOut } from './design';
import type { plant } from './planting';
import type { Price } from './cost';
import type { Edit } from './edits';
import type { AksoReq } from './akso';
import type { VPart } from './vertikal';
import type { AlbomTil } from './albomtil';
import { Grid, bbox, fillPoly, threshold, contour, distLine } from './grid';
import { PHEN } from './assort';
import { PLAN, csym, symOf, type PlanKey } from './symbols';
import { furnById, FCATS } from './library';
import { TIERS, TIER_ORD, ZONES } from './catalog';
import { K, RED, T, expand, f2, fillD, mp, strokeD, yangiId, type LegIt, type Pj } from './varaq';

export interface AlbomSrc {
  site: BgSite; data: BgData; C: Ctx; A: Analysis; cls: Uint8Array;
  D: Partial<Record<'A' | 'B' | 'C', DesignOut>>; chosen: 'A' | 'B' | 'C';
  author?: string; date?: string;
  /** varaqlar tili; berilmasa — oʻzbekcha */
  til?: AlbomTil;
  /** narx kitobi (foydalanuvchi tahriri); berilmasa — boshlangʻich */
  prices?: Price[];
  /** qoʻlda tahrirlar (daraxt qoʻyish / olib tashlash ekishga qoʻllanadi) */
  edits?: Edit[];
  /** topshiriq (maqsad, byudjet, foydalanuvchilar, saqlanadigan obyektlar) */
  brief?: { goal: string; budget: number | null; users: string[]; keep: string };
  /** saqlangan aksonometriyalar (hudud toʻrtburchagi, koʻrinish) */
  akso?: AksoReq[];
  /** vertikal rejalash: loyiha relyefi (Ctx nusxasi) va yer balansi */
  CG?: { C: Ctx; cut: number; fill: number; parts: VPart[] };
}
export interface AlbomSheet { id: string; title: string; svg: string; w: number; h: number }

/** Master reja hovlisi (16.12): uchastka MR dan, aholi va 4-jadval */
export const isHov = (s: BgSite) => /^MR hovli:/.test((s as { src?: string }).src ?? '');
/* ---------- xarita qatlamlari ---------- */
/** Master reja koʻcha qismlari ranglari (albom: yumshoq, chizma fonida) */
export const STP: Record<string, string> = { qatnov: '#dedbd5', parkovka: '#e3e0da', avtobus: '#e2d6d2', tramvay: '#dcd7cd', velo: '#ead9cc', trotuar: '#f0ede7', yashil: '#d3e3c3', ajratuvchi: '#d3e3c3' };
/** Master reja maydoncha jihozlari (core/playkit KitCol) */
const KITC: Record<string, string> = { qum: '#efe0b4', jihoz: '#e2763c', yogoch: '#b07e52', oq: '#ffffff', gul: '#e79ab9', ekin: '#8ab467' };
/** Master reja seksiyalari (uchastka tashqarisida): oq, soyali, qavat soni yozuvi */
export function mrBlds(C: AlbomSrc['C'], P: Pj): string {
  let g = '';
  for (const b of C.mrCtx?.blds ?? []) {
    const r = b.mp[0]?.[0]; if (!r?.length) continue;
    g += fillD(mp(P, b.mp), '#000', ` fill-opacity=".12" transform="translate(.5 .5)"`) + fillD(mp(P, b.mp), '#ffffff', ` stroke="${K.ink}" stroke-width=".2"`);
    if (b.fl) { const c = r.reduce((t, q) => [t[0] + q[0] / r.length, t[1] + q[1] / r.length], [0, 0]) as XY; const [x, y] = P.p(c); g += T(x, y + 0.8, `${b.fl} q`, { s: 2.2, a: 'middle', c: K.mut }); }
  }
  return g;
}
export function base(S: AlbomSrc, P: Pj, o: { grass?: boolean; trees?: 'full' | 'faint' | false; paths?: boolean } = {}): string {
  const C = S.C; let g = '';
  if (o.grass !== false) { let gr = ''; for (const f of S.data.osm) if (f.kind === 'pg' && f.k === 'landuse' && f.v === 'grass') gr += fillD(mp(P, f.g as MPoly), K.green, ' fill-opacity=".6"'); const id = `bgs${yangiId()}`; g += `<clipPath id="${id}"><path d="${P.d([S.site.boundary])}"/></clipPath><g clip-path="url(#${id})">${gr}</g>`; }
  // 16.12 (egasi: «atrof boʻm-boʻsh — toʻldirish kerak»): koʻcha atrofi yeri, butun blok va uning landshafti (old hovlilar) — kontekst
  if (C.mrCtx) { const b = expand(bbox(S.site.boundary), 600); g += fillD(P.d([[[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]]]]), '#efede8'); }
  if (C.mrCtx?.block) g += fillD(mp(P, C.mrCtx.block), '#f5f3ee', ` stroke="${K.line}" stroke-width=".12"`);
  for (const k of ['paving', 'green', 'paths']) for (const l of C.mrCtx?.land ?? []) if (l.part === k) g += fillD(mp(P, l.mp), k === 'green' ? '#d6e4c6' : k === 'paths' ? '#f1ebdf' : '#e7e2d8');
  for (const st of C.mrCtx?.streets ?? []) g += fillD(mp(P, st.mp), STP[st.part] ?? '#e3e0da');
  for (const l of C.lakes) g += fillD(mp(P, l), K.water, ` stroke="${K.waterL}" stroke-width=".15"`);
  // Master reja loyihasida OSM ariqlari (qurilishdan oldingi holat) chizilmaydi — loyiha ularni almashtiradi
  if (!C.mrCtx) for (const c of C.canals) g += strokeD(P.ln(c), K.waterL, Math.max(0.5, 5 * P.k));
  for (const b of C.blds) g += fillD(mp(P, b), K.block, ` stroke="${K.mut}" stroke-width=".12"`);
  g += mrBlds(C, P);
  if (o.paths) for (const p of C.paths) g += strokeD(P.ln(p.g), '#fff', Math.max(0.35, 2.5 * P.k)) + strokeD(P.ln(p.g), K.mut, 0.1);
  if (o.trees) for (const t of C.trees) { const [x, y] = P.p(t.p); g += `<circle cx="${f2(x)}" cy="${f2(y)}" r="${f2(Math.max(0.3, Math.max(1.5, t.c / 2) * P.k))}" fill="${K.green2}" fill-opacity="${o.trees === 'faint' ? '.25' : '.55'}"/>`; }
  return g;
}
export const border = (S: AlbomSrc, P: Pj, w = 0.6) => strokeD(P.d([S.site.boundary]), RED, w);
export const maskD = (P: Pj, G: Grid, m: Uint8Array) => P.d(contour(G, m, 2));
/** Chegaradan aniq (evklid) masofa chiziqlari */
export function offsets(S: AlbomSrc, Rs: number[]): Ring[][] {
  const B = S.site.boundary, ring = [...B, B[0]], G = Grid.around(bbox(B), 10, Math.max(...Rs) + 40), m = G.u8(); fillPoly(G, m, [B]);
  const d = new Float32Array(G.n); for (let k = 0; k < G.n; k++) d[k] = m[k] ? 0 : distLine([G.cx(k % G.nx), G.cy((k / G.nx) | 0)], ring);
  return Rs.map(v => contour(G, threshold(d, v), 3));
}
export const siteBB = (S: AlbomSrc, m = 15) => expand(bbox(S.site.boundary), m);

/** Varaq ichidagi kichik xarita: sarlavha + chizma (ramkasiz) */
export function panel(x: number, y: number, w: number, h: number, title: string, sub: string, draw: (r: { x: number; y: number; w: number; h: number }) => string): string {
  const r = { x, y: y + 9, w, h: h - 9 };
  return T(x, y + 3.6, title, { s: 3.2, w: 700 }) + T(x, y + 7.4, sub, { s: 2.3, c: K.mut }) + draw(r);
}

/* ---------- shartli belgilar (DWG kutubxonasidan) ---------- */
/** Plan belgisi: markaz (x, y), radius r (mm); chiziq qalinligi mm da saqlanadi */
export const sym = (k: PlanKey, x: number, y: number, r: number, stroke: string, fill: string) => `<circle cx="${f2(x)}" cy="${f2(y)}" r="${f2(r)}" fill="${fill}" fill-opacity="${fill === 'none' ? 0 : 0.85}" stroke="none"/><g transform="translate(${f2(x)} ${f2(y)}) scale(${(Math.round(r * 1000) / 1000).toString()})"><path d="${PLAN[k].d}" fill="none" stroke="${stroke}" stroke-width="${f2(0.12 / Math.max(0.2, r)) || 0.3}"/></g>`;
/* ---------- muqova renderi: illyustrativ reja (soyalar, gradientlar; filtrsiz — PDF bilan mos) ---------- */
/** h — hovli: asos rangi, zona ranglari va daraxt ostidagi qatlam (maydoncha chiziqlari, jihozlar) */
export function render(S: AlbomSrc, V: Variant, P: Pj, PLT: ReturnType<typeof plant>, bord = true, h?: { asos: string; rang: (k: string) => string; ost: string }): string {
  const C = S.C, id = `bgr${yangiId()}`, sh = 0.35 + 0.5 * P.k;   // soya siljishi (quyosh janubi-gʻarbdan, T)
  let g = `<defs><radialGradient id="${id}t" cx=".38" cy=".35" r=".7"><stop offset="0" stop-color="#9cc47e"/><stop offset=".7" stop-color="#5f9450"/><stop offset="1" stop-color="#3f6f3a"/></radialGradient>`
    + `<radialGradient id="${id}n" cx=".38" cy=".35" r=".7"><stop offset="0" stop-color="#c9e2a6"/><stop offset="1" stop-color="#7fae63"/></radialGradient>`
    + `<linearGradient id="${id}w" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#bfe0ea"/><stop offset="1" stop-color="#6fa5ba"/></linearGradient>`
    + `<clipPath id="${id}c"><path d="${P.d([S.site.boundary])}"/></clipPath></defs>`;
  g += fillD(P.d([S.site.boundary]), h?.asos ?? '#e9efd9');
  let inner = '';
  if (!h) for (const f of S.data.osm) if (f.kind === 'pg' && f.k === 'landuse' && f.v === 'grass') inner += fillD(mp(P, f.g as MPoly), '#cfe2b2');
  if (V.prog.otloq) inner += fillD(mp(P, V.prog.otloq), h?.rang('otloq') ?? '#e4e7b4');
  { const RC: Record<string, string> = { botqoq: '#9cc7b1', yomgir_bogi: '#8fc0a6', bolalar: '#f1cf9b', sport_mavjud: '#cbbfdf', sport_yangi: '#b9a7d9', amfiteatr: '#e8c39c', terrasa: '#dbb48c' };   // 16.12: qolgan zonalar ham (gulzor, kattalar, xoʻjalik, yongʻin yoʻlagi…) — albom rangida
    for (const [k, c] of PROG) if (k !== 'otloq' && V.prog[k]) inner += fillD(mp(P, V.prog[k]), h?.rang(k) ?? RC[k] ?? c); }
  g += `<g clip-path="url(#${id}c)">${inner}</g>`;
  for (const l of C.lakes) g += fillD(mp(P, l), `url(#${id}w)`) + strokeD(mp(P, l), '#f6fbfc', 0.5, ' stroke-opacity=".8"');
  if (!S.C.mrCtx) for (const c of C.canals) g += strokeD(P.ln(c), '#7fb0c2', Math.max(0.6, 5 * P.k));   // hovlida OSM ariqlari chizilmaydi (base() kabi)
  for (const b of C.blds) g += fillD(mp(P, b), '#000', ` fill-opacity=".18" transform="translate(${f2(sh * 1.5)} ${f2(sh * 1.5)})"`) + fillD(mp(P, b), '#f4f1ec', ' stroke="#9b958d" stroke-width=".12"');
  if (!V.pave?.length) for (const p of V.paths) if (p.style !== 'kesishma') g += strokeD(P.ln(p.g), '#f7efe0', Math.max(0.25, p.w * P.k + 0.15));
  g += fireTop(V, P, false);
  for (const b of V.bridges) g += strokeD(P.ln(b.g), '#6b5a48', b.w * P.k + 0.35) + strokeD(P.ln(b.g), '#d8c1a0', b.w * P.k);
  g += h?.ost ?? ''; const trees: { p: XY; r: number; n: boolean; k?: PlanKey; fc?: string }[] = [];
  C.trees.forEach((t, i) => { const d = PLT.decisions[i]; if (d === 'saqlanadi' || d === 'yol_suriladi') trees.push({ p: t.p, r: Math.max(1.5, t.c / 2), n: false }); });
  for (const t of PLT.trees) trees.push({ p: t.p, r: t.crown / 2, n: true, k: symOf(t.sp), fc: PHEN[t.sp.lat]?.fc });
  trees.sort((a, b) => b.p[1] - a.p[1]);
  let shd = '', can = '';
  for (const t of trees) { const [x, y] = P.p(t.p), r = Math.max(0.35, t.r * P.k); shd += `<circle cx="${f2(x + sh)}" cy="${f2(y + sh)}" r="${f2(r)}"/>`; can += t.k ? csym(t.k, x, y, r, { fc: t.fc }) : `<circle cx="${f2(x)}" cy="${f2(y)}" r="${f2(r)}" fill="url(#${id}t)" stroke="#335a30" stroke-width=".06"/>`; }
  g += `<g fill="#1f3a1c" fill-opacity=".22">${shd}</g>${can}`;
  return bord ? g + border(S, P, 0.5) : g;
}
/* ---------- variant chizish ---------- */
export const PROG: [string, string, string][] = [['otloq', '#e3ecc4', 'Oʻtloq (kam oʻriladigan)'], ['botqoq', '#b9d9cf', 'Botqoq qirgʻoq'], ['yomgir_bogi', '#a9cdb9', 'Yomgʻir bogʻi'], ['bolalar', '#f4c98f', 'Bolalar maydoni'], ['sport_mavjud', '#c9b8e0', 'Sport (mavjud)'], ['sport_yangi', '#a891cf', 'Sport (yangi)'], ['amfiteatr', '#e7b98e', 'Amfiteatr'], ['terrasa', '#d9a77a', 'Terrasa'], ['qushxona', '#8e7a5a', 'Qushlarni kuzatish joyi'], ...(Object.entries(ZONES) as [string, { c: string; n: string }][]).filter(([k]) => !['otloq', 'botqoq', 'yomgir_bogi', 'bolalar', 'sport_yangi'].includes(k)).map(([k, d]) => [k, d.c, d.n] as [string, string, string])];
export const TIER: Record<string, [string, string]> = Object.fromEntries(Object.entries(TIERS).map(([k, d]) => [k, [d.c, d.n]]));
export const ORD: string[] = TIER_ORD;
/** 16.12: yongʻin yoʻlagi yoʻlaklar ustida (uchlari uning cheti boʻylab toza kesiladi) + kesib oʻtish plitasi + qizil punktir chet */
export function fireTop(V: Variant, P: Pj, edge = true): string {
  const L = V.prog.yongin?.length ? V.prog.yongin : null;
  let g = L ? fillD(mp(P, L), ZONES.yongin.c) : '';
  if (V.pave?.length) g += fillD(mp(P, V.pave), '#e0d1b2', ` stroke="#a8977a" stroke-width="${edge ? '.12' : '.08'}"`);   // yaxlit qoplama: yoʻlaklar + tutashma yoylari + oʻtish plitalari
  else for (const p of V.paths) if (p.style === 'kesishma') g += strokeD(P.ln(p.g), '#8c7f6e', Math.max(0.3, p.w * P.k + 0.3), ' stroke-linecap="butt"') + strokeD(P.ln(p.g), TIER[p.tier]?.[0] ?? '#e2d4ba', Math.max(0.15, p.w * P.k), ' stroke-linecap="butt"');
  return L ? g + fillD(mp(P, L), 'none', ` stroke="#c0503a" stroke-width="${edge ? '.3' : '.2'}" stroke-dasharray="1.4 .8"`) : g;
}
export function plan(S: AlbomSrc, V: Variant, P: Pj, o: { trees?: 'full' | 'faint'; gates?: boolean; items?: boolean } = {}): string {
  let g = base(S, P, { trees: o.trees ?? 'faint' });
  for (const [k, c] of PROG) if (V.prog[k]) g += fillD(mp(P, V.prog[k]), c, ` stroke="${K.mut}" stroke-width=".08"`);
  for (const k of S.C.mrCtx?.kit ?? []) { const c = KITC[k.c] ?? '#8c7f6e'; if (k.pg) g += fillD(mp(P, k.pg), c, ` stroke="${K.ink}" stroke-width=".06"`); else if (k.ln) g += strokeD(P.ln(k.ln), k.c === 'chiziq' || k.c === 'oq' ? '#ffffff' : '#5b4a3a', 0.12); }
  for (const t of ORD) for (const p of V.paths.filter(q => q.tier === t && q.style !== 'kesishma' && !V.pave?.length)) g += strokeD(P.ln(p.g), '#8c7f6e', Math.max(0.3, p.w * P.k + 0.3));
  for (const t of ORD) for (const p of V.paths.filter(q => q.tier === t && q.style !== 'kesishma' && !V.pave?.length)) g += strokeD(P.ln(p.g), TIER[t][0], Math.max(0.15, p.w * P.k), t === 'zina' ? ' stroke-dasharray=".25 .18"' : p.style === 'punktir' ? ` stroke-dasharray="${f2(Math.max(0.5, p.w * P.k * 1.6))} ${f2(Math.max(0.35, p.w * P.k))}" stroke-linecap="butt"` : '');
  g += fireTop(V, P);
  for (const b of V.bridges) g += strokeD(P.ln(b.g), K.ink, b.w * P.k + 0.3) + strokeD(P.ln(b.g), '#fff', b.w * P.k);
  for (const l of V.marks ?? []) g += strokeD(P.ln(l), '#ffffff', 0.12);
  for (const q of V.safe ?? []) { const [x, y] = P.p(q.p); g += `<circle cx="${f2(x)}" cy="${f2(y)}" r="${f2(q.r * P.k)}" fill="none" stroke="#e2763c" stroke-width=".1" stroke-dasharray=".5 .3"/>`; }
  for (const fu of V.furn ?? []) { const f = furnById(fu.id); if (!f) continue; const [x, y] = P.p(fu.p), w = Math.max(0.5, f.w * P.k), d = Math.max(0.35, f.d * P.k), c = FCATS[f.cat].c;
    g += f.shape === 'circle' ? `<circle cx="${f2(x)}" cy="${f2(y)}" r="${f2(Math.max(0.35, f.w / 2 * P.k))}" fill="${c}" stroke="${K.ink}" stroke-width=".08"/>` : `<rect x="${f2(-w / 2)}" y="${f2(-d / 2)}" width="${f2(w)}" height="${f2(d)}" rx=".08" fill="${c}" stroke="${K.ink}" stroke-width=".08" transform="translate(${f2(x)} ${f2(y)}) rotate(${f2(-fu.a * 180 / Math.PI)})"/>`; }
  for (const fx of V.fixed ?? []) if (fx.t === 'haykal' || fx.t === 'tarixiy') { const [x, y] = P.p(fx.p); g += `<path d="M${f2(x)} ${f2(y - 1.5)}L${f2(x + 1.2)} ${f2(y)}L${f2(x)} ${f2(y + 1.5)}L${f2(x - 1.2)} ${f2(y)}Z" fill="${K.ink}" stroke="#fff" stroke-width=".25"/>` + T(x + 1.8, y + 0.7, fx.name, { s: 2, w: 700 }); }
  if (o.gates !== false) for (const gt of V.gates) { const [x, y] = P.p(gt.p); g += `<circle cx="${f2(x)}" cy="${f2(y)}" r="${gt.main ? 1.5 : 1}" fill="#fff" stroke="${K.ink}" stroke-width=".3"/>`; }
  if (o.items) V.items.forEach((it, i) => { const [x, y] = P.p(it.p); g += `<circle cx="${f2(x)}" cy="${f2(y)}" r="2" fill="${K.ink}"/>` + T(x, y + 0.95, i + 1, { s: 2.5, c: '#fff', a: 'middle', w: 700 }); });
  return g + border(S, P);
}
export const planLeg = (V: Variant, suv = true): LegIt[] => [...ORD.filter(t => V.paths.some(p => p.tier === t)).map(t => ({ t: 'fill' as const, c: TIER[t][0], s: '#8c7f6e', l: TIER[t][1] })), ...PROG.filter(([k]) => V.prog[k]?.length).map(([, c, l]) => ({ t: 'fill' as const, c, l })), ...(suv ? [{ t: 'fill' as const, c: K.water, l: 'Koʻl, kanal' }] : []), ...(V.gates.length ? [{ t: 'dot' as const, c: '#fff', s: K.ink, l: 'Darvoza' }] : []), ...[...new Set((V.furn ?? []).map(f => furnById(f.id)?.cat).filter(Boolean))].map(k => ({ t: 'fill' as const, c: FCATS[k!].c, s: K.ink, l: FCATS[k!].n })), { t: 'line', c: RED, l: 'Loyiha chegarasi' }];
