/**
 * Bogʻshunos · DXF fayli (22.12.2026): worker yigʻgan modeldan (dxfmodel.ts) AutoCAD, ArchiCAD va Revit ochadigan DXF 2007.
 * Chiziq rangi va turi — qatlamdan (ByLayer): loyihachi qatlam rangini almashtirsa, hamma chiziq almashadi. Faqat toʻldirma oʻz ochroq rangida.
 */
import type { DxfModel } from './dxfmodel';
import { dxfAutocad, layerSafe } from '../core/dxffull';
import { DXF2007_TPL } from '../core/dxf2007tpl';

/** Shablondagi «Standard» matn uslubi txt.shx: unda «ʻ» yoʻq va AutoCAD oʻrniga «?» qoʻyadi. Arial da oʻzbek, rus va lotin harflari bor */
const TPL = DXF2007_TPL.replace('\n42\n2.5\n3\ntxt\n', '\n42\n2.5\n3\narial.ttf\n');
/** Eski dasturlar uchun standart rang (ACI): aniq rang alohida yoziladi */
const ACI: [number, number][] = [[1, 0xff0000], [2, 0xffff00], [3, 0x00ff00], [4, 0x00ffff], [5, 0x0000ff], [6, 0xff00ff], [7, 0x000000], [8, 0x808080], [9, 0xc0c0c0], [30, 0xff7f00], [40, 0xffbf00], [62, 0x7f7f00], [94, 0x007f00], [140, 0x007fff], [34, 0x7f3f00]];
const uzoq = (a: number, b: number) => ((a >> 16) - (b >> 16)) ** 2 + (((a >> 8) & 255) - ((b >> 8) & 255)) ** 2 + ((a & 255) - (b & 255)) ** 2;
const aci = (c: number): number => ACI.reduce((o, q) => (uzoq(q[1], c) < uzoq(o[1], c) ? q : o))[0];
/**
 * AutoCAD qatlam nomida < > / : va vergul taqiqlangan; oʻrniga koʻrinishi oʻxshash belgilar qoʻyiladi, aks holda «0,4 kV» → «04 kV», «> 8 %» → «- 8 %» boʻlib qoladi.
 * Inglizcha «Children’s» dagi tutuq belgisi oʻzbekcha harfga aylanmaydi.
 */
const nomi = (s: string): string => { const n = layerSafe(s.replace(/(\d),(\d)/g, '$1.$2').replace(/>/g, '›').replace(/</g, '‹').replace(/ \/ /g, ' ∕ ').replace(/: /g, ' — ')); return s.includes('’') ? n.replace(/ʻ/g, '’') : n; };

export async function dxfYoz(M: DxfModel): Promise<string> {
  const X = await import('@tarikjabiri/dxf'), w = new X.DxfWriter(), UZUQ = 'LAB_UZUQ'; w.setUnits(X.Units.Meters); w.addLType(UZUQ, '__ __ __', [1.2, -0.6]);
  const Q = M.qatlam.map(q => { const n = nomi(q.n); w.addLayer(n, aci(q.c), q.lt ? UZUQ : 'CONTINUOUS').trueColor = q.c; return n; });
  const chiziq = (ly: string, r: [number, number][], o: { yopiq?: boolean; w?: number; bal?: number }) => w.addLWPolyline(r.map(p => ({ point: X.point2d(p[0], p[1]) })), { layerName: ly, flags: o.yopiq ? X.LWPolylineFlags.Closed : X.LWPolylineFlags.None, ...(o.bal ? { thickness: o.bal } : {}), ...(o.w ? { constantWidth: o.w } : {}) });
  for (const s of M.shakl) {
    const ly = Q[s.q];
    if (s.t === 'pl') chiziq(ly, s.pts, s);
    else if (s.t === 'ay') w.addCircle(X.point3d(s.c[0], s.c[1], 0), s.r, { layerName: ly });
    else if (s.t === 'yoz') { const p = X.point3d(s.p[0], s.p[1], 0); w.addText(p, s.h, s.s, { layerName: ly, ...(s.chap ? {} : { horizontalAlignment: X.TextHorizontalAlignment.Center, verticalAlignment: X.TextVerticalAlignment.Middle, secondAlignmentPoint: p }) }); }
    else {
      const bp = new X.HatchBoundaryPaths(); for (const r of s.rings) bp.addPolylineBoundary(new X.HatchPolylineBoundary(r.map(q => X.vertex(q[0], q[1]))));
      w.addHatch(bp, X.pattern({ name: X.HatchPredefinedPatterns.SOLID }), { layerName: ly, trueColor: String(s.fill) } as never);
      if (!s.chetsiz) for (const r of s.rings) chiziq(ly, r, { yopiq: true });
    }
  }
  return dxfAutocad(w.stringify(), TPL);
}
