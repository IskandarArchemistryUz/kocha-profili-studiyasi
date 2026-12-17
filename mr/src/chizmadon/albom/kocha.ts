/**
 * Albom (TIA): «Koʻchalar va transport» sahifasi (17.12, albom kanvasidagi 8-sahifa uslubida, renderlarsiz).
 * Oʻngda katta koʻcha kesimi — Koʻchasoz uslubida (kesimks.ts), eng keng profil boʻyicha; kesim joyi Lab kesimidan (core/streetcut):
 * foydalanuvchi qoʻygan kesim boʻlsa — oʻsha, boʻlmasa koʻcha boʻylab ikki tomonida bino turgan, oʻrtaga yaqin joy tanlanadi.
 * Chapda xulosa, kalit reja (koʻchalar profili boʻyicha, kesim chizigʻi, yongʻin mashinasi yetmaydigan binolar shtrixda), pastda
 * «Koʻcha tarmogʻi» va «Avtoturargoh talabi» jadvallari va izohlar. Raqamlar Lab hisobidan: derive (streetArea, blocks, parkingReq/Prov,
 * parkingParts), meʼyor natijalari (street-profiles, parking, fire-666-low).
 */
import { tf } from '../../i18n';
import type { Project } from '../../core/doc';
import { frame } from '../../core/geo';
import { profileById, profileWidth, type Profile } from '../../core/profiles';
import { cutGeom, type CutGeom, type CutSide } from '../../core/streetcut';
import { corridor } from '../../core/plan';
import { bLevels } from '../../core/levels';
import { INK, MUT, NEG, G2, G3, PW, PH, n2, num, tx, para, ktable, fnotes } from './uslub';
import { ksSection, type KsSide } from './kesimks';

type XY = [number, number];
export interface KoRule { id: string; status: string; value?: number; limit?: string; unit?: string; bids?: string[] }
export interface KoIn {
  doc: Project;
  D: { siteHa: number; streetArea: number; blocks: number; parkingReq: number; parkingProv: number; parkingParts: Record<string, number> };
  rules: KoRule[];
}

/** 29-jadval qatorlari (core/sheet parkingRows dagi nomlar) */
const PNAME: Record<string, string> = { kvartiralar: 'Kvartiralar', ofis: 'Maʼmuriy va ofis (har 10 m²)', savdo: 'Savdo markazlari (> 200 m²)', xizmat: 'Maishiy va kommunal xizmat (har 10 m²)', maktab: 'Maktab (25 oʻquvchiga 1)', mtm: 'MTM (25 bolaga 1)', park: 'Park (0,05 ga ga 1)', mehmonxona: 'Mehmonxona', poliklinika: 'Poliklinika' };
/** profil eni: butun boʻlsa kasrsiz (20 m), aks holda bir xona (22,5 m) */
const wM = (w: number) => num(w, Math.abs(w - Math.round(w)) > 0.05 ? 1 : 0);
/** yozuv eni (Archivo: lotinda tw ≈ 20 % keng, kirillda aniqroq) */
const len = (a: XY[]) => { let L = 0; for (let i = 1; i < a.length; i++) L += Math.hypot(a[i][0] - a[i - 1][0], a[i][1] - a[i - 1][1]); return L; };

/** koʻchalar oʻqlari kesishgan yoki tutashgan joylar (5 m ichidagilar bitta) */
export function junctions(axes: XY[][]): XY[] {
  const pts: XY[] = [];
  const segX = (p: XY, q: XY, r: XY, s: XY): XY | null => {
    const d = (q[0] - p[0]) * (s[1] - r[1]) - (q[1] - p[1]) * (s[0] - r[0]); if (Math.abs(d) < 1e-9) return null;
    const t = ((r[0] - p[0]) * (s[1] - r[1]) - (r[1] - p[1]) * (s[0] - r[0])) / d, u = ((r[0] - p[0]) * (q[1] - p[1]) - (r[1] - p[1]) * (q[0] - p[0])) / d;
    const e = 1.5 / Math.max(1e-9, Math.hypot(q[0] - p[0], q[1] - p[1])), f = 1.5 / Math.max(1e-9, Math.hypot(s[0] - r[0], s[1] - r[1]));
    return t >= -e && t <= 1 + e && u >= -f && u <= 1 + f ? [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t] : null;
  };
  for (let i = 0; i < axes.length; i++) for (let j = i + 1; j < axes.length; j++) {
    const A = axes[i], B = axes[j];
    for (let a = 1; a < A.length; a++) for (let b = 1; b < B.length; b++) { const x = segX(A[a - 1], A[a], B[b - 1], B[b]); if (x) pts.push(x); }
  }
  const out: XY[] = [];
  for (const p of pts) if (!out.some(q => Math.hypot(q[0] - p[0], q[1] - p[1]) < 5)) out.push(p);
  return out;
}

/** profil uchun kesim: foydalanuvchi kesimi yoki koʻcha boʻylab ikki tomonida bino turgan, oʻrtaga yaqin joy */
export function pickCut(doc: Project, pid: string): { g: CutGeom; label: string } | null {
  const own = (doc.cuts ?? []).find(c => doc.streets.find(s => s.id === c.street)?.profile === pid);
  if (own) { const g = cutGeom(doc, own); if (g) return { g, label: own.label }; }
  const fr = frame(doc.origin);
  let best: CutGeom | null = null, bs = -Infinity;
  for (const st of doc.streets.filter(s => s.profile === pid)) {
    const L = len(st.axis.map(p => fr.toLocal(p) as XY)); if (L < 4) continue;
    const step = Math.max(3, L / 40);
    for (let t = L * 0.12; t <= L * 0.88 + 1e-6; t += step) {
      const g = cutGeom(doc, { id: 'albom', street: st.id, t, label: '1' }); if (!g) continue;
      const near = (q: CutSide | null) => !!q && q.dist <= 25, l = near(g.left), r = near(g.right);
      const sc = (+l + +r) * 100 - (l && r ? Math.abs(g.left!.dist - g.right!.dist) * 2 : 0) - Math.min(g.left?.dist ?? 25, g.right?.dist ?? 25) * 0.5 - Math.abs(t / L - 0.5) * 20 + (l && r ? Math.min(g.left!.H, g.right!.H) * 0.1 : 0);
      if (sc > bs) { bs = sc; best = g; }
    }
  }
  return best ? { g: best, label: '1' } : null;
}

export function kochaPage(K: KoIn, tr: (s: string) => string, uid = 'kc'): string | null {
  const { doc, D } = K; if (!doc.streets.length) return null;
  const fr = frame(doc.origin), L = (r: [number, number][]) => r.map(p => fr.toLocal(p) as XY);
  // profillar: uzunligi boʻyicha; kesim — eng keng profil (teng boʻlsa — uzunrogʻi)
  const by = new Map<string, { p: Profile; W: number; L: number }>();
  for (const s of doc.streets) { const p = profileById(s.profile), e = by.get(p.id) ?? { p, W: profileWidth(p), L: 0 }; e.L += len(L(s.axis)); by.set(p.id, e); }
  const profs = [...by.values()].sort((a, b) => b.W - a.W || b.L - a.L);
  let main = profs[0], C = pickCut(doc, main.p.id);
  if (!C) for (const q of profs.slice(1)) { C = pickCut(doc, q.p.id); if (C) { main = q; break; } }
  if (!C) return null;
  const o: string[] = [], Ltot = profs.reduce((t, x) => t + x.L, 0), siteM2 = D.siteHa * 1e4;
  const rule = (id: string) => K.rules.find(r => r.id === id);
  const prof = rule('street-profiles'), fire = rule('fire-666-low'), lack = D.parkingReq - D.parkingProv;
  let fn = 0; const notesL: [number, string][] = [], notesT: [number, string][] = [];
  /* ---------- chap: xulosa ---------- */
  const X0 = 0, LW = 290, PX = 320, BY = PH - 190;
  const lead = [tf(tr('${n} ta koʻcha, jami ${l} m.'), { n: doc.streets.length, l: num(Ltot) })];
  if (D.blocks > 0) lead.push(tf(tr('Mavze ${k} ta kvartalga boʻlingan.'), { k: D.blocks }));
  if (prof?.status === 'pass') lead.push(tr('Barcha koʻcha profillari meʼyorga mos.'));
  else if (prof?.status === 'fail') lead.push(tf(tr('${n} ta koʻcha profili meʼyorga mos emas.'), { n: doc.streets.length - (prof.value ?? 0) }));
  if (D.parkingReq > 0) {
    if (lack <= 0) lead.push(tf(tr('Avtoturargoh yetarli: ${p} joy, kerak ${r}.'), { p: num(D.parkingProv), r: num(D.parkingReq) }));
    else if (D.parkingProv <= 0) lead.push(tf(tr('Avtoturargoh hali yoʻq: ${r} joy kerak, hammasi yer ostida boʻlsa ${a} ga.'), { r: num(D.parkingReq), a: num((D.parkingReq * 30) / 1e4, 1) }));
    else lead.push(tf(tr('Avtoturargoh yetmaydi: ${p} joy bor, kerak ${r}.'), { p: num(D.parkingProv), r: num(D.parkingReq) }));
  }
  const LP = para(X0, 0, LW, lead.join(' '), { fs: 13, lh: 19 });
  o.push(LP.svg);
  /* ---------- chap: kalit reja ---------- */
  const KY = LP.h + 34, KW = 270;
  const site = doc.site ? doc.site.rings.map(r => L(r as [number, number][])) : [];
  const corr = doc.streets.map(s => { const p = profileById(s.profile); let m: XY[][] = []; try { m = corridor(L(s.axis), profileWidth(p) / 2).map(q => q[0] as XY[]); } catch { m = []; } return { pid: p.id, m }; });
  const blds = doc.buildings.filter(b => b.floors > 0 && b.footprint.length >= 3).map(b => ({ id: b.id, r: L(b.footprint as [number, number][]) }));
  const all = [...site.flat(), ...blds.flatMap(b => b.r)];
  if (all.length) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const [x, y] of all) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    const pad = 6, KHm = Math.max(120, BY - KY - 130), k = Math.min(KW / (x1 - x0 + 2 * pad), KHm / (y1 - y0 + 2 * pad)), KH = (y1 - y0 + 2 * pad) * k;
    const P = (p: XY) => `${n2(X0 + (p[0] - x0 + pad) * k)} ${n2(KY + 20 + (y1 + pad - p[1]) * k)}`, ring = (r: XY[]) => `M${r.map(P).join('L')}Z`;
    o.push(tx(X0, KY + 11, tr('Kalit reja'), { fs: 11, w: 600 }));
    const bad = new Set(fire?.status === 'review' ? fire.bids ?? [] : []);
    let g = `<defs><clipPath id="${uid}-kc"><rect x="${n2(X0)}" y="${n2(KY + 20)}" width="${n2((x1 - x0 + 2 * pad) * k)}" height="${n2(KH)}"/></clipPath>`
      + `<pattern id="${uid}-h" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="4" stroke="${NEG}" stroke-width="1"/></pattern></defs><g clip-path="url(#${uid}-kc)">`;
    for (const c of corr) g += c.m.map(r => `<path d="${ring(r)}" fill="${c.pid === main.p.id ? '#b9bab3' : G2}"/>`).join('');
    for (const r of site) g += `<path d="${ring(r)}" fill="none" stroke="${G3}" stroke-width=".8" stroke-dasharray="4 3"/>`;
    for (const b of blds) g += `<path d="${ring(b.r)}" fill="${bad.has(b.id) ? `url(#${uid}-h)` : '#ffffff'}" stroke="${INK}" stroke-width=".5"/>`;
    // kesim chizigʻi: bino fasadidan fasadigacha, uchlarida raqam
    const cg = C.g, eL = cg.W / 2 + (cg.left ? cg.left.dist + Math.min(cg.left.depth, 5) : 4) + 3, eR = cg.W / 2 + (cg.right ? cg.right.dist + Math.min(cg.right.depth, 5) : 4) + 3;
    const ca: XY = [cg.at[0] - cg.n[0] * eL, cg.at[1] - cg.n[1] * eL], cb: XY = [cg.at[0] + cg.n[0] * eR, cg.at[1] + cg.n[1] * eR];
    g += `<path d="M${P(ca)}L${P(cb)}" stroke="${INK}" stroke-width="1.6"/></g>`;
    const sv = (p: XY) => P(p).split(' ').map(Number) as XY, A = sv(ca), B = sv(cb), dx = B[0] - A[0], dy = B[1] - A[1], dl = Math.hypot(dx, dy) || 1;
    for (const [p, sg] of [[A, -1], [B, 1]] as const) g += tx(p[0] + (dx / dl) * 8 * sg, p[1] + (dy / dl) * 8 * sg + 3.5, C.label, { fs: 10, w: 600, a: 'middle', halo: true });
    o.push(g);
    // shartli belgilar
    let ly = KY + 20 + KH + 14;
    const sw = (fill: string, label: string, note?: number) => {
      o.push(`<rect x="${n2(X0)}" y="${n2(ly)}" width="16" height="10" fill="${fill}" stroke="${G3}" stroke-width=".6"/>` + (note ? tx(X0 + 24, ly + 9, label, { fs: 10 }).replace(/<\/text>$/, `<tspan dx="1.5" dy="-4" font-size="7">${note}</tspan></text>`) : tx(X0 + 24, ly + 9, label, { fs: 10 })));   // izoh raqami matn ichida (shrift kengligiga bogʻliq emas)
      ly += 21;
    };
    sw('#b9bab3', `${tr(main.p.name)}, ${wM(main.W)} ${tr('m')}`);
    if (profs.length > 1) sw(G2, tr('Boshqa koʻchalar'));
    if (bad.size) { fn++; notesL.push([fn, tr('ShNQ 2.07.01-23, 666, 669, 675-bandlar: balandligi 28 m gacha boʻlgan uyga yongʻin mashinasi kamida bitta uzun tomondan yetib kelishi kerak.')]); sw(`url(#${uid}-h)`, tf(tr('Yongʻin mashinasi yetmaydigan uy: ${n} ta'), { n: bad.size }), fn); }
    o.push(`<path d="M${n2(X0)} ${n2(ly + 5)}H${n2(X0 + 16)}" stroke="${INK}" stroke-width="1.6"/>` + tx(X0 + 24, ly + 9, `${tr('Kesim chizigʻi')} ${C.label}–${C.label}`, { fs: 10 }));
    ly += 21;
    if (notesL.length) o.push(fnotes(X0, ly + 4, LW, notesL).svg);
  }
  /* ---------- oʻng: kesim ---------- */
  const cg = C.g, side = (q: CutSide | null): KsSide | null => {
    if (!q) return null;
    const b = doc.buildings.find(x => x.id === q.id); if (!b) return null;
    const lvs = bLevels(doc.settings, b);
    return { dist: q.dist, depth: q.depth, floors: q.floors, H: q.H, lv: Array.from({ length: b.floors + 1 }, (_, f) => lvs.at(f)), nonRes: b.nonRes ?? 0, mtm: b.use === 'mtm' };
  };
  const ttl = tf(tr('Kesim ${l}–${l}. ${p}, ${w} m'), { l: C.label, p: main.p.name, w: wM(main.W) });
  const sub = cg.left && cg.right ? tf(tr('Qizil chiziqdan binogacha: chapda ${a} m, oʻngda ${b} m.'), { a: num(cg.left.dist, 1), b: num(cg.right.dist, 1) })
    : cg.left || cg.right ? tf(tr('Qizil chiziqdan binogacha ${a} m.'), { a: num((cg.left ?? cg.right)!.dist, 1) }) : tr('Kesimda bino yoʻq.');
  o.push(tx(PX, 11, ttl, { fs: 11, w: 600 }), tx(PX, 27, sub, { fs: 10, c: MUT }));
  const KS = ksSection({ parts: cg.profile.parts, left: side(cg.left), right: side(cg.right) }, { w: PW - PX, h: BY - 40 - 14, tr, uid: `${uid}-ks` });
  o.push(`<g transform="translate(${PX} 40)">${KS.svg}</g>`);
  /* ---------- pastki qator: koʻcha tarmogʻi, avtoturargoh, izohlar ---------- */
  const TW = 268;
  const jn = junctions(doc.streets.map(s => L(s.axis)));
  const rowsN: (string | number | undefined)[][] = [[tr('Koʻchalar uzunligi'), tr('m'), num(Ltot)]];
  const sub2: number[] = [];
  if (profs.length > 1) for (const q of [...profs].sort((a, b) => b.L - a.L)) { sub2.push(rowsN.length); rowsN.push([`${tr(q.p.name)}, ${wM(q.W)} ${tr('m')}`, tr('m'), num(q.L)]); }
  if (D.siteHa > 0) rowsN.push([tr('Tarmoq zichligi'), 'km/km²', num(Ltot / 1000 / (D.siteHa / 100), 1)]);
  if (D.streetArea > 0) { rowsN.push([tr('Koʻchalar maydoni'), 'm²', num(D.streetArea)]); if (siteM2 > 0) rowsN.push([tr('Uchastkadagi ulushi'), '%', num((D.streetArea / siteM2) * 100, 1)]); }
  rowsN.push([tr('Chorrahalar'), '', String(jn.length)]);
  if (prof && (prof.status === 'pass' || prof.status === 'fail')) { fn++; notesT.push([fn, tr('ShNQ 2.07.01-23, 310-band, 20-jadval: profil kengligi, tasmalar va piyoda yoʻlagi.')]); rowsN.push([tr('Meʼyorga mos profillar'), '', `${prof.value ?? 0} / ${doc.streets.length}`, String(fn)]); }
  const T1 = ktable(PX, BY, TW, tr('Koʻcha tarmogʻi'), rowsN, { sub: sub2 });
  o.push(T1.svg);
  if (D.parkingReq > 0) {
    const rowsP: (string | number | undefined)[][] = Object.entries(D.parkingParts).filter(([, v]) => v > 0).map(([kk, v]) => [tr(PNAME[kk] ?? kk), tr('joy'), num(v)]);
    fn++; notesT.push([fn, tr('ShNQ 2.07.01-23, 416-band, 29-jadval.')]);
    const bold = [rowsP.length, rowsP.length + 1];
    rowsP.push([tr('Kerak'), tr('joy'), num(D.parkingReq), String(fn)]);
    let nLack = '';
    if (lack > 0) { fn++; nLack = String(fn); notesT.push([fn, tf(tr('Yetishmaydi ${a} joy (≈ ${b} ming m² — 30 m²/joy).'), { a: num(lack), b: num((lack * 30) / 1000, 1) })]); }
    rowsP.push([tr('Loyihada'), tr('joy'), num(D.parkingProv), nLack]);
    o.push(ktable(PX + TW + 30, BY, TW, tr('Avtoturargoh talabi'), rowsP, { bold }).svg);
  }
  if (notesT.length) o.push(fnotes(PX + 2 * (TW + 30), BY + 20, PW - PX - 2 * (TW + 30), notesT).svg);
  return o.join('');
}
