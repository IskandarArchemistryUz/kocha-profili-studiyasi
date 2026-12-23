/**
 * Uydan panagacha (укриття) piyoda masofa — Ukraina toʻplami (22.12.2026, DBN 2-toʻplam, 7-qabul testi).
 * КМУ № 138 (10.03.2017; 25.11.2026 tahriri), п. 5: «Місця розміщення об'єктів фонду захисних споруд повинні забезпечувати можливість швидкого
 * доступу до них населення (працівників) з найвіддаленішого місця їх розташування з урахуванням радіуса пішохідної доступності до таких об'єктів,
 * який приймається не більше ніж: 300 метрів - для багатоповерхової забудови, забудови підвищеної поверховості та висотної забудови …;
 * 500 метрів - для середньоповерхової та малоповерхової забудови».
 * Qavat sinflari — ДБН Б.2.2-12:2019, дод. В.1: 6 qavatdan — «багатоповерхова». Masofa uyning eng uzoq burchagidan piyoda yoʻl boʻylab.
 * Panalar — foydalanuvchining «Nuqtalar» qatlamidan (meta.pana); roʻyxat boʻlmasa, masofa tekshirilmaydi va shu yoziladi.
 */
import type { Project } from './doc';
import { frame, type XY } from './geo';
import { buildNet, walkNet, walkTo, type Net } from './services';
import { useDef } from './uses';
import { nearPts, type ULFeature } from './userlayers';
import type { Result } from '../norms/rules';

/** m: 5 qavatgacha (мало- та середньоповерхова) va 6 qavatdan (багатоповерхова, підвищеної поверховості, висотна) */
export const PANA_R = { past: 500, kop: 300 } as const;
export const panaR = (floors: number): number => (floors >= 6 ? PANA_R.kop : PANA_R.past);
/** shundan uzoqdagi panalar qaralmaydi, m (izohda «1,5 km» deb yoziladi) */
const REACH = 1500;

/** Panalar (mahalliy metr): «pana» belgisi bor qatlamlardan, yoqilgan toifalar; undefined — roʻyxat yoʻq yoki hali yuklanmagan */
export function panalar(doc: Pick<Project, 'origin' | 'userLayers'>, data: ReadonlyMap<string, ULFeature[]>): XY[] | undefined {
  const L = (doc.userLayers ?? []).filter(m => m.kind === 'nuqta' && m.pana && data.has(m.id)); if (!L.length) return undefined;
  const fr = frame(doc.origin); return L.flatMap(m => nearPts(m, data.get(m.id)!, fr));
}

export function panaRule(doc: Pick<Project, 'origin' | 'buildings'>, panas: XY[] | null | undefined, net: Net): Result {
  const base = { id: 'ua-shelter-138', title: 'Panagacha masofa (КМУ № 138)', unit: 'm', source: { doc: 'КМУ № 138', clause: 'п. 5', edition: '2017; 25.11.2026 tahriri', verified: true } };
  const fr = frame(doc.origin), uylar = doc.buildings.filter(b => useDef(b.use).res > 0 && b.gen?.kind !== 'stilobat' && b.floors > b.nonRes);
  if (!uylar.length) return { ...base, status: 'na', note: 'Turar joy binolari yoʻq.' };
  if (!panas) return { ...base, status: 'na', note: 'Panalar roʻyxati qoʻshilmagan. «Qatlamlar» oynasida panalar faylini «Nuqtalar» turida qoʻshing: uydan panagacha masofa tekshiriladi.' };
  const P = uylar.flatMap(b => b.footprint.map(fr.toLocal)), X = P.map(p => p[0]), Y = P.map(p => p[1]), x0 = Math.min(...X) - REACH, x1 = Math.max(...X) + REACH, y0 = Math.min(...Y) - REACH, y1 = Math.max(...Y) + REACH;
  const { dist, far } = walkTo(net, P, panas.filter(q => q[0] > x0 && q[0] < x1 && q[1] > y0 && q[1] < y1), REACH);
  let i = 0;
  const U = uylar.map(b => ({ id: b.id, r: panaR(b.floors + (b.z0 ?? 0)), d: Math.max(...dist.slice(i, i += b.footprint.length)) }));   // eng uzoq burchagi
  const uzoq = U.filter(u => Math.round(u.d) > u.r), yoq = U.filter(u => u.d === Infinity).length, eng = Math.max(...U.map(u => u.d).filter(Number.isFinite)), R = [...new Set(U.map(u => u.r))].sort((a, b) => a - b);
  return {
    ...base, status: uzoq.length ? 'review' : 'pass', ...(Number.isFinite(eng) ? { value: Math.round(eng) } : {}), limit: `≤ ${R.join(' / ')}`,
    ...(uzoq.length ? { where: { bids: uzoq.map(u => u.id) } } : {}),
    note: [
      uzoq.length ? `${U.length} ta uydan ${uzoq.length} tasi panadan meʼyordagidan uzoq.` : `${U.length} ta uyning hammasi panadan meʼyor masofasida.`,
      ...(yoq ? [`${yoq} ta uydan 1,5 km ichida panaga piyoda yoʻl topilmadi: loyiha koʻchalari atrofdagi yoʻllarga ulanganini ham tekshiring.`] : []),
      ...(uzoq.length ? ['Loyihada pana nazarda tuting; yaqinda roʻyxatga kirmagan pana boʻlsa, uni qatlamga qoʻshing.'] : []),
      `Meʼyor: 5 qavatgacha ${PANA_R.past} m, 6 qavat va undan baland uylar uchun ${PANA_R.kop} m.`,
      far ? 'Masofa uyning eng uzoq burchagidan; yoʻl tarmogʻidan tashqaridagi panagacha toʻgʻri chiziq 1,3 ga koʻpaytirildi.' : 'Masofa uyning eng uzoq burchagidan piyoda yoʻllar boʻylab oʻlchandi.',
    ].join(' '),
  };
}

/** Muharrir har chizishda chaqiradi: kirishlar oʻzgarmasa — oldingi natija; faqat uylar oʻzgarsa — piyoda tarmogʻi qayta qurilmaydi */
export function panaMemo(): (doc: Project, data: ReadonlyMap<string, ULFeature[]>, roads: Parameters<typeof walkNet>[1]) => Result {
  let kn: unknown[] = [], kr: unknown[] = [], net = buildNet([]), r: Result | undefined;
  const bir = (a: unknown[], b: unknown[]) => a.length === b.length && a.every((x, i) => x === b[i]);
  return (doc, data, roads) => {
    const n = [roads, doc.streets, doc.removedRoads, doc.origin], k = [...n, doc.buildings, doc.userLayers, ...(doc.userLayers ?? []).map(m => (m.pana ? data.get(m.id) : 0))];
    if (r && bir(k, kr)) return r;
    const P = panalar(doc, data);
    if (P && !bir(n, kn)) { net = walkNet(doc, roads); kn = n; }
    kr = k; return (r = panaRule(doc, P, net));
  };
}
