/**
 * Nuqta qaysi davlat ichida: Ukraina, Oʻzbekiston yoki hech biri. Meʼyorlar toʻplami shunga bogʻliq, shuning uchun davlat chegarasi
 * boʻyicha (vaqt mintaqasi chizigʻi chegaraga tushmaydi). Aniqlik ≈ 150 m.
 * Maʼlumot: data/davlat-chegara.json — © OpenStreetMap hissadorlari (ODbL); yigʻish — tools/chegara/davlat_chegara.py.
 */
import data from '../data/davlat-chegara.json' with { type: 'json' };   // shu yozuvsiz Node (brauzer sinovlari) modulni ocholmaydi

export type OwnCountry = 'UA' | 'UZ';
const CC: readonly OwnCountry[] = ['UA', 'UZ'];
type Border = { box: [number, number, number, number]; rings: number[][] };   // halqa — [x0, y0, x1, y1, …], birlik 1/q gradus
let B: Record<OwnCountry, Border> | null = null;

function open(rings: number[][]): Border {
  const box: Border['box'] = [Infinity, Infinity, -Infinity, -Infinity];
  const abs = rings.map(d => {
    const o = d.slice();
    for (let i = 0; i < o.length; i++) { if (i > 1) o[i] += o[i - 2]; const k = i % 2; box[k] = Math.min(box[k], o[i]); box[k + 2] = Math.max(box[k + 2], o[i]); }
    return o;
  });
  return { box, rings: abs };
}

/** Koordinata (uzunlik, kenglik) → davlat. Anklavlar juft-toq qoidasi bilan: Shohimardon — ichkarida, Sarvak (Tojikiston) — tashqarida */
export function countryAt(lng: number, lat: number): OwnCountry | null {
  B ??= { UA: open(data.UA), UZ: open(data.UZ) };
  const x = lng * data.q, y = lat * data.q;
  for (const cc of CC) {
    const { box, rings } = B[cc]; if (!(x >= box[0] && y >= box[1] && x <= box[2] && y <= box[3])) continue;
    let inside = false;
    for (const r of rings) for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
      if ((r[i + 1] > y) !== (r[j + 1] > y) && x < ((r[j] - r[i]) * (y - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) inside = !inside;
    }
    if (inside) return cc;
  }
  return null;
}
