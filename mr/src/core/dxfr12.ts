/**
 * Toʻliq DXF ning R12 (AC1009) nusxasi — AutoCAD ning istalgan versiyasi ochadi (16.12, egasi: AutoCAD DXF 2007 ni umuman ochmadi).
 * Manba — toDxfFull ning DXF 2007 chiqishi (kutubxona yozgan juftliklar). R12 da yoʻq narsalar:
 *  - HATCH → SOLID uchburchaklar (teshiklar hisobga olinadi; shtrixli ANSI31 — faqat chegarasi qoladi);
 *  - true color → eng yaqin AutoCAD rangi (ACI 1–255);
 *  - LWPOLYLINE → POLYLINE/VERTEX/SEQEND (balandlik, qalinlik, kenglik saqlanadi);
 *  - qatlam nomi — ASCII (oʻzbekcha ʻ va tire olib tashlanadi), kirill — \U+XXXX (eski «Reja va hajmlar» DXF kabi).
 */
type Pair = [string, string];
type Rec = Pair[];

const recs = (src: string): Rec[] => {
  const s = src.replace(/\r\n/g, '\n').split('\n'), out: Rec[] = []; let cur: Rec | null = null;
  for (let i = 0; i + 1 < s.length; i += 2) {
    const k = s[i].trim(), v = s[i + 1];
    if (k === '0') { cur = [[k, v]]; out.push(cur); } else if (cur) cur.push([k, v]);
  }
  return out;
};
const get = (r: Rec, k: string) => r.find(p => p[0] === k)?.[1];

/** AutoCAD rang palitrasi (ACI): 1–9 asosiy, 10–249 rang gʻildiragi (24 tus × 10 daraja), 250–255 kulrang */
const ACI: number[] = (() => {
  const p: number[] = new Array(256).fill(0);
  const base = [0, 0xff0000, 0xffff00, 0x00ff00, 0x00ffff, 0x0000ff, 0xff00ff, 0xffffff, 0x808080, 0xc0c0c0];
  base.forEach((c, i) => { p[i] = c; });
  const V = [1, 1, 0.8, 0.8, 0.6, 0.6, 0.5, 0.5, 0.3, 0.3];
  for (let h = 0; h < 24; h++) for (let k = 0; k < 10; k++) {
    const hue = h * 15, s = k % 2 ? 0.5 : 1, v = V[k];
    const f = (n: number) => { const kk = (n + hue / 60) % 6; return v - v * s * Math.max(0, Math.min(kk, 4 - kk, 1)); };
    p[10 + h * 10 + k] = (Math.round(f(5) * 255) << 16) | (Math.round(f(3) * 255) << 8) | Math.round(f(1) * 255);
  }
  [0x333333, 0x505050, 0x696969, 0x828282, 0xbebebe, 0xffffff].forEach((c, i) => { p[250 + i] = c; });
  return p;
})();
export const nearestAci = (c: number): number => {
  let best = 7, bd = Infinity;
  for (let i = 1; i < 256; i++) {
    if (i === 7) continue; // 7 — fon rangiga qarab oq/qora: aniq rang uchun ishlatilmaydi
    const v = ACI[i], d = 2 * ((v >> 16) - (c >> 16)) ** 2 + 4 * (((v >> 8) & 255) - ((c >> 8) & 255)) ** 2 + 3 * ((v & 255) - (c & 255)) ** 2;
    if (d < bd) { bd = d; best = i; }
  }
  return best;
};

/** R12 qatlam nomi — eski «Reja va hajmlar» DXF dagi kabi qatʼiy: A–Z, 0–9, _ va - (guruh ajratgichi); kirill — \U+ */
export const r12Layer = (s: string) => s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[ʻʼ'’`]/g, '')
  .split(/\s+[-—–]\s+/).map(p => p.replace(/[^A-Za-z0-9\u0400-\u04FF]+/g, '_').replace(/^_+|_+$/g, '')).filter(Boolean).join('-').toUpperCase()
  .replace(/[\u0400-\u04FF]/g, ch => '\\U+' + ch.charCodeAt(0).toString(16).toUpperCase().padStart(4, '0')) || '0';
const esc = (s: string) => s.replace(/[^\x00-\x7f]/g, ch => '\\U+' + ch.charCodeAt(0).toString(16).toUpperCase().padStart(4, '0'));
const num = (v: number) => (Number.isInteger(v) ? String(v) : v.toFixed(4).replace(/0+$/, '').replace(/\.$/, ''));

/** HATCH halqalari (polyline va chiziq qirralari) */
function hatchLoops(r: Rec): [number, number][][] {
  const loops: [number, number][][] = [];
  let i = r.findIndex(p => p[0] === '91');
  const n = i >= 0 ? +r[i][1] : 0;
  for (let l = 0; l < n; l++) {
    i = r.findIndex((p, j) => j > i && p[0] === '92'); if (i < 0) break;
    const type = +r[i][1], pts: [number, number][] = [];
    if (type & 2) {
      const c = r.findIndex((p, j) => j > i && p[0] === '93'), cnt = +r[c][1];
      let j = c + 1;
      while (pts.length < cnt && j < r.length) { if (r[j][0] === '10' && r[j + 1]?.[0] === '20') { pts.push([+r[j][1], +r[j + 1][1]]); j += 2; } else j++; }
      i = j - 1;
    } else {
      const c = r.findIndex((p, j) => j > i && p[0] === '93'), cnt = +r[c][1];
      let j = c + 1, e = 0;
      while (e < cnt && j < r.length) { if (r[j][0] === '10' && r[j + 1]?.[0] === '20') { pts.push([+r[j][1], +r[j + 1][1]]); e++; j += 2; } else j++; }
      i = j - 1;
    }
    if (pts.length >= 3) loops.push(pts);
  }
  return loops;
}
const area = (r: [number, number][]) => { let a = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += (r[j][0] - r[i][0]) * (r[j][1] + r[i][1]); return a / 2; };
const inside = (p: [number, number], r: [number, number][]) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, yi] = r[i], [xj, yj] = r[j]; if ((yi > p[1]) !== (yj > p[1]) && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) c = !c; } return c; };

export async function toR12(src2007: string): Promise<string> {
  const { ShapeUtils, Vector2 } = await import('three');
  const R = recs(src2007), out: string[] = [];
  const w = (...kv: (string | number)[]) => { for (let i = 0; i < kv.length; i += 2) out.push(String(kv[i]), typeof kv[i + 1] === 'number' ? num(kv[i + 1] as number) : String(kv[i + 1])); };
  // qatlamlar: nom → R12 nom, rang
  const layers = new Map<string, { name: string; aci: number; lt: string }>();
  const used = new Set<string>();
  for (const r of R.filter(r => r[0][1] === 'LAYER')) {
    const src = get(r, '2') ?? '0'; let name = r12Layer(src);
    for (let k = 2; used.has(name.toUpperCase()); k++) name = `${r12Layer(src)}_${k}`;
    used.add(name.toUpperCase());
    const tc = get(r, '420'), ac = Math.abs(+(get(r, '62') ?? 7)) || 7;
    const lt = (get(r, '6') ?? 'CONTINUOUS').toUpperCase();
    layers.set(src, { name, aci: tc ? nearestAci(+tc) : ac, lt });
  }
  const ltypes = R.filter(r => r[0][1] === 'LTYPE' && !['BYBLOCK', 'BYLAYER', 'CONTINUOUS'].includes((get(r, '2') ?? '').toUpperCase()));
  const L = (n: string | undefined) => layers.get(n ?? '0')?.name ?? r12Layer(n ?? '0');
  const col = (r: Rec): (string | number)[] => { const tc = get(r, '420'), c = get(r, '62'); return tc ? [62, nearestAci(+tc)] : c ? [62, +c] : []; };
  const lt = (r: Rec): (string | number)[] => { const v = get(r, '6'); return v && !['BYLAYER', 'CONTINUOUS'].includes(v.toUpperCase()) ? [6, v.toUpperCase()] : []; };

  // obyektlar
  let ext = [Infinity, Infinity, -Infinity, -Infinity];
  const grow = (x: number, y: number) => { if (isFinite(x) && isFinite(y)) ext = [Math.min(ext[0], x), Math.min(ext[1], y), Math.max(ext[2], x), Math.max(ext[3], y)]; };
  const ents: string[] = [];
  const W = (...kv: (string | number)[]) => { for (let i = 0; i < kv.length; i += 2) ents.push(String(kv[i]), typeof kv[i + 1] === 'number' ? num(kv[i + 1] as number) : String(kv[i + 1])); };
  const es = R.findIndex(r => r[0][1] === 'SECTION' && r[1]?.[1] === 'ENTITIES');
  for (let i = es + 1; i < R.length && R[i][0][1] !== 'ENDSEC'; i++) {
    const r = R[i], type = r[0][1], ly = L(get(r, '8'));
    if (type === 'LWPOLYLINE') {
      const pts: [number, number][] = []; for (let j = 0; j + 1 < r.length; j++) if (r[j][0] === '10' && r[j + 1][0] === '20') pts.push([+r[j][1], +r[j + 1][1]]);
      if (pts.length < 2) continue;
      const elev = +(get(r, '38') ?? 0), th = +(get(r, '39') ?? 0), cw = +(get(r, '43') ?? 0), closed = (+(get(r, '70') ?? 0)) & 1;
      W(0, 'POLYLINE', 8, ly, ...lt(r), ...col(r), 66, 1, 10, 0, 20, 0, 30, elev, 70, closed ? 1 : 0);
      if (th) W(39, th); if (cw) W(40, cw, 41, cw);
      for (const p of pts) { W(0, 'VERTEX', 8, ly, 10, p[0], 20, p[1], 30, elev); grow(p[0], p[1]); }
      W(0, 'SEQEND', 8, ly);
    } else if (type === 'HATCH') {
      if (get(r, '70') !== '1') continue; // shtrix (ANSI31) — chegarasi alohida chiziq sifatida bor
      const loops = hatchLoops(r).map(l => (area(l) < 0 ? l.slice().reverse() : l));
      // tashqi halqa (eng kattasi) va uning ichidagi teshiklar; qolgan tashqi halqalar — alohida
      const sorted = loops.slice().sort((a, b) => Math.abs(area(b)) - Math.abs(area(a)));
      const outers: { o: [number, number][]; holes: [number, number][][] }[] = [];
      for (const l of sorted) {
        const host = outers.find(g => inside(l[0], g.o) && !g.holes.some(h => inside(l[0], h)));
        if (host) host.holes.push(l); else outers.push({ o: l, holes: [] });
      }
      const c = col(r);
      for (const g of outers) {
        const o = g.o.map(p => new Vector2(p[0], p[1])), hs = g.holes.map(h => h.map(p => new Vector2(p[0], p[1])));
        let tris: number[][]; try { tris = ShapeUtils.triangulateShape(o, hs); } catch { continue; }
        const all = [...o, ...hs.flat()];
        for (const t of tris) {
          const [a, b, d] = t.map(k => all[k]); if (!a || !b || !d) continue;
          // SOLID: 4-nuqta tartibi 1-2-4-3; uchburchakda 3 = 4
          W(0, 'SOLID', 8, ly, ...c, 10, a.x, 20, a.y, 30, 0, 11, b.x, 21, b.y, 31, 0, 12, d.x, 22, d.y, 32, 0, 13, d.x, 23, d.y, 33, 0);
        }
        g.o.forEach(p => grow(p[0], p[1]));
      }
    } else if (type === 'TEXT') {
      const x = +(get(r, '10') ?? 0), y = +(get(r, '20') ?? 0), h = +(get(r, '40') ?? 1), s = get(r, '1') ?? '';
      const ha = +(get(r, '72') ?? 0), va = +(get(r, '73') ?? 0), rot = +(get(r, '50') ?? 0);
      W(0, 'TEXT', 8, ly, ...col(r), 10, x, 20, y, 30, +(get(r, '30') ?? 0), 40, h, 1, esc(s.replace(/\\U\+([0-9A-Fa-f]{4})/g, (_, k) => String.fromCharCode(parseInt(k, 16)))));
      if (rot) W(50, rot);
      if (ha || va) W(72, ha, 11, +(get(r, '11') ?? x), 21, +(get(r, '21') ?? y), 31, +(get(r, '31') ?? 0), 73, va);
      grow(x, y);
    } else if (type === 'CIRCLE') {
      const x = +(get(r, '10') ?? 0), y = +(get(r, '20') ?? 0), rad = +(get(r, '40') ?? 1);
      W(0, 'CIRCLE', 8, ly, ...col(r), 10, x, 20, y, 30, +(get(r, '30') ?? 0), 40, rad); grow(x, y);
    } else if (type === 'LINE') {
      W(0, 'LINE', 8, ly, ...col(r), 10, +(get(r, '10') ?? 0), 20, +(get(r, '20') ?? 0), 30, 0, 11, +(get(r, '11') ?? 0), 21, +(get(r, '21') ?? 0), 31, 0);
    }
  }
  if (!isFinite(ext[0])) ext = [0, 0, 100, 100];
  // sarlavha, jadvallar
  w(0, 'SECTION', 2, 'HEADER', 9, '$ACADVER', 1, 'AC1009', 9, '$INSUNITS', 70, 6,
    9, '$EXTMIN', 10, ext[0], 20, ext[1], 30, 0, 9, '$EXTMAX', 10, ext[2], 20, ext[3], 30, 0,
    9, '$LIMMIN', 10, ext[0], 20, ext[1], 9, '$LIMMAX', 10, ext[2], 20, ext[3], 0, 'ENDSEC');
  w(0, 'SECTION', 2, 'TABLES');
  w(0, 'TABLE', 2, 'LTYPE', 70, ltypes.length + 1, 0, 'LTYPE', 2, 'CONTINUOUS', 70, 0, 3, 'Solid line', 72, 65, 73, 0, 40, 0);
  for (const r of ltypes) {
    const d = r.filter(p => p[0] === '49').map(p => +p[1]);
    w(0, 'LTYPE', 2, (get(r, '2') ?? '').toUpperCase(), 70, 0, 3, get(r, '3') ?? '', 72, 65, 73, d.length, 40, d.reduce((a, b) => a + Math.abs(b), 0));
    for (const v of d) w(49, v);
  }
  w(0, 'ENDTAB');
  const lyList = [...layers.values()].filter(l => l.name !== '0');
  w(0, 'TABLE', 2, 'LAYER', 70, lyList.length + 1, 0, 'LAYER', 2, '0', 70, 0, 62, 7, 6, 'CONTINUOUS');
  for (const l of lyList) w(0, 'LAYER', 2, l.name, 70, 0, 62, l.aci, 6, ltypes.some(r => (get(r, '2') ?? '').toUpperCase() === l.lt) ? l.lt : 'CONTINUOUS');
  w(0, 'ENDTAB');
  w(0, 'TABLE', 2, 'STYLE', 70, 1, 0, 'STYLE', 2, 'STANDARD', 70, 0, 40, 0, 41, 1, 50, 0, 71, 0, 42, 2.5, 3, 'txt', 4, '', 0, 'ENDTAB');
  w(0, 'ENDSEC', 0, 'SECTION', 2, 'ENTITIES');
  // obyektlar soni katta (millionlab qator) — push(...) emas, alohida birlashtiriladi
  return [out.join('\r\n'), ...(ents.length ? [ents.join('\r\n')] : []), '0\r\nENDSEC\r\n0\r\nEOF'].join('\r\n') + '\r\n';
}
