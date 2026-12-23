/**
 * Chizmada qaysi daraxt turadi (22.12: scene.ts dan ajratildi). Sahna va «Qatlamlarga ajratish» bitta hisobdan foydalanadi — soni bir xil chiqadi.
 *  · streetTrees — koʻcha geometriyasidagi daraxtlardan ekiladiganlari;
 *  · existTrees — mavjud daraxtlardan (doc.treeInv: Toshkent reyestri yoki inventarizatsiya fayli) loyihadan keyin qoladiganlari.
 */
import type { Project } from './doc';
import { frame, type XY } from './geo';
import { mustKeep } from './garajdaraxt';
import { docCarriage } from './landscape';
import { pointIn } from './plan';
import type { EndShape } from './streetends';

/** Burilish maydoni va aylanma ichidagi, uchastkadan tashqaridagi va hovli yongʻin yoʻlagi oʻtadigan joydagi daraxt olinmaydi (07.11, c69; 676-band ruhida) */
export function streetTrees(trees: XY[], ends: EndShape[], site: XY[][] | null, cross: XY[][]): XY[] {
  const r = ends.map(e => (e.kind === 'maydon' ? 15 : e.kind === 'aylana' ? 18 : Math.hypot(e.outer[0][0] - e.at[0], e.outer[0][1] - e.at[1]) + 1));
  return trees.filter(p => !ends.some((e, i) => Math.hypot(p[0] - e.at[0], p[1] - e.at[1]) < r[i]) && (!site || pointIn(p, site)) && !cross.some(c => pointIn(p, [c])));
}

/** Yangi daraxt mavjud daraxtga shundan yaqin ekilmaydi, m (toj ~ 6–8 m) */
const YAQIN = 4, KATAK = 8;
export interface ExistTrees { /** qoladiganlari, mahalliy metr */ pts: XY[]; /** shu nuqta mavjud daraxtga 4 m dan yaqinmi */ near: (p: XY) => boolean }
let memo: { k: unknown[]; v: ExistTrees } | null = null;
/** Bino izi, yangi koʻchaning qatnov qismi va yer osti avtoturargoh konturi ostidagilari kesiladi (Daraxtlar xaritasi varagʻi bilan bir xil,
 *  23.12 egasi: avtoturargoh ham toʻqnashuv manbasi; qimmatbaho tur garaj ustida ham koʻrinadi — u kesilmaydi). Hujjat oʻzgarmasa — oʻsha obyekt qaytadi */
export function existTrees(doc: Project): ExistTrees {
  const k = [doc.treeInv, doc.buildings, doc.origin, doc.streets, doc.garages]; if (memo && memo.k.every((x, i) => x === k[i])) return memo.v;
  const fr = frame(doc.origin), inv = doc.treeInv ?? [], foot = inv.length ? doc.buildings.map(b => b.footprint.map(fr.toLocal)) : [], carr = inv.length ? docCarriage(doc) : [];
  const garage = inv.length ? doc.garages.filter(g => g.kind === 'yer_osti').map(g => g.ring.map(fr.toLocal)) : [];
  const pts = inv.map(t => ({ t, p: fr.toLocal(t.at) })).filter(({ t, p }) => !foot.some(f => pointIn(p, [f])) && !carr.some(g => pointIn(p, g)) && (!garage.some(f => pointIn(p, [f])) || mustKeep(t))).map(x => x.p), grid = new Map<string, XY[]>();
  for (const p of pts) { const g = `${Math.floor(p[0] / KATAK)},${Math.floor(p[1] / KATAK)}`, a = grid.get(g); if (a) a.push(p); else grid.set(g, [p]); }
  const near = (p: XY): boolean => {
    if (!pts.length) return false; const gx = Math.floor(p[0] / KATAK), gy = Math.floor(p[1] / KATAK);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const q of grid.get(`${gx + i},${gy + j}`) ?? []) if (Math.hypot(q[0] - p[0], q[1] - p[1]) < YAQIN) return true;
    return false;
  };
  memo = { k, v: { pts, near } }; return memo.v;
}
