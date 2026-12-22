/** Sinov loyihasi: bitta etalonni nx × ny marta takrorlab, 1 km ga yaqin katta mavze yasaydi (etalonlarning hammasi 620 m dan kichik) */
import { frame } from '../../src/core/geo';
import type { LngLat, Project } from '../../src/core/doc';

export function kattaDoc(d: Project, nx = 3, ny = 3, oraliq = 24): Project {
  const fr = frame(d.origin), S = d.site!.rings[0].map(fr.toLocal), xs = S.map(p => p[0]), ys = S.map(p => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), dx = x1 - x0 + oraliq, dy = y1 - y0 + oraliq;
  const [mx, my] = fr.toLocal([d.origin[0] + 0.01, d.origin[1] + 0.01]), sur = (i: number, j: number) => (p: LngLat): LngLat => [p[0] + i * dx / mx * 0.01, p[1] + j * dy / my * 0.01];
  const K: [number, number][] = []; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) K.push([i, j]);
  const kop = <T>(a: T[] | undefined, f: (q: T, m: (p: LngLat) => LngLat, s: string) => T): T[] => K.flatMap(([i, j]) => (a ?? []).map(q => f(q, sur(i, j), i || j ? `_${i}${j}` : '')));
  const burchak = ([x, y]: [number, number]): LngLat => [d.origin[0] + x / mx * 0.01, d.origin[1] + y / my * 0.01];
  return { ...d,
    site: { ...d.site!, rings: [[[x0, y0], [x0 + nx * dx - oraliq, y0], [x0 + nx * dx - oraliq, y0 + ny * dy - oraliq], [x0, y0 + ny * dy - oraliq]].map(p => burchak(p as [number, number]))] },
    buildings: kop(d.buildings, (b, m, s) => ({ ...b, id: b.id + s, footprint: b.footprint.map(m) })),
    parcels: kop(d.parcels, (p, m, s) => ({ ...p, id: p.id + s, rings: p.rings.map(r => r.map(m)) })),
    streets: kop(d.streets, (q, m, s) => ({ ...q, id: q.id + s, axis: q.axis.map(m) })) };
}
