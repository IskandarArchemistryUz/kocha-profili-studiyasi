import type { Page } from './fx';
// @ts-expect-error — turlarsiz CommonJS (maplibre bogʻliqligi)
import vtpbf from 'vt-pbf';
import geojsonvt from 'geojson-vt';

/** 17.12.2026: open.ngis.uz vektor plitkalari (yer uchastkalari) — sinovda sunʼiy. Eski UZKAD (db.ngis.uz) «Token Required» qaytaradi.
 *  land: sync_scope (IZHS, MULTIFAMILY, NON_RESIDENTIAL, AGR_LANDS, LAND…) va land_fund_class; districts — tuman nomi; mahallas — mahalla nomi */
export interface NgisLand { id: number; scope: string; fund: string; c: number[][][] }
export interface NgisOpt { fail?: () => boolean; hang?: (url: string) => boolean; tuman?: string; mahalla?: { name: string; c: number[][][] }[]; /** Joyshunos — nuqta; yoʻq boʻlsa Master reja loyihasi markazi */ origin?: [number, number] }
const OPT = { maxZoom: 16, indexMaxZoom: 16, buffer: 64, tolerance: 0 };
const poly = (properties: Record<string, unknown>, coordinates: number[][][]) => ({ type: 'Feature', properties, geometry: { type: 'Polygon', coordinates } });

export async function ngisTiles(page: Page, land: NgisLand[], o: NgisOpt = {}): Promise<void> {
  const origin: [number, number] = o.origin ?? await page.evaluate(() => (window as any).__mr.store.doc.origin);
  const [x, y] = origin, big = [[[x - 0.2, y - 0.2], [x + 0.2, y - 0.2], [x + 0.2, y + 0.2], [x - 0.2, y + 0.2], [x - 0.2, y - 0.2]]];
  const idx = {
    land: geojsonvt({ type: 'FeatureCollection', features: land.map(l => poly({ objectid: l.id, cadastre_code: `00:00:00:00:00:${l.id}`, sync_scope: l.scope, region_soato: '1726', district_soato: '1726277', land_fund_class: l.fund }, l.c)) } as never, OPT),
    districts: geojsonvt({ type: 'FeatureCollection', features: [poly({ objectid: 1, district_soato: '1726277', label: o.tuman ?? 'Sinov tumani' }, big)] } as never, OPT),
    mahallas: geojsonvt({ type: 'FeatureCollection', features: (o.mahalla ?? []).map((m, i) => poly({ objectid: i + 1, name: m.name, label: m.name }, m.c)) } as never, OPT),
  };
  const h = { 'access-control-allow-origin': '*' };
  await page.route(/open\.ngis\.uz\/api\/geo\/vector\/tiles\//, r => {
    const u = r.request().url();
    if (o.fail?.()) return r.fulfill({ status: 500, body: '', headers: h });
    if (o.hang?.(u)) return;   // javob yoʻq — brauzer kutadi
    const m = /\/tiles\/(land|districts|mahallas)\/(\d+)\/(\d+)\/(\d+)\.pbf/.exec(u);
    if (!m) return r.fulfill({ status: 400, body: '{}', headers: h });
    const t = idx[m[1] as keyof typeof idx].getTile(+m[2], +m[3], +m[4]);
    return r.fulfill({ status: 200, contentType: 'application/vnd.mapbox-vector-tile', headers: h, body: Buffer.from(vtpbf.fromGeojsonVt({ [`arcgis.${m[1]}`]: t ?? { features: [] } }, { version: 2 })) });
  });
}
/** Loyiha markazi atrofida kvadrat (gradusda siljish) */
export async function sqAt(page: Page): Promise<(x0: number, y0: number, x1: number, y1: number) => number[][][]> {
  const o: [number, number] = await page.evaluate(() => (window as any).__mr.store.doc.origin);
  return (x0, y0, x1, y1) => [[[o[0] + x0, o[1] + y0], [o[0] + x1, o[1] + y0], [o[0] + x1, o[1] + y1], [o[0] + x0, o[1] + y1], [o[0] + x0, o[1] + y0]]];
}
