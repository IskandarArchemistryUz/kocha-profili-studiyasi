/**
 * Yakka va bloklangan past uylar (21.12.2026): qaysi bino «bitta uy — bitta xonadon» va qaysi uylar bitta qatorda.
 * Generator uylari `gen.kind` bilan belgilangan. Qoʻlda («Oʻq boʻylab», chizib) qoʻyilgan uyda bu belgi yoʻq, funksiyasi ham sukut
 * boʻyicha «turar» — shuning uchun DBN toʻplamida ular koʻp seksiyali uy deb olinardi: xonadon soni maydon ÷ 65 m² dan, fasad oraligʻi 15 m dan.
 * Endi DBN toʻplamida: ≤ 3 qavat, dogʻi ≤ 250 m² va oʻzi yoki turgan dahasi «Yakka uylar» boʻlsa — uy.
 * Boshqa toʻplamlarda (ShNQ, xalqaro) natija avvalgidek: faqat generator belgisi.
 */
import type { Building, Project } from './doc';
import { frame, area as ringArea, type XY } from './geo';
import { projNorm } from './projnorm';
import { computePlan } from './plan';

/** Bitta xonadonli uyning eng katta dogʻi, m² (ANDOZA) — kattasi koʻp xonadonli bino boʻlishi mumkin */
export const HOME_MAX_M2 = 250;
const genHome = (b: Building): boolean => b.gen?.kind === 'uy' || b.gen?.kind === 'taunhaus';
const inR = (p: XY, r: XY[]): boolean => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > p[1]) !== (r[j][1] > p[1]) && p[0] < (r[j][0] - r[i][0]) * (p[1] - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };

const memo = new WeakMap<Project, Set<string>>();
/** Bitta xonadonli uylar (bino id lari) */
export function homeIds(doc: Project): Set<string> {
  const m = memo.get(doc); if (m) return m;
  const out = new Set(doc.buildings.filter(genHome).map(b => b.id));
  if (projNorm(doc) === 'UA') {
    const fr = frame(doc.origin), rest = doc.buildings.filter(b => !b.gen && b.floors > 0 && b.floors <= 3 && !(b.nonRes > 0) && (b.use === 'yakka' || b.use === 'turar'));
    // Loyihada «Yakka uylar» dahasi boʻlsa, kichik past uy — uy; faqat foydalanuvchi boshqa funksiya belgilagan daha ichidagisi emas.
    // Shu shart bilan belgisiz qolgan boʻlaklar (koʻcha dahani boʻlganda) va dahadan tashqaridagilar (cheklov zonasi kvartaldan
    // ayirilgan joy) ham sanaladi — buzilish boʻlgan variantda ham uylar soni toʻgʻri chiqadi
    const bl = rest.some(b => b.use === 'turar') ? computePlan(doc).blocks : [], any = bl.some(k => k.use === 'yakka');
    const other = bl.filter(k => k.use !== 'yakka' && k.labelId != null);
    for (const b of rest) {
      const r = b.footprint.map(fr.toLocal); if (Math.abs(ringArea(r)) > HOME_MAX_M2) continue;
      const c: XY = [r.reduce((t, p) => t + p[0], 0) / r.length, r.reduce((t, p) => t + p[1], 0) / r.length];
      if (b.use === 'yakka' || (any && !other.some(k => inR(c, k.rings[0]) && !k.rings.slice(1).some(h => inR(c, h))))) out.add(b.id);
    }
  }
  memo.set(doc, out); return out;
}

/** Tutash (devori umumiy) uylar guruhi: indeks → guruh raqami. touch(i, j) — ikki uy tegib turadimi */
export function rowGroups(n: number, touch: [number, number][]): number[] {
  const p = Array.from({ length: n }, (_, i) => i), r = (i: number): number => { while (p[i] !== i) { p[i] = p[p[i]]; i = p[i]; } return i; };
  for (const [a, b] of touch) p[r(a)] = r(b);
  return p.map((_, i) => r(i));
}
