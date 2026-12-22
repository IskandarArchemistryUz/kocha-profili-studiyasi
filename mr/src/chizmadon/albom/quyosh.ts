/**
 * Albom (TIA): «Quyosh va soya» sahifasi (17.12, albom kanvasidagi 9-sahifa uslubida, renderlarsiz).
 * Katta reja — yer sathi insolyatsiyasi: Lab «Quyosh» qadamidagi «Insolyatsiya xaritasi (uchastka)» natijasi (loyiha va atrofdagi binolar
 * soyasi bilan). Sahifa uni oʻzi hisoblamaydi (ogʻir va tanga bilan) — hisoblanmagan boʻlsa rejada 22 mart soya izlari chiqadi.
 * Oʻngda quyosh yoʻli (core/sun), pastda 22 dekabr, 22 mart va 22 iyun soya izlari (10:00, 12:30, 15:00; faqat loyiha binolari)
 * va ochiq joylarning (uchastka − binolar − koʻchalar) uchala paytda ham soyada qolgan ulushi — uchta quyosh holati, arzon hisob.
 * Meʼyorlar Lab natijalaridan: insol-territory (95-band), hovli-79-3, west-facing (15-band), quyosh-116.
 */
import { tf } from '../../i18n';
import type { Project } from '../../core/doc';
import { frame } from '../../core/geo';
import { bLevels } from '../../core/levels';
import { corridor, pointIn } from '../../core/plan';
import { profileById, profileWidth } from '../../core/profiles';
import { sunPosition, localToUtc, localToUtcAt, insolation, type Prism } from '../../core/sun';
import { INK, MUT, NEG, PAPER, G1, G2, G3, PW, PH, n2, num, tx, tw, para, mtable, fnotes } from './uslub';
import { rejaBurchagi, burgich, strelka } from './burchak';

type XY = [number, number];
export interface QuGrid { pts: XY[]; hours: Float32Array; cell: number; date: string; stale: boolean }
export interface QuRule { id: string; status: string; value?: number; limit?: string; unit?: string; bids?: string[]; segs?: [XY, XY][] }
export interface QuIn { doc: Project; rules: QuRule[]; grid: QuGrid | null }

/** sanalar: eng qisqa kun, tengkunlik (meʼyor davri boshi), eng uzun kun */
const DATES: [string, string][] = [['12-22', '22 dekabr'], ['03-22', '22 mart'], ['06-22', '22 iyun']];
const TIMES = [10, 12.5, 15];
/** quyoshli soatlar sinflari — bitta rang (koʻk-kulrang): qancha toʻq — shuncha kam quyosh */
const CLS: [number, string, string][] = [[0, '#3f5b6f', '< 1 soat'], [1, '#6e8da1', '1–3 soat'], [3, '#9eb5c4', '3–6 soat'], [6, '#cddbe3', '6–9 soat'], [9, '#f1f4f5', '9 soatdan koʻp']];
const SH = '#58778c';
const cls = (h: number) => { let k = 0; CLS.forEach(([t], i) => { if (h >= t) k = i; }); return k; };
const area = (r: XY[]) => { let a = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += r[j][0] * r[i][1] - r[i][0] * r[j][1]; return a / 2; };
const ccw = (r: XY[]) => (area(r) < 0 ? r.slice().reverse() : r);
const dateName = (md: string) => DATES.find(d => d[0] === md)?.[1] ?? (md === '09-22' ? '22 sentabr' : md.split('-').reverse().join('.'));

/** bino soyasi tekis yerda: iz, siljigan iz va har qirraning toʻrtburchagi (hammasi bir yoʻnalishda — nonzero bilan birlashadi) */
function shadow(r: XY[], v: XY): XY[][] {
  const s = r.map(p => [p[0] + v[0], p[1] + v[1]] as XY), out = [ccw(r), ccw(s)];
  for (let i = 0; i < r.length; i++) { const j = (i + 1) % r.length, q: XY[] = [r[i], r[j], s[j], s[i]]; if (Math.abs(area(q)) > 0.01) out.push(ccw(q)); }
  return out;
}

interface Bld { id: string; r: XY[]; top: number; fl: number }
interface Pre {
  blds: Bld[]; site: XY[][]; corr: XY[][];
  /** sana × vaqt: quyosh holati va soya siljishi (m) */
  sun: { alt: number; az: number; v: XY | null }[][];
  noon: number[]; dayH: number[]; shade: (number | null)[];
  /** quyosh yoʻli: har sana uchun 10 daqiqalik nuqtalar (balandlik > 0) va butun soatlar */
  path: { t: number; alt: number; az: number }[][];
}
let memo: { k: unknown[]; v: Pre } | null = null;

function pre(doc: Project): Pre {
  const k = [doc.buildings, doc.site, doc.streets, doc.origin, doc.settings];
  if (memo && memo.k.every((x, i) => x === k[i])) return memo.v;
  const fr = frame(doc.origin), L = (r: [number, number][]) => r.map(p => fr.toLocal(p) as XY), lat = doc.origin[1], lng = doc.origin[0];
  const blds: Bld[] = doc.buildings.filter(b => b.floors > 0 && b.footprint.length >= 3).map(b => ({ id: b.id, r: L(b.footprint as [number, number][]), top: bLevels(doc.settings, b).top, fl: b.floors }));
  const site = doc.site ? doc.site.rings.map(r => L(r as [number, number][])) : [];
  const corr = doc.streets.flatMap(s => { try { return corridor(L(s.axis as [number, number][]), profileWidth(profileById(s.profile)) / 2).map(q => q[0] as XY[]); } catch { return []; } });
  const RAD = Math.PI / 180;
  // mahalliy vaqt farqi har sana uchun bir marta (IANA hisobi qimmat), keyin oddiy son bilan
  const tzH = DATES.map(([md]) => { const [m, d] = md.split('-').map(Number); return (Date.UTC(2026, m - 1, d, 12) - localToUtcAt(2026, m, d, 12, lat, lng).getTime()) / 3600000; });
  const at = (di: number, h: number) => { const [m, d] = DATES[di][0].split('-').map(Number); return sunPosition(localToUtc(2026, m, d, h, tzH[di]), lat, lng); };
  const sun = DATES.map((_, di) => TIMES.map(h => {
    const p = at(di, h), t = Math.tan(Math.max(p.alt, 0.1) * RAD);
    return { alt: p.alt, az: p.az, v: p.alt > 2 ? [-Math.sin(p.az * RAD) / t, -Math.cos(p.az * RAD) / t] as XY : null };
  }));
  // 5 daqiqalik qadam: tushdagi balandlik, kun uzunligi (quyosh 3° dan baland — Lab daySteps chegarasi), quyosh yoʻli chizigʻi
  const noon: number[] = [], dayH: number[] = [], path: Pre['path'] = [];
  DATES.forEach((_, di) => {
    let mx = -90, n3 = 0; const pp: Pre['path'][number] = [];
    for (let k = 0; k < 288; k++) {
      const t = k / 12, p = at(di, t);
      mx = Math.max(mx, p.alt); if (p.alt > 3) n3++;
      if (k % 2 === 0 && p.alt > 0) pp.push({ t, alt: p.alt, az: p.az });
    }
    noon.push(mx); dayH.push(n3 / 12); path.push(pp);
  });
  // ochiq joylar: uchastka ichida, bino va koʻcha koridoridan tashqari; ~3 000 nuqta
  let shade: (number | null)[] = DATES.map(() => null);
  if (site.length && blds.length) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const [x, y] of site[0]) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    const g = Math.max(2, Math.sqrt(((x1 - x0) * (y1 - y0)) / 3000)), pts: XY[] = [];
    for (let x = x0 + g / 2; x < x1; x += g) for (let y = y0 + g / 2; y < y1; y += g) {
      const p: XY = [x, y];
      if (pointIn(p, site) && !blds.some(b => pointIn(p, [b.r])) && !corr.some(c => pointIn(p, [c]))) pts.push(p);
    }
    if (pts.length) {
      const prisms: Prism[] = blds.map(b => ({ ring: b.r, top: b.top })), z = pts.map(() => 0), top = Math.max(...blds.map(b => b.top));
      shade = sun.map(ts => {
        const steps = ts.filter(t => t.alt > 2).map(t => ({ alt: t.alt, az: t.az, dt: 1 }));
        if (!steps.length) return 1;
        // nur faqat eng baland bino soyasi yetadigan masofagacha tekshiriladi (sukut 400 m — 10 barobar sekin)
        const reach = (top + 1) / Math.tan(Math.min(...steps.map(t => t.alt)) * RAD) + 20;
        const h = insolation(pts, z, prisms, steps, Math.min(400, reach));
        let n = 0; h.forEach(v => { if (v < 0.5) n++; });
        return n / pts.length;
      });
    }
  }
  const v = { blds, site, corr, sun, noon, dayH, shade, path };
  memo = { k, v };
  return v;
}

/** gʻarbga qaragan uzun fasadlar (tashqi normal 200–290°, eng uzun qirraning yarmidan uzun) */
function westEdges(r: XY[]): [XY, XY][] {
  const R = ccw(r), Ls = R.map((p, i) => { const q = R[(i + 1) % R.length]; return Math.hypot(q[0] - p[0], q[1] - p[1]); }), mx = Math.max(...Ls), out: [XY, XY][] = [];
  R.forEach((p, i) => {
    const q = R[(i + 1) % R.length], dx = q[0] - p[0], dy = q[1] - p[1], az = ((Math.atan2(dy, -dx) * 180) / Math.PI + 360) % 360;   // tashqi normal (dy, −dx)
    if (Ls[i] >= mx * 0.5 && az >= 200 && az <= 290) out.push([p, q]);
  });
  return out;
}

/** reja maydoni: koordinatalar → sahifa (B — reja burchagi: albom rejalari kabi varaq boʻylab, burchak.ts) */
function fit(pts: XY[], x: number, y: number, w: number, h: number, pad: number, B: (p: XY) => XY) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [a, b] of pts.map(B)) { x0 = Math.min(x0, a); y0 = Math.min(y0, b); x1 = Math.max(x1, a); y1 = Math.max(y1, b); }
  const k = Math.min(w / (x1 - x0 + 2 * pad), h / (y1 - y0 + 2 * pad)), ox = x + (w - (x1 - x0 + 2 * pad) * k) / 2, oy = y + (h - (y1 - y0 + 2 * pad) * k) / 2;
  const P = (p: XY): XY => { const q = B(p); return [ox + (q[0] - x0 + pad) * k, oy + (y1 + pad - q[1]) * k]; };
  const d = (rs: XY[][]) => rs.map(r => `M${r.map(p => { const q = P(p); return `${n2(q[0])} ${n2(q[1])}`; }).join('L')}Z`).join('');
  return { k, P, d };
}

export function quyoshPage(Q: QuIn, tr: (s: string) => string, uid = 'qu'): string | null {
  const { doc } = Q, S = pre(doc); if (!S.blds.length) return null;
  const o: string[] = [], rule = (id: string) => Q.rules.find(r => r.id === id);
  const grid = Q.grid && Q.grid.pts.length ? Q.grid : null, gName = grid ? dateName(grid.date) : '';
  const west = rule('west-facing'), wIds = new Set(west && (west.value ?? 0) > 0 ? west.bids ?? [] : []);
  const yard = rule('hovli-79-3'), terr = rule('insol-territory'), pv = rule('quyosh-116');
  const X0 = 0, LW = 270, MX = 300, MW = 560, MY = 40, MH = 395, RX = 890, RW = PW - RX, BY = 462;
  const pct = (v: number) => num(v * 100, 0);
  /* ---------- chap: xulosa ---------- */
  const lead: string[] = [];
  if (grid) {
    let m = 0; grid.hours.forEach(v => { m += v; });
    lead.push(tf(tr('Yer sathining insolyatsiyasi Lab hisobidan (${d}): oʻrtacha ${h} soat quyosh.'), { d: gName, h: num(m / grid.hours.length, 1) }));
    if (grid.stale) lead.push(tr('Binolar oʻzgargan — xaritani «Quyosh» qadamida qayta hisoblang.'));
  } else lead.push(tr('Yer sathi insolyatsiyasi hali hisoblanmagan («Quyosh» qadamida «Insolyatsiya xaritasi (uchastka)»); rejada 22 mart soya izlari.'));
  if (S.shade[1] != null) lead.push(tf(tr('22 martda ochiq joylarning ${p} % i 10:00, 12:30 va 15:00 da ham soyada.'), { p: pct(S.shade[1]) }));
  if (wIds.size) lead.push(tf(tr('${a} ta seksiyaning uzun fasadi gʻarbga qaragan.'), { a: west!.value ?? wIds.size }));
  const LP = para(X0, 0, LW, lead.join(' '), { fs: 13, lh: 19 });
  o.push(LP.svg);
  /* ---------- markaz: katta reja ---------- */
  const rot = rejaBurchagi(S.site[0]), RB = burgich(rot), F = fit([...S.site.flat(), ...S.blds.flatMap(b => b.r)], MX, MY, MW, MH, 4, RB), P = F.P;
  o.push(tx(MX, 11, grid ? tf(tr('Yer sathi insolyatsiyasi, ${d}'), { d: gName }) : tf(tr('Soya izlari, ${d}: 10:00, 12:30 va 15:00'), { d: '22 mart' }), { fs: 11, w: 600 }),
    tx(MX, 27, grid ? (grid.stale ? tr('Binolar oʻzgargan: xarita eski binolar boʻyicha.') : tr('Loyiha va atrofdagi binolar soyasi bilan, 15 daqiqalik qadam.')) : tr('Faqat loyiha binolari; atrofdagi binolar hisobga olinmagan.'), { fs: 10, c: grid?.stale ? NEG : MUT }));
  let g = `<defs><clipPath id="${uid}-m"><rect x="${MX}" y="${MY}" width="${MW}" height="${MH}"/></clipPath></defs><g clip-path="url(#${uid}-m)">`;
  if (grid) {
    // katakchalar: ustun boʻyicha bir xil sinfdagi qoʻshnilar bitta toʻrtburchak (SVG yengil)
    const col = new Map<number, number[]>();
    grid.pts.forEach((p, i) => { const c = Math.round(p[0] / grid.cell); (col.get(c) ?? col.set(c, []).get(c)!).push(i); });
    const ce = grid.cell, ov = 0.8 / F.k;   // ustunlar orasida oq tirqish qolmasin
    for (const ids of col.values()) {
      ids.sort((a, b) => grid.pts[a][1] - grid.pts[b][1]);
      let s = 0;
      for (let i = 1; i <= ids.length; i++) {
        const a = ids[i - 1], b = ids[i];
        if (i < ids.length && cls(grid.hours[b]) === cls(grid.hours[a]) && Math.abs(grid.pts[b][1] - grid.pts[a][1] - ce) < ce * 0.3) continue;
        const p0 = grid.pts[ids[s]], p1 = grid.pts[a], x0 = p0[0] - ce / 2, x1 = p0[0] + ce / 2 + ov, y0 = p0[1] - ce / 2 - ov, y1 = p1[1] + ce / 2;
        g += `<path d="${F.d([[[x0, y1], [x1, y1], [x1, y0], [x0, y0]]])}" fill="${CLS[cls(grid.hours[a])][1]}"/>`;
        s = i;
      }
    }
  } else {
    g += `<path d="${F.d(S.corr)}" fill="${G1}"/>`;
    S.sun[1].forEach(t => { if (t.v) g += `<path d="${S.blds.map(b => F.d(shadow(b.r, [t.v![0] * b.top, t.v![1] * b.top]))).join('')}" fill="${SH}" opacity=".28"/>`; });
  }
  g += `<path d="${F.d(S.site)}" fill="none" stroke="${G3}" stroke-width=".8" stroke-dasharray="4 3"/>`;
  g += S.blds.map(b => `<path d="${F.d([b.r])}" fill="#ffffff" stroke="${INK}" stroke-width=".5"/>`).join('');
  for (const b of S.blds) if (wIds.has(b.id)) for (const [a, c] of westEdges(b.r)) { const p = P(a), q = P(c); g += `<path d="M${n2(p[0])} ${n2(p[1])}L${n2(q[0])} ${n2(q[1])}" stroke="${NEG}" stroke-width="2.2"/>`; }
  // qavatlar soni — iz markazida; koʻp izga sigʻmasa, umuman yozilmaydi (bir-ikkita yolgʻiz raqam chalgʻitardi)
  const flB = S.blds.filter(b => Math.abs(area(b.r)) * F.k * F.k > 140), flN = flB.length * 2 >= S.blds.length;
  if (flN) for (const b of flB) {
    let cx = 0, cy = 0; for (const p of b.r) { cx += p[0]; cy += p[1]; }
    const c = P([cx / b.r.length, cy / b.r.length]); g += tx(c[0], c[1] + 2.5, String(b.fl), { fs: 7, c: MUT, a: 'middle' });
  }
  g += '</g>';
  // yopiq hovli eni (79-band, 3-izoh): Lab natijasidagi oʻlcham chizigʻi
  let fn = 0; const notes: [number, string][] = [];
  if (yard && (yard.status === 'fail' || yard.status === 'review' || yard.status === 'pass')) {
    const need = Number((yard.limit ?? '').match(/(\d+(?:[.,]\d+)?)/)?.[1]?.replace(',', '.') ?? NaN);
    fn++;
    notes.push([fn, yard.status === 'pass' ? tr('ShNQ 2.07.01-23, 79-band, 3-izoh: yopiq hovlilar kengligi meʼyorga mos (Hmax × 2,3).')
      : tf(tr('ShNQ 2.07.01-23, 79-band, 3-izoh: yopiq hovlining eng tori ${a} m, meʼyor ${b} m (Hmax × 2,3).'), { a: num(yard.value ?? 0), b: Number.isFinite(need) ? num(need) : '—' })
        + (yard.status === 'review' ? ' ' + tr('Yarim masofa (7-izoh) insolyatsiya hisobi bilan asoslanadi.') : '')]);
    for (const [a, c] of yard.segs ?? []) {
      const p = P(a), q = P(c), mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2;
      g += `<path d="M${n2(p[0])} ${n2(p[1])}L${n2(q[0])} ${n2(q[1])}" stroke="${INK}" stroke-width=".7"/><circle cx="${n2(p[0])}" cy="${n2(p[1])}" r="1.6" fill="${INK}"/><circle cx="${n2(q[0])}" cy="${n2(q[1])}" r="1.6" fill="${INK}"/>`
        + tx(mx, my - 4, tf(tr('${a} m, meʼyor ${b} m'), { a: num(yard.value ?? 0), b: Number.isFinite(need) ? num(need) : '—' }), { fs: 8, w: 600, a: 'middle', halo: true }).replace(/<\/text>$/, `<tspan dx="1" dy="-4" font-size="6.5">${fn}</tspan></text>`);
    }
  }
  // shimol — ramka ustida, sarlavha qatorida (rejani toʻsmaydi)
  o.push(strelka(MX + MW - 18, 23, rot, tr), `<rect x="${MX}" y="${MY}" width="${MW}" height="${MH}" fill="none" stroke="${G3}" stroke-width=".6"/>`, g);
  /* ---------- chap: shartli belgilar va meʼyorlar ---------- */
  let ly = LP.h + 30;
  o.push(tx(X0, ly, grid ? tf(tr('Quyoshli soatlar, ${d}'), { d: gName }) : tf(tr('Soya, ${d}'), { d: '22 mart' }), { fs: 11, w: 600 }));
  ly += 10;
  const sw = (fill: string, label: string, op = 1) => { o.push(`<rect x="${X0}" y="${n2(ly)}" width="16" height="10" fill="${fill}" fill-opacity="${op}" stroke="${G3}" stroke-width=".6"/>` + tx(X0 + 24, ly + 9, label, { fs: 10 })); ly += 19; };
  if (grid) for (const [, c, l] of [...CLS].reverse()) sw(c, tr(l));
  else { sw(SH, tr('Bir paytda soyada'), 0.28); sw(SH, tr('Ikki paytda soyada'), 0.48); sw(SH, tr('Uchala paytda soyada'), 0.63); }
  if (wIds.size) {
    fn++; notes.push([fn, tf(tr('SanQvaN 0102-25, 15-band: gʻarbga qaragan seksiyalar ${a} / ${b}; yashash xonalarini 200–290° ga qaratish mumkin emas.'), { a: west!.value ?? wIds.size, b: Number(west!.unit?.match(/\d+/)?.[0] ?? 0) || '—' })]);
    o.push(`<path d="M${X0} ${n2(ly + 5)}H${X0 + 16}" stroke="${NEG}" stroke-width="2.2"/>` + tx(X0 + 24, ly + 9, tr('Gʻarbga qaragan uzun fasad'), { fs: 10 }).replace(/<\/text>$/, `<tspan dx="1.5" dy="-4" font-size="7">${fn}</tspan></text>`));
    ly += 19;
  } else if (west?.status === 'pass') { fn++; notes.push([fn, tr('SanQvaN 0102-25, 15-band: gʻarbga qaragan seksiya yoʻq.')]); }
  if (flN) { o.push(tx(X0 + 8, ly + 8.5, '7', { fs: 8, c: MUT, a: 'middle' }) + tx(X0 + 24, ly + 9, tr('Qavatlar soni'), { fs: 10 })); ly += 19; }
  if (terr && terr.status !== 'na' && grid && !grid.stale) {
    fn++; notes.push([fn, (terr.value ?? 0) >= 100 - 1e-6 ? tr('SanQvaN 0102-25, 95-band: uchastka yer sathining hamma joyida kamida 1 soat uzluksiz quyosh bor.')
      : tf(tr('SanQvaN 0102-25, 95-band: uchastka yer sathining ${p} % ida kamida 1 soat uzluksiz quyosh bor; meʼyor hamma joyda talab qiladi.'), { p: num(terr.value ?? 0) })]);
  }
  if (pv && pv.status !== 'na') {
    fn++; notes.push([fn, pv.status === 'pass' ? tr('SanQvaN 0102-25, 116-band: quyosh panellari talab qilingan tomlarda bor.')
      : tf(tr('SanQvaN 0102-25, 116-band: tomda quyosh panellari yetarli emas — ${a} bino.'), { a: pv.value ?? 0 })]);
  }
  if (notes.length) {
    ly += 14;
    o.push(tx(X0, ly, tr('Meʼyor boʻyicha'), { fs: 11, w: 600 }));
    o.push(fnotes(X0, ly + 10, LW, notes.sort((a, b) => a[0] - b[0])).svg);
  }
  /* ---------- oʻng: quyosh yoʻli ---------- */
  const lat = doc.origin[1];
  o.push(tx(RX, 11, tr('Quyosh yoʻli'), { fs: 11, w: 600 }), tx(RX, 27, tf(tr('${a}° shimoliy kenglik'), { a: num(lat, 0) }), { fs: 10, c: MUT }));
  const R = 92, cx = RX + RW / 2, cy = MY + 26 + R, Pp = (alt: number, az: number): XY => { const r = (R * (90 - alt)) / 90, a = (az * Math.PI) / 180; return [cx + r * Math.sin(a), cy - r * Math.cos(a)]; };
  let sp = `<circle cx="${n2(cx)}" cy="${n2(cy)}" r="${R}" fill="none" stroke="${G3}" stroke-width=".7"/>`;
  for (const a of [30, 60]) sp += `<circle cx="${n2(cx)}" cy="${n2(cy)}" r="${n2((R * (90 - a)) / 90)}" fill="none" stroke="${G2}" stroke-width=".6"/>` + tx(cx + 2, cy - (R * (90 - a)) / 90 + 9, `${a}°`, { fs: 7, c: MUT });
  sp += `<path d="M${n2(cx - R)} ${n2(cy)}H${n2(cx + R)}M${n2(cx)} ${n2(cy - R)}V${n2(cy + R)}" stroke="${G2}" stroke-width=".6"/>`;
  sp += tx(cx, cy - R - 5, tr('shimol'), { fs: 8, c: MUT, a: 'middle' }) + tx(cx, cy + R + 11, tr('janub'), { fs: 8, c: MUT, a: 'middle' })
    + tx(cx - R - 4, cy + 3, tr('gʻarb'), { fs: 8, c: MUT, a: 'end' }) + tx(cx + R + 4, cy + 3, tr('sharq'), { fs: 8, c: MUT });
  const AC = ['#4f6d84', INK, '#8a8b84'];
  DATES.forEach(([, nm], di) => {
    const pts: XY[] = [], hrs: [number, XY][] = [];
    for (const p of S.path[di]) { const q = Pp(p.alt, p.az); pts.push(q); if (Math.abs(p.t - Math.round(p.t)) < 1e-6) hrs.push([Math.round(p.t), q]); }
    if (pts.length < 2) return;
    sp += `<path d="M${pts.map(q => `${n2(q[0])} ${n2(q[1])}`).join('L')}" fill="none" stroke="${AC[di]}" stroke-width="${di === 1 ? 1.3 : 1}"/>`;
    for (const [h, q] of hrs) {
      sp += `<circle cx="${n2(q[0])}" cy="${n2(q[1])}" r="${h % 3 === 0 ? 1.9 : 1.1}" fill="${PAPER}" stroke="${AC[di]}" stroke-width=".8"/>`;
      if (di === 0 && (h === 9 || h === 15)) sp += tx(q[0] + (h === 9 ? 4 : -4), q[1] + 10, `${h}:00`, { fs: 7, c: MUT, a: h === 9 ? 'start' : 'end' });
    }
    const nq = Pp(S.noon[di], 180);
    sp += tx(nq[0], nq[1] + 9.5, `${tr(nm)}, ${num(S.noon[di], 0)}°`, { fs: 7.5, c: AC[di], a: 'middle', halo: true });   // tush nuqtasi ostida — yoy yozuvni kesib oʻtmaydi
  });
  o.push(sp);
  // jadval: ustunlarda sanalar
  const TY = cy + R + 26, rows: [string, ...string[]][] = [
    [tr('Tushda balandlik'), ...S.noon.map(a => `${num(a, 0)}°`)],
    [tr('Kun uzunligi'), ...S.dayH.map(h => `${num(h, 1)} ${tr('soat')}`)],
  ];
  if (grid) { let m = 0; grid.hours.forEach(v => { m += v; }); rows.push([tr('Yerda oʻrtacha'), ...DATES.map(([md]) => (md === grid.date ? `${num(m / grid.hours.length, 1)} ${tr('soat')}` : '—'))]); }
  if (S.shade.some(v => v != null)) rows.push([tr('Uchala paytda soyada'), ...S.shade.map(v => (v == null ? '—' : `${pct(v)} %`))]);
  o.push(mtable(RX, TY, RW, '', DATES.map(([, nm]) => tr(nm)), rows, { cw: [54, 54, 54], fs: 9.5 }).svg);
  o.push(para(RX, TY + 17 + rows.length * (9.5 * 1.55 + 2) + 6, RW, tr('Kun uzunligi — quyosh ufqdan 3° dan baland vaqt. Soya ulushi — ochiq joylar (binolar va koʻchalardan tashqari), loyiha binolari boʻyicha.'), { fs: 8.5, lh: 11.5, c: MUT }).svg);
  /* ---------- pastki qator: soya izlari ---------- */
  o.push(tx(MX, BY + 11, tr('Soya izlari: 10:00, 12:30 va 15:00'), { fs: 11, w: 600 }),
    tx(MX + 210, BY + 11, tr('Foiz — ochiq joylarning uchala paytda ham soyada qolgan qismi. Atrofdagi binolar hisobga olinmagan.'), { fs: 10, c: MUT }));
  const gap = 20, sw3 = (PW - MX - 2 * gap) / 3, sy = BY + 22;
  // tagyozuv: sana (qalin) va soya ulushi bir qatorda; sigʻmasa (uzun tarjima) — ikki qatorda (uchala xarita bir xil balandlikda)
  const wr = (t: string, w = 400) => tw(t, 10, w) * (/[\u0400-\u04ff]/.test(t) ? 0.92 : 0.8);
  const cap = DATES.map(([, nm], di) => [`${tr(nm)}, ${tf(tr('tushda ${a}°'), { a: num(S.noon[di], 0) })}`, S.shade[di] != null ? tf(tr('ochiq joylarning ${p} % i soyada'), { p: pct(S.shade[di]!) }) : ''] as const);
  const two = cap.some(([a, b]) => b && wr(a, 600) + wr(b) + 12 > sw3), sh = PH - 18 - sy - (two ? 13 : 0);
  DATES.forEach((_, di) => {
    const x = MX + di * (sw3 + gap), f = fit([...S.site.flat(), ...S.blds.flatMap(b => b.r)], x, sy, sw3, sh, 3, RB);
    let s = `<defs><clipPath id="${uid}-s${di}"><rect x="${n2(x)}" y="${n2(sy)}" width="${n2(sw3)}" height="${n2(sh)}"/></clipPath></defs><g clip-path="url(#${uid}-s${di})">`;
    s += `<path d="${f.d(S.corr)}" fill="${G1}"/>`;
    S.sun[di].forEach(t => { if (t.v) s += `<path d="${S.blds.map(b => f.d(shadow(b.r, [t.v![0] * b.top, t.v![1] * b.top]))).join('')}" fill="${SH}" opacity=".28"/>`; });
    s += `<path d="${f.d(S.site)}" fill="none" stroke="${G3}" stroke-width=".6" stroke-dasharray="3 2"/>`;
    s += `<path d="${f.d(S.blds.map(b => b.r))}" fill="#ffffff" stroke="${INK}" stroke-width=".4"/></g>`;
    s += `<rect x="${n2(x)}" y="${n2(sy)}" width="${n2(sw3)}" height="${n2(sh)}" fill="none" stroke="${G3}" stroke-width=".5"/>`;
    const [c1, c2] = cap[di];
    s += tx(x, sy + sh + 14, c1, { fs: 10, w: 600 });
    if (c2) s += two ? tx(x, sy + sh + 27, c2, { fs: 10, c: MUT }) : tx(x + sw3, sy + sh + 14, c2, { fs: 10, c: MUT, a: 'end' });
    o.push(s);
  });
  return o.join('');
}
