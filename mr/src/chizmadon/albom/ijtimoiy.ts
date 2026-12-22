/**
 * Albom (TIA): «Ijtimoiy taʼminot» sahifasi (17.12, albom kanvasidagi 10-sahifa uslubida).
 * Chapda aholi va «Talab va sigʻim» jadvali (meʼyor manbasi izohda); markazda mavze rejasi qora-oq — bogʻchadan 300 m dan uzoq
 * turar joy oq, bogʻcha va uning parseli sariq; oʻngda yetishmayotgan maydonlar reja bilan bir masshtabdagi kvadratlar;
 * pastda bogʻcha uchastkasi aksonometriyasi (bor bino va kerakli bino hajmi shtrix) va bogʻcha jadvali.
 * Raqamlar Lab hisobidan: meʼyor natijalari (school, mtm, play-89, green-36), TIK, xizmat radiusi (svcSheet), mtmCapacity, MTM_M2, schoolVolume.
 */
import { NOT_DBN, UA_SOC_SRC } from '../../core/uanum';
import { tf } from '../../i18n';
import type { TepRow } from '../../core/tep';
import type { SheetSvc } from '../../core/sheet';
import { mtmCapacity, uaMtmPer } from '../../core/derive';
import { MTM_M2, schoolVolume } from '../../core/mtmrule';
import { INK, MUT, G1, G2, G3, ACC, PH, PW, n2, num, tx, tw, para, ktable, lead, niceStep } from './uslub';
import { siteAxo, type AxoIn } from './axo';
import { rejaBurchagi, burgich, strelka } from './burchak';

type XY = [number, number];
export interface IRule { id: string; status: string; value?: number; limit?: string; unit?: string; note?: string; clause?: string }
export interface IjtIn { tep: TepRow[]; rules: IRule[]; axo: AxoIn | null; svc: SheetSvc | null; seismic: number; siteHa: number; /** Ukraina toʻplami (DBN) */ ua?: boolean }

const ar = (r: XY[]) => Math.abs(r.reduce((t, p, i) => { const q = r[(i + 1) % r.length]; return t + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;
const cen = (r: XY[]): XY => [r.reduce((t, p) => t + p[0], 0) / r.length, r.reduce((t, p) => t + p[1], 0) / r.length];
/** «≥ 442», «8286 (3,1 m²/kishi)» → 442, 8286 */
const firstNum = (s?: string): number | null => { const m = /(\d[\d\s\u00a0]*(?:[.,]\d+)?)/.exec(s ?? ''); return m ? Number(m[1].replace(/[\s\u00a0]/g, '').replace(',', '.')) : null; };
/** izohdagi «Talab 442–749» → [442, 749] */
const range = (note?: string): [number, number] | null => { const m = /Talab\s+(\d[\d\s\u00a0]*)–(\d[\d\s\u00a0]*)/.exec(note ?? ''); return m ? [Number(m[1].replace(/\D/g, '')), Number(m[2].replace(/\D/g, ''))] : null; };

export function ijtPage(I: IjtIn, tr: (s: string) => string): string {
  const o: string[] = [], tv = (n: string) => { const r = I.tep.find(x => x.name === n); return typeof r?.v === 'number' ? r.v : null; }, rule = (id: string) => I.rules.find(r => r.id === id);
  const pop = tv('Aholi') ?? 0, apts = tv('Kvartiralar soni');
  const sch = rule('school'), mtm = rule('mtm'), play = rule('play-89'), grn = rule('green-36');
  const A = I.axo, blds = A?.blds ?? [], parcels = A?.parcels ?? [];
  const mtmPar = parcels.filter(p => p.use === 'mtm'), schPar = parcels.filter(p => p.use === 'maktab'), parkPar = parcels.filter(p => p.use === 'yashil');
  const mtmB = blds.filter(b => b.soc);
  /* talab va sigʻim (meʼyor natijalaridan) */
  const schNeed = firstNum(sch?.limit), mtmNeed = firstNum(mtm?.limit), playNeed = firstNum(play?.limit), grnPer = firstNum(grn?.limit);
  const schCap = sch?.value ?? 0, mtmCap = mtm?.value ?? 0, playGot = play?.value ?? 0, grnGot = (grn?.value ?? 0) * pop;
  const grnNeed = grnPer != null ? grnPer * pop : null;
  /* yetishmayotgan maydonlar (m²) — reja bilan bir masshtabda kvadrat */
  const miss: { t: string; a: number; b: string }[] = [];
  if (schNeed && schCap < schNeed) {
    const V = schoolVolume(schNeed, I.seismic, undefined, I.ua), have = schPar.reduce((t, p) => t + ar(p.r), 0), a = V.plot - have;
    if (a > 1) miss.push({ t: tr('Maktab uchastkasi'), a, b: tf(tr('${n} oʻrin, ${m} m² oʻquvchiga'), { n: num(schNeed), m: V.per }) });
  }
  if (mtmNeed && mtmCap < mtmNeed && !mtmPar.length) {
    const per = I.ua ? uaMtmPer(mtmNeed) : mtmNeed > 100 ? 35 : 40;
    miss.push({ t: tr('Bogʻcha uchastkasi'), a: mtmNeed * per, b: tf(tr('${n} oʻrin, ${m} m² oʻringa'), { n: num(mtmNeed), m: per }) });
  }
  if (grnNeed != null && grnNeed - grnGot >= 1) miss.push({ t: tr('Umumiy bogʻ'), a: grnNeed - grnGot, b: tf(tr('${m} m² kishiga'), { m: num(grnPer!, grnPer! % 1 ? 1 : 0) }) });
  if (playNeed != null && playNeed - playGot >= 1) miss.push({ t: tr('Maydonchalar'), a: playNeed - playGot, b: tf(tr('${a} m² dan yetmagani'), { a: num(playNeed) }) });
  const missHa = miss.filter(m => m.t !== tr('Maydonchalar')).reduce((t, m) => t + m.a, 0) / 1e4;
  /* chap: matn */
  const S = I.svc, far = S ? S.dem.filter(d => !d.ok).length : 0;
  const parts = [tf(tr('Mavzeda ${p} kishi yashaydi.'), { p: num(pop) })];
  if (S) parts.push(tf(tr('Aholining ${s} % i bogʻchagacha ${r} m ichida.'), { s: num(S.share * 100), r: S.r }));
  parts.push(missHa > 0.005 ? tf(tr('Yetishmayotgan ijtimoiy joylar uchun ${ha} ga kerak, mavze maydonining ${pc} %.'), { ha: num(missHa, 2), pc: num(I.siteHa > 0 ? (missHa / I.siteHa) * 100 : 0) }) : I.ua && !sch && !mtm ? '' : tr('Ijtimoiy obyektlar meʼyorga yetadi.'));
  const LW = 300, L = para(0, 0, LW, parts.filter(Boolean).join(' '), { fs: 13, lh: 19 }); o.push(L.svg);
  let ly = Math.max(L.h + 28, 120);
  {
    const rows: (string | number | undefined)[][] = [[tr('Aholi'), '', num(pop)]];
    if (apts != null) rows.push([tr('Xonadonlar'), '', num(apts)]);
    if (S) rows.push([tf(tr('Bogʻchagacha ${r} m ichida'), { r: S.r }), '%', num(S.share * 100)], [tr('Uzoqda qolgan seksiyalar'), '', num(far)]);
    const T = ktable(0, ly, LW, tr('Aholi'), rows, { heads: ['', ''] }); o.push(T.svg); ly += T.h + 22;
  }
  const notes: string[] = [];
  {
    const rows: (string | number | undefined)[][] = [], fn = (r?: IRule) => { const cl = (r?.clause ?? '').split(';')[0].trim(), rg = range(r?.note); notes.push((rg ? `${num(rg[0])}–${num(rg[1])}. ` : '') + tr(cl)); return notes.length; };
    if (I.ua) {   // 22.12: DBN — maydonchalar 6.4-jadval (bolalar, kattalar va sport birga), koʻkalamzor 8.1-jadval (zona boʻyicha); maktab va bogʻchada 1000 kishiga son yoʻq
      const nt = (t: string) => { const i = notes.indexOf(t); return i < 0 ? notes.push(t) : i + 1; }, soc = `${tr(NOT_DBN)} (${UA_SOC_SRC})`;
      const pl = [rule('ua-play-64'), rule('ua-sport-64')].filter(r => firstNum(r?.limit) != null), gpp = tv('Yashil zona, kishi boshiga'), gNeed = firstNum(rule('ua-green-81')?.limit);
      rows.push([tr('Maktab oʻrinlari'), '—', num(tv('Maktab oʻrinlari (binosi bor parsellar)') ?? 0), nt(soc)], [tr('MTM (bogʻcha) oʻrinlari'), '—', num(tv('MTM oʻrinlari (binosi bor parsellar)') ?? 0), nt(soc)]);
      if (pl.length) rows.push([tr('Hovli maydonchalari, m²'), num(pl.reduce((t, r) => t + firstNum(r!.limit)!, 0)), num(pl.reduce((t, r) => t + (r!.value ?? 0), 0)), nt('ДБН Б.2.2-12:2019, табл. 6.4')]);
      if (gpp != null && gNeed != null && pop > 0) rows.push([`${tr('Koʻkalamzor, kishi boshiga')}, m²`, num(gNeed), num(gpp, 1), nt('ДБН Б.2.2-12:2019, табл. 8.1, п. 6.1.5')]);
    }
    if (sch) rows.push([tr('Maktab oʻrinlari'), schNeed != null ? num(schNeed) : '—', num(schCap), fn(sch)]);
    if (mtm) rows.push([tr('MTM (bogʻcha) oʻrinlari'), mtmNeed != null ? num(mtmNeed) : '—', num(mtmCap), fn(mtm)]);
    if (play && playNeed != null) rows.push([tr('Hovli maydonchalari, m²'), num(playNeed), num(playGot), fn(play)]);
    if (grn && grnNeed != null) rows.push([tr('Umumiy bogʻ, m²'), num(grnNeed), num(grnGot), fn(grn)]);
    // ktable: 2-ustun — «kerak» (qora), 3-ustun — «loyihada»; yuqori indeks — «kerak» qiymatiga (meʼyor manbasi)
    const T = ktable(0, ly, LW, tr('Talab va sigʻim'), rows.map(r => [r[0], `${r[1]}`, r[2]]), { heads: [tr('kerak'), tr('loyihada')], ink2: true, c3: 56 });
    o.push(T.svg);
    // indeks raqamlari «kerak» ustunida (birlik ustuni oʻrnida)
    const xu = LW - 56 - 8, rh = 10 * 1.55 + 2;
    rows.forEach((r, i) => o.push(`<text x="${n2(xu + 1)}" y="${n2(ly + 17 + rh * (i + 1) - 5.5 - 4)}" font-size="7" fill="${INK}">${r[3]}</text>`));
    ly += T.h + 10;
    let ny = ly;
    notes.forEach((t, i) => { const P = para(14, ny, LW - 14, t, { fs: 9, lh: 12, c: MUT }); if (ny + P.h > PH + 6) return; o.push(tx(0, ny + 9, String(i + 1), { fs: 9, c: MUT }) + P.svg); ny += P.h + 3; });
  }
  /* markaz: reja va kvadratlar — bir masshtab */
  // bogʻcha parseli boʻlmasa pastki aksonometriya yoʻq — reja butun balandlikni oladi
  const RX = 330, RW = PW - RX, PHH = mtmPar.length ? 360 : PH - 90;
  if (A && (A.site.length || blds.length)) {
    // reja albomning boshqa rejalari kabi varaq boʻylab buriladi (burchak.ts) — choʻzilgan uchastkada ancha yirik
    const rot = rejaBurchagi(A.site[0]), RB = burgich(rot), pts = (A.site.length ? A.site.flat() : blds.flatMap(b => b.r)).map(RB);
    const x0 = Math.min(...pts.map(p => p[0])), x1 = Math.max(...pts.map(p => p[0])), y0 = Math.min(...pts.map(p => p[1])), y1 = Math.max(...pts.map(p => p[1]));
    const sq = miss.map(m => Math.sqrt(m.a)), gap = 28;
    // eng yirik masshtab: reja va kvadratlar (har biri kamida oʻz yozuvi eni, KV px) sahifa eniga sigʻsin — oldin kichik uchastkada oxirgi kvadrat chetdan chiqib ketardi
    const KV = 104, YM = tr('Yetishmayotgan maydonlar, reja bilan bir masshtabda'), eni = (v: number) => (x1 - x0) * v + (sq.length ? 40 + Math.max(tw(YM, 10) * 0.9, sq.reduce((t, q) => t + Math.max(q * v, KV), 0) + gap * (sq.length - 1)) : 0);
    let s = Math.min((PHH - 30) / Math.max(1, y1 - y0), sq.length ? (PHH - 90) / Math.max(...sq) : Infinity);
    if (eni(s) > RW) { let a = 0, b = s; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (eni(m) > RW) b = m; else a = m; } s = a; }
    // keng va past uchastkada kvadratlar yonda emas, reja ostida — reja shunda yirikroq chiqsa
    const sqM = Math.max(0, ...sq), t = Math.min(RW / Math.max(1, x1 - x0), ((mtmPar.length ? 432 : PH - 8) - 150) / Math.max(1, y1 - y0 + sqM)), past = sq.length > 0 && t > s * 1.05 && sq.reduce((q, v) => q + Math.max(v * t, KV), 0) + gap * (sq.length - 1) <= RW;
    if (past) s = t;
    const pw = (x1 - x0) * s, ph = (y1 - y0) * s, OX = RX, OY = 30, P = (p: XY): XY => { const q = RB(p); return [OX + (q[0] - x0) * s, OY + (y1 - q[1]) * s]; };
    const path = (r: XY[]) => r.map((p, i) => { const q = P(p); return (i ? 'L' : 'M') + n2(q[0]) + ' ' + n2(q[1]); }).join('') + 'Z';
    const cid = 'ijt' + Math.random().toString(36).slice(2, 7);
    o.push(tx(OX, 12, [tr('Mavze rejasi: qora — turar joy'), ...(S ? [tr('oq — bogʻchadan uzoq')] : []), ...(mtmB.length ? [tr('sariq — bogʻcha')] : [])].join(', ') + '.', { fs: 10, c: MUT }));
    const site = A.site.length ? A.site.map(path).join('') : '';
    if (site) o.push(`<defs><clipPath id="${cid}"><path d="${site}"/></clipPath></defs><path d="${site}" fill="#ffffff" stroke="${INK}" stroke-width=".6"/>`);
    const inner: string[] = [];
    for (const r of A.streets) inner.push(`<path d="${path(r)}" fill="#ecece8"/>`);
    for (const q of schPar) inner.push(`<path d="${path(q.r)}" fill="${G1}" stroke="${G3}" stroke-width=".6" stroke-dasharray="3 2"/>`);
    for (const q of parkPar) inner.push(`<path d="${path(q.r)}" fill="#eef1e7"/>`);
    for (const q of mtmPar) inner.push(`<path d="${path(q.r)}" fill="#fbf0d2" stroke="${ACC}" stroke-width=".8" stroke-dasharray="3 2"/>`);
    o.push(site ? `<g clip-path="url(#${cid})">${inner.join('')}</g>` : inner.join(''));
    const farIds = new Set(S ? S.dem.filter(d => !d.ok).map(d => d.bid) : []);
    for (const b of blds) {
      const isFar = b.id != null && farIds.has(b.id), fill = b.soc ? ACC : isFar ? '#ffffff' : b.res === false ? G2 : '#2b2b29';
      o.push(`<path d="${path(b.r)}" fill="${fill}" stroke="${INK}" stroke-width="${isFar || b.soc ? 0.7 : 0.3}" stroke-linejoin="round"/>`);
    }
    // grafik masshtab
    const step = niceStep((x1 - x0) / 3, 1), sb = step * s, by = OY + ph + 16;
    o.push(`<path d="M${n2(OX)} ${n2(by)}h${n2(sb)}" stroke="${INK}" stroke-width="1.2"/><path d="M${n2(OX)} ${n2(by - 3)}v6M${n2(OX + sb)} ${n2(by - 3)}v6" stroke="${INK}" stroke-width=".6"/>` + tx(OX + sb + 6, by + 3.5, `${num(step)} m`, { fs: 9, c: MUT }) + strelka(OX + sb + 62, by, rot, tr));
    // kvadratlar ustuni reja va bogʻcha yozuvidan keyin boshlanadi
    const sqW = sq.length && !past ? Math.max(tw(YM, 10) * 0.9, sq.reduce((q, v) => q + Math.max(v * s, KV), 0) + gap * (sq.length - 1)) : 0;
    let qx0 = OX + pw + 40;
    // bogʻcha yozuvi: reja yonidagi boʻsh joyda, bogʻcha balandligida (22.12: oldin chiziq butun rejani va masshtabni kesib pastga tushardi);
    // yonida joy boʻlmasa — reja ostida. Uzoqdagi seksiyalar soni — «Aholi» jadvalida, oq rang izohi — sarlavhada
    if (mtmB.length) {
      const c = P(cen(mtmB[0].r)), pa = mtmPar.length ? ar(mtmPar[0].r) : 0, l1 = tf(tr('Bogʻcha, ${n} oʻrin'), { n: num(mtmCap) }), l2 = pa ? tf(tr('uchastkasi ${a} m²'), { a: num(pa) }) : '', w = Math.max(tw(l1, 10, 500), tw(l2, 9));
      const R = (A.site.length ? A.site : blds.map(b => b.r)).map(r => r.map(P)), xs: number[] = [];
      for (const r of R) for (let i = 0; i < r.length; i++) for (let t = 0; t <= 1; t += 0.05) { const a = r[i], b = r[(i + 1) % r.length], y = a[1] + (b[1] - a[1]) * t; if (Math.abs(y - c[1]) < 18) xs.push(a[0] + (b[0] - a[0]) * t); }
      const x0 = Math.min(...xs, c[0]) - 12, x1 = Math.max(...xs, c[0]) + 8, chap = x0 - w >= OX - 26, ong = x1 + w <= (sqW ? PW - sqW - 26 : OX + pw + 60), e = chap && (!ong || c[0] - x0 <= x1 - c[0]);
      if (chap || ong) { o.push(lead(c[0], c[1], e ? x0 : x1, c[1] - 4, l1, l2, e ? 'end' : 'start')); if (!e) qx0 = Math.max(qx0, x1 + w + 26); }
      else { const q = c[0] > OX + pw / 2; o.push(lead(c[0], c[1], q ? c[0] - 8 : c[0] + 8, by + 26, l1, l2, q ? 'end' : 'start')); }
    }
    // kvadratlar
    if (miss.length) {
      let qx = past ? OX : qx0;
      const yb = past ? OY + ph + 86 + sqM * s : OY + ph;
      if (!past) o.push(`<line x1="${n2(qx - 14)}" y1="${OY}" x2="${n2(qx - 14)}" y2="${n2(OY + ph)}" stroke="${G2}" stroke-width=".6"/>`);
      // sarlavhasi kvadratlar ustida (22.12: tepada reja izohi bilan bitta gapdek qoʻshilib ketardi)
      o.push(tx(qx, past ? OY + ph + 46 : yb - sqM * s - 40, YM, { fs: 10, c: MUT }));
      const hid = 'ijh' + cid;
      o.push(`<defs><pattern id="${hid}" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="5" stroke="${G3}" stroke-width=".5"/></pattern></defs>`);
      miss.forEach((m, i) => {
        const a = sq[i] * s, yt = yb - a;
        o.push(`<rect x="${n2(qx)}" y="${n2(yt)}" width="${n2(a)}" height="${n2(a)}" fill="url(#${hid})" stroke="${INK}" stroke-width=".7" stroke-dasharray="3 2"/>`);
        o.push(tx(qx, yt - 18, m.t, { fs: 10, w: 600 }) + tx(qx, yt - 6, `${num(m.a)} m²`, { fs: 9, c: MUT }));
        const B = para(qx, yb + 6, Math.max(a, 90), m.b, { fs: 8.5, lh: 11, c: MUT }); o.push(B.svg);
        qx += Math.max(a, KV) + gap;
      });
    }
  }
  /* pastda: bogʻcha uchastkasi aksonometriyasi va jadvali */
  const BY = 442;
  if (A && mtmPar.length) {
    const par = mtmPar[0], pa = ar(par.r), b0 = mtmB[0], need = mtmNeed ?? 0;
    const floorsG = I.ua || I.seismic >= 8 ? 2 : 3, gfaG = need * MTM_M2;
    let ghost: { r: XY[]; h: number } | undefined;
    if (!I.ua && b0 && need > mtmCap) {   // Ukraina: DBN da bino m²/oʻrin yoʻq — kerakli hajm chizilmaydi
      // kerakli bino hajmi (sxema): uchastka markazida, mavjud bino oʻqi boʻylab, tomonlari 2 : 1 (dogʻi = kerakli maydon ÷ qavatlar)
      const r = b0.r, c = cen(par.r); let best = 0, ang = 0;
      r.forEach((p, i) => { const q = r[(i + 1) % r.length], L2 = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L2 > best) { best = L2; ang = Math.atan2(q[1] - p[1], q[0] - p[0]); } });
      const ux: XY = [Math.cos(ang), Math.sin(ang)], uy: XY = [-ux[1], ux[0]];
      const len = Math.sqrt((2 * gfaG) / floorsG), dpt = len / 2, at = (u: number, v: number): XY => [c[0] + ux[0] * u + uy[0] * v, c[1] + ux[1] * u + uy[1] * v];
      ghost = { r: [at(-len / 2, -dpt / 2), at(len / 2, -dpt / 2), at(len / 2, dpt / 2), at(-len / 2, dpt / 2)], h: floorsG * 3.3 };
    }
    const sub: AxoIn = { site: [par.r], blds: mtmB, streets: [], parcels: [par], trees: (A.trees ?? []).filter(t => inside(t, par.r)), green: [], ...(ghost ? { ghost } : {}) };
    const AW = 470, AH = PH - BY - 40, X = siteAxo(sub, AW, AH, 'ijx' + Math.random().toString(36).slice(2, 7));
    const ox = RX + (AW - X.w) / 2, oy = BY + 26 + (AH - X.h) / 2;
    o.push(tx(RX, BY + 11, tr('Bogʻcha uchastkasi, aksonometriya'), { fs: 11, w: 600 }));
    o.push(`<g transform="translate(${n2(ox)} ${n2(oy)})">${X.svg}</g>`);
    if (b0) {
      const fl = b0.fl ?? 1, gfa = ar(b0.r) * fl, rp = X.roof[0];
      o.push(lead(rp[0] + ox, rp[1] + oy, RX, PH - 4, tf(tr('Bor: ${f} qavat, ${a} m², ${n} oʻrin'), { f: fl, a: num(gfa), n: num(mtmCap) }), '', 'start'));
      if (ghost && X.ghostTop) o.push(lead(X.ghostTop[0] + ox, X.ghostTop[1] + oy, RX + AW, BY + 42, tf(tr('${n} oʻrin uchun bino, sxema'), { n: num(need) }), tf(tr('≈ ${a} m², ${f} qavat'), { a: num(Math.round(gfaG / 100) * 100), f: floorsG }), 'end'));
    }
    // bogʻcha jadvali
    const TX = RX + AW + 40, TW = PW - TX, capP = mtmCapacity(pa, I.ua), per = I.ua ? uaMtmPer(capP) : capP > 100 ? 35 : 40;
    const rows: (string | number | undefined)[][] = [[tr('Uchastka'), 'm²', num(pa)], [tr('Uchastka sigʻimi'), tr('oʻrin'), num(capP)]];
    if (b0) rows.push([tr('Bino'), tf(tr('${n} qavat'), { n: b0.fl ?? 1 }), `${num(ar(b0.r) * (b0.fl ?? 1))} m²`]);
    rows.push([tr('Hisobdagi sigʻim'), tr('oʻrin'), num(mtmCap)]);
    if (mtmNeed != null) rows.push([tr('Kerak'), tr('oʻrin'), num(mtmNeed)]);
    const T = ktable(TX, BY, TW, tr('Bogʻcha'), rows, { c3: 64 }); o.push(T.svg);
    o.push(para(TX, BY + T.h + 8, TW, I.ua ? `${tf(tr('Uchastka ${p} m² oʻringa'), { p: per })} (ДБН Б.2.2-12:2019, дод. Е.4). ${tr('Bino maydoni')}: ${tr(NOT_DBN)}` : tf(tr('Uchastka ${p} m² oʻringa (543-band), bino ${b} m² oʻringa (5-ilova). ${f} ballda bogʻcha ${q} qavatgacha.'), { p: per, b: MTM_M2, f: I.seismic, q: floorsG }), { fs: 9, lh: 12, c: MUT }).svg);
  }
  return o.join('');
}
/** nuqta halqa ichida (juft-toq qoidasi) */
function inside(p: XY, r: XY[]): boolean {
  let c = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > p[1]) !== (r[j][1] > p[1]) && p[0] < ((r[j][0] - r[i][0]) * (p[1] - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) c = !c;
  return c;
}
