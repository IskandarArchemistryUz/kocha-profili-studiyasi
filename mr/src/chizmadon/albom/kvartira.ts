/**
 * Albom (TIA): «Kvartira tarkibi» sahifasi (17.12, albom kanvasidagi 13-sahifa uslubida, renderlarsiz).
 * Chapda xulosa matni, vaziyat sxemasi va shartli belgilar; yuqorida Labning oʻz tipik qavat rejasi (floorPlanSvg, oʻqlar va oʻlchamlar
 * bilan) — kvartiralar xonalar soni boʻyicha bir rangli qum shkalasida, gʻarbga qaragan yashash xonasi derazasi fasad tashqarisida
 * qalin chiziq; pastda «Tarkib» (maqsad bilan), «Quyosh va yoʻnalish» (SanQvaN 0102-25) jadvallari va shu bino shaxmatkasi.
 * Raqamlar Lab hisobidan: planApartments, aptSummary, shxBuilding; gʻarb va janub-sharq talablari — modul yoʻnalishidan (evaluateApts
 * qoidalari bilan); insolyatsiya — faqat Kvartiralar qadamida «Derazalar insolyatsiyasi» hisoblangan boʻlsa (sahifa ogʻir hisob qilmaydi).
 */
import { tf, getLang } from '../../i18n';
import type { Project } from '../../core/doc';
import { aptSummary, atFloor, floorParts, typicalFloor, isWest, isSE, westAllowed, seNeeded, roomsNeeded, UA_INSOL, type SecPlan } from '../../core/apartments';
import { floorPlanSvg, floorTypeOf, FLOOR_NAME } from '../../core/floorplan';
import { floorVariant } from '../../core/sectionplan';
import { shxBuilding } from '../../core/shaxmatka';
import { bLevels } from '../../core/levels';
import { INK, MUT, PAPER, G1, G2, G3, PW, PH, n2, num, tx, tw, para, mtable, fnotes, niceStep, type Cell } from './uslub';
import type { AxoIn } from './axo';

type XY = [number, number];
/** Kvartiralar qadamidagi derazalar insolyatsiyasi: nuqtalar (seksiya, qavat, modul), uzluksiz soatlar, sana «MM-DD» */
export interface KvInsol { pts: { sec: number; f: number; m: number }[]; run: Float32Array; date: string }
export interface KvIn { doc: Project; plans: SecPlan[]; mix: number[]; insol: KvInsol | null; axo: AxoIn | null }

/** xonalar soni tartibli — bir rangli qum-jigarrang shkala (Lab shaxmatkasidagi maydon shkalasi uchlaridan) */
export const KV_RAMP: Record<number, string> = { 1: '#ebe2d1', 2: '#cbbea7', 3: '#ac9a7d', 4: '#8f7856' };
const K4 = (k: number) => Math.max(1, Math.min(4, k));
const pct = (v: number) => `${num(v * 100)} %`;

/** albomda koʻrsatiladigan bino: koʻp turdagi kvartirali, qavatda ~8 kvartira, 1–2 seksiyali */
export function kvPick(plans: SecPlan[]): number {
  let best = -1, bs = -Infinity;
  plans.forEach((pl, i) => {
    const P = atFloor(pl, typicalFloor(pl)).layout.plan; if (!P || !P.apts.length || pl.f1 <= pl.f0) return;   // pogʻonali binoda — tipik qavatning oʻz rejasi
    const kinds = new Set(P.apts.map(a => K4(a.rooms))).size, s = kinds * 100 - Math.abs(P.apts.length - 8) * 6 + Math.min(pl.f1 - pl.f0, 12) - (P.sections.length > 2 ? 60 : 0);
    if (s > bs) { bs = s; best = i; }
  });
  return best;
}

/** turlari boʻyicha (kvartira × turar qavat): insolyatsiya, gʻarb, janub-sharq, hammasi */
interface KStat { n: number; ins: number; west: number; se: number; all: number }
function sunStats(plans: SecPlan[], I: KvInsol | null): { byK: Map<number, KStat>; tot: KStat } {
  const idx = new Map<string, number>(); I?.pts.forEach((p, i) => idx.set(`${p.sec}|${p.f}|${p.m}`, i));
  const byK = new Map<number, KStat>(), tot: KStat = { n: 0, ins: 0, west: 0, se: 0, all: 0 };
  plans.forEach((p0, sec) => {
    for (const pl of floorParts(p0)) for (const a of pl.layout.apts) {
      const ua = pl.ns === 'UA', wOk = ua || a.living.filter(m => isWest(pl.layout.mods[m].az)).length <= westAllowed(a.rooms);
      const sOk = ua || a.living.filter(m => isSE(pl.layout.mods[m].az)).length >= seNeeded(a.rooms);
      const e = byK.get(K4(a.rooms)) ?? { n: 0, ins: 0, west: 0, se: 0, all: 0 }; byK.set(K4(a.rooms), e);
      for (let f = pl.f0; f < pl.f1; f++) {
        let iOk = true;
        if (I) { let ok = 0; for (const m of a.living) { const i = idx.get(`${sec}|${f}|${m}`); if (i != null && I.run[i] >= (ua ? UA_INSOL : 2) - 1e-6) ok++; } iOk = ok >= roomsNeeded(a.rooms, ua); }
        for (const s of [e, tot]) { s.n++; if (iOk) s.ins++; if (wOk) s.west++; if (sOk) s.se++; if (iOk && wOk && sOk) s.all++; }
      }
    }
  });
  return { byK, tot };
}


export function kvPage(K: KvIn, tr: (s: string) => string): string | null {
  const { doc, plans } = K, bi = kvPick(plans); if (bi < 0) return null;
  const o: string[] = [], S = aptSummary(plans); if (!S.total) return null;
  const sumMix = K.mix.reduce((t, v) => t + v, 0) || 1, tgt = (k: number) => (K.mix[k - 1] ?? 0) / sumMix;
  const kinds = [1, 2, 3, 4].filter(k => (S.byK.find(x => x.k === k)?.n ?? 0) > 0 || tgt(k) > 0);
  const SS = sunStats(plans, K.insol);
  /* ---------- chap: xulosa ---------- */
  const top = S.byK.reduce((m, x) => (x.n > m.n ? x : m));
  const parts = [tf(tr('${n} xonadonning ${s} % i ${k} xonali.'), { n: num(S.total), s: num(top.share * 100), k: top.k })];
  const missing = kinds.filter(k => tgt(k) > 0 && !(S.byK.find(x => x.k === k)?.n));
  let dev = { k: 0, d: 0 };
  for (const x of S.byK) if (x.n > 0) { const d = Math.abs(x.share - tgt(x.k)); if (d > dev.d) dev = { k: x.k, d }; }
  if (dev.d < 0.05) parts.push(tr('Tarkib maqsadga yaqin.'));
  else { const x = S.byK.find(q => q.k === dev.k)!; parts.push(tf(tr('Eng katta farq ${k} xonalida: maqsad ${t} %, loyihada ${s} %.'), { k: dev.k, t: num(tgt(dev.k) * 100), s: num(x.share * 100) })); }
  if (missing.length) parts.push(tf(tr('${k} xonali kvartira chiqmadi.'), { k: missing.join(', ') }));
  const westBad = SS.tot.n - SS.tot.west;
  parts.push(westBad > 0 ? tf(tr('${p} % kvartirada yashash xonasi gʻarbga qaragan.'), { p: num((westBad / SS.tot.n) * 100) }) : tr('Gʻarbga qaragan yashash xonasi yoʻq.'));
  if (K.insol) parts.push(tf(tr('Insolyatsiya talabiga ${p} % kvartira javob beradi.'), { p: num((SS.tot.ins / SS.tot.n) * 100) }));
  const LW = 290, L = para(0, 0, LW, parts.join(' '), { fs: 13, lh: 19 }); o.push(L.svg);

  /* ---------- yuqori: tanlangan bino tipik qavat rejasi (Lab) ---------- */
  const p0 = plans[bi], fT = typicalFloor(p0), pl = atFloor(p0, fT), P = pl.layout.plan!, bb = doc.buildings.find(b => b.id === pl.bid), nF = Math.max(pl.f1, bb?.floors ?? pl.f1);
  const ft = floorTypeOf(pl, fT), V = floorVariant(P, ft, pl.layout.mods);
  const PX = 320, PY = 0, PWd = PW - PX, BY = PH - 196;   // reja maydoni va pastki qator boshlanishi
  const tint = { fill: V.apts.map(a => KV_RAMP[K4(a.rooms)]), stroke: V.apts.map(() => INK), sub: V.apts.map(a => `${num(a.net ?? a.area * 0.85, 1)} m²`) };
  const base = { dims: true, title: '', floor: fT, bare: true, furn: true, tint, tr, axCyr: getLang() === 'ru', fh: doc.settings.floorHeight, fh1: bb ? bLevels(doc.settings, bb).fh1 : undefined, bal: bb?.bal ?? null };
  const fE = floorParts(p0).find(q => fT > q.f0 && fT <= q.f1)?.f1 ?? pl.f1, ttl = fT < fE ? tf(tr('${n}-bino, tipik qavat (${a}–${b}-qavatlar)'), { n: bi + 1, a: fT, b: fE }) : tf(tr('${n}-bino, ${a}-qavat'), { n: bi + 1, a: fT });
  const nAf = V.apts.length, nAll = floorParts(p0).reduce((t, q) => t + (q.f1 - q.f0) * q.layout.apts.length, 0);
  const sub = [tf(tr('Bino ${f} qavatli, turar qavatda ${a} kvartira, jami ${n}.'), { f: nF, a: nAf, n: num(nAll) })];
  if (pl.f0 === 1) sub.push(tr('Birinchi qavat noturar.')); else if (pl.f0 > 1) sub.push(tf(tr('Pastki ${m} qavat noturar.'), { m: pl.f0 }));
  o.push(tx(PX, PY + 11, ttl, { fs: 11, w: 600 }));
  const subX = PX + tw(ttl, 11, 600) + 12, subT = sub.join(' ');   // tw — PDF dagi qalin harf eniga teng (ekranda biroz torroq)
  if (subX + tw(subT, 10) * 0.9 < PW) o.push(tx(subX, PY + 11, subT, { fs: 10, c: MUT })); else o.push(tx(PX, PY + 26, subT, { fs: 10, c: MUT }));
  // reja: oʻqlar va oʻlchamlar bilan; chizma atrofidagi boʻsh hoshiya kesiladi (oʻqlar doirasi va oʻlcham zanjirlari mm da oʻzgarmas)
  const availW = PWd, availH = BY - 40 - 50;
  let scale = 200, FP = floorPlanSvg(p0, { ...base, scale });
  // albom masshtabida oʻqilmaydigan xona nomlari va maydonlari (≤ 2 mm) va boʻsh sarlavha olinadi; fon olinadi
  let izoh = '';   // «* — zina-lift yadrosi oraligʻi»: rejadan ancha pastda turib, uni kichraytirardi — masshtab qatoriga koʻchadi
  const strip = (F: typeof FP) => F.svg.replace(/<text[^>]*>(\* —[^<]*)<\/text>/g, (_m, t: string) => { izoh = t; return ''; }).replace(/^<\?xml[^>]*>\s*/, '').replace(/^<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '')
    .replace(/<rect x="0" y="0" width="[\d.]+" height="[\d.]+" fill="#fff"\/>/, '')
    .replace(/<text[^>]*font-size="(\d+(?:\.\d+)?)"[^>]*>((?:(?!<\/text>)[\s\S])*)<\/text>/g, (m, fz: string, t: string) => (Number(fz) < 2.05 || !t.replace(/<[^>]*>/g, '').trim() ? '' : m));
  // gʻarbga qaragan yashash xonasi derazasi — fasaddan 1,1 m tashqarida chiziq (reja mm koordinatasida)
  const westSegs = (F: typeof FP): [number, number][][] => {
    const out: [number, number][][] = [];
    for (const a of pl.layout.apts) for (const m of a.living) {
      const md = pl.layout.mods[m] as { a?: XY; b?: XY; az: number }; if (!isWest(md.az) || !md.a || !md.b) continue;
      const r = (md.az * Math.PI) / 180, d: XY = [Math.sin(r) * 1.1, Math.cos(r) * 1.1];
      out.push([F.toSvg([md.a[0] + d[0], md.a[1] + d[1]]), F.toSvg([md.b[0] + d[0], md.b[1] + d[1]])]);
    }
    return out;
  };
  // kesish: chizma mazmuni chegarasi (yoʻl nuqtalari, oʻq doiralari, yozuvlar, gʻarb belgilari; defs hisobga olinmaydi) + 2 mm
  const crop = (F: typeof FP) => {
    const body = strip(F).replace(/<defs>[\s\S]*?<\/defs>/g, '');
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    const add = (x: number, y: number, r = 0) => { if (!isFinite(x) || !isFinite(y)) return; x0 = Math.min(x0, x - r); y0 = Math.min(y0, y - r); x1 = Math.max(x1, x + r); y1 = Math.max(y1, y + r); };
    for (const m of body.matchAll(/[ML](-?\d+(?:\.\d+)?)[ ,](-?\d+(?:\.\d+)?)/g)) add(Number(m[1]), Number(m[2]));
    for (const m of body.matchAll(/<circle[^>]*\bcx="(-?[\d.]+)"[^>]*\bcy="(-?[\d.]+)"[^>]*\br="([\d.]+)"/g)) add(Number(m[1]), Number(m[2]), Number(m[3]));
    for (const m of body.matchAll(/<text[^>]*\bx="(-?[\d.]+)"[^>]*\by="(-?[\d.]+)"[^>]*font-size="([\d.]+)"/g)) add(Number(m[1]), Number(m[2]) - Number(m[3]) * 0.4, Number(m[3]) * 0.7);
    for (const m of body.matchAll(/<text transform="translate\((-?[\d.]+) (-?[\d.]+)\)[^>]*font-size="([\d.]+)"/g)) add(Number(m[1]), Number(m[2]), Number(m[3]) * 0.8);
    for (const sg of westSegs(F)) for (const p of sg) add(p[0], p[1], 1);
    if (!isFinite(x0)) return { x: 0, y: 0, w: F.widthMm, h: F.heightMm };
    const X0 = Math.max(0, x0 - 2), Y0 = Math.max(0, y0 - 2);
    return { x: X0, y: Y0, w: Math.min(F.widthMm, x1 + 2) - X0, h: Math.min(F.heightMm, y1 + 2) - Y0 };
  };
  // yozuvlar oʻqilishi uchun reja kamida ≈ 2,2 px/mm: sigʻmasa — keyingi standart masshtab
  for (const s of [250, 300, 400, 500]) { const c = crop(FP); if (Math.min(availW / c.w, availH / c.h) >= 2.2) break; scale = s; FP = floorPlanSvg(p0, { ...base, scale }); }
  const C = crop(FP), k = Math.min(availW / C.w, availH / C.h, 3.4), pw = C.w * k, ph = C.h * k, ox = PX, oy = PY + 40;
  // kvartira turi va maydoni kattaroq (≈ 9,5 va 8 px), oq hoshiya bilan
  let inner = strip(FP);
  const f1 = 9.5 / k, f2 = 8 / k, halo = (w: number) => ` stroke="${PAPER}" stroke-width="${n2(w)}" stroke-linejoin="round" paint-order="stroke"`;
  inner = inner.replace(/<text([^>]*)font-size="2\.6"([^>]*)>/g, (_m, a: string, b: string) => `<text${a}font-size="${n2(f1)}"${b}${halo(2.6 / k)}>`);
  inner = inner.replace(/<text([^>]*) y="([\d.]+)"([^>]*)font-size="2\.1"([^>]*)>/g, (_m, a: string, y: string, b: string, c: string) => `<text${a} y="${n2(Number(y) + 3.2 * (f1 / 2.6 - 1))}"${b}font-size="${n2(f2)}"${c}${halo(2.2 / k)}>`);
  inner = inner.replace(/\bid="([^"]+)"/g, 'id="kv-$1"').replace(/url\(#([^)]+)\)/g, 'url(#kv-$1)').replace(/href="#([^"]+)"/g, 'href="#kv-$1"');
  const marks = westSegs(FP).map(([A, B]) => `<path d="M${n2(A[0])} ${n2(A[1])}L${n2(B[0])} ${n2(B[1])}" stroke="${INK}" stroke-width="${n2(3 / k)}" fill="none"/>`);
  o.push(`<svg x="${n2(ox)}" y="${n2(oy)}" width="${n2(pw)}" height="${n2(ph)}" viewBox="${n2(C.x)} ${n2(C.y)} ${n2(C.w)} ${n2(C.h)}" overflow="hidden" font-family="Archivo, Arial, sans-serif">${inner}${marks.join('')}</svg>`);
  // grafik masshtab (≈ 10 m) va shimol strelkasi
  {
    const mm = k * (1000 / scale), step = niceStep(130 / mm, 1), sb = step * mm, by = oy + ph + 20, sx = ox;
    o.push(`<path d="M${n2(sx)} ${n2(by)}h${n2(sb)}" stroke="${INK}" stroke-width="1.2"/><path d="M${n2(sx)} ${n2(by - 3)}v6M${n2(sx + sb / 2)} ${n2(by - 2)}v4M${n2(sx + sb)} ${n2(by - 3)}v6" stroke="${INK}" stroke-width=".6"/>` + tx(sx, by - 7, '0', { fs: 9, c: MUT }) + tx(sx + sb, by - 7, `${num(step)} m`, { fs: 9, c: MUT, a: 'middle' }));
    const c0 = FP.toSvg([0, 0]), c1 = FP.toSvg([0, 1]), L0 = Math.hypot(c1[0] - c0[0], c1[1] - c0[1]) || 1, nx = (c1[0] - c0[0]) / L0, ny = (c1[1] - c0[1]) / L0;
    const ax = sx + sb + 60, ay = by, al = 9, hx = ax + nx * al, hy = ay + ny * al;
    o.push(`<path d="M${n2(ax - nx * al)} ${n2(ay - ny * al)}L${n2(hx)} ${n2(hy)}M${n2(hx)} ${n2(hy)}l${n2(-nx * 5 - ny * 3)} ${n2(-ny * 5 + nx * 3)}M${n2(hx)} ${n2(hy)}l${n2(-nx * 5 + ny * 3)} ${n2(-ny * 5 - nx * 3)}" stroke="${INK}" stroke-width=".8" fill="none"/>`);
    // yozuv strelka uchida (yotiq) yoki yonida (tik)
    o.push(Math.abs(nx) >= 0.5 ? tx(hx + nx * 8, hy + 3.5, tr('Sh'), { fs: 9, w: 600, a: nx > 0 ? 'start' : 'end' }) : tx(ax + 10, ay + 3.5, tr('Sh'), { fs: 9, w: 600 }));
    if (izoh) o.push(tx(ax + 40, by, izoh, { fs: 9, c: MUT }));
  }

  /* ---------- chap: vaziyat sxemasi va shartli belgilar ---------- */
  let ly = Math.max(L.h + 26, 120);
  const A = K.axo;
  if (A && A.site.length) {
    const KW = 220, KH = 112, pts = A.site.flat(), x0 = Math.min(...pts.map(p => p[0])), x1 = Math.max(...pts.map(p => p[0])), y0 = Math.min(...pts.map(p => p[1])), y1 = Math.max(...pts.map(p => p[1]));
    const s = Math.min(KW / (x1 - x0 || 1), KH / (y1 - y0 || 1)), Pk = (p: XY): XY => [(p[0] - x0) * s, ly + 18 + (y1 - p[1]) * s];
    const path = (r: XY[]) => 'M' + r.map(p => Pk(p).map(n2).join(' ')).join('L') + 'Z';
    o.push(tx(0, ly + 9, tr('Vaziyat sxemasi'), { fs: 11, w: 600 }));
    for (const r of A.site) o.push(`<path d="${path(r)}" fill="${G1}" stroke="${G3}" stroke-width=".6" stroke-dasharray="3 2"/>`);
    for (const b of A.blds) { const cur = b.id === pl.bid; o.push(`<path d="${path(b.r)}" fill="${cur ? INK : G2}" stroke="${cur ? INK : G3}" stroke-width=".4"/>`); }
    ly += 18 + (y1 - y0) * s + 6;
    o.push(tx(0, ly + 9, tf(tr('${n}-bino qora, shimol tepada.'), { n: bi + 1 }), { fs: 9, c: MUT }));
    ly += 26;
  }
  for (const kk of kinds.filter(q => S.byK.find(x => x.k === q)?.n)) {
    o.push(`<rect x="0.5" y="${n2(ly + 0.5)}" width="16" height="10" fill="${KV_RAMP[kk]}" stroke="${G3}" stroke-width=".6"/>` + tx(24, ly + 9, tf(tr('${n} xonali'), { n: kk }), { fs: 10 }));
    ly += 16;
  }
  if (marks.length) { o.push(`<path d="M0 ${n2(ly + 5.5)}h16" stroke="${INK}" stroke-width="3"/>` + tx(24, ly + 9, tr('Gʻarbga qaragan yashash xonasi'), { fs: 10 })); ly += 16; }

  /* ---------- pastki qator: Tarkib · Quyosh va yoʻnalish · Shaxmatka ---------- */
  let fn = 0;
  {   // Tarkib
    const X = 0, W = 320, notesT: [number, string][] = [];
    const missN = missing.length ? ++fn : 0, areaN = ++fn;
    const rows: Cell[][] = kinds.map(kk => {
      const x = S.byK.find(q => q.k === kk) ?? { n: 0, share: 0, area: 0 };
      return [tf(tr('${n} xonali'), { n: kk }), x.n ? num(x.n) : missN ? ['0', String(missN)] : '0', pct(x.share), pct(tgt(kk)), x.n ? `${num(x.area, 1)} m²` : '–'];
    });
    const avg = S.byK.reduce((t, x) => t + x.area * x.n, 0) / Math.max(1, S.byK.reduce((t, x) => t + x.n, 0));
    rows.push([tr('Jami'), num(S.total), '100 %', '100 %', `${num(avg, 1)} m²`]);
    const T = mtable(X, BY, W, tr('Tarkib'), [tr('soni'), tr('ulushi'), tr('maqsad'), [tr('oʻrtacha'), String(areaN)]], rows, { cw: [46, 52, 52, 68], bold: [rows.length - 1] });
    o.push(T.svg);
    if (missN) notesT.push([missN, tr('Maqsadda bor, lekin rejalashtirishda bu turdagi kvartira chiqmadi.')]);
    notesT.push([areaN, tr('Kvartira rejasidan, balkonsiz.')]);
    o.push(fnotes(X, BY + T.h + 10, W, notesT).svg);
  }
  if (pl.ns === 'UA') {   // DBN: faqat insolyatsiya (yoʻnalish talabi yoʻq)
    const X = 350, W = 440, ks = kinds.filter(kk => SS.byK.get(kk)?.n), n1 = ++fn;
    const rows: Cell[][] = K.insol ? [[[tr('Insolyatsiya, kamida 2,5 soat'), String(n1)], '100 %', ...ks.map(kk => { const e = SS.byK.get(kk); return e && e.n ? pct(e.ins / e.n) : '–'; }), SS.tot.n ? pct(SS.tot.ins / SS.tot.n) : '–']] : [];
    const heads: Cell[] = [tr('meʼyor'), ...ks.map(kk => tf(tr('${i + 1} xonali'), { 'i + 1': kk })), tr('jami')];
    const T = mtable(X, BY, W, tr('Insolyatsiya'), heads, rows, { cw: heads.map((_, i) => (i === 0 ? 40 : 42)), bold: [], mut: [0] });
    o.push(T.svg, fnotes(X, BY + T.h + 10, W, [[n1, K.insol ? tr('ДБН В.2.2-15:2019, 10.2; ДБН Б.2.2-12:2019, 14.9.2. 2,5 soat — avvalgi sanitariya qoidasidan, amaldagi matnda tasdiqlanmagan.') : tr('Insolyatsiya hisoblanmagan: Xonadonlar qadamida «Derazalar insolyatsiyasi».')]]).svg);
  } else {   // Quyosh va yoʻnalish
    const X = 350, W = 440, ks = kinds.filter(kk => SS.byK.get(kk)?.n), insN = K.insol ? ++fn : 0, orN = ++fn, noN = K.insol ? 0 : ++fn;
    const val = (e: KStat | undefined, f: keyof KStat) => (e && e.n ? pct(e[f] / e.n) : '–');
    const row = (name: Cell, f: keyof KStat): Cell[] => [name, '100 %', ...ks.map(kk => val(SS.byK.get(kk), f)), val(SS.tot, f)];
    const rows: Cell[][] = [];
    if (K.insol) rows.push(row([tr('Insolyatsiya, kamida 2 soat'), String(insN)], 'ins'));
    rows.push(row([tr('Yashash xonasi gʻarbga qaramaydi'), String(orN)], 'west'), row([tr('Janub va sharq tomoni yetarli'), String(orN)], 'se'));
    rows.push(row(noN ? [tr('Ikkala talab bajarilgan'), String(noN)] : tr('Uchala talab bajarilgan'), 'all'));
    const heads: Cell[] = [tr('meʼyor'), ...ks.map(kk => tf(tr('${i + 1} xonali'), { 'i + 1': kk })), tr('jami')];   // ustun nomi qisqa shakl: «1-комн.», «1-room»
    const T = mtable(X, BY, W, tr('Quyosh va yoʻnalish'), heads, rows, { cw: heads.map((_, i) => (i === 0 ? 40 : 42)), bold: [rows.length - 1], mut: [0] });
    o.push(T.svg);
    const ns: [number, string][] = [];
    if (insN) ns.push([insN, tf(tr('SanQvaN 0102-25, 94, 95-bandlar; derazalar boʻyicha, ${d}, atrofdagi binolar soyasi bilan.'), { d: tr(K.insol!.date === '03-22' ? '22 mart' : '22 sentabr') })]);
    ns.push([orN, tr('SanQvaN 0102-25, 15-band; meʼyor hamma kvartiradan talab qiladi.')]);
    if (noN) ns.push([noN, tr('Insolyatsiya hisoblanmagan: Xonadonlar qadamida «Derazalar insolyatsiyasi».')]);
    o.push(fnotes(X, BY + T.h + 10, W, ns).svg);
  }
  {   // Shaxmatka — shu bino: qavatlar pastdan, kvartiralar rejadagi tartibda; raqam — xonalar soni
    const X = 820, W = PW - X, B = shxBuilding(doc, plans, bi), fl = B.floors, nA = Math.max(1, ...fl.map(f => f.apts.length));
    const lw = 22, cw = Math.min(20, (W - lw) / nA), ch = Math.min(14, (PH - BY - 66) / Math.max(1, fl.length)), y0 = BY + 24;
    o.push(tx(X, BY + 11, `${tr('Shaxmatka')}, ${tf(tr('${n}-bino'), { n: bi + 1 }).toLowerCase()}`, { fs: 11, w: 600 }));
    o.push(`<line x1="${n2(X)}" y1="${n2(BY + 17)}" x2="${n2(PW)}" y2="${n2(BY + 17)}" stroke="${INK}" stroke-width=".8"/>`);
    [...fl].reverse().forEach((f, j) => {
      const y = y0 + j * ch, xa = X + lw;
      o.push(tx(X + lw - 6, y + ch / 2 + 3, String(f.f), { fs: 8, c: MUT, a: 'end' }));
      if (!f.res) {
        o.push(`<rect x="${n2(xa + 1)}" y="${n2(y + 1)}" width="${n2(nA * cw - 2)}" height="${n2(ch - 2)}" fill="${G2}"/>`);
        // 22.12 (albom qayta tekshiruvi): nom tasmaga sigʻmasa — tasmadan oʻngda (markazda chap chetidan chiqib, qavat raqami «1» ustiga tushardi)
        const nm = tr(FLOOR_NAME[f.f === 1 ? 'ground' : 'nonres']), bw = nA * cw;
        if (ch >= 9) o.push(tw(nm, 7.5) <= bw - 6 ? tx(xa + bw / 2, y + ch / 2 + 3, nm, { fs: 7.5, c: MUT, a: 'middle' }) : tx(xa + bw + 4, y + ch / 2 + 3, nm, { fs: 7.5, c: MUT }));
        return;
      }
      f.apts.forEach((a, i) => {
        o.push(`<rect x="${n2(xa + i * cw + 1)}" y="${n2(y + 1)}" width="${n2(cw - 2)}" height="${n2(ch - 2)}" fill="${KV_RAMP[K4(a.k)]}"/>`);
        if (cw >= 9 && ch >= 9) o.push(tx(xa + i * cw + cw / 2, y + ch / 2 + 3, String(a.k), { fs: 7.5, a: 'middle' }));
      });
    });
    const yb = y0 + fl.length * ch;
    o.push(tx(X, yb + 13, tr('Raqam: xonalar soni, qavatlar pastdan.'), { fs: 9, c: MUT }));
  }
  return o.join('');
}
