import { parseTopoDxf, TOPO_MAX_PTS, type TopoRaw } from './topo';

export const DWG_LIMIT = 32 * 1024 * 1024;
export const DXF_LIMIT = 96 * 1024 * 1024;

/** Birlik tanlanmaguncha xom qiymatlarni o‘zgartirmaymiz. */
export interface DwgSurvey {
  raw: TopoRaw;
  units: number;
  version: string;
  width: number;
  height: number;
  min: number;
  max: number;
  count: number;
  issue: 'empty' | 'line' | 'duplicate' | null;
}

export function dwgVersion(data: ArrayBuffer): string | null {
  if (data.byteLength < 6 || data.byteLength > DWG_LIMIT) return null;
  const version = String.fromCharCode(...new Uint8Array(data, 0, 6));
  return /^AC10(14|15|18|21|24|27|32)$/.test(version) ? version : null;
}

/** Nuqtalar va gorizontallarni tekshirish. Bitta diagonalning ham eni va boʻyi bor. */
export function surveyFromDwg(text: string, version: string): DwgSurvey {
  if (!/\n\s*ENTITIES\s*\r?\n/.test(text) || !/\n\s*EOF\s*$/.test(text)) throw Error('DXF');
  const units = Number(/\$INSUNITS\s+70\s+(\d+)/.exec(text.slice(0, 70000))?.[1] ?? 0);
  const raw = parseTopoDxf(text, true);
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, min = Infinity, max = -Infinity;
  let count = 0, ax = 0, ay = 0, vx = 0, vy = 0, area = false, duplicate = false;
  const seen = new Map<string, number>();
  function collect(v: number[]): void {
    for (let i = 0; i + 2 < v.length; i += 3) {
      const x = v[i], y = v[i + 1], z = v[i + 2];
      if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) throw Error('XYZ');
      const key = x + '/' + y;
      const other = seen.get(key);
      if (other != null) {
        if (Math.abs(z - other) > 1e-6) duplicate = true;
        continue;
      }
      if (count >= TOPO_MAX_PTS) throw Error('XYZ limit');
      seen.set(key, z);
      if (count === 0) { ax = x; ay = y; }
      else if (count === 1) { vx = x - ax; vy = y - ay; }
      else if (!area && Math.abs(vx * (y - ay) - vy * (x - ax)) > Math.hypot(vx, vy) * Math.hypot(x - ax, y - ay) * 1e-9) area = true;
      x0 = Math.min(x, x0); x1 = Math.max(x, x1); y0 = Math.min(y, y0); y1 = Math.max(y, y1);
      min = Math.min(z, min); max = Math.max(z, max); count++;
    }
  }
  collect(raw.pts);
  raw.lines.forEach(collect);
  return {
    raw, units, version, count, min: count ? min : 0, max: count ? max : 0,
    width: count ? x1 - x0 : 0, height: count ? y1 - y0 : 0,
    issue: !count ? 'empty' : duplicate ? 'duplicate' : !area ? 'line' : null,
  };
}

export function dwgMeters(s: DwgSurvey, xy: number, z: number): TopoRaw {
  if (s.issue || ![xy, z].every(n => [1, .01, .001].includes(n))) throw Error('DWG units');
  const xyz = (v: number[]) => v.map((x, i) => x * (i % 3 === 2 ? z : xy));
  const r = s.raw;
  return { ...r, pts: xyz(r.pts), lines: r.lines.map(xyz), plan: r.plan?.map(p => ({ l: p.l, v: p.v.map(x => x * xy) })) };
}
