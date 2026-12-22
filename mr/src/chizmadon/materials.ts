/**
 * «Loyihadan» materiallar (bitta oyna). Ikki manba:
 *  1) hudud tahlili (Joyshunos usulida, tarmoqsiz): davlat / viloyat / tuman chegarasi, shartli belgilar, hudud pasporti,
 *     quyosh yoʻli, kun uzunligi, harorat (namuna — ERA5 ulanmagan), xulosa matni — location.ts maʼlumotidan;
 *  2) Master reja loyihasi: bosh reja (Varaqlar), TIK jadvali, 3D sahna rasmi va «Chizmadonga» yuborilgan xaritalar.
 * Har material katak toʻrtburchagiga mm da chiziladi (render). Chizuvchilar prototip app_core.js dan koʻchirilgan.
 */
/* eslint-disable @typescript-eslint/no-explicit-any */
import { T, R0, L0, para, wrap, n2, stf } from './sheet';
import { type Resolved, geo, world, uzBB, rings, bbHit, rName, dName, sun, hm, f1, autoNote } from './location';
import type { Material, MRole, Rect, MatCtx } from './autolayout';
import { snapK, type ChMatSet, type ChInbox, type ChEl, type ChPage } from './model';
import { elSvg } from './render';

const D2R = Math.PI / 180;
const G = (): any => geo();

/* ---------- maʼlumot palitrasi ---------- */
function DP(P?: any) { return { land: P.land, line: "#b7b0a9", border: P.ink, hl: P.acc, ink: P.ink, mut: P.mut, grid: P.line, summer: P.acc, equi: P.acc3, winter: P.acc2, chart: P.acc4 }; }

/* ---------- haqiqiy maʼlumot chizuvchilari ---------- */
function fitProj(bb?: any, x?: any, y?: any, w?: any, h?: any, pad?: any) { const lat0 = (bb[1] + bb[3]) / 2, kx = Math.cos(lat0 * D2R); const bw = (bb[2] - bb[0]) * kx, bh = bb[3] - bb[1]; const s = Math.min((w - 2 * pad) / bw, (h - 2 * pad) / bh); const ox = x + (w - bw * s) / 2, oy = y + (h - bh * s) / 2; return (pt: any) => [ox + (pt[0] - bb[0]) * kx * s, oy + (bb[3] - pt[1]) * s]; }
function gpath(g?: any, pr?: any) { let d = ""; for (const poly of rings(g)) for (const r of poly) { r.forEach((pt: any, i: any) => { const q = pr(pt); d += (i ? "L" : "M") + n2(q[0]) + " " + n2(q[1]); }); d += "Z"; } return d; }
const marker = (q?: any, u?: any, c?: any) => `<circle cx="${n2(q[0])}" cy="${n2(q[1])}" r="${n2(2.6 * u)}" fill="none" stroke="${c}" stroke-width="${n2(0.5 * u)}"/><circle cx="${n2(q[0])}" cy="${n2(q[1])}" r="${n2(1 * u)}" fill="${c}"/>`;
function head(el?: any, x?: any, y?: any, u?: any, Q?: any, sub?: any, bare?: any) { if (bare) return ""; let s = T(x, y + 3 * u, (el.title || ""), { s: 2.4 * u, c: Q.mut, ls: 0.35 * u, w: 600, up: 1 }); if (sub) s += T(x, y + 7.6 * u, sub, { s: 3.5 * u, c: Q.ink, w: 600 }); return s; }

export function drawEl(el?: any, r?: any, ctx?: any, R?: any, bare?: any) {
  const P = ctx.P, Q = DP(P), u = ctx.u * el.scale, hl = el.accent || Q.hl;
  const x = r.x, y = r.y, w = r.w, h = r.h, top = bare ? 0 : (el.role === "locator" ? 10 : 8) * u;
  if (el.role === "title") {
    const big = Math.min(h * 0.42, w / 14, 16 * u);
    const sub = R.inside ? [R.reg ? rName(R.reg.n) : "Oʻzbekiston", R.dis ? dName(R.dis.n) : null].filter(Boolean).join(" · ") : R.cn;
    return T(x, y + big * 0.95, el.title, { s: big, w: 700, c: el.accent || Q.ink, ls: -0.02 * big }) + T(x, y + big + 5 * u, sub, { s: 3.4 * u, c: Q.mut });
  }
  if (el.role === "locator" && !R.inside) return worldLoc(el, x, y, w, h, top, u, Q, hl, R, bare);
  if (el.role === "locator") {
    let g = "";
    if (el.level === 0) {
      g += head(el, x, y, u, Q, "Oʻzbekiston", bare);
      const pr = fitProj(uzBB(), x, y + top, w, h - top, 1);
      G().r.forEach((rg: any) => { const on = R.reg && rg.n === R.reg.n; g += `<path d="${gpath(rg.g, pr)}" fill="${on ? hl : Q.land}" fill-opacity="${on ? 0.3 : 1}" stroke="${on ? hl : Q.line}" stroke-width="${n2((on ? 0.5 : 0.22) * u)}" stroke-linejoin="round"/>`; });
      g += `<path d="${gpath(G().c, pr)}" fill="none" stroke="${Q.border}" stroke-width="${n2(0.6 * u)}" stroke-linejoin="round"/>`;
      if (R.inside) g += marker(pr(R.p), u, hl);
      return g;
    }
    if (el.level === 1) {
      if (!R.reg) return head(el, x, y, u, Q, "—", bare);
      g += head(el, x, y, u, Q, rName(R.reg.n), bare);
      const pr = fitProj(R.reg.bb, x, y + top, w, h - top, 1);
      g += `<path d="${gpath(R.reg.g, pr)}" fill="${Q.land}"/>`;
      G().d.filter((d: any) => d.r === R.reg.n).forEach((d: any) => { const on = R.dis && d.n === R.dis.n; g += `<path d="${gpath(d.g, pr)}" fill="${on ? hl : "none"}" fill-opacity="${on ? 0.3 : 0}" stroke="${on ? hl : Q.line}" stroke-width="${n2((on ? 0.5 : 0.2) * u)}" stroke-linejoin="round"/>`; });
      g += `<path d="${gpath(R.reg.g, pr)}" fill="none" stroke="${Q.border}" stroke-width="${n2(0.5 * u)}" stroke-linejoin="round"/>` + marker(pr(R.p), u, hl);
      return g;
    }
    if (!R.dis) return head(el, x, y, u, Q, "—", bare);
    g += head(el, x, y, u, Q, dName(R.dis.n), bare);
    const bot = 6 * u, pr = fitProj(R.dis.bb, x, y + top, w, h - top - bot, 1), q = pr(R.p);
    g += `<path d="${gpath(R.dis.g, pr)}" fill="${hl}" fill-opacity=".14" stroke="${hl}" stroke-width="${n2(0.5 * u)}" stroke-linejoin="round"/>`;
    g += L0(q[0] - 6 * u, q[1], q[0] + 6 * u, q[1], Q.ink, 0.2 * u) + L0(q[0], q[1] - 6 * u, q[0], q[1] + 6 * u, Q.ink, 0.2 * u) + marker(q, u, hl);
    g += T(x, y + h - 1 * u, `${R.lat.toFixed(4)}° N  ${R.lon.toFixed(4)}° E`, { s: 2.3 * u, c: Q.mut, mono: 1 });
    if (R.dArea) g += T(x + w, y + h - 1 * u, `≈ ${f1(R.dArea)} km²`, { s: 2.3 * u, c: Q.mut, mono: 1, a: "end" });
    return g;
  }
  if (el.role === "legend") {
    const it = [[Q.hl, "Hudud nuqtasi va tanlangan chegara", "dot"], [Q.land, "Viloyatlar / tumanlar", "box"], [Q.border, "Davlat chegarasi", "line"], [Q.summer, "Yozgi quyosh yoʻli", "line"], [Q.equi, "Teng kunlik", "line"], [Q.winter, "Qishki quyosh yoʻli", "line"]];
    let g = T(x, y + 3 * u, el.title, { s: 2.4 * u, c: Q.mut, ls: 0.35 * u, w: 600, up: 1 });
    const wide = w > h * 2.2, cols = wide ? 3 : 1, cw = w / cols, lh = Math.min(5.4 * u, (h - 7 * u) / Math.ceil(it.length / cols));
    it.forEach((q: any, k: any) => { const cx = x + (k % cols) * cw, cy = y + 8 * u + Math.floor(k / cols) * lh; if (cy > y + h) return;
      if (q[2] === "dot") g += `<circle cx="${n2(cx + 1.5 * u)}" cy="${n2(cy - 0.9 * u)}" r="${n2(1.2 * u)}" fill="${q[0]}"/>`;
      else if (q[2] === "box") g += R0(cx, cy - 2.2 * u, 3 * u, 2.4 * u, q[0], ` stroke="${Q.line}" stroke-width="${n2(0.2 * u)}"`);
      else g += L0(cx, cy - 0.9 * u, cx + 3.2 * u, cy - 0.9 * u, q[0], 0.6 * u);
      g += T(cx + 5 * u, cy, q[1], { s: 2.6 * u, c: Q.ink }); });
    return g;
  }
  let g = head(el, x, y, u, Q, null, bare);
  const by = y + top, bh = h - top;
  if (el.kind === "passport") {
    const rows = [["Davlat", R.cn], ["Viloyat", R.inside ? (R.reg ? rName(R.reg.n) : "—") : "ulanmagan"], ["Tuman", R.inside ? (R.dis ? dName(R.dis.n) : "—") : "ulanmagan"], ["Kenglik", Math.abs(R.lat).toFixed(4) + (R.lat >= 0 ? "° N" : "° S")], ["Uzunlik", Math.abs(R.lon).toFixed(4) + (R.lon >= 0 ? "° E" : "° W")], ["Tuman maydoni", R.dArea ? "≈ " + f1(R.dArea) + " km²" : "—"], ["Qishki kun", hm(R.winLen, stf)]];
    const rh = Math.min(bh / rows.length, 7.5 * u);
    rows.forEach((q: any, i: any) => { const yy = by + rh * (i + 0.7); g += T(x, yy, q[0], { s: 2.6 * u, c: Q.mut }) + T(x + w, yy, q[1], { s: 2.8 * u, c: Q.ink, a: "end", w: 500 }); if (i < rows.length - 1) g += L0(x, by + rh * (i + 1), x + w, by + rh * (i + 1), Q.grid, 0.2 * u); });
    return g;
  }
  if (el.kind === "sunpath") {
    const statH = 10 * u, Rr = Math.max(4, Math.min(w, bh - statH) / 2 - 3 * u), cx = x + w / 2, cy = by + (bh - statH) / 2, L = R.lat;
    [0, 30, 60].forEach((a: any) => { g += `<circle cx="${n2(cx)}" cy="${n2(cy)}" r="${n2(Rr * (90 - a) / 90)}" fill="none" stroke="${Q.grid}" stroke-width="${n2(0.25 * u)}"/>`; });
    g += T(cx, cy - Rr - 1 * u, "Sh", { s: 2.3 * u, a: "middle", c: Q.mut }) + T(cx, cy + Rr + 3 * u, "J", { s: 2.3 * u, a: "middle", c: Q.mut }) + T(cx + Rr + 1 * u, cy + 1 * u, "Shq", { s: 2.3 * u, c: Q.mut }) + T(cx - Rr - 1 * u, cy + 1 * u, "Gʻ", { s: 2.3 * u, a: "end", c: Q.mut });
    [[R.sd, Q.summer], [0, Q.equi], [-R.sd, Q.winter]].forEach(([dec, c]) => { let d = "", st = false; for (let H = -180; H <= 180; H += 3) { const sp = sun(L, dec, H); if (sp.alt < 0) { st = false; continue; } const rr = Rr * (90 - sp.alt) / 90; d += (st ? "L" : "M") + n2(cx + rr * Math.sin(sp.az * D2R)) + " " + n2(cy - rr * Math.cos(sp.az * D2R)); st = true; } g += `<path d="${d}" fill="none" stroke="${c}" stroke-width="${n2(0.6 * u)}"/>`; const s0 = sun(L, dec, 0); if (s0.alt > 0) { const rn = Rr * (90 - s0.alt) / 90; g += `<circle cx="${n2(cx + rn * Math.sin(s0.az * D2R))}" cy="${n2(cy - rn * Math.cos(s0.az * D2R))}" r="${n2(0.9 * u)}" fill="${c}"/>`; } });
    const sy = by + bh - 1 * u, cw = w / 3;
    [[f1(R.sumAlt) + "°", "yoz, tush", Q.summer], [f1(R.eqAlt) + "°", "teng kun", Q.equi], [f1(R.winAlt) + "°", "qish, tush", Q.winter]].forEach((v: any, i: any) => { g += T(x + cw * i, sy - 3.6 * u, v[0], { s: 3.6 * u, w: 600 }) + T(x + cw * i, sy, v[1], { s: 2.3 * u, c: v[2] }); });
    return g;
  }
  if (el.kind === "daylight" || el.kind === "temp") {
    const isT = el.kind === "temp", vals = isT ? [1.0, 3.5, 9.5, 15.5, 20.5, 26, 28, 26, 20.5, 13.5, 7.5, 2.5] : R.months, lo = isT ? -5 : 8, hi = isT ? 30 : 16, step = isT ? 5 : 2;
    const statH = 10 * u, lw = 7 * u, cx0 = x + lw, cw = w - lw, ch = bh - statH - 6 * u, cy0 = by + 2 * u;
    const X = (i: number) => cx0 + cw * (i + 0.5) / 12, Y = (v: number) => cy0 + ch * (1 - (v - lo) / (hi - lo));
    for (let v = lo; v <= hi; v += step) g += L0(cx0, Y(v), cx0 + cw, Y(v), v === 0 && isT ? Q.line : Q.grid, 0.2 * u) + T(cx0 - 1.5 * u, Y(v) + 1 * u, isT ? v + "°" : v + " s", { s: 2.1 * u, a: "end", c: Q.mut, mono: 1 });
    for (let i = 0; i < 12; i++) g += T(X(i), cy0 + ch + 4 * u, String(i + 1), { s: 2.1 * u, a: "middle", c: Q.mut, mono: 1 });
    const c = el.accent || (isT ? Q.hl : Q.chart), d = vals.map((v: any, i: any) => (i ? "L" : "M") + n2(X(i)) + " " + n2(Y(v))).join("");
    g += `<path d="${d}L${n2(X(11))} ${n2(Y(lo))}L${n2(X(0))} ${n2(Y(lo))}Z" fill="${c}" fill-opacity=".1"/><path d="${d}" fill="none" stroke="${c}" stroke-width="${n2(0.6 * u)}" stroke-linejoin="round"/>`;
    vals.forEach((v: any, i: any) => { g += `<circle cx="${n2(X(i))}" cy="${n2(Y(v))}" r="${n2(0.7 * u)}" fill="#fff" stroke="${c}" stroke-width="${n2(0.35 * u)}"/>`; });
    const sy = by + bh - 1 * u;
    if (isT) g += T(x, sy - 3.6 * u, "NAMUNA", { s: 3 * u, w: 700, c: Q.hl, ls: 0.4 * u }) + T(x, sy, "ERA5 ulanmagan — raqamlar koʻrsatish uchun", { s: 2.3 * u, c: Q.mut });
    else g += T(x, sy - 3.6 * u, hm(R.sumLen, stf), { s: 3.4 * u, w: 600 }) + T(x, sy, R.south ? "22-dekabr" : "22-iyun", { s: 2.3 * u, c: Q.summer }) + T(x + w / 2, sy - 3.6 * u, hm(R.winLen, stf), { s: 3.4 * u, w: 600 }) + T(x + w / 2, sy, R.south ? "22-iyun" : "22-dekabr", { s: 2.3 * u, c: Q.winter });
    return g;
  }
  if (el.kind === "note") {
    // 4-bosqich (25.10): matn katakni toʻldiradi — sigʻadigan eng yirik shrift (2,4u…4,4u), katakning ~85 % igacha
    const txt = el.text != null ? el.text : autoNote(R, stf), avail = (bh - 4 * u) * 0.85;
    let fs = 2.4 * u;
    for (let s2 = 4.4 * u; s2 > 2.4 * u; s2 -= 0.2 * u) if (wrap(String(txt), w, s2).length * s2 * 1.42 + s2 * 0.3 <= avail) { fs = s2; break; }
    g += para(x, by, w, bh - 4 * u, txt, fs, Q.ink, 1.42, true);
    return g + T(x, by + bh, el.text != null ? "qoʻlda tahrirlangan" : "avtomatik matn · qoida boʻyicha", { s: 2.2 * u, c: el.text != null ? Q.hl : Q.mut });
  }
  return g;
}
/* Oʻzbekistondan tashqari: davlat chegarasi dunyo xaritasidan, viloyat/tuman ulanmagan */
function worldLoc(el?: any, x?: any, y?: any, w?: any, h?: any, top?: any, u?: any, Q?: any, hl?: any, R?: any, bare?: any) {
  const p = R.p, c = R.country; let g = "", bb;
  const sub = el.level === 0 ? (c ? R.cn : "—") : el.level === 1 ? R.cn : `${Math.abs(R.lat).toFixed(2)}° ${R.lat >= 0 ? "N" : "S"}`;
  g += head(el, x, y, u, Q, sub, bare);
  const bot = el.level ? 6 * u : 0, ih = h - top - bot, asp = w / Math.max(1, ih);
  const fitBB = (b?: any, padK?: any, minSpan?: any) => { let cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2, sx = Math.max(minSpan, (b[2] - b[0]) * padK), sy = Math.max(minSpan * 0.6, (b[3] - b[1]) * padK); const k = Math.cos(cy * D2R); if (sx * k / sy < asp) sx = sy * asp / k; else sy = sx * k / asp; return [cx - sx / 2, cy - sy / 2, cx + sx / 2, cy + sy / 2]; };
  if (el.level === 0) bb = fitBB(c ? c.bb : [p[0] - 20, p[1] - 12, p[0] + 20, p[1] + 12], 2.4, 24);
  else if (el.level === 1) bb = fitBB(c ? c.bb : [p[0] - 5, p[1] - 3, p[0] + 5, p[1] + 3], 1.12, 2);
  else bb = fitBB([p[0] - 0.5, p[1] - 0.35, p[0] + 0.5, p[1] + 0.35], 1, 0.9);
  const pr = fitProj(bb, x, y + top, w, ih, 0), cid = "wl" + el.id + Math.round(x * 10);
  g += `<defs><clipPath id="${cid}"><rect x="${n2(x)}" y="${n2(y + top)}" width="${n2(w)}" height="${n2(ih)}"/></clipPath></defs><g clip-path="url(#${cid})"><rect x="${n2(x)}" y="${n2(y + top)}" width="${n2(w)}" height="${n2(ih)}" fill="#fff"/>`;
  (world() ?? []).forEach((o: any) => { if (!bbHit(o.bb, bb)) return; const on = c && o.n === c.n; g += `<path d="${gpath(o.g, pr)}" fill="${on ? (el.level === 2 ? hl : hl) : Q.land}" fill-opacity="${on ? (el.level === 0 ? 0.3 : 0.12) : 1}" stroke="${on ? hl : Q.line}" stroke-width="${n2((on ? 0.5 : 0.22) * u)}" stroke-linejoin="round"/>`; });
  const q = pr(p);
  if (el.level === 2) g += L0(q[0] - 6 * u, q[1], q[0] + 6 * u, q[1], Q.ink, 0.2 * u) + L0(q[0], q[1] - 6 * u, q[0], q[1] + 6 * u, Q.ink, 0.2 * u);
  g += marker(q, u, hl) + `</g>`;
  if (el.level) g += T(x, y + h - 1 * u, el.level === 1 ? "Viloyat chegaralari bu davlat uchun ulanmagan" : `${R.lat.toFixed(4)}°  ${R.lon.toFixed(4)}° · tuman chegarasi ulanmagan`, { s: 2.3 * u, c: Q.mut, mono: el.level === 2 ? 1 : 0 });
  return g;
}
export function moduleWrap(el?: any, r?: any, ctx?: any, R?: any, num?: any) {
  const u = ctx.u, Q = DP(ctx.P);
  return T(r.x, r.y + 4 * u, `${num}. ${el.title}`, { s: 3.4 * u, w: 700, c: el.accent || Q.hl }) + drawEl(el, { x: r.x, y: r.y + 7 * u, w: r.w, h: r.h - 8 * u }, ctx, R, true);
}
/* ---------- material roʻyxatlari ---------- */
type Def = Pick<Material, 'id' | 'role' | 'name' | 'title'> & { level?: number; kind?: string };
/** Hudud tahlili toʻplami (prototipdagi tartib) */
export const SITE_DEFS: Def[] = [
  { id: 'title', role: 'title', name: 'Sarlavha', title: 'Hudud tahlili' },
  { id: 'loc0', role: 'locator', level: 0, name: 'Davlat chegarasi', title: 'Davlat' },
  { id: 'loc1', role: 'locator', level: 1, name: 'Viloyat chegarasi', title: 'Viloyat' },
  { id: 'loc2', role: 'locator', level: 2, name: 'Tuman chegarasi', title: 'Tuman' },
  { id: 'legend', role: 'legend', name: 'Shartli belgilar', title: 'Shartli belgilar' },
  { id: 'pass', role: 'table', kind: 'passport', name: 'Hudud pasporti', title: 'Hudud pasporti' },
  { id: 'sun', role: 'chart', kind: 'sunpath', name: 'Quyosh yoʻli', title: 'Quyosh yoʻli' },
  { id: 'izoh', role: 'text', kind: 'note', name: 'Xulosa matni', title: 'Loyihaga xulosa' },
  { id: 'day', role: 'chart', kind: 'daylight', name: 'Kun uzunligi', title: 'Kun uzunligi' },
  { id: 'temp', role: 'chart', kind: 'temp', name: 'Harorat (namuna)', title: 'Harorat' },
];
/** Sozlamani materialga qoʻllash (koʻrinish, rang, oʻlcham, sarlavha, matn) */
function withSet(d: Def, s: ChMatSet | undefined, render: Material['render'], defVisible = true): Material {
  // 19-band (3): foydalanuvchi oʻz rasmi bilan almashtirgan — katakka rasm (markazdan, kesib) chiziladi
  const own = s?.src, R2: Material['render'] = own ? (r) => fitMap(`u${d.id.replace(/[^\w-]/g, '_')}`, { src: own, w: r.w, h: r.h }, r, d.name, s?.view) : render;
  return { ...d, visible: s?.visible ?? defVisible, accent: s?.accent ?? null, scale: s?.scale ?? 1, title: s?.title ?? d.title, text: s?.text ?? null, view: s?.view ?? null, ms: s?.ms ?? null, render: R2, ...(own ? { own: true } : {}) } as Material;
}
/** 04.12 (sinov 9-band): namuna maʼlumot (ERA5 ulanmagan harorat) albomga sukut boʻyicha kirmaydi — foydalanuvchi oʻzi yoqadi */
const SAMPLE_OFF = new Set(['temp']);
export function siteMaterials(R: () => Resolved, sets: Record<string, ChMatSet>): Material[] {
  return SITE_DEFS.map(d => { const m: Material = withSet(d, sets[d.id], (r, ctx, bare) => drawEl(m, r, ctx, R(), bare), !SAMPLE_OFF.has(d.id)); return m; });
}

/** Master reja loyihasidan: bosh reja, TIK jadvali, sahna rasmi va «Chizmadonga» yuborilganlar */
/** Master rejaning bitta rejasi (Varaqlar namunasi yoki qavat rejasi): xarita qismi (mm) va shartli belgilari */
export interface PlanMap { svg: string; vb: [number, number, number, number]; w: number; h: number; scale?: number; north?: number; legend?: { type: string; fill?: string; stroke?: string; label: string }[]; /** butunicha sigʻdirish (kesmasdan) — qavat rejalari */ contain?: boolean;
  /** katak tepasida sarlavha (material nomi) va shu kichik sarlavha — qavat rejalari */ sub?: string;
  /** 22.12 (albom tahlili): mazmuni yoʻq reja (masalan xizmat obyekti topilmadi) — «Loyiha albomi»ga kirmaydi; eski maketlarda izohli belgilari bilan chiziladi */ empty?: boolean }
/** 19-band: Master reja rejalari — bosh reja, zonalashtirish (land use), funksional, qavatlilik, kvartirografiya…; get — dangasa (faqat koʻrinsa hisoblanadi) */
export interface PlanSrc { id: string; name: string; on: boolean;
  /** 04.12 (sinov 47): har albomda sukut boʻyicha yoqiladi (ekonomika: smeta, moliya, sezgirlik, SWOT) */ album?: boolean;
  /** 18.11: material roli — sukut «plan»; aksonometriya «axon», kesim/profil «section» */ role?: MRole;
  /** fit — katak oʻlchami (mm): berilsa, reja shu oʻlchamga mos masshtabda chiziladi (qavat rejalari) */
  get: (fit?: { w: number; h: number; scale?: number }) => PlanMap | null | undefined;
  /** 18.12 (albom muqovasi): katakni toʻgʻridan-toʻgʻri chizish (mm) varaq konteksti bilan (album.ts: mundarija, loyiha nomi, daraja); get() — faqat maʼlumot borligi */
  draw?: (r: Rect, ctx: MatCtx) => string;
  /** reja bilan juft jadval (oʻng panelda) */ table?: { id: string; name: string; title: string; rows: () => string[][] | null; /** 02.11: erkin jadval (yer / yashil balansi) — reja bilan bitta varaqda boʻlishi shart emas */ free?: boolean };
  /** reja bilan juft vaziyat sxemasi (kichik katakda) */ nav?: { id: string; name: string; title: string; draw: (r: Rect) => string } }
export interface ProjectSrc {
  plan?: { svg: string; vb: [number, number, number, number]; w: number; h: number; scale?: number } | null;
  plans?: PlanSrc[];
  tik?: string[][];
  /** 20.11: meʼyoriy tekshiruv reyestri — [talab, manba, meʼyor, loyihada, holat: pass|fail|review|na] */
  normt?: string[][];
  scene?: string | null;
  inbox?: ChInbox[];
}
const DUMMY: ChPage = { id: 'm', name: '', paper: 'A3', landscape: true, layers: [], els: [] };
/** Xarita yoki rasmni katakka sigʻdirib (markazdan, «cover») chizish — render.ts mapEl / imageEl orqali */
/** Kesish (3-bosqich): rasm ham koʻrinishi oʻzgarsa SVG ichidagi <image> boʻlib chiziladi (viewBox bilan kesiladi) */
const imgSvg = (src: string, w: number, h: number) => `<image href="${src.replace(/"/g, '&quot;')}" x="0" y="0" width="${n2(w)}" height="${n2(h)}" preserveAspectRatio="xMidYMid slice"/>`;
/** «Erkin elementga aylantirish» uchun: material chizilayotganda fitMap yaratgan elementlarni yigʻish */
let CAP: ChEl[] | null = null;
export function captureEls(fn: () => unknown): ChEl[] { const prev = CAP, out: ChEl[] = []; CAP = out; try { fn(); } finally { CAP = prev; } return out; }
export function fitMap(id: string, src0: { svg?: string; src?: string; vb?: [number, number, number, number]; w: number; h: number; scale?: number; north?: number; contain?: boolean }, r: Rect, name: string, view?: { z: number; cx: number; cy: number } | null): string {
  const zoomed = !!view && (view.z !== 1 || view.cx !== 0 || view.cy !== 0);
  const src = zoomed && !src0.svg && src0.src ? { ...src0, svg: imgSvg(src0.src, r.w, r.h), vb: [0, 0, r.w, r.h] as [number, number, number, number] } : src0;
  const e: ChEl = { id: `mt${id}`, t: src.svg ? 'map' : 'image', layer: 'm', x: r.x, y: r.y, w: r.w, h: r.h, name, style: { width: 0.25 } };
  if (src.svg) {
    const vb = src.vb ?? [0, 0, src.w, src.h], k0 = (src.contain ? Math.min : Math.max)(r.w / vb[2], r.h / vb[3]), bw = r.w / k0, bh = r.h / k0;
    // asosiy koʻrinish (markazda) → kattalashtirish va siljitish
    const z = zoomed ? view!.z : 1, cx = vb[0] + vb[2] / 2 + (zoomed ? view!.cx * bw : 0), cy = vb[1] + vb[3] / 2 + (zoomed ? view!.cy * bh : 0), k = zoomed ? k0 * z : snapK(src.scale, k0), vw = r.w / k, vh = r.h / k;   // 05.12: qoʻlda kadrlansa — aynan foydalanuvchi masshtabi
    e.svg = src.svg; e.vb = [cx - vw / 2, cy - vh / 2, vw, vh];
    if (src.scale) { e.scale = Math.round(src.scale / k); e.natW = r.w; }
    if (Number.isFinite(src.north)) e.north = src.north;
  } else e.src = src.src;
  if (CAP) CAP.push(JSON.parse(JSON.stringify(e)));
  return elSvg(e, DUMMY, { idp: `mt${id}`, tr: s => s }).replace(/ data-id="[^"]*"/g, '');
}
/** Reja shartli belgilari — katakning chap-pastki burchagida oq quti (≤ 8 ta) */
/** Shartli belgilar qutisi: oʻlcham (mm) va har yozuv qatorlari. maxW berilsa, uzun yozuv soʻz boʻyicha bir necha qatorga oʻraladi (06.11) */
interface LegLay { w: number; h: number; lines: string[][] }
function legendLayout(items: PlanMap['legend'], u: number, maxW = Infinity): LegLay | null {
  if (!items?.length) return null;
  const it = items.slice(0, 8), pad = 2 * u, cw = 1.25 * u, sw = 5 * u, maxC = Math.max(8, Math.floor((maxW - pad * 2 - sw) / cw));
  const lines = it.map(q => { const out: string[] = []; let cur = ''; for (const wd of q.label.split(/\s+/)) { if (cur && (cur + ' ' + wd).length > maxC) { out.push(cur); cur = wd; } else cur = cur ? cur + ' ' + wd : wd; } if (cur) out.push(cur); return out.length ? out : ['']; });
  const longest = Math.max(...lines.flat().map(l => l.length)), n = lines.reduce((a, l) => a + l.length, 0);
  return { w: pad * 2 + sw + 1 * u + longest * cw, h: pad * 2 + it.length * 1.2 * u + n * 2.6 * u, lines };
}
/**
 * 28-band: reja va shartli belgilar bitta katakda — quti rejaning USTIGA tushmaydi. Keng katakda reja chapda, quti oʻngda;
 * baland katakda reja tepada, quti pastda; ikkalasiga joy yetmasa (kichik katak) — faqat reja (belgilar alohida «Shartli belgilar» materialida).
 * 06.11: uzun yozuvlar oʻraladi; kichik katakda reja ≥ 40 % (≥ 20u) qolsa ham belgilar chiqadi.
 */
export function planWithLegend(items: PlanMap['legend'], r: Rect, u: number): { plan: Rect; legend: Rect | null; lay?: LegLay } {
  const g = 2 * u;
  for (const [fr, mn] of [[0.55, 30], [0.4, 20]] as const) {
    const Lr = legendLayout(items, u, r.w * (1 - fr) - g); if (!Lr) return { plan: r, legend: null };
    const Lb = legendLayout(items, u, r.w)!;
    const right = () => r.w - Lr.w - g >= Math.max(fr * r.w, mn * u) && Lr.h <= r.h ? { plan: { ...r, w: r.w - Lr.w - g }, legend: { x: r.x + r.w - Lr.w, y: r.y + r.h - Lr.h, w: Lr.w, h: Lr.h }, lay: Lr } : null;
    const below = () => r.h - Lb.h - g >= Math.max(fr * r.h, mn * u) && Lb.w <= r.w ? { plan: { ...r, h: r.h - Lb.h - g }, legend: { x: r.x, y: r.y + r.h - Lb.h, w: Math.min(r.w, Lb.w), h: Lb.h }, lay: Lb } : null;
    const hit = r.h > r.w ? below() ?? right() : right() ?? below();   // baland katakda — avval pastga
    if (hit) return hit;
  }
  return { plan: r, legend: null };
}
function legendBox(items: PlanMap['legend'], r: Rect, ctx: { u: number; P: Record<string, string> }, lay?: LegLay): string {
  if (!items?.length) return '';
  const u = ctx.u, Q = DP(ctx.P), it = items.slice(0, 8), pad = 2 * u, h = r.h, w = r.w, L = lay ?? legendLayout(items, u)!;
  const x = r.x, y = r.y;
  let g = `<rect x="${n2(x)}" y="${n2(y)}" width="${n2(w)}" height="${n2(h)}" fill="#ffffff" fill-opacity=".93" stroke="${Q.grid}" stroke-width="${n2(0.2 * u)}"/>`;
  let yy = y + pad;
  it.forEach((q, k) => {
    const ls = L.lines[k] ?? [q.label], cy = yy + 2.6 * u * 0.72 + 0.6 * u, sx = x + pad;
    if (q.type === 'line' || q.type === 'dash') g += `<path d="M${n2(sx)} ${n2(cy - 0.9 * u)}h${n2(3.6 * u)}" stroke="${q.stroke ?? q.fill ?? Q.ink}" stroke-width="${n2(0.5 * u)}"${q.type === 'dash' ? ` stroke-dasharray="${n2(1 * u)} ${n2(0.6 * u)}"` : ''}/>`;
    else if (q.type === 'text') { /* 06.11: izoh davomi — belgisiz */ }
    else if (q.type === 'tree' || q.type === 'stop') g += `<circle cx="${n2(sx + 1.8 * u)}" cy="${n2(cy - 0.9 * u)}" r="${n2(1.1 * u)}" fill="${q.fill ?? '#9cc27f'}" stroke="${q.stroke ?? 'none'}" stroke-width="${n2(0.15 * u)}"/>`;
    else g += R0(sx, cy - 2.1 * u, 3.6 * u, 2.4 * u, q.fill ?? '#ffffff', ` stroke="${q.stroke ?? Q.line}" stroke-width="${n2(0.15 * u)}"`);
    ls.forEach((t, i) => { g += T(sx + 5 * u, cy + i * 2.6 * u, t, { s: 2.2 * u, c: Q.ink }); });
    yy += ls.length * 2.6 * u + 1.2 * u;
  });
  return g;
}
function tableArt(rows: string[][], r: Rect, ctx: { u: number; P: Record<string, string> }, m: Material, bare?: boolean): string {
  const u = ctx.u * m.scale; let g = bare ? '' : head(m, r.x, r.y, u, DP(ctx.P), null, false);
  const top = bare ? 0 : 8 * u, by = r.y + top, bh = r.h - top;
  // 18.12 (albom tekshiruvi: 60 qatorli TIK past katakda ustma-ust tushardi): qator shriftdan past boʻlmaydi — sigʻmasa yonma-yon ustunlarga
  // boʻlinadi (sarlavha har ustunda), ustun ham sigʻmasa — oxirgi qatorda «… +N»
  const MIN = 3.6 * u, GAP = 8 * u, n = rows.length;
  if (n > 1 && bh / n < MIN) {
    const hd = rows[0], body = rows.slice(1), per = Math.max(1, Math.floor(bh / MIN) - 1);
    const cols = Math.min(Math.ceil(body.length / per), Math.max(1, Math.floor((r.w + GAP) / (72 * u + GAP)))), cw = (r.w - GAP * (cols - 1)) / cols;
    for (let c = 0; c < cols; c++) {
      let part = body.slice(c * per, (c + 1) * per);
      if (c === cols - 1 && body.length > cols * per) { const rest = body.length - cols * per + 1; part = [...part.slice(0, -1), [`… +${rest}`, '']]; }
      g += tableRows([hd, ...part], { x: r.x + c * (cw + GAP), y: by, w: cw, h: bh }, u, DP(ctx.P), MIN);
    }
    return g;
  }
  return g + tableRows(rows, { x: r.x, y: by, w: r.w, h: bh }, u, DP(ctx.P), Math.min(bh / Math.max(1, n), 7 * u));
}
function tableRows(rows: string[][], r: Rect, u: number, Q: ReturnType<typeof DP>, rh: number): string {
  const by = r.y; let g = '';
  rows.forEach((q, i) => {
    const yy = by + rh * (i + 0.7), hd = i === 0;
    g += T(r.x, yy, q[0] ?? '', { s: (hd ? 2.3 : 2.6) * u, c: hd ? Q.mut : Q.ink, w: hd ? 600 : 400 });
    // «{#rrggbb}matn» — oʻrta ustunda rang namunasi bilan (kvartira turi va h.k.)
    const sw = q.length > 2 ? /^\{(#[0-9a-fA-F]{6})\}(.*)$/.exec(q[1] ?? '') : null;
    if (sw) g += R0(r.x + r.w * 0.66 - 3.6 * u - 2.3 * u * sw[2].length * 0.52 - 1.2 * u, yy - 2.2 * u, 3.6 * u, 2.4 * u, sw[1], ` stroke="${Q.line}" stroke-width="${n2(0.15 * u)}"`);
    if (q.length > 2) g += T(r.x + r.w * 0.66, yy, sw ? sw[2] : q[1] ?? '', { s: 2.3 * u, c: Q.mut, a: 'end' });
    g += T(r.x + r.w, yy, q[q.length - 1] ?? '', { s: (hd ? 2.3 : 2.7) * u, c: hd ? Q.mut : Q.ink, a: 'end', w: hd ? 600 : 500, mono: hd ? 0 : 1 });
    if (i < rows.length - 1) g += L0(r.x, by + rh * (i + 1), r.x + r.w, by + rh * (i + 1), Q.grid, 0.2 * u);
  });
  return g;
}
/** 20.11: meʼyoriy tekshiruv jadvali — 5 ustun (talab · manba · meʼyor · loyihada · natija), natija rangli belgi bilan */
const NST: Record<string, [string, string]> = { pass: ['mos', '#2f8f4e'], fail: ['mos emas', '#c23b30'], review: ['koʻrib chiqish', '#c98a12'], na: ['baholanmadi', '#8a8a8a'] };
function normArt(rows: string[][], r: Rect, ctx: { u: number; P: Record<string, string> }, m: Material, bare?: boolean): string {
  const u = ctx.u * m.scale, Q = DP(ctx.P); let g = bare ? '' : head(m, r.x, r.y, u, Q, null, false);
  const cnt = (k: string) => rows.filter(q => q[4] === k).length;
  const sum = `✓ ${cnt('pass')}  ·  ✗ ${cnt('fail')}  ·  ? ${cnt('review')}`;
  const top = bare ? 0 : 8 * u, by = r.y + top + 5 * u, n = rows.length + 1, rh = Math.min((r.h - top - 5 * u) / Math.max(1, n), 7 * u);
  const fs = Math.min(2.5 * u, rh * 0.52), X = [0, 0.37, 0.62, 0.75, 0.87].map(f => r.x + r.w * f);
  g += T(r.x, r.y + top + 2.5 * u, sum, { s: 2.4 * u, c: Q.mut, w: 600 });
  const cut = (t: string, w: number) => { const mx = Math.max(6, Math.floor(w / (fs * 0.5))); return t.length > mx ? t.slice(0, mx - 1) + '…' : t; };
  const H = ['Talab', 'Manba', 'Meʼyor', 'Loyiha', 'Natija'];
  [H, ...rows].forEach((q, i) => {
    const yy = by + rh * (i + 0.7), hd = i === 0;
    for (let c = 0; c < 4; c++) g += T(X[c], yy, cut(q[c] ?? '', (X[c + 1] - X[c]) - 2 * u), { s: hd ? 2.2 * u : (c === 0 ? fs : fs * 0.9), c: hd || c === 1 ? Q.mut : Q.ink, w: hd ? 600 : c === 3 ? 500 : 400, mono: !hd && c >= 2 ? 1 : 0 });
    if (hd) g += T(X[4], yy, H[4], { s: 2.2 * u, c: Q.mut, w: 600 });
    else { const st = NST[q[4]] ?? NST.na; g += R0(X[4], yy - fs * 0.85, fs * 0.9, fs * 0.9, st[1], '') + T(X[4] + fs * 1.4, yy, st[0], { s: fs * 0.95, c: st[1], w: 600 }); }
    if (i < rows.length) g += L0(r.x, by + rh * (i + 1), r.x + r.w, by + rh * (i + 1), Q.grid, 0.2 * u);
  });
  return g;
}
/** seq — «Loyiha albomi» (ketma-ket) oilasi: aksonometriya va kesimlar sukut boʻyicha faqat unda yoqilgan (eski albomlar oʻzgarmaydi) */
export function projectMaterials(src: ProjectSrc, sets: Record<string, ChMatSet>, seq = false): Material[] {
  const out: Material[] = [];
  const add = (d: Def, render: NonNullable<Material['render']>, vis = true) => { const m: Material = withSet(d, sets[d.id], render, vis); out.push(m); return m; };
  for (const p of src.plans ?? []) {
    let M: PlanMap | null | undefined, got = false;
    const fitted = new Map<string, PlanMap | null>();
    /** 18.11: «Loyiha albomi»da maʼlumoti yoʻq reja (masalan relyef yuklanmagan) boʻsh varaq boʻlib qolmasin — sukut boʻyicha oʻchiq */
    const probe = () => { if (!got) { got = true; try { M = p.get(); } catch { M = null; } } return !!M && !M.empty; };
    const pm = add({ id: p.id, role: (p.role ?? 'plan') as MRole, name: p.name, title: p.name, ...(p.nav ? { kind: 'floor' } : {}) } as Def, (r, ctx, bare) => {
      if (!got) { got = true; try { M = p.get(); } catch { M = null; } }
      if (!M) return '';
      if (p.draw) { try { return p.draw(r, ctx); } catch { return ''; } }
      // qavat rejasi (sub): tepada sarlavha, ostida — katakka mos standart masshtabdagi reja (choʻzilmaydi, belgilar — juft jadvalda)
      if (M.sub != null) {
        const u = ctx.u * pm.scale, top = bare ? 0 : 10 * u, rr = { x: r.x, y: r.y + top, w: r.w, h: r.h - top }, key = `${rr.w.toFixed(1)}x${rr.h.toFixed(1)}:${pm.ms ?? 0}`;
        if (!fitted.has(key)) { let f: PlanMap | null = null; try { f = p.get({ w: rr.w, h: rr.h, ...(pm.ms ? { scale: pm.ms } : {}) }) ?? null; } catch { f = null; } fitted.set(key, f); }
        const F = fitted.get(key) ?? M;
        return head(pm, r.x, r.y, u, DP(ctx.P), F.sub || null, bare) + fitMap(p.id.replace(/[^\w-]/g, '_'), { ...F, contain: true }, rr, p.name, pm.view);
      }
      // 18.12 (albom muqovasi): ctx.fill — katak chetgacha toʻldiriladi (aksonometriya tepa-pastdan kesiladi, shartli belgilarsiz)
      const fill = ctx.fill === true && p.role !== 'chart';
      const lay: ReturnType<typeof planWithLegend> = fill ? { plan: r, legend: null } : planWithLegend(M.legend, r, ctx.u);
      // 05.12 (egasi: «Xarajat tuzilmasi» — bitta ustun koʻrinardi): diagramma va xizmat radiusi xaritalari katakka toʻldirib kesilmaydi, butunicha sigʻdiriladi
      const contain = p.role === 'chart' || p.id.startsWith('p:plan:svc:');
      return fitMap(p.id.replace(/[^\w-]/g, '_'), contain ? { ...M, contain: true } : fill ? { ...M, contain: false } : M, lay.plan, p.name, pm.view) + (lay.legend ? legendBox(M.legend, lay.legend, ctx, lay.lay) : '');
    }, p.on && (seq || !p.role || p.role === 'plan' || p.album === true) && (!seq || probe()));   // 04.12 (sinov 47): album — ekonomika har albomda
    pm.has = probe;   // 16.12: albom darajasi maʼlumotsiz rejani yoqmasin
    if (p.nav) {
      const nv = p.nav;
      // 05.12: juft (vaziyat sxemasi, eksplikatsiya) — foydalanuvchi alohida oʻzgartirmagan boʻlsa, asosiy reja bilan birga yoqiladi/oʻchadi
      const m = add({ id: nv.id, role: 'locator', kind: 'aptnav', name: nv.name, title: nv.title } as Def, (r) => { try { return nv.draw(r); } catch { return ''; } }, pm.visible);
      m.pair = p.id; m.level = 3; m.minor = true;
    }
    if (p.table) {
      const tb = p.table; let rows: string[][] | null | undefined;
      const load = () => { if (rows === undefined) { try { rows = tb.rows(); } catch { rows = null; } } return rows; };
      // 18.12 (albom tekshiruvi: Batafsil 47 «Yer massalari hajmi» butunlay boʻsh varaq): maʼlumotsiz erkin jadval albomga kirmaydi
      const tbHas = () => { const q = load(); return !!q && q.length > 1; };
      const m = add({ id: tb.id, role: 'table', kind: 'expl', name: tb.name, title: tb.title } as Def, (r, ctx, bare) => { const q = load(); return q ? tableArt(q, r, ctx, m, bare) : ''; }, tb.free ? p.on && (!seq || tbHas()) : pm.visible);
      if (tb.free) m.has = tbHas;
      if (!tb.free) m.pair = p.id; else m.near = p.id;
    }
  }
  if (src.plan && !src.plans) { const p = src.plan; const m = add({ id: 'p:plan', role: 'plan' as MRole, name: 'Bosh reja', title: 'Bosh reja' }, (r) => fitMap('plan', p, r, 'Bosh reja', m.view)); }
  if (src.tik?.length) { const rows = [['Koʻrsatkich', 'Birlik', 'Qiymat'], ...src.tik]; const m = add({ id: 'p:tik', role: 'table', kind: 'tik', name: 'TIK jadvali', title: 'Texnik-iqtisodiy koʻrsatkichlar' }, (r, ctx, bare) => tableArt(rows, r, ctx, m, bare)); }
  if (src.normt?.length) { const rows = src.normt; const m = add({ id: 'p:norm', role: 'table', kind: 'norm', name: 'Meʼyoriy tekshiruv', title: 'Meʼyoriy tekshiruv' } as Def, (r, ctx, bare) => normArt(rows, r, ctx, m, bare)); }
  if (src.scene) { const s = src.scene; const m = add({ id: 'p:scene', role: 'image', name: 'Sahna rasmi', title: 'Sahna rasmi' }, (r) => fitMap('scene', { src: s, w: r.w, h: r.h }, r, 'Sahna rasmi', m.view)); }
  for (const it of src.inbox ?? []) { const m = add({ id: `i:${it.id}`, role: (it.page ? 'page' : it.svg ? 'plan' : 'image') as MRole, name: it.name, title: it.name }, (r) => fitMap(it.id, it.page ? { ...it, contain: true } : it, r, it.name, m.view)); }
  return out;
}
/** Hudud bilan bogʻliq boʻlmagan xaritalar yoʻq — sarlavha matni (Hudud tahlili) loyiha nomi boʻlishi mumkin */
export const placeSub = (R: Resolved): string => (R.inside ? [R.reg ? rName(R.reg.n) : 'Oʻzbekiston', R.dis ? dName(R.dis.n) : null].filter(Boolean).join(' · ') : R.cn);
