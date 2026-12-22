/**
 * Albomdagi koʻcha kesimi — Koʻchasoz dvigatelining OʻZ chizmasi (22.12, egasining doimiy qoidasi: «koʻcha kesimlari doim
 * Koʻchasozning oʻz grafikasida boʻlsin, AI chizgan kesim hech qachon qoʻyilmasin»).
 *  - zonalar, daraxtlar, odamlar, mashinalar, chiroq va fasad oldi jihozlari — kochasoz/kssection (boards/b.ts chizadi, soddalashtirilmaydi);
 *  - shu yerda faqat Master reja maʼlumoti: binolar oʻz masofasida va balandligida, qizil chiziqlar, oʻlchamlar — ranglar, chiziqlar va
 *    kodlar B taxtasidagidek (KS_GROUND, KS_BUILDINGS, KS_DIM, KS_LEGEND).
 * Dvigatel chizmasi tayyor boʻlmasa — sxema CHIZILMAYDI: «tayyorlanmoqda» yozuvi turadi, tayyor boʻlgach sahifa qayta chiziladi.
 */
import { tf } from '../../i18n';
import type { Profile } from '../../core/profiles';
import type { Project } from '../../core/doc';
import { cutGeom, type CutSide } from '../../core/streetcut';
import type { PlanMap } from '../materials';
import { bLevels } from '../../core/levels';
import { ksFailed, ksStreetCached, type KsSecOpts, type KsStreet, type KsZone } from '../../kochasoz/kssection';
import { INK as TITLE, MUT, n2, num, tx, tw } from './uslub';

/** kesimdagi bino: qizil chiziqdan masofa, chuqurlik, qavatlar, balandlik, qavat sathlari (0…floors), pastki qavati savdo */
export interface KskSide { dist: number; depth: number; floors: number; H: number; lv: number[]; shop: boolean }
export interface KskIn { profile: Profile; left: KskSide | null; right: KskSide | null }

/** B taxtasi ranglari (boards/b.ts, view 0) */
const INK = '#2f2e2b', LIGHT = '#8f8a80', TXT = '#3a3936', SOIL = '#f6f2ea', BASE = '#ebe7df', BLD = '#f4f3f0', SLAB = '#cfcbc3', FRONT = '#f1e9da', RED = '#c0392b', ZIG = '#a19e97';
const MONO = 'IBM Plex Mono, monospace';
/** masshtab qatori (GOST 2.302 kichraytirish + koʻcha kesimlarida odatiy 1:125, 1:150, 1:250, 1:300) */
export const KSK_SCALES = [75, 100, 125, 150, 200, 250, 300, 400, 500];
/** bino koʻrsatiladigan chuqurlik (m): masshtabga sigʻsa — keng; fasad oldi eng koʻpi (qolgani uzilish belgisi bilan) */
const BD0 = 2.6, BD1 = 7, FCAP = 16, OPEN = 5;

export function kskSide(doc: Project, q: CutSide | null): KskSide | null {
  if (!q) return null;
  const b = doc.buildings.find(x => x.id === q.id), L = b ? bLevels(doc.settings, b) : null, fh = q.H / Math.max(1, q.floors);
  return { dist: q.dist, depth: q.depth, floors: q.floors, H: q.H, lv: Array.from({ length: q.floors + 1 }, (_, f) => (L ? L.at(f) : f * fh)), shop: !!b && (b.nonRes ?? 0) > 0 && b.use !== 'mtm' };
}
const r1 = (v: number) => Math.round(v * 10) / 10;
const frontW = (s: KskSide | null): number => (s ? r1(Math.min(s.dist, FCAP)) : 0);
/** dvigatel sozlamasi — keshdagi kalit bilan bir xil boʻlishi shart (oldindan chizdirish ham shu orqali) */
export const kskOpts = (K: KskIn): KsSecOpts => ({ front: [frontW(K.left), frontW(K.right)], shop: [!!K.left?.shop, !!K.right?.shop] });

export interface KskArt { svg: string; /** masshtab maxraji */ N: number; ready: boolean }
/**
 * Kesim chizmasi w×h px joyga (pastki markazda emas — balandlik boʻyicha oʻrtada). `ks` — sinov uchun; berilmasa keshdan,
 * keshda boʻlmasa Koʻchasoz chizishni boshlaydi va `wait` yozuvi qaytadi.
 */
export function kskArt(K: KskIn, o: { w: number; h: number; /** varaqdagi 1 mm — necha px */ mm: number; tr: (s: string) => string; uid: string; ks?: KsStreet | null }): KskArt {
  const tr = o.tr, ks = o.ks !== undefined ? o.ks : ksStreetCached(K.profile, kskOpts(K));
  if (!ks || !ks.g) {
    const yoq = o.ks === undefined && ksFailed(K.profile, kskOpts(K));
    return { ready: false, N: 0, svg: `<g data-ks-${yoq ? 'err' : 'wait'}="1"><rect x="0" y="0" width="${n2(o.w)}" height="${n2(o.h)}" fill="${BLD}"/>${tx(o.w / 2, o.h / 2, tr(yoq ? 'Koʻcha kesimi chizilmadi. Sahifani yangilang.' : 'Koʻcha kesimi Koʻchasozda chizilmoqda…'), { fs: 13, c: LIGHT, a: 'middle' })}</g>` };
  }
  // fL/fR — dvigatel chizgan fasad oldi; binosiz tomonda oʻrniga OPEN metr ochiq yer (zona emas, oʻlchami yoʻq)
  const fL = frontW(K.left), fR = frontW(K.right), W = K.profile.parts.reduce((t, p) => t + p.w, 0), core = fL + W + fR, oL = K.left ? 0 : OPEN, oR = K.right ? 0 : OPEN;
  const maxH = Math.max(K.left?.H ?? 0, K.right?.H ?? 0), DIM = 128, FS = 9;
  /* masshtab: eni (binolar kamida BD0 chuqurlikda) va boʻyi (bino toʻliq; 26 m dan baland boʻlsa — uzilish bilan) sigʻadigan eng yirigi */
  const need = (N: number) => { const s = 1000 * o.mm / N, soil = Math.max(16, Math.min(36, 1.8 * s)); return { s, soil, w: (core + oL + oR + (K.left ? BD0 : 0) + (K.right ? BD0 : 0)) * s, h: Math.min(Math.max(12.5, maxH + 1.2), 26) * s + soil + DIM }; };
  const N = KSK_SCALES.find(n => { const q = need(n); return q.w <= o.w && q.h <= o.h; }) ?? Math.ceil(need(100).w / o.w) * 100, { s, soil } = need(N);
  const spare = (o.w / s - core - oL - oR) / Math.max(1, +!!K.left + +!!K.right), bd = (S: KskSide | null) => (S ? Math.min(S.depth, BD1, Math.max(BD0, spare)) : 0), bL = K.left ? bd(K.left) : oL, bR = K.right ? bd(K.right) : oR;
  const capM = Math.min(Math.max(12.5, maxH + 1.2), Math.max(12.5, (o.h - soil - DIM) / s));
  const X0 = (o.w - (core + bL + bR) * s) / 2 + bL * s, X = (m: number) => X0 + m * s, free = o.h - soil - DIM - capM * s, gy = capM * s + Math.max(0, Math.min(free * 0.5, 40)), GB = gy + soil, Y = (m: number) => gy - m * s;
  const xa = X(-bL), xb = X(core + bR), x1 = X(fL), x2 = X(fL + W), g: string[] = [], out: string[] = [];
  const path = (d: string, f: string, st = 'none', w = 0, more = '') => `<path d="${d}" fill="${f}" stroke="${st}"${w ? ` stroke-width="${w}"` : ''}${more}/>`;
  const rect = (a: number, b: number, c: number, d: number, f: string, st = 'none', w = 0) => path(`M${n2(a)} ${n2(b)}H${n2(c)}V${n2(d)}H${n2(a)}Z`, f, st, w);
  const t = (x: number, y: number, v: string, fs: number, c: string, a: 'start' | 'middle' | 'end' = 'middle', w = 500, mono = true) => (mono ? tx(x, y, v, { fs, c, a, w }).replace('<text ', `<text font-family="${MONO}" `) : tx(x, y, v, { fs, c, a, w }));

  /* tuproq, pastki shtrix, yertoʻla (KS_GROUND) */
  g.push(rect(xa, gy, xb, GB, SOIL));
  let hd = ''; for (let hx = xa; hx < xb - 3; hx += 7) hd += `M${n2(hx)} ${n2(GB + 6)}l6 -6`;
  out.push(path(hd, 'none', LIGHT, 0.6), path(`M${n2(xa)} ${n2(GB)}H${n2(xb)}`, 'none', INK, 0.8));
  if (oL) g.push(path(`M${n2(xa)} ${n2(gy)}H${n2(X(0))}`, 'none', INK, 0.8)); if (oR) g.push(path(`M${n2(X(core))} ${n2(gy)}H${n2(xb)}`, 'none', INK, 0.8));
  /* binolar (KS_BUILDINGS): kontur, yopmalar, qavat raqamlari, sath belgisi; chuqurligi va juda baland boʻlsa boʻyi — uzilish chizigʻi bilan */
  const top0 = capM - 0.6;
  const bld = (S: KskSide, side: -1 | 1) => {
    const fx = side < 0 ? X(0) : X(core), ox = side < 0 ? xa : xb, a = Math.min(fx, ox), b = Math.max(fx, ox), cut = S.H > top0, h = (cut ? top0 : S.H) * s, yt = gy - h, brk = cut ? yt + Math.min(44, h * 0.25) : -1e9;
    const bh = soil * 0.74; let d = ''; for (let q = a - bh; q < b; q += 6) { const p1 = Math.max(a, q), p2 = Math.min(b, q + bh); if (p2 > p1) d += `M${n2(p1)} ${n2(gy + bh - (p1 - q))}L${n2(p2)} ${n2(gy + bh - (p2 - q))}`; }
    g.push(rect(a, gy, b, gy + bh, BASE, INK, 0.8), path(d, 'none', LIGHT, 0.5), `<g data-cut-bld="${side < 0 ? 'l' : 'r'}">${rect(a, yt, b, gy, BLD)}</g>`);
    let fl = ''; for (let f = 1; f < S.floors; f++) { const yy = Y(S.lv[f]); if (yy <= yt + 1) break; if (cut && yy < brk + 14) continue; fl += `M${n2(a)} ${n2(yy)}H${n2(b)}`; }
    if (fl) g.push(path(fl, 'none', SLAB, 0.8));
    g.push(path(`M${n2(fx)} ${n2(gy)}V${n2(yt)}H${n2(ox)}`, 'none', INK, 1.5));
    if (S.depth > bd(S) + 0.05) { let z = `M${n2(ox)} ${n2(yt)}`; const m = Math.max(3, Math.round(h / 18)); for (let q = 1; q <= m; q++) z += `L${n2(ox + (q % 2 ? 4 : -4))} ${n2(yt + h * (q - 0.5) / m)}L${n2(ox)} ${n2(yt + h * q / m)}`; g.push(path(z, 'none', ZIG, 0.8)); }
    else g.push(path(`M${n2(ox)} ${n2(yt)}V${n2(gy)}`, 'none', INK, 0.8));
    if (cut) { let z = `M${n2(a)} ${n2(brk)}`; const n = Math.max(4, Math.round((b - a) / 12)); for (let q = 1; q <= n; q++) z += `L${n2(a + (b - a) * (q - 0.5) / n)} ${n2(brk + (q % 2 ? -4 : 4))}L${n2(a + (b - a) * q / n)} ${n2(brk)}`; g.push(path(`${z}V${n2(brk - 9)}H${n2(a)}Z`, '#ffffff'), path(z, 'none', LIGHT, 0.8)); }
    // qavat raqamlari — fasad yonida (qavat balandligi 11 px dan kichik boʻlsa — juftlari tashlanadi)
    const fh = S.floors > 1 ? (S.lv[2] - S.lv[1]) * s : 99, nx = fx + side * 5, an = side < 0 ? 'end' : 'start', st = fh >= 11 ? 1 : 2;
    if (b - a > 14) for (let f = 1; f <= S.floors; f += st) { const ym = (Y(S.lv[f - 1]) + Y(S.lv[f])) / 2 + 3; if (ym < yt + 6 || (cut && ym < brk + 16)) continue; g.push(t(nx, ym, String(f), 8, LIGHT, an)); }
    // qavatlar soni va sath belgisi — tom ustida
    const nm = tf(tr('${n} qavat'), { n: S.floors }), lv = `+${num(S.H, 1)}`, lx = fx - side * 3, an2 = side < 0 ? 'start' : 'end';
    out.push(path(`M${n2(lx)} ${n2(yt)}h${-side * 14}M${n2(lx - side * 9)} ${n2(yt - 5.5)}h${side * 7}l${-side * 3.5} 5.5z`, 'none', INK, 0.8), t(lx - side * 18, yt + 3, lv, 9, INK, an2), t(lx - side * 18, yt + 15, nm, 9, TXT, an2, 500, false));
  };
  if (K.left) bld(K.left, -1); if (K.right) bld(K.right, 1);
  /* fasad oldi plitasi (B3) — binodan qizil chiziqqacha; masofa qisqartirilgan boʻlsa — yerda uzilish belgisi */
  const plate = (a: number, b: number, real: number) => { if (b - a < 0.05) return;   // binosiz tomonda plita yoʻq
    g.push(rect(X(a), Y(0.15), X(b), gy + 5, FRONT, INK, 0.8)); if (real > b - a + 0.05) { const xm = X((a + b) / 2); g.push(rect(xm - 2, Y(0.15) - 3, xm + 3, gy + 9, SOIL), path(`M${n2(xm - 4)} ${n2(gy + 9)}l4 -16M${n2(xm + 1)} ${n2(gy + 9)}l4 -16`, 'none', INK, 0.8)); } };
  if (K.left) plate(0, fL, K.left.dist); if (K.right) plate(fL + W, core, K.right.dist);
  /* Koʻchasozning oʻz qatlamlari */
  const sc = s / ks.px;
  g.push(`<g data-cut-ks="1" transform="translate(${n2(X0 - ks.x0 * sc)} ${n2(gy - ks.G * sc)}) scale(${sc.toFixed(5)})">${ks.g}</g>`);
  /* qizil chiziqlar (KS_RED_LINE) */
  const yr = Math.max(8, Y(Math.min(capM - 0.8, Math.max(13.5, top0 * 0.86))));
  for (const [xx, d] of [[x1, 1], [x2, -1]] as const) out.push(path(`M${n2(xx)} ${n2(yr)}V${n2(GB + 6)}`, 'none', RED, 1.1, ' stroke-dasharray="6 4"'), t(xx + 4 * d, yr + 7, tr('QCh'), 9, RED, d > 0 ? 'start' : 'end', 700));

  /* zonalar: kodlar, enlar, guruhlar, umumiy en (KS_TEXT, KS_DIM); fasad oldi boʻlaklari bitta zona boʻlib koʻrinadi */
  type Zn = KsZone & { a: number; b: number; real: number };
  const Z: Zn[] = []; let x = 0;
  for (const z of ks.zones) { const q = Z[Z.length - 1]; if (z.k === 'front' && q?.k === 'front') { q.b += z.w; q.w += z.w; } else Z.push({ ...z, a: x, b: x + z.w, real: z.w }); x += z.w; }
  for (const z of Z) z.real = z.k !== 'front' ? z.w : r1(z.a < 0.01 ? K.left?.dist ?? 0 : K.right?.dist ?? 0);
  const fm = (v: number) => num(Math.round(v * 100) / 100, Math.abs(v * 10 - Math.round(v * 10)) > 0.02 ? 2 : Math.abs(v - Math.round(v)) > 0.02 ? 1 : 0), C0 = GB + 12, D1 = C0 + 34, D2 = D1 + 27, D3 = D2 + 24;
  let nw = 0; const sh = Z.filter(z => z.k !== 'front' || z.real > 0.05);
  for (const z of sh) {
    const a = X(z.a), b = X(z.b), c = (a + b) / 2, cw = Math.min(Math.max(16, z.code.length * 6.4 + 9), Math.max(11, b - a - 1));
    if (z.code) out.push(`<rect x="${n2(c - cw / 2)}" y="${n2(C0)}" width="${n2(cw)}" height="14" rx="7" fill="${z.c}" stroke="${INK}" stroke-width=".6"/>`, t(c, C0 + 10, z.code, 8, INK, 'middle', 700));
    const v = fm(z.real), nar = b - a < tw(v, FS) + 2; nw = nar ? nw + 1 : 0;
    out.push(t(c, nar && nw % 2 === 0 ? D1 + 11 : D1 - 4, v, FS, '#141414'));
  }
  const ticks = (xs: number[], y: number, k: number) => xs.map(q => `M${n2(q)} ${n2(y - k)}V${n2(y + k)}`).join('');
  const e0 = X(sh[0].a), e1 = X(sh[sh.length - 1].b);
  out.push(path(`M${n2(e0)} ${n2(D1)}H${n2(e1)}${ticks([e0, ...sh.map(z => X(z.b))], D1, 4)}`, 'none', INK, 0.8));
  const GRP: Record<string, string> = { front: 'Fasad oldi', piy: 'Trotuar', mebel: 'Trotuar', yash: 'Trotuar', velo: 'Velo yoʻlak', park: 'Qatnov qismi', qat: 'Qatnov qismi', bus: 'Qatnov qismi', tram: 'Tramvay', med: 'Ajratuvchi', ariq: 'Ariq', kanal: 'Kanal' };
  const G: { n: string; a: number; b: number; w: number }[] = [];
  for (const z of sh) { const n = GRP[z.k] ?? 'Trotuar', q = G[G.length - 1]; if (q && q.n === n) { q.b = z.b; q.w += z.real; } else G.push({ n, a: z.a, b: z.b, w: z.real }); }
  for (const q of G) {
    const a = X(q.a), b = X(q.b), full = `${tr(q.n)} ${fm(q.w)}`; if (b - a < tw(full, 9) * 0.92 + 6) continue;   // tor guruh (velo 2 m) — eni yuqori qatorda bor
    out.push(path(`M${n2(a)} ${n2(D2)}H${n2(b)}${ticks([a, b], D2, 4)}`, 'none', LIGHT, 0.8), t((a + b) / 2, D2 - 4, full, 9, TXT, 'middle', 500, false));
  }
  out.push(path(`M${n2(x1)} ${n2(D3)}H${n2(x2)}${ticks([x1, x2], D3, 5)}`, 'none', INK, 1), t((x1 + x2) / 2, D3 - 5, `${tr('Qizil chiziqlar orasi')} ${fm(W)} ${tr('m')}`, 10, '#141414', 'middle', 700, false));
  /* zonalar izohi (KS_LEGEND) va masshtab */
  const seen = new Set<string>(); let lx = xa; const LY = D3 + 24;
  for (const z of sh) {
    if (!z.code || seen.has(z.code)) continue; seen.add(z.code);
    const nm = ks.names[z.code] ?? '', cw = z.code.length * 6.4 + 9, w = cw + 5 + tw(nm, 9) * 0.92 + 16; if (lx + w > xb + 10) break;
    out.push(`<rect x="${n2(lx)}" y="${n2(LY - 10)}" width="${n2(cw)}" height="13" rx="6.5" fill="${z.c}" stroke="${INK}" stroke-width=".6"/>`, t(lx + cw / 2, LY - 0.5, z.code, 7.5, INK, 'middle', 700), t(lx + cw + 5, LY, nm, 9, TXT, 'start', 400, false)); lx += w;
  }
  return { ready: true, N, svg: `<defs><clipPath id="${o.uid}-c"><rect x="${n2(xa - 5)}" y="-2" width="${n2(xb - xa + 10)}" height="${n2(o.h + 6)}"/></clipPath></defs><g clip-path="url(#${o.uid}-c)">${g.join('')}</g>${out.join('')}` };
}

/**
 * Albom varagʻi «Koʻcha profili A–A» (egasi 2-qadamda qoʻygan kesim chizigʻi): kesim butun katakni egallaydi, sarlavha va ramka — varaqniki.
 * Kichik katakda (planshet) chizma oʻz oʻlchamida qoladi va butunicha kichraytiriladi — yozuvlar ustma-ust tushmasin.
 */
export function kskPlan(doc: Project, cutId: string, tr: (s: string) => string, fit?: { w: number; h: number }): PlanMap | null {
  const c = (doc.cuts ?? []).find(x => x.id === cutId), g = c ? cutGeom(doc, c) : null; if (!c || !g) return null;
  const W = fit?.w ?? 390, H = fit?.h ?? 230, f = Math.max(1, 360 / (H * 2.8), 640 / (W * 2.8)), w = W * 2.8 * f, h = H * 2.8 * f;
  const L = kskSide(doc, g.left), R = kskSide(doc, g.right), art = kskArt({ profile: g.profile, left: L, right: R }, { w: w - 12, h: h - 46, mm: 2.8, tr, uid: `kp_${c.id.replace(/[^\w-]/g, '_')}` });
  const wM = num(g.W, Math.abs(g.W - Math.round(g.W)) > 0.05 ? 1 : 0), ttl = `${tr(g.profile.name)}, ${wM} ${tr('m')}${art.ready && f <= 1.001 ? `, M 1:${art.N}` : ''}`;
  const sub = L && R ? tf(tr('Qizil chiziqdan binogacha: chapda ${a} m, oʻngda ${b} m.'), { a: num(L.dist, 1), b: num(R.dist, 1) }) : L || R ? tf(tr('Qizil chiziqdan binogacha ${a} m.'), { a: num((L ?? R)!.dist, 1) }) : tr('Kesimda bino yoʻq.');
  return { svg: `<g font-family="Archivo, Arial, sans-serif">${tx(6, 14, ttl, { fs: 13, w: 600, c: TITLE })}${tx(6, 32, sub, { fs: 11, c: MUT })}<g transform="translate(6 44)">${art.svg}</g></g>`, vb: [0, 0, w, h], w: W, h: H, contain: true, frame: false, mm: 2.8 * f };
}
