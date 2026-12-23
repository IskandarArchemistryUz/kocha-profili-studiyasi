/** Editor oʻrniga asos: DOM va sahna yoʻq, faqat hujjat ombori. Joylashtirish metodlari (virtual:buyruq-joylash) shundan meros oladi. */
import { Store } from '../../core/store';
import type { Project } from '../../core/doc';
import type { ContextBundle } from '../../context/load';
import { frame, type XY } from '../../core/geo';
import { bLevels } from '../../core/levels';
import { terrainSampler, type TerrainGrid } from '../../context/tiles';
import type { LngLat } from '../../core/doc';
/** Atrof: muharrirdagi yuklangan OSM (yoʻq boʻlsa null) va uchastka ichida qolgan mavjud binolar */
export interface Atrof { osm: ContextBundle['osm'] | null; inSite: { id: number; rings: XY[][]; h: number }[];
  /** relyef tori va uning markazi (qatlam yoqilgan boʻlsa) — binolar poydevori sahnadagi bilan bir xil balandlikda */
  relyef: { tor: TerrainGrid; markaz: LngLat } | null }
export const atrof: Atrof = { osm: null, inSite: [], relyef: null };
/** Yer balandligi — scene.H bilan bir xil (loyiha markazi 0 da) */
export function yer(doc: Project): (x: number, y: number) => number {
  const R = atrof.relyef; if (!R) return () => 0;
  const f = terrainSampler(R.tor), off = frame(R.markaz).toLocal(doc.origin), h0 = f(off[0], off[1]);
  return (x, y) => f(x + off[0], y + off[1]) - h0;
}
/** scene.prisms bilan bir xil: loyiha, saqlangan va atrofdagi binolar */
function prisms(doc: Project, extra: { rings: XY[][]; h: number }[]): { ring: XY[]; top: number }[] {
  const fr = frame(doc.origin), keep = new Set(doc.keep), H = yer(doc), z = (r: XY[]) => Math.min(...r.map(p => H(p[0], p[1])));
  return [...doc.buildings.map(b => { const r = b.footprint.map(fr.toLocal); return { ring: r, top: z(r) + bLevels(doc.settings, b).top }; }),
    ...atrof.inSite.filter(b => keep.has(b.id)).map(b => ({ ring: b.rings[0], top: z(b.rings[0]) + b.h })), ...extra.map(b => ({ ring: b.rings[0], top: z(b.rings[0]) + b.h }))];
}
export class Asos {
  store: Store;
  scene: any;
  ctxMgr: any;
  last: any = null;
  constructor(doc: Project) { this.store = new Store(doc); this.scene = { inSite: atrof.inSite, selectBlock() {}, H: yer(doc), prisms }; this.ctxMgr = { current: atrof.osm ? { osm: atrof.osm, terrain: null, imagery: null, missing: [] } : null }; }
  run(fn: () => void): void { fn(); }
  renderPanel(): void {}
  renderKpi(): void {}
  syncHandles(): void {}
  distLive(): string { return this.store.doc.settings.district; }
}
