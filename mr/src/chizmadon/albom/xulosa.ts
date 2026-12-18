/**
 * Albom (TIA): «Qisqa xulosa» — albomning birinchi mazmunli sahifasi (17.12, kanvasdagi gen/build.py xulosa() uslubida, jonli loyihadan).
 * Tepada katta lead (iqtisodiy natija, bosh reja zonasi, nima qoʻshiladi), ostida toʻrt ustun: Loyiha (TIK), Iqtisodiyot (smeta, oqim, sezgirlik),
 * Yetishmaydi (meʼyor natijalari), Keyingi qadamlar (bajarilmagan talablardan). Pastda bitta katta chizma — mavze siluetlari janubdan va gʻarbdan
 * (albomning boshqa sahifalarida yoʻq tur: aksonometriya, reja va kesimlar boshqa sahifalarda). Raqamlar Lab hisobidan, sahifa qayta hisoblamaydi.
 */
import { tf } from '../../i18n';
import type { TepRow } from '../../core/tep';
import type { Feas } from '../../core/feas';
import type { Flow } from '../../core/cashflow';
import type { Sens } from '../../core/sensitivity';
import { INK, MUT, G1, ACC, PW, PH, HAIR, n2, num, tx, tw, para, lead, mix } from './uslub';
import type { AxoIn, AxoBld } from './axo';
import { uaSil, uaDefs } from './kesimks';

type Tr = (s: string) => string;
type XY = [number, number];
export interface XRule { id: string; status: string; value?: number; limit?: string; unit?: string }
export interface XulIn {
  tep: TepRow[]; rules: XRule[]; axo: AxoIn | null; streets: number;
  /** bosh rejada uchastka tushgan, turar joyga mos boʻlmagan eng katta zona nomi (tarjima qilingan; yoʻq — null) */
  zone: string | null;
  /** iqtisod (smeta hisoblanmagan boʻlsa — null) */
  econ: { f: Feas; fl: Flow; S: Sens } | null;
}
export interface XulCol { head: string; text: string[]; ref?: string; steps?: boolean }
export interface XulCalc { lead: string; cols: XulCol[] }

const cap = (s: string) => (s ? s.charAt(0).toLocaleUpperCase() + s.slice(1) : s);
const low = (s: string) => (s ? s.charAt(0).toLocaleLowerCase() + s.slice(1) : s);
/** chegara matnidagi sonlar («≥ 442», «4 200–6 000», «8286 (3,1 m²/kishi)», «≤ 4,5») */
const nums = (s: string | undefined): number[] => (s ?? '').match(/\d[\d \u00a0]*(?:[.,]\d+)?/g)?.map(t => Number(t.replace(/[ \u00a0]/g, '').replace(',', '.'))).filter(Number.isFinite) ?? [];
const join = (xs: string[], tr: Tr) => (xs.length < 2 ? xs[0] ?? '' : tf(tr('${a} va ${b}'), { a: xs.slice(0, -1).join(', '), b: xs[xs.length - 1] }));
/** maydon (ga): butun songa yaqin boʻlsa — kasrsiz */
const haS = (v: number) => num(v, Math.abs(v - Math.round(v)) < 0.05 ? 0 : 1);

/** yetishmaydigan xizmat va maydonlar (bajarilmagan qoidalardan): lead va ustun uchun */
const DEF: [string, string][] = [['school', 'maktab'], ['mtm', 'bogʻcha'], ['parking', 'avtoturargoh'], ['green-36', 'umumiy bogʻ'], ['play-89', 'hovli maydonchalari']];
const DENS = new Set(['housing-82', 'density-84', 'umn-66']);
const COVERED = new Set(['genplan-zone', ...DEF.map(x => x[0]), ...DENS]);

export function xulCalc(X: XulIn, tr: Tr): XulCalc {
  const v = (n: string) => { const r = X.tep.find(q => q.name === n)?.v; return typeof r === 'number' && Number.isFinite(r) ? r : 0; };
  const R = new Map(X.rules.map(r => [r.id, r])), fail = (id: string) => R.get(id)?.status === 'fail';
  const app = X.rules.filter(r => r.status !== 'na'), nF = app.filter(r => r.status === 'fail').length, nR = app.filter(r => r.status === 'review').length;
  const pop = v('Aholi'), gp = fail('genplan-zone');
  const defs = DEF.filter(([id]) => fail(id));

  /* --- iqtisod --- */
  const E = X.econ, cur = E?.f.cur, U = (x: number) => (cur ? x / cur / 1e6 : x / 1e9), unit = tr(cur ? 'mln $' : 'mlrd soʻm');
  const base = E ? E.S.base : 0, mRev = E?.f.mRev ?? null;

  /* --- lead --- */
  const econ = !E ? '' : base > 0 && (mRev ?? 0) >= 0.1 ? tr('Mavze iqtisodiy jihatdan oʻzini oqlaydi') : base > 0 ? tr('Mavzening foydasi kichik') : tr('Hozirgi narxlarda mavze zarar koʻradi');
  const legal = gp ? (X.zone ? tf(tr('uchastkada bugun turar joy qurib boʻlmaydi: shahar bosh rejasida bu joy ${z}'), { z: low(X.zone) }) : tr('uchastkada bugun turar joy qurib boʻlmaydi: shahar bosh rejasi zonasi turar joyga mos emas')) : '';
  const s1 = econ && legal ? tf(tr('${a}, lekin ${b}.'), { a: econ, b: legal }) : econ ? econ + '.' : legal ? cap(legal) + '.' : '';
  const xs = join(defs.slice(0, 3).map(([, n]) => tr(n)), tr);
  let s2 = gp && xs ? tf(tr('Avval bosh reja oʻzgartiriladi, keyin loyihaga ${x} qoʻshiladi.'), { x: xs }) : gp ? tr('Avval bosh reja oʻzgartiriladi.') : xs ? tf(tr('Loyihaga ${x} qoʻshilishi kerak.'), { x: xs }) : '';
  const hz = R.get('housing-82');
  if (!gp && hz?.status === 'fail' && hz.value) { const lim = nums(hz.limit).pop(); if (lim) { const k = hz.value / lim; s2 += (s2 ? ' ' : '') + (k >= 2 ? tf(tr('Uy-joy fondi zichligi meʼyordan ${k} baravar yuqori.'), { k: num(k, 1) }) : tf(tr('Uy-joy fondi zichligi meʼyordan ${p} % yuqori.'), { p: num((k - 1) * 100) })); } }
  if (!s2 && !nF) s2 = tr('Hisoblangan meʼyoriy talablar bajarilgan.');
  const leadS = [s1, s2].filter(Boolean).join(' ');

  /* --- 1. Loyiha --- */
  const fls = (X.axo?.blds ?? []).map(b => b.fl ?? 0).filter(n => n > 0), f1 = fls.length ? Math.min(...fls) : 0, f2 = fls.length ? Math.max(...fls) : 0;
  const nb = v('Binolar (seksiyalar) soni'), P1: string[] = [];
  P1.push(f1 === f2 ? tf(tr('${ha} ga uchastkada ${b} bino, hammasi ${a} qavatli.'), { ha: haS(v('Uchastka maydoni')), b: num(nb), a: f1 })
    : tf(tr('${ha} ga uchastkada ${b} bino, ${a} dan ${c} qavatgacha, oʻrtacha ${m} qavat.'), { ha: haS(v('Uchastka maydoni')), b: num(nb), a: f1, c: f2, m: num(v('Oʻrtacha qavatlar'), 1) }));
  if (v('Kvartiralar soni') > 0) P1.push(tf(tr('${x} xonadon va ${p} kishi.'), { x: num(v('Kvartiralar soni')), p: num(pop) }));
  P1.push(tf(tr('Qavatlar maydoni ${g} m², zichlik koeffitsiyenti ${k}.'), { g: num(v('Umumiy qavatlar maydoni (GFA, yer usti)')), k: num(v('FAR (brutto, butun uchastka)'), 2) }));
  const nq = v('Kvartallar va parsellar');
  if (X.streets > 0 && nq > 1) P1.push(tf(tr('${s} koʻcha uchastkani ${q} kvartalga boʻladi.'), { s: X.streets, q: nq }));
  if (v('Yashillik darajasi (86-band)') > 0) P1.push(tf(tr('Yashil hudud ${g} %.'), { g: num(v('Yashillik darajasi (86-band)'), 1) }));
  const cols: XulCol[] = [{ head: tr('Loyiha'), text: [P1.join(' ')], ref: tf(tr('Batafsil: ${p}'), { p: tr('Koʻrsatkichlar') }) }];

  /* --- 2. Iqtisodiyot --- */
  if (E) {
    const { f, fl, S } = E, P2: string[] = [];
    P2.push(tf(tr('Tushum ${t} ${u}, qurilish qiymati ${c} ${u}.'), { t: num(U(f.T.mid), 1), c: num(U(f.cost.mid), 1), u: unit }));
    const p = num(U(Math.abs(base)), 1);
    if (base > 0) P2.push(tf(tr(f.land ? 'Foyda yer toʻlovidan keyin ${p} ${u}' : 'Foyda ${p} ${u}, yer toʻlovisiz'), { p, u: unit }) + (mRev != null ? tf(tr('; sotuvdan rentabellik ${m} %.'), { m: num(mRev * 100, 1) }) : '.'));
    else P2.push(tf(tr(f.land ? 'Zarar yer toʻlovidan keyin ${p} ${u}.' : 'Zarar ${p} ${u}, yer toʻlovisiz.'), { p, u: unit }));
    if (fl.peak > 0) P2.push(fl.payback != null ? tf(tr('Eng katta mablagʻ ehtiyoji ${v} ${u}, xarajat ${n}-yil oxirida qoplanadi.'), { v: num(U(fl.peak), 1), u: unit, n: fl.payback })
      : tf(tr('Eng katta mablagʻ ehtiyoji ${v} ${u}, xarajat loyiha muddatida qoplanmaydi.'), { v: num(U(fl.peak), 1), u: unit }));
    if (base > 0 && S.priceBreak != null && S.costBreak != null && S.priceBreak > 0 && S.costBreak > 0) P2.push(tf(tr('Narx ${p} % tushsa yoki qiymat ${c} % oshsa, foyda nolga tushadi.'), { p: num(S.priceBreak, 2), c: num(S.costBreak, 1) }));
    else if (base <= 0 && S.priceBreak != null && S.priceBreak < 0) P2.push(tf(tr('Zararsizlik uchun sotuv narxi ${p} % oshishi kerak.'), { p: num(-S.priceBreak, 1) }));
    cols.push({ head: tr('Iqtisodiyot'), text: [P2.join(' ')], ref: tf(tr('Batafsil: ${p}'), { p: tr('Pul oqimi va navbatlar') }) });
  }

  /* --- 3. Yetishmaydi --- */
  const P3: string[] = [];
  const items = defs.map(([id]) => {
    const r = R.get(id)!, have = r.value ?? 0, lim = nums(r.limit);
    if (id === 'green-36') { const need = Math.ceil((lim[0] ?? 0) * pop), got = Math.round(have * pop); return got > 0 ? tf(tr('umumiy bogʻ ${n} m² oʻrniga ${h}'), { n: num(need), h: num(got) }) : tf(tr('umumiy bogʻ ${n} m²'), { n: num(need) }); }
    const need = lim[0] ?? 0, h = num(have), n = num(need);
    if (id === 'school') return have > 0 ? tf(tr('maktabda ${n} oʻrin oʻrniga ${h}'), { n, h }) : tf(tr('maktab ${n} oʻrin'), { n });
    if (id === 'mtm') return have > 0 ? tf(tr('bogʻchada ${n} oʻrin oʻrniga ${h}'), { n, h }) : tf(tr('bogʻcha ${n} oʻrin'), { n });
    if (id === 'parking') return have > 0 ? tf(tr('avtoturargoh ${n} joy oʻrniga ${h}'), { n, h }) : tf(tr('avtoturargoh ${n} joy'), { n });
    return tf(tr('hovli maydonchalari ${n} m² oʻrniga ${h}'), { n, h });
  });
  if (items.length) P3.push(cap(items.join(', ')) + '.');
  for (const [id, key] of [['housing-82', 'Uy-joy fondi zichligi ${v} m²/ga, meʼyor ${l} gacha.'], ['density-84', 'Aholi zichligi ${v} kishi/ga, meʼyor ${l} gacha.']] as const) {
    const r = R.get(id); if (r?.status !== 'fail' || r.value == null) continue;
    const l = nums(r.limit).pop(); if (l != null) P3.push(tf(tr(key), { v: num(r.value), l: num(l) }));
  }
  P3.push(!nF && !nR ? tf(tr('${n} talabning hammasi bajarilgan.'), { n: app.length }) : !nR ? tf(tr('${n} talabdan ${a} tasi bajarilmagan.'), { n: app.length, a: nF })
    : !nF ? tf(tr('${n} talabdan ${b} tasi koʻrib chiqiladi.'), { n: app.length, b: nR }) : tf(tr('${n} talabdan ${a} tasi bajarilmagan, ${b} tasi koʻrib chiqiladi.'), { n: app.length, a: nF, b: nR }));
  cols.push({ head: tr(items.length || P3.length > 1 ? 'Yetishmaydi' : 'Meʼyorlar'), text: [P3.join(' ')], ref: tf(tr('Batafsil: ${p}'), { p: tr('Meʼyoriy reyestr') }) });

  /* --- 4. Keyingi qadamlar --- */
  const st: string[] = [];
  if (gp) st.push(tr('Hokimlik bilan bosh reja zonasini aniqlash va oʻzgartirish taklifini kiritish.'));
  st.push(tr('Yer kadastri va uchastkaga huquqni tekshirish.'));
  if (defs.length) st.push(cap(tf(tr('${x}ni joylab, hisobni qayta yuritish.'), { x: join(defs.map(([, n]) => tr(n)), tr) })));
  if ([...DENS].some(fail)) st.push(tr('Turar joy zichligini meʼyorga tushirish.'));
  if (E && base <= 0) st.push(tr('Sotuv narxi va qurilish qiymatini qayta koʻrib chiqish.'));
  const other = app.filter(r => r.status === 'fail' && !COVERED.has(r.id)).length;
  if (other) st.push(tf(tr('Yana ${n} ta bajarilmagan talabni tuzatish.'), { n: other }));
  const steps = [...st.slice(0, 4), tr('Batafsil rejalashtirish loyihasi va ekspertiza.')];
  cols.push({ head: tr('Keyingi qadamlar'), text: steps, steps: true });
  return { lead: leadS, cols };
}

/* ---------- mavze siluetlari (ortogonal koʻrinish) ---------- */
const area2 = (r: XY[]) => r.reduce((t, p, i) => { const q = r[(i + 1) % r.length]; return t + p[0] * q[1] - q[0] * p[1]; }, 0);
const ccw = (r: XY[]): XY[] => { const q = r.length > 1 && r[0][0] === r[r.length - 1][0] && r[0][1] === r[r.length - 1][1] ? r.slice(0, -1) : r; return area2(q) < 0 ? [...q].reverse() : q; };
const TREES = ['T_bulut', 'T_bulut2', 'T_doirali', 'T_tuxum'];
const hash = (v: number): number => { const s = Math.sin(v * 12.9898) * 43758.5453; return s - Math.floor(s); };
/** koʻrish yoʻnalishi (tomoshabindan sahnaga) va ekrandagi «oʻng» oʻq */
const VIEW = { S: { d: [0, 1] as XY, r: [1, 0] as XY }, W: { d: [1, 0] as XY, r: [0, -1] as XY } };
type VK = keyof typeof VIEW;
const dot = (p: XY, a: XY) => p[0] * a[0] + p[1] * a[1];
/** ekran oʻqi boʻyicha oraliq (bino, uchastka va daraxtlar) */
function span(A: AxoIn, k: VK): [number, number] {
  const r = VIEW[k].r, us = [...A.blds.flatMap(b => b.r), ...A.site.flat()].map(p => dot(p, r));
  return [Math.min(...us), Math.max(...us)];
}
interface ElevLab { x: number; y: number; l1: string; l2: string; soc: boolean }
/**
 * Bitta koʻrinish: binolar orqadan oldinga (rassom usuli), koʻrinadigan devorlar qavat chiziqlari bilan; uzoqlashgan sari och (havo perspektivasi).
 * gy — yer chizigʻi (ekran), x0 — u0 ning ekrandagi oʻrni, s — px/m. Qaytaradi: svg va yorliq nuqtalari (tomining oʻrtasi, koʻrinadigan binolar).
 */
function elevation(A: AxoIn, k: VK, x0: number, u0: number, gy: number, s: number, uid: string, used: Set<string>): { svg: string; tops: { b: AxoBld; x: number; y: number }[] } {
  const { d, r } = VIEW[k], o: string[] = [];
  const X = (u: number) => x0 + (u - u0) * s, Y = (z: number) => gy - z * s;
  const B = A.blds.map(b => { const p = ccw(b.r), vs = p.map(q => dot(q, d)), us = p.map(q => dot(q, r)); return { b, p, v0: Math.min(...vs), v: vs.reduce((t, q) => t + q, 0) / vs.length, u0: Math.min(...us), u1: Math.max(...us) }; });
  const vMin = Math.min(...B.map(q => q.v0)), vMax = Math.max(...B.map(q => q.v)), depth = (v: number) => (vMax > vMin ? Math.max(0, Math.min(1, (v - vMin) / (vMax - vMin))) : 0);
  type It = { v: number; s: string };
  const its: It[] = [];
  for (const q of B) {
    const f = depth(q.v), z0 = q.b.z0, z1 = q.b.z0 + q.b.h, nf = q.b.fl && q.b.fl > 1 ? q.b.fl : 0, every = nf > 24 ? 2 : 1;
    const stroke = q.b.soc ? INK : mix(INK, '#ffffff', 0.08 + 0.45 * f), sw = q.b.soc ? 0.5 : 0.6 - 0.2 * f;
    const walls: { v: number; s: string }[] = [];
    for (let i = 0; i < q.p.length; i++) {
      const a = q.p[i], b = q.p[(i + 1) % q.p.length], nx = b[1] - a[1], ny = -(b[0] - a[0]), L = Math.hypot(nx, ny) || 1, nd = (nx * d[0] + ny * d[1]) / L;
      if (nd >= -0.02) continue;   // orqa devor
      const ua = X(dot(a, r)), ub = X(dot(b, r)); if (Math.abs(ub - ua) < 0.15) continue;
      const fill = q.b.soc ? mix(ACC, '#ffffff', 0.25 + 0.3 * (1 + nd)) : mix(mix('#e2e2dc', '#ffffff', -nd), '#ffffff', 0.45 * f);
      let fl = '';
      for (let j = every; j < nf; j += every) { const y = Y(z0 + (q.b.h * j) / nf); fl += `M${n2(ua)} ${n2(y)}H${n2(ub)}`; }
      walls.push({ v: (dot(a, d) + dot(b, d)) / 2, s: `<path d="M${n2(ua)} ${n2(Y(z0))}H${n2(ub)}V${n2(Y(z1))}H${n2(ua)}Z" fill="${fill}"/>`
        + (fl ? `<path d="${fl}" stroke="${q.b.soc ? mix(INK, ACC, 0.5) : mix(HAIR, '#ffffff', 0.1 + 0.45 * f)}" stroke-width=".4"/>` : '')
        + `<path d="M${n2(ua)} ${n2(Y(z0))}V${n2(Y(z1))}H${n2(ub)}V${n2(Y(z0))}" fill="none" stroke="${stroke}" stroke-width="${n2(sw)}" stroke-linejoin="round"/>` });
    }
    walls.sort((a, b) => b.v - a.v);
    its.push({ v: q.v, s: walls.map(w => w.s).join('') });
  }
  // daraxtlar (Lab hovli landshafti): binolar bilan birga chuqurlik boʻyicha
  // daraxt koʻp boʻlsa (yashil mavze) — 260 tasi (joyiga bogʻliq tasodifiy tanlov, ikkala koʻrinishda bir xil): sahifa yengil qolsin
  const TT0 = A.trees ?? [], TT = TT0.length > 260 ? TT0.map(t => ({ t, k: hash(t[0] * 1.3 + t[1] * 0.17) })).sort((a, b) => a.k - b.k).slice(0, 260).map(q => q.t) : TT0;
  for (const t of TT) {
    const v = dot(t, d), u = dot(t, r), i = Math.floor(hash(t[0] * 0.37 + t[1] * 0.71) * 997), nm = TREES[i % TREES.length], a = uaSil(nm), hm = 7 + hash(t[0] + t[1] * 3.1) * 4, f = depth(v);
    const fill = mix('#9aa58c', '#ffffff', 0.15 + 0.6 * f);
    if (a) { used.add(nm); its.push({ v, s: `<use href="#${uid}-${nm}" transform="translate(${n2(X(u))} ${n2(gy)}) scale(${((i % 2 ? -1 : 1) * hm * s / a.h).toFixed(4)} ${(hm * s / a.h).toFixed(4)})" fill="${fill}"/>` }); }
    else { const rr = hm * s * 0.3; its.push({ v, s: `<ellipse cx="${n2(X(u))}" cy="${n2(gy - hm * s + rr)}" rx="${n2(rr * 1.1)}" ry="${n2(rr)}" fill="${fill}"/>` }); }
  }
  its.sort((a, b) => b.v - a.v);
  o.push(...its.map(q => q.s));
  // tomlari koʻrinadigan binolar (oldidagi baland bino yopmaydi) — yorliq uchun
  const tops: { b: AxoBld; x: number; y: number }[] = [];
  for (const q of B) {
    const top = q.b.z0 + q.b.h, hid = (c: number) => B.some(o2 => o2 !== q && o2.v0 < q.v0 && o2.u0 < c && o2.u1 > c && o2.b.z0 + o2.b.h >= top - 0.5);
    // tomning koʻrinadigan nuqtasi: oʻrtadan chetga qarab
    const c = [0.5, 0.35, 0.65, 0.2, 0.8, 0.1, 0.9].map(t => q.u0 + (q.u1 - q.u0) * t).find(u => !hid(u));
    if (c != null) tops.push({ b: q.b, x: X(c), y: Y(top) });
  }
  return { svg: o.join(''), tops };
}

export function xulPage(X: XulIn, tr: Tr, uid = 'xu'): string {
  const C = xulCalc(X, tr), o: string[] = [];
  // tw Archivo eni uchun taxminiy: lotinda ortiqcha (× 0,9), kirillda kam (× 1,04) — qator eni shunga moslanadi (meyor.ts fit() kabi)
  const kw = /[а-яёўқғҳ]/i.test(C.lead + C.cols.map(c => c.text.join(' ')).join(' ')) ? 1.04 : 0.9;
  /* lead */
  const L = para(0, -4, 880 / kw, C.lead, { fs: 20, lh: 28, w: 300 }); o.push(L.svg);
  /* ustunlar */
  const CW = 270, GAP = (PW - 4 * CW) / 3, CY = L.h + 30;
  let cb = CY;
  C.cols.forEach((c, i) => {
    const x = i * (CW + GAP); let y = CY;
    o.push(tx(x, y + 11, c.head, { fs: 11.5, w: 600 }) + `<line x1="${n2(x)}" y1="${n2(y + 17)}" x2="${n2(x + CW)}" y2="${n2(y + 17)}" stroke="${INK}" stroke-width=".8"/>`); y += 26;
    if (c.steps) c.text.forEach((s, j) => { const p = para(x + 15, y, (CW - 15) / kw, s, { fs: 10.5, lh: 15 }); o.push(tx(x, y + 10.5, String(j + 1), { fs: 10.5, c: MUT }) + p.svg); y += p.h + 4; });
    else for (const s of c.text) { const p = para(x, y, CW / kw, s, { fs: 10.5, lh: 15 }); o.push(p.svg); y += p.h; }
    if (c.ref) { const p = para(x, y + 5, CW, c.ref, { fs: 9.5, lh: 13, c: MUT }); o.push(p.svg); y += p.h + 5; }
    cb = Math.max(cb, y);
  });
  /* mavze siluetlari: janubdan va gʻarbdan, bir masshtabda */
  const A = X.axo;
  if (A && A.blds.length) {
    const used = new Set<string>(), sS = span(A, 'S'), sW = span(A, 'W'), top = Math.max(...A.blds.map(b => b.z0 + b.h), 12);
    const Y0 = cb + 34, LAB = 30, TT = 26, GAPV = 16, avail = PH - Y0 - LAB - 2 * TT - GAPV;
    const s0 = Math.min((PW - 16) / Math.max(1, sS[1] - sS[0]), (PW - 16) / Math.max(1, sW[1] - sW[0]), avail / (2 * top));
    const N = [500, 600, 750, 800, 1000, 1250, 1500, 2000, 2500, 3000, 4000, 5000, 7500, 10000, 15000, 20000].find(n => 2800 / n <= s0) ?? 20000, s = 2800 / N;
    const hS = top * s, gy1 = PH - TT - GAPV - TT - hS, gy2 = PH - TT;
    const cx = (sp: [number, number]) => (PW - (sp[1] - sp[0]) * s) / 2;
    const E1 = elevation(A, 'S', cx(sS), sS[0], gy1, s, uid, used), E2 = elevation(A, 'W', cx(sW), sW[0], gy2, s, uid, used);
    const ground = (gy: number, sp: [number, number]) => { const a = cx(sp) - 8, b = cx(sp) + (sp[1] - sp[0]) * s + 8;
      return `<rect x="${n2(a)}" y="${n2(gy)}" width="${n2(b - a)}" height="4" fill="${G1}"/><line x1="${n2(a)}" y1="${n2(gy)}" x2="${n2(b)}" y2="${n2(gy)}" stroke="${INK}" stroke-width="1.1"/>`; };
    o.push(E1.svg, ground(gy1, sS), E2.svg, ground(gy2, sW));
    const defs = uaDefs(uid, used); if (defs) o.unshift(`<defs>${defs}</defs>`);
    // sarlavhalar (chizma ostida, chapda) va masshtab
    o.push(tx(cx(sS) - 8, gy1 + 17, tr('Janubdan koʻrinish'), { fs: 10.5, w: 600 }), tx(cx(sW) - 8, gy2 + 17, tr('Gʻarbdan koʻrinish'), { fs: 10.5, w: 600 }));
    const capS = tf(tr('Mavze siluetlari, M 1:${s}. Uzoqdagi binolar ochroq; daraxtlar Lab hovli hisobidan.'), { s: num(N) }) + (A.blds.some(b => b.soc) ? ' ' + tr('Bogʻcha sariq.') : '');
    const t2 = tr('Gʻarbdan koʻrinish');
    o.push(tx(cx(sW) - 8 + tw(t2, 10.5, 600) + 14, gy2 + 17, capS, { fs: 9.5, c: MUT }));
    const sb = [10, 20, 25, 50, 100, 200].find(m => m * s >= 70) ?? 200, bx = PW - sb * s, by = gy2 + 12;
    o.push(`<path d="M${n2(bx)} ${n2(by)}h${n2(sb * s)}" stroke="${INK}" stroke-width="1.6"/><path d="M${n2(bx + sb * s / 2)} ${n2(by)}h${n2(sb * s / 2)}" stroke="#ffffff" stroke-width=".9"/>`
      + tx(bx, by + 11, '0', { fs: 8.5, c: MUT }) + tx(PW, by + 11, `${sb} m`, { fs: 8.5, c: MUT, a: 'end' }));
    // yorliqlar (faqat janubdan): eng baland, eng past va bogʻcha — tomidan tirsakli chiqarma, matn siluet ustidagi boʻsh tasmada
    const T = E1.tops; if (T.length) {
      const pick: ElevLab[] = [], byH = [...T].sort((a, b) => (b.b.z0 + b.b.h) - (a.b.z0 + a.b.h));
      const hi = byH[0], lo = [...T].filter(q => !q.b.soc && (q.b.fl ?? 0) > 0).sort((a, b) => (a.b.fl ?? 0) - (b.b.fl ?? 0))[0], soc = T.find(q => q.b.soc);
      const fl = (q: typeof hi) => tf(tr('${n} qavat'), { n: q.b.fl ?? 0 }), hm = (q: typeof hi) => tf(tr('${d} m'), { d: num(q.b.z0 + q.b.h, 1) });
      if (hi && !hi.b.soc) pick.push({ x: hi.x, y: hi.y, l1: fl(hi), l2: hm(hi), soc: false });
      if (lo && lo !== hi && (lo.b.fl ?? 0) < (hi?.b.fl ?? 0)) pick.push({ x: lo.x, y: lo.y, l1: fl(lo), l2: hm(lo), soc: false });
      if (soc) pick.push({ x: soc.x, y: soc.y, l1: tr('Bogʻcha'), l2: fl(soc), soc: true });
      pick.sort((a, b) => a.x - b.x);
      const ty = gy1 - hS - LAB + 8, boxes: [number, number][] = [];
      for (const p of pick) {
        const w = Math.max(tw(p.l1, 10, 500), tw(p.l2, 9)), right = p.x + 6 + w > PW;
        let x0 = right ? p.x - 6 - w : p.x + 6;
        for (const [a, b] of boxes) if (x0 < b + 10 && x0 + w > a - 10) x0 = b + 10;
        if (x0 + w > PW) continue;
        boxes.push([x0, x0 + w]);
        const a = x0 + w / 2 < p.x ? 'end' : 'start';
        o.push(lead(p.x, p.y - 1, a === 'end' ? x0 + w : x0, ty, p.l1, p.l2, a, p.soc ? 'ring' : 'fill'));
      }
    }
  }
  return o.join('');
}
