import type { XY } from '../core/geo';
import type { EndShape } from '../core/streetends';
import type { roundLayout } from './roundRoads';
import type { Buf } from './streets3d';

type Arm = ReturnType<typeof roundLayout>['arms'][number];
type Mode = 'auto' | 'through' | 'turn' | 'around';
type Kind = 'avtobus' | 'tramvay';

export interface TransitRing {
  coupled: number[];
  kind?: Kind;
  issue?: 'pair' | 'radius' | 'ambiguous' | 'space';
  half: number;
  cut: XY[][];
}

interface Median { index: number; kind: Kind; half: number; lanes: number }

/** Chetdagi avtobus polosasi yoki bekat oʻrtasidagi platformani halqaga choʻzmaymiz. */
function median(arm: Arm, index: number): Median | null {
  const parts = arm.street.parts;
  let lo = -arm.half;
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i], kind = part.k;
    let hi = lo + part.w;
    if (kind === 'avtobus' || kind === 'tramvay') {
      while (parts[i + 1]?.k === kind) hi += parts[++i].w;
      if (Math.abs(hi + lo) < 1e-5 && lo < 0 && arm.lo < lo && arm.hi > hi &&
          parts.slice(0, i).some(p => p.k === 'qatnov') && parts.slice(i + 1).some(p => p.k === 'qatnov')) {
        const lanes = Math.round((hi - lo) / (kind === 'tramvay' ? 3.2 : 3.5));
        if (lanes === 1 || lanes === 2) return { index, kind, half: (hi - lo) / 2, lanes };
      }
    }
    lo = hi;
  }
  return null;
}

const empty = (issue?: TransitRing['issue']): TransitRing =>
  ({ coupled: [], half: 0, cut: [], ...(issue ? { issue } : {}) });

/** Markaziy orolchani kesgan tasmalar. Kirish va chiqish kesimlarida eni aynan
 * profilga teng; egri qismda doimiy. Avval moslikni tekshiramiz, soʻng chizamiz. */
export function transitRing(e: EndShape, arms: Arm[], mode: Mode, bus: Buf, tram: Buf, marks: Buf): TransitRing {
  if (mode === 'around') return empty();
  const candidates = arms.map(median).filter((p): p is Median => !!p);
  if (!candidates.length && mode === 'auto') return empty();
  if (candidates.length < 2) return empty('pair');
  if (candidates.length > 2) return empty('ambiguous');
  const [first, second] = candidates;
  const { kind, lanes } = first;
  const half = Math.max(first.half, second.half);
  if (kind !== second.kind || lanes !== second.lanes || half > Math.min(first.half, second.half) * 1.35)
    return empty('pair');

  const a = arms[first.index], b = arms[second.index];
  if (a.bent || b.bent) return empty('space');
  const angle = b.a - a.a - Math.PI;
  const turn = Math.atan2(Math.sin(angle), Math.cos(angle));
  const delta = Math.abs(turn), straight = delta <= Math.PI / 6 + 1e-8;
  if ((mode === 'through' && !straight) || (mode === 'turn' && straight)) return empty('pair');

  const radius = (p: XY) => Math.hypot(p[0] - e.at[0], p[1] - e.at[1]);
  const R = radius(e.carriage[0]), r = e.island?.length ? radius(e.island[0]) : 0;
  // Urinish nuqtalari halqaning tashqi chetida. Eng ichki iz radiusi uchun
  // eskiz filtri (Galway Public Transport Feasibility Study §9.5.1), mahalliy norma emas.
  const rc = delta < 1e-7 ? Infinity : R / Math.tan(delta / 2);
  const innerTrack = rc - (lanes === 2 ? half / 2 : 0);
  const off = R * Math.tan(delta / 4); // yoy oʻrtasining orol markazidan uzoqligi
  if (e.paint || r < off + half + 1 || innerTrack < (kind === 'tramvay' ? 20 : 12) ||
      Math.min(a.len, b.len) < R + 0.4) return empty('radius');

  // x kesim markazi boʻylab, y harakatning chap tomoniga. Kesimlar barcha
  // qatlamlar uchun umumiy, shu sababdan birikmada tirqish qolmaydi.
  const sections: { at: (y: number) => XY; w: number }[] = [];
  const approach = (arm: Arm, end: Median, sign: number) => {
    const steps = Math.max(1, Math.ceil((arm.len - R) / 2));
    for (let i = 0; i <= steps; i++) {
      const t = sign < 0 ? 1 - i / steps : i / steps;
      const x = R + t * (arm.len - R);
      const w = half + (end.half - half) * t * t * (3 - 2 * t);
      sections.push({ at: y => arm.at(x, sign * y), w });
    }
  };
  approach(a, first, -1);
  if (!Number.isFinite(rc)) {
    // Diametr boʻylab ham qadam 2 m dan oshmasin. Aks holda markazda
    // bitta 44 m chiziq qoladi yoki u butunlay uziladi.
    const steps = Math.ceil(R);
    for (let i = 1; i < steps; i++) {
      const x = R * (1 - 2 * i / steps);
      sections.push({ at: y => a.at(x, -y), w: half });
    }
  } else {
    const steps = Math.max(Math.ceil(delta / (Math.PI / 48)), Math.ceil(rc * delta / 2));
    const signedR = Math.sign(turn) * rc;
    for (let i = 1; i < steps; i++) {
      const t = turn * i / steps, sn = Math.sin(t), cs = Math.cos(t);
      const x = R - signedR * sn, y0 = -signedR * 2 * Math.sin(t / 2) ** 2;
      sections.push({ at: y => a.at(x + y * sn, y0 - y * cs), w: half });
    }
  }
  approach(b, second, 1);

  const left = sections.map(s => s.at(s.w)), right = sections.map(s => s.at(-s.w));
  const buf = kind === 'tramvay' ? tram : bus;
  for (let i = 1; i < sections.length; i++) {
    const p = sections[i - 1], q = sections[i];
    buf.quad(left[i - 1], right[i - 1], right[i], left[i]);
    const stripe = (k: number, d: number, w: number) => {
      const u = k * p.w + d, v = k * q.w + d;
      marks.quad(p.at(u - w), p.at(u + w), q.at(v + w), q.at(v - w));
    };
    if (kind === 'tramvay') {
      // Ikki ingichka chiziq relslarni shartli koʻrsatadi.
      for (const k of lanes === 2 ? [-0.5, 0.5] : [0]) {
        stripe(k, -0.7, 0.07);
        stripe(k, 0.7, 0.07);
      }
    } else if (lanes === 2 && i % 2) stripe(0, 0, 0.07);
  }
  return { coupled: [first.index, second.index], kind, half, cut: [[...left, ...right.reverse()]] };
}
