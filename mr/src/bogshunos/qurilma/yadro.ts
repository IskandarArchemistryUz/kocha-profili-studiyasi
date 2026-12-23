/**
 * Telefon va planshet ekranlari bilan Bogʻshunos hisobi orasidagi qatlam (23.12.2026). Hamma raqam worker hisobidan (variant, ekish rejasi, tarmoqlar);
 * bu yerda faqat chizmaga oʻgiriladi. Tahrir avval chizmada koʻrinadi, keyin umumiy tahrirlar roʻyxatiga yoziladi va hisob yangilanadi.
 */
import { frame } from '../../core/geo';
import { tr, tf } from '../../i18n';
import { UA_PLANT } from '../../core/uanum';
import { ASSORT, PHEN, crownOf } from '../assort';
import { ELEM, blockRing } from '../dastur';
import type { Analysis } from '../analyze';
import type { Edit } from '../edits';
import { furnById } from '../library';
import { NET, NKS, lampTree, netLim, type NK } from '../nets';
import type { MrCand, MrCtx } from '../frommr';
import type { VarId } from '../hudud';
import type { BgData, BgSite, MPoly, Variant, XY } from '../types';
import type { ModOut, WOut } from '../worker';
import { MIXES, MIX_OF, mixLook } from '../tarkib';
import { turNomi } from '../turlar';
import { fmt } from './chizma';
import { devorgacha, hx, ichida, joyQoy, masofa, polida, sep, turYasa, ulush, yolgacha, yopiq, type Dar, type Mdl, type Tekis } from './model';

export type Ekish = Extract<WOut, { t: 'planted' }>['P'];
export interface Varaq { id: string; title: string; svg: string; w: number; h: number }
export interface Topshiriq { goal: string; budget: number | null; users: string[]; keep: string }
export interface BgHost {
  root: HTMLElement; site(): (BgSite & { src?: string }) | null; data(): BgData | null; mrX(): MrCtx | null; V(): Record<string, Variant> | null; tanlangan(): VarId; ekish(): Ekish | null; mod(): ModOut | null;
  geo(): { trees?: unknown; plant?: unknown; tarmoq?: unknown }; band(): string; xato(): string; tayyor(): boolean; hovlilar(): { c: MrCand; nom: string; shu: boolean }[]; hovli(c: MrCand): void; qayta(): void; variant(k: VarId): void;
  tahrir(E: Edit[]): void; tahrirlar(): Edit[]; qayt(n: number): void; /** roʻyxat butunlay almashadi (oʻchirish, enini oʻzgartirish, qaytarish) */ tahrirQoy(E: Edit[]): void; ekilgan(): Record<string, 1>; ekYoz(E: Record<string, 1>): void; boshqaEkish(k: VarId): Promise<unknown>; varaqlar(): Promise<Varaq[]>; pdf(): Promise<void>;
  topshiriq(): Topshiriq; topshiriqYoz(q: Partial<Topshiriq>): void; tahlil(): Analysis | null; narxYoz(k: string, p: number | null): void; norma(): { yashil: number };
  loyiha(): { id: string; origin: [number, number] } | null; chiqish(): void; toliqKor(): void;
}
export interface Kam { id: string; n: string; o: string; m: string; b: string; og: boolean; tur?: number; net?: NK | 'chiroq'; d?: Dar[]; zona?: string }
type Feat = { properties: Record<string, unknown>; geometry: { type: string; coordinates: unknown } };
const FT = (x: unknown): Feat[] => (x as { features?: Feat[] } | undefined)?.features ?? [];
const tek = (r: XY[]): Tekis => r.flatMap(p => [p[0], p[1]]);
/** Master reja hovli jihozlari ranglari (kompyuterdagi xarita bilan bir xil) */
const YC: Record<string, string> = { qum: '#efe0b4', jihoz: '#e2763c', yogoch: '#b07e52', oq: '#ffffff', chiziq: '#ffffff', gul: '#e79ab9', ekin: '#8ab467' };
const QAVAT = 3;

/** variantdan chizma modeli; ekish yoki tarmoq hali hisoblanmagan boʻlsa, ularsiz */
export function modelYasa(H: BgHost, v: Variant, plant: unknown, tarmoq: unknown): Mdl {
  const site = H.site()!, F = frame(site.origin), L = (p: unknown): XY => F.toLocal(p as [number, number]) as XY, X = H.mrX(), hovli = /^MR hovli:/.test(site.src ?? ''), ua = !!site.ua; joyQoy(site.origin[1], site.origin[0], ua);
  const xs = site.boundary.map(p => p[0]), ys = site.boundary.map(p => p[1]), bb: Mdl['bb'] = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], B: Mdl['B'] = [];
  const uy = (r: XY[], f: number, bal: number): void => { if (r.length < 3) return; B.push({ i: B.length, r: tek(r), f, h: bal, cx: r.reduce((s, p) => s + p[0], 0) / r.length, cy: r.reduce((s, p) => s + p[1], 0) / r.length }); };
  if (X) for (const b of X.blds) { if (b.inBlock || !hovli) uy(b.ring.map(L), b.floors, b.h); }
  else for (const f of H.data()?.osm ?? []) { if (f.k !== 'building' || f.kind !== 'pg') continue; const q = Number(f.tags?.['building:levels']) || 0; for (const p of f.g as MPoly) { const r = p[0], x = r[0][0], y = r[0][1]; if (x > bb[0] - 45 && x < bb[2] + 45 && y > bb[1] - 45 && y < bb[3] + 45) uy(r, q, (q || 1) * QAVAT); } }
  const tur = ASSORT.map((s, i) => turYasa(i, s, PHEN[s.lat], turNomi(s), s.g === 'buta' ? 6 : crownOf(s.size))), T = new Map(tur.map(t => [t.l, t.i]));
  const dar: Dar[] = FT(plant).flatMap((f, i) => { const t = T.get(String(f.properties.lat)); if (t === undefined) return []; const p = L(f.geometry.coordinates); return [{ i, x: p[0], y: p[1], cr: Number(f.properties.c) || tur[t].cr, t }]; });
  const eski = FT(H.geo().trees).map(f => { const p = L(f.geometry.coordinates); return { x: p[0], y: p[1], r: Math.max(1.2, (Number(f.properties.c) || 3) / 2) }; });
  const bl = v.blocks ?? [], zona: Mdl['zona'] = Object.entries(v.prog).flatMap(([k, mp]) => mp.map(pg => { const p = pg.map(tek), b = bl.find(q => ELEM[q.el].zone === k && ichida(p[0], q.p[0], q.p[1])), mix = MIX_OF[k]; return { k, p, id: b?.id ?? null, nuq: mix ? sep(p, k === 'gulzor' ? .62 : 1.05, mix, MIXES.find(m => m.id === mix)?.sp.length ?? 4) : null }; }));
  const jihoz: Mdl['jihoz'] = (v.furn ?? []).flatMap(q => { const f = furnById(q.id); if (!f) return []; const a = q.a, c = Math.cos(a), s = Math.sin(a), at = (x: number, y: number): [number, number] => [q.p[0] + x * c - y * s, q.p[1] + x * s + y * c]; const b = bl.find(z => ichida(tek(blockRing(z)), q.p[0], q.p[1])); return [{ id: q.id, b: b?.id ?? null, p: f.shape === 'circle' ? Array.from({ length: 12 }, (_, i) => at(Math.cos(i / 6 * Math.PI) * f.w / 2, Math.sin(i / 6 * Math.PI) * f.w / 2)).flat() : [at(-f.w / 2, -f.d / 2), at(f.w / 2, -f.d / 2), at(f.w / 2, f.d / 2), at(-f.w / 2, f.d / 2)].flat() }]; });
  const mr: Mdl['mr'] = [], mrl: Mdl['mrl'] = []; for (const p of X?.yard?.play ?? []) for (const k of p.kit) { if (k.f && k.f.length > 2) mr.push({ c: hx(YC[k.c] ?? '#ffffff'), p: tek(k.f.map(L)) }); if (k.l && k.l.length > 1) mrl.push({ c: hx(k.c === 'chiziq' || k.c === 'oq' ? '#ffffff' : '#5b4a3a'), l: tek(k.l.map(L)) }); } for (const s of X?.yard?.sport ?? []) for (const l of s.lines) mrl.push({ c: [255, 255, 255], l: tek(l.map(L)) }); for (const m of v.marks ?? []) mrl.push({ c: [255, 255, 255], l: tek(m) });
  const RN = new Map(NKS.map(k => [NET[k].c.toLowerCase(), k])), tr_: Mdl['tarmoq'] = [], chiroq: Mdl['chiroq'] = []; for (const f of FT(tarmoq)) { const c = String(f.properties.c ?? '').toLowerCase(); if (f.geometry.type === 'LineString') { const k = RN.get(c); if (k) tr_.push({ k, l: tek((f.geometry.coordinates as unknown[]).map(L)) }); } else if (f.geometry.type === 'Point' && (c === '#f2c230' || c === '#d62828')) { const p = L(f.geometry.coordinates); chiroq.push([p[0], p[1], c === '#d62828']); } }
  const mix: Mdl['mix'] = {}; for (const z of zona) if (z.nuq && !mix[z.nuq.mix]) mix[z.nuq.mix] = (MIXES.find(m => m.id === z.nuq!.mix)?.sp ?? []).map(s => ({ h: s.h, oy: Array.from({ length: 12 }, (_, i) => { const q = mixLook(s, i + 1); return [q.col, q.k] as [string, number]; }) }));
  return { site: tek(site.boundary), bb, B, tur, dar, eski, zona, yol: (v.pave ?? []).map(p => p.map(tek)), oq: v.paths.map((p, i) => ({ w: p.w, t: p.tier === 'asosiy' || p.tier === 'ikkinchi' || p.tier === 'promenada' ? 0 : 1, i, l: tek(p.g) })), jihoz, mr, mrl,
    nuqta: v.items.map((q, i) => ({ x: q.p[0], y: q.p[1], n: String(i + 1), nom: tr(q.name), id: q.id, b: bl.find(b => b.id === q.id || Math.hypot(b.p[0] - q.p[0], b.p[1] - q.p[1]) < .5)?.id ?? null })), chiroq, tarmoq: tr_, mix, ua };
}

/* ---------- joyni tekshirish ---------- 35-jadval (ДБН 11.1) chegaralari: devor, yongʻin yoʻlagi, yoʻl cheti, tarmoqlar, yoritish ustuni */
export type Toqin = [nom: string, bor: number, kerak: number];
export function tarmoqqacha(M: Mdl, k: NK, x: number, y: number): number { let m = Infinity; for (const n of M.tarmoq) if (n.k === k) m = Math.min(m, masofa(x, y, n.l)); return m; }
export function joyTekshir(M: Mdl, x: number, y: number, ti: number, oz?: Dar): Toqin[] {
  const T = M.tur[ti], buta = T.g === 'buta', [d, y_, l] = M.ua ? (buta ? UA_PLANT.bush : UA_PLANT.tree) : buta ? [1.5, 1, .5] : [5, 2, .7], X: Toqin[] = [], dv = devorgacha(M, x, y), yl = yolgacha(M, x, y);
  if (!ichida(M.site, x, y)) X.push([tr('Hovlidan tashqarida'), 0, 0]); if (dv < d) X.push([tr('Uy devorigacha'), dv, d]); if (yl < l) X.push([tr('Yoʻl chetigacha'), yl, l]);
  for (const z of M.zona) if (z.k === 'yongin') { const q = polida(z.p, x, y) ? 0 : masofa(x, y, yopiq(z.p[0])); if (q < y_) { X.push([tr('Yongʻin yoʻlagigacha'), q, y_]); break; } } else if (z.id && polida(z.p, x, y)) { X.push([tr('Maydoncha ustida'), 0, 0]); break; }
  if (!buta) { for (const k of NKS) { const q = tarmoqqacha(M, k, x, y), c = netLim(k, M.ua).tree; if (q < c - .02) X.push([tr(NET[k].n), q, c]); } const c = lampTree(M.ua), q = Math.min(Infinity, ...M.chiroq.map(p => Math.hypot(p[0] - x, p[1] - y))); if (q < c - .02) X.push([tr('Yoritish ustunigacha'), q, c]); }
  if (M.dar.some(t => t !== oz && Math.hypot(t.x - x, t.y - y) < (t.cr + (buta ? 3 : T.cr)) / 2 * .6)) X.push([tr('Qoʻshni daraxt juda yaqin'), 0, 0]); return X;
}
export const toqinMatn = (q: Toqin): string => (q[2] ? `${q[0]} ${tf('${a} m, kerak ${b} m', { a: fmt(q[1], 1), b: fmt(q[2], 1) })}` : q[0]);
export interface Zid { d: Dar; k: NK | 'chiroq'; m: number }
export function ziddiyat(M: Mdl): Zid[] { const A: Zid[] = []; for (const t of M.dar) { if (M.tur[t.t].g === 'buta') continue; for (const k of NKS) { const m = tarmoqqacha(M, k, t.x, t.y); if (m < netLim(k, M.ua).tree - .02) A.push({ d: t, k, m }); } const q = Math.min(Infinity, ...M.chiroq.map(p => Math.hypot(p[0] - t.x, p[1] - t.y))); if (q < lampTree(M.ua) - .02) A.push({ d: t, k: 'chiroq', m: q }); } return A; }
/** meʼyorga toʻgʻri keladigan eng yaqin joy (5 m ichida); topilmasa null */
export function yaqinJoy(M: Mdl, t: Dar): [number, number] | null { for (let r = .5; r <= 5; r += .5) for (let a = 0; a < 24; a++) { const x = t.x + Math.cos(a / 12 * Math.PI) * r, y = t.y + Math.sin(a / 12 * Math.PI) * r; if (!joyTekshir(M, x, y, t.t, t).length) return [x, y]; } return null; }

const kalit = (t: { x: number; y: number }): string => `${t.x.toFixed(1)},${t.y.toFixed(1)}`;
export interface Yadro {
  H: BgHost; M(): Mdl | null; holat(): 'hovlisiz' | 'kut' | 'xato' | 'tayyor'; tingla(f: () => void): () => void; yangila(): void; V(): Variant | null;
  ekilganmi(t: Dar): boolean; ek(t: Dar, b: boolean): void; nEkilgan(): number;
  almashtir(t: Dar, tur: number): void; sur(L: { t: Dar; x: number; y: number }[]): void; ochir(t: Dar): void; qosh(E: Edit[]): void; /** tahrirlar roʻyxatini oʻzgartirish; qaytarish bitta bosishda */ ozgart(f: (E: Edit[]) => Edit[]): void; qayt(): void; qaytsa(): boolean;
  kamchi(): Kam[]; joyida(): { n: string; o: string; m: string }[]; dispose(): void;
}
export function yadro(H: BgHost): Yadro {
  let M: Mdl | null = null, izl: unknown[] = [], tirik = true, E = H.ekilgan(), tarix: Edit[][] = [], tk = ''; const ting = new Set<() => void>();
  /** qaytarish tarixi hovli va variantga bogʻliq: boshqasiga oʻtilsa, eskisi yaroqsiz */
  const tar = (): Edit[][] => { const k = `${H.site()?.src ?? ''}|${H.tanlangan()}`; if (k !== tk) { tk = k; tarix = []; } return tarix; };
  const xabar = (): void => ting.forEach(f => f());
  function quray(): void { const v = H.V()?.[H.tanlangan()], g = H.geo(); if (!v || !H.site()) { if (!H.site() || !H.band()) { M = null; izl = []; } return; } if (M ? !H.tayyor() : !g.plant) return; const z = [H.site(), v, g.plant, g.tarmoq, H.mrX()]; if (z.length === izl.length && z.every((q, i) => q === izl[i])) return; izl = z; M = modelYasa(H, v, g.plant, g.tarmoq); E = H.ekilgan(); }
  const yubor = (L: Edit[]): void => { tar().push(H.tahrirlar()); H.tahrir(L); xabar(); }, joy = (t: Dar): XY => [t.x, t.y], lat = (i: number): string => M!.tur[i].l;
  quray();
  return {
    H, M: () => M, V: () => H.V()?.[H.tanlangan()] ?? null, tingla: f => { ting.add(f); return () => { ting.delete(f); }; }, yangila: () => { if (!tirik) return; quray(); xabar(); },
    holat: () => (!H.site() ? 'hovlisiz' : M ? 'tayyor' : H.xato() && !H.band() ? 'xato' : 'kut'),
    ekilganmi: t => !!E[kalit(t)], nEkilgan: () => (M ? M.dar.filter(t => E[kalit(t)]).length : 0), ek: (t, b) => { E = { ...E }; if (b) E[kalit(t)] = 1; else delete E[kalit(t)]; H.ekYoz(E); xabar(); },
    almashtir: (t, i) => { const p = joy(t); t.t = i; t.cr = M!.tur[i].cr; yubor([{ t: 'tree-del', p }, { t: 'tree', p, sp: lat(i) }]); },
    sur: L => { const Q = L.flatMap(({ t, x, y }): Edit[] => { const a = joy(t); t.x = x; t.y = y; return [{ t: 'tree-del', p: a }, { t: 'tree', p: [x, y], sp: lat(t.t) }]; }); if (Q.length) yubor(Q); },
    ochir: t => { M!.dar = M!.dar.filter(q => q !== t); yubor([{ t: 'tree-del', p: joy(t) }]); }, qosh: yubor, ozgart: f => { const a = H.tahrirlar(); tar().push(a); H.tahrirQoy(f(a)); xabar(); },
    qayt: () => { const T = H.tahrirlar(), n = T.length, z = tar().pop(); if (z) H.tahrirQoy(z); else if (n) H.qayt(Math.min(n, T[n - 1].t === 'tree' && T[n - 2]?.t === 'tree-del' ? 2 : 1)); xabar(); }, qaytsa: () => tar().length > 0 || H.tahrirlar().length > 0,
    kamchi: () => {
      const v = H.V()?.[H.tanlangan()]; if (!M || !v) return []; const A: Kam[] = (v.qc ?? []).filter(r => r.s !== 'ok').map(r => ({ id: `qc:${r.k}`, n: tr(r.k), o: tr(r.v), m: '', b: r.n ? tr(r.n) : '', og: r.s === 'ogoh', zona: /^Sport/.test(r.k) ? 'sport_yangi' : /^Bolalar/.test(r.k) ? 'bolalar' : /^Kattalar/.test(r.k) ? 'kattalar' : undefined }));
      const u = ulush(M), g = new Map<NK | 'chiroq', Dar[]>(); if (u.u > 10 && u.N >= 10) A.push({ id: 'tur', n: tr('Bitta tur koʻpayib ketgan'), o: `${fmt(u.u, 1)} %`, m: tf('${n}: ${m} ta. Bitta tur 10 % dan oshmasa, kasallik hamma daraxtga oʻtmaydi.', { n: M.tur[u.t].n, m: u.n }), b: tr('10-20-30 qoidasi'), og: true, tur: u.t, d: M.dar.filter(t => t.t === u.t) });
      for (const z of ziddiyat(M)) { const q = g.get(z.k); if (q) q.push(z.d); else g.set(z.k, [z.d]); }
      for (const [k, d] of g) A.push({ id: `net:${k}`, n: k === 'chiroq' ? tr('Yoritish ustuni daraxtga yaqin') : tf('${n} daraxtga yaqin', { n: tr(NET[k].n) }), o: tf('${n} joyda', { n: d.length }), m: tf('Oraliq kamida ${n} m boʻlsin.', { n: fmt(k === 'chiroq' ? lampTree(M.ua) : netLim(k, M.ua).tree, 1) }), b: M.ua ? 'ДБН В.2.3-5:2018, табл. 11.1' : tr('ShNQ 2.07.01-23, 35-jadval'), og: false, net: k, d });
      return A.sort((a, b) => +a.og - +b.og);
    },
    joyida: () => (H.V()?.[H.tanlangan()]?.qc ?? []).filter(r => r.s === 'ok').map(r => ({ n: tr(r.k), o: tr(r.v), m: r.n ? tr(r.n) : '' })), dispose: () => { tirik = false; ting.clear(); },
  };
}
