/** Ikki versiya farqi: telefonda birma-bir koʻrib chiqiladigan oʻzgarishlar. Faqat binolar va koʻchalar; bir xil oʻzgarish bitta kartada. */
import type { Building, Project } from '../../core/doc';
import { frame, type XY } from '../../core/geo';

export interface Ozgarish {
  tur: 'qavat' | 'joy' | 'yangi' | 'yoq' | 'kocha';
  /** yangi versiyadagi bino kodlari («yoq» da — eskisidagi) */
  ids: string[];
  eski?: number; yangi?: number;
  /** ekranda koʻrsatiladigan joylar, yangi versiya koordinatasida (m) */
  halqalar: XY[][];
  /** eski versiyadagi binolar (almashtirib koʻrsatish uchun) */
  eskilar: Building[];
}

export function farq(eski: Project, yangi: Project): Ozgarish[] {
  const fr = frame(yangi.origin), halqa = (b: Building): XY[] => b.footprint.map(fr.toLocal);
  const orta = (r: XY[]): XY => [r.reduce((s, p) => s + p[0], 0) / r.length, r.reduce((s, p) => s + p[1], 0) / r.length];
  const yaqin = (a: XY[], b: XY[], m: number): boolean => a.length === b.length && a.every((p, i) => Math.hypot(p[0] - b[i][0], p[1] - b[i][1]) < m);
  const E = new Map(eski.buildings.map(b => [b.id, b])), juft = new Map<string, Building>();
  for (const b of yangi.buildings) { const e = E.get(b.id); if (e) { juft.set(b.id, e); E.delete(b.id); } }
  // generator qayta ishga tushsa kodlar almashadi: joyi 3 m gacha mos binolar — oʻsha bino
  for (const b of yangi.buildings) {
    if (juft.has(b.id)) continue; const m = orta(halqa(b));
    for (const [k, e] of E) { const n = orta(halqa(e)); if (Math.hypot(m[0] - n[0], m[1] - n[1]) < 3) { juft.set(b.id, e); E.delete(k); break; } }
  }
  const qavat = new Map<string, Ozgarish>(), joy: Ozgarish = { tur: 'joy', ids: [], halqalar: [], eskilar: [] }, yan: Ozgarish = { tur: 'yangi', ids: [], halqalar: [], eskilar: [] };
  for (const b of yangi.buildings) {
    const e = juft.get(b.id), r = halqa(b);
    if (!e) { yan.ids.push(b.id); yan.halqalar.push(r); continue; }
    if (e.floors !== b.floors) {
      const k = `${e.floors}>${b.floors}`; let q = qavat.get(k);
      if (!q) qavat.set(k, q = { tur: 'qavat', ids: [], eski: e.floors, yangi: b.floors, halqalar: [], eskilar: [] });
      q.ids.push(b.id); q.halqalar.push(r); q.eskilar.push(e);
    } else if (!yaqin(halqa(e), r, 0.5)) { joy.ids.push(b.id); joy.halqalar.push(r); joy.eskilar.push(e); }
  }
  const out = [...qavat.values(), joy, yan, { tur: 'yoq' as const, ids: [...E.keys()], halqalar: [...E.values()].map(halqa), eskilar: [...E.values()] }].filter(x => x.ids.length);
  const oq = (p: Project): string => JSON.stringify(p.streets.map(s => [s.axis, s.profile]));
  if (oq(eski) !== oq(yangi)) out.push({ tur: 'kocha', ids: [], eski: eski.streets.length, yangi: yangi.streets.length, halqalar: [], eskilar: [] });
  return out;
}
/** Bitta oʻzgarish eski holatida, qolgani yangi: «Oldin» tugmasi shu loyihani koʻrsatadi */
export function eskiHolat(yangi: Project, eski: Project, o: Ozgarish): Project {
  if (o.tur === 'kocha') return { ...yangi, streets: eski.streets };
  const q = new Set(o.tur === 'yoq' ? [] : o.ids);
  return { ...yangi, buildings: [...yangi.buildings.filter(b => !q.has(b.id)), ...o.eskilar] };
}
