/**
 * Koʻchasoz → Render: ZONA PASPORTI va ID-xarita (16.12.2026 prototip, egasi: «zonalarga oʻz ID si boʻlishi kerak»).
 * Muammo: AI render koʻcha tasmalarini rasmdan taxmin qiladi — yashil bufer va ajratuvchi rangi deyarli bir xil, shuning uchun
 * bir tomonda velo yoʻlak toʻgʻri, ikkinchi tomonda ustiga yashil zona chiqadi; oʻtish joyi uziladi.
 * Yechim: Koʻchasoz zonalarni aniq biladi (tur, en, tartib) — har zona ID oladi (V1, V2, Y1…), shu kadrning oʻzida har zona
 * tekis rangda chiziladi (ID-xarita, rasm bilan piksel-piksel bir xil) va roʻyxat promptga boradi. Xarita keyin tekshirishda ham ishlatiladi.
 * Chizmadagi har zona yoʻli `data-zn` belgisi bilan keladi (boards/b.ts): z<i> — i-zona yuzasi, x<i> — i-zonadagi oʻtish joyi.
 */

export type ZType = 'front' | 'piy' | 'mebel' | 'yash' | 'velo' | 'park' | 'qat' | 'bus' | 'tram' | 'med' | 'ariq' | 'kanal';
export interface Zone {
  /** ID: tur harfi + chapdan oʻngga tartib raqami (V1 — chapdagi velo yoʻlak) */ id: string;
  /** els dagi oʻrni */ i: number; t: ZType | string; side: 'chap' | 'oʻrta' | 'oʻng'; w: number;
  /** ID-xaritadagi rang (#rrggbb) */ c: string;
  /** oʻtish joyi shu zonani kesib oʻtsa: 'zebra' | 'plita' */ x?: 'zebra' | 'plita';
}

/** Tur → [harf, asosiy rang (HSL tus, toʻyinganlik), modelga tavsif, qoida] */
const KIND: Record<string, [string, number, number, string, string]> = {
  piy: ['P', 50, 100, 'sidewalk', 'grey or beige paving for people; no cars, no planting beds'],
  front: ['F', 30, 100, 'frontage strip in front of buildings', 'paving with cafe terraces or entrances'],
  mebel: ['J', 25, 55, 'furniture / technical strip', 'paving with lamps, benches, bike racks; tree pits only where trees are drawn'],
  yash: ['Y', 120, 100, 'green buffer strip', 'lawn, shrubs and trees'],
  med: ['A', 150, 100, 'median strip between carriageways', 'lawn or low planting with trees where drawn'],
  velo: ['V', 0, 100, 'bike lane', 'red- or green-painted asphalt with bicycle symbols and white edge lines; NO plants, NO grass, NO paving slabs on it'],
  park: ['T', 275, 100, 'parking lane', 'asphalt with parking bays and parked cars'],
  qat: ['Q', 0, 0, 'traffic lane', 'dark asphalt with lane markings, cars only'],
  bus: ['B', 225, 100, 'bus lane', 'asphalt, red or marked "BUS"'],
  tram: ['R', 185, 100, 'tram track', 'track bed with two rails'],
  ariq: ['S', 205, 70, 'irrigation ditch (ariq)', 'narrow open water channel'],
  kanal: ['K', 210, 100, 'canal', 'open water'],
};
export const ZONE_LETTERS = Object.fromEntries(Object.entries(KIND).map(([k, v]) => [k, v[0]]));

const hex = (h: number, s: number, l: number): string => {
  const a = s / 100 * Math.min(l / 100, 1 - l / 100), f = (n: number) => { const k = (n + h / 30) % 12; return Math.round(255 * (l / 100 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); };
  return '#' + [f(0), f(8), f(4)].map(v => v.toString(16).padStart(2, '0')).join('');
};
/** Bir turdagi N-zona: tus bir xil, yorqinlik almashadi — model uchun «bir oila», tekshiruvchi uchun aniq farq */
const LIGHT = [50, 32, 68, 24, 76, 40];
const LIGHT_Q = [28, 40, 20, 48, 34, 44];   // qatnov: kulrang (oq — oʻtish joyi, qora — obyekt bilan adashmasin)
export const CROSS_C = '#ffffff', OTHER_C = '#000000';

/** els → zona pasporti. zSpan — oʻtish joyi qamrovi (boards/b.ts zSpanOf bilan bir xil qoida) */
export function zonesOf(els: [string, number, Record<string, unknown>?][]): Zone[] {
  const n: Record<string, number> = {}, total = els.reduce((s, e) => s + e[1], 0);
  const span = zSpan(els);
  let acc = 0;
  return els.map((e, i) => {
    const [t, w] = e, k = KIND[t] ?? ['X', 0, 0, t, ''], j = (n[t] = (n[t] ?? 0) + 1) - 1;
    const cx = acc + w / 2; acc += w;
    const side = cx < total * 0.42 ? 'chap' : cx > total * 0.58 ? 'oʻng' : 'oʻrta';
    const c = t === 'qat' ? hex(0, 0, LIGHT_Q[j % LIGHT_Q.length]) : hex(k[1], k[2], LIGHT[j % LIGHT.length]);
    const x = span && i > span[0] && i < span[1] ? crossKind(t) : '';
    return { id: `${k[0]}${j + 1}`, i, t, side, w, c, ...(x ? { x } : {}) };
  });
}
function zSpan(els: [string, number, Record<string, unknown>?][]): [number, number] | null {
  if (!els.some(q => q[2] && (q[2] as { zebra?: boolean }).zebra)) return null;
  const RZ = new Set(['qat', 'bus', 'park', 'tram']); let fr = -1, lr = -1;
  els.forEach((e, i) => { if (RZ.has(e[0])) { if (fr < 0) fr = i; lr = i; } });
  if (fr < 0) return null;
  let a = -1, b = els.length;
  for (let i = fr - 1; i >= 0; i--) if (els[i][0] === 'piy') { a = i; break; }
  for (let j = lr + 1; j < els.length; j++) if (els[j][0] === 'piy') { b = j; break; }
  return [a, b];
}
const crossKind = (t: string): '' | 'zebra' | 'plita' => (['qat', 'bus', 'park', 'velo'].includes(t) ? 'zebra' : t === 'kanal' || t === 'piy' ? '' : 'plita');

/** Zona pasporti matni uchun chegara — server (render/prompt.js MAX_HINT) bilan bir xil */
export const MAX_ZONES_TEXT = 1500;
/**
 * Modelga roʻyxat: ZONES (tomon boʻyicha, ID en rang) → TYPES (har tur bir marta) → RULES.
 * Tavsif har tur uchun bir marta — 15 zonali koʻcha ham chegaraga sigʻadi (16.12: 900 da kesilib qolardi).
 */
export function zonesText(zs: Zone[]): string {
  const m = (w: number) => `${Number(w.toFixed(2))}m`;
  const sides = (['chap', 'oʻrta', 'oʻng'] as const).map(sd => [sd, zs.filter(z => z.side === sd)] as const).filter(([, a]) => a.length);
  const SD: Record<string, string> = { chap: 'left side', 'oʻrta': 'centre', 'oʻng': 'right side' };
  const list = sides.map(([sd, a]) => `${SD[sd]}: ${a.map(z => `${z.id} ${m(z.w)} ${z.c}`).join(', ')}`).join('; ');
  const types = [...new Set(zs.map(z => z.t))].filter(t => KIND[t]).map(t => `${KIND[t][0]} = ${KIND[t][3]}: ${KIND[t][4]}`);
  const cross = zs.filter(z => z.x).map(z => z.id);
  const rules = [
    'zones of the same letter have the same surface on BOTH sides of the street, along their whole length; no zone spills into its neighbour',
    ...(cross.length ? [`white = pedestrian crossing, continuous from kerb to kerb across ${cross.join(', ')} (zebra stripes on lanes and bike lanes, paved refuge on green strips)`] : []),
    'black = buildings, trees, people, vehicles and sky',
  ];
  return `ZONES from left to right (id, width, colour in the zone map): ${list}. TYPES: ${types.join('; ')}. RULES: ${rules.join('; ')}.`.slice(0, MAX_ZONES_TEXT);
}

/**
 * Chizma SVG nusxasini ID-xaritaga aylantirish: zona yuzalari — zona rangida, oʻtish joyi — oq, qolgan hamma narsa (bino, daraxt,
 * odam, transport, yozuvlar) — qora. Konturlar olib tashlanadi, shaffoflik yoʻq — rang aniq qoladi (tekshiruvchi piksel boʻyicha oʻqiydi).
 */
/** cross: 'oq' — oʻtish joyi oq (modelga); 'zona' — oʻz zonasi rangida (tekshiruvchi: piksel qaysi zonada); 'faqat' — faqat oʻtish joyi oq, qolgani qora */
export function zoneSvg(svg: SVGSVGElement, zs: Zone[], cross: 'oq' | 'zona' | 'faqat' = 'oq'): SVGSVGElement {
  const c = svg.cloneNode(true) as SVGSVGElement, byI = new Map(zs.map(z => [z.i, z]));
  c.querySelectorAll('text, .ks-hnd, .ks-uh, .ks-bb, rect[style*="cursor"]').forEach(e => e.remove());
  c.querySelectorAll<SVGElement>('path, rect, circle, ellipse, polygon, polyline, line').forEach(e => {
    const zn = e.getAttribute('data-zn') ?? '', i = Number(zn.slice(1)), z = zn ? byI.get(i) : undefined;
    const isX = zn[0] === 'x';
    const col = cross === 'faqat' ? (isX ? CROSS_C : OTHER_C) : isX ? (cross === 'zona' && z ? z.c : CROSS_C) : z && zn[0] === 'z' ? z.c : OTHER_C;
    const filled = (e.getAttribute('fill') ?? '') !== 'none';
    e.setAttribute('fill', filled ? col : 'none'); e.setAttribute('stroke', filled ? 'none' : col);
    if (!filled && !zn) e.setAttribute('stroke', OTHER_C);
    e.setAttribute('opacity', '1'); e.removeAttribute('stroke-dasharray'); e.setAttribute('shape-rendering', 'crispEdges');
  });
  // fon: oq qogʻoz → qora («zona emas»)
  c.style.background = OTHER_C;
  return c;
}

/** ID-xarita PNG sini oʻqish: har piksel → eng yaqin zona rangi (silliqlangan chetlar «nomaʼlum» boʻlib qoladi). → Int16Array: −1 obyekt/fon, −2 oʻtish joyi, ≥0 zona i */
export function decodeZoneMap(rgba: Uint8ClampedArray | Uint8Array, zs: Zone[], tol = 24): Int16Array {
  const pal = zs.map(z => [parseInt(z.c.slice(1, 3), 16), parseInt(z.c.slice(3, 5), 16), parseInt(z.c.slice(5, 7), 16), z.i]);
  pal.push([255, 255, 255, -2], [0, 0, 0, -1]);
  const out = new Int16Array(rgba.length / 4).fill(-3);
  for (let p = 0, q = 0; p < rgba.length; p += 4, q++) {
    let best = -3, bd = tol * tol * 3;
    for (const [r, g, b, id] of pal) { const d = (rgba[p] - r) ** 2 + (rgba[p + 1] - g) ** 2 + (rgba[p + 2] - b) ** 2; if (d < bd) { bd = d; best = id; } }
    out[q] = best;
  }
  return out;
}
