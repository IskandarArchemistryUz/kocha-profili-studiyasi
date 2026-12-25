/** Binokor izohlari loyiha jamoasining umumiy oqimida: joyi — fasaddagi katak, izoh langariga «Binokor K.3.2» boʻlib yoziladi */
import { ctxProject, projectHref } from '../../core/projctx';
export { projectHref };
import type { LngLat } from '../../core/doc';
import { izohlar, type HIzoh, type Izohlar } from '../../bogshunos/qurilma/izoh';
import type { Joy } from './model';
/** ?p= Binokorning oʻz loyihasi (s_…); Master reja loyihasi boʻlsa, izohlar oʻsha jamoaniki */
export const mrLoyiha = (): string | null => { const p = ctxProject(); return p && !p.startsWith('s_') ? p : null; };
export interface BinIzoh { I: Izohlar; /** izoh yoziladigan katak */ joyi(j: Joy): void; hammasi(): { q: HIzoh; j: Joy }[]; ochiq(): { q: HIzoh; j: Joy }[] }
export const IZOH_SOZ = { soz: ['Deraza kattaroq boʻlsin', 'Balkon kerakmi?', 'Qoplamani almashtiring'], savol: 'Nima oʻzgarsin?' };
export const katakdan = (unit?: string): Joy | null => { const r = /^Binokor ([KHOCIJQR])\.(\d+)\.(\d+)$/.exec(unit ?? ''); return r ? { f: r[1], q: +r[2], o: +r[3] } : null; };
export function binIzoh(ozgardi: () => void): BinIzoh {
  const p = mrLoyiha(), O: LngLat = [69.28, 41.31]; let nom = 'Binokor';
  const I = izohlar({ site: () => ({ origin: O, name: nom, boundary: [[-10, -10], [10, -10], [10, 10], [-10, 10]] }), loyiha: () => (p ? { id: p, origin: O } : null), chiqish: () => { location.href = p ? projectHref(p) : './binokor.html'; } }, ozgardi);
  const bor = (L: HIzoh[]) => L.flatMap(q => { const j = katakdan(q.c.anchor?.unit); return j ? [{ q, j }] : []; });
  return { I, joyi: j => { nom = `Binokor ${j.f}.${j.q}.${j.o}`; }, hammasi: () => bor(I.hammasi()), ochiq: () => bor(I.ochiq()) };
}
