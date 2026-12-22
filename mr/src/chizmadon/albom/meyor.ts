/**
 * Albom (TIA): «Meʼyorlar reyestri» sahifasi (17.12, albom kanvasidagi R16Meyor uslubida, jonli loyihadan).
 * Maʼlumot — Master rejaning meʼyorlar reyestri (editor.allRules: ShNQ qoidalari, insolyatsiya, kvartira, xizmat radiusi, uchastka shartlari);
 * sahifa oʻzi hech narsani qayta hisoblamaydi. Chapda klassik jadval mavzular boʻyicha (№, talab, meʼyor, loyihada, holat, manba) —
 * holat rang bilan emas, soʻz va qalinlik bilan. Oʻngda xulosa, kalit reja (meʼyor koʻrib chiqiladigan binolar shtrix va chiziq bilan,
 * bogʻcha — sariq), «Nima qilinadi» (Labning «Tuzat» tavsiyasi yoki qisqa amal) va qoʻllanmaydigan talablar.
 * Jadval sigʻmasa — bajarilgan talablar mavzu ichida bir qatorga yigʻiladi (bajarilmagan va koʻrib chiqiladiganlar doim toʻliq).
 */
import { tf } from '../../i18n';
import type { AxoIn } from './axo';
import { INK, MUT, RULE, HAIR, G1, G2, G3, ACC, PW, PH, mpx, n2, num, tx, tw, para, wrap } from './uslub';

type XY = [number, number];
export type MeyStatus = 'pass' | 'fail' | 'review' | 'na';
/** Lab meʼyor natijasi (norms/rules Result dan kerakli maydonlar) */
export interface MeyRule {
  id: string; title: string; status: MeyStatus; value?: number; digits?: number; unit?: string; limit?: string;
  doc: string; clause: string; fix?: string;
  bids?: string[]; rings?: XY[][]; segs?: [XY, XY][];
}
export interface MeyIn { rules: MeyRule[]; axo: AxoIn | null }

/** mavzular (tartib — sahifadagi tartib); id boʻyicha birinchi mos kelgani */
const GROUPS: [string, RegExp][] = [
  ['Bosh reja va zichlik', /^(genplan-zone|density-|umn-|pop-|housing-|ua-(cover|density)|site-(far|cover|h)$)/],
  ['Ijtimoiy xizmat', /^(school|mtm|red-line-39|service-radius|ua-radius)/],
  ['Koʻcha va avtoturargoh', /^(street-|ua-park|park|ug-park|velo-|dead-end|arch-|site-park|grade-street)/],
  ['Yashil hudud va hovli', /^(green-|trees-|play|waste-|tom-grunt|low-green|renov-green|site-green|ua-green|ua-play)/],
  ['Binolarning joylashuvi va insolyatsiya', /^(west-|se-apartments|insol-|spacing-|redline-79|qoshni-|hovli-79|kontekst-79|ua-redline|ua-gap|site-sb|site-gap)/],
  ['Yongʻin xavfsizligi va seysmiklik', /^(fire-|ua-fire|ua-seis|seismic-|fasad-yongin)/],
  ['Seksiya rejasi', /^plan-/],
  ['Cheklov zonalari', /^(ua-szz|ua-water|szz-|qab-|elu-|water-|prod-|logi-)/],
  ['Muhandislik tayyorgarligi', /^(tp-|grade-)/],
  ['Tom', /^(tom-|quyosh-)/],
];
const OTHER = 'Boshqa talablar';
export const groupOf = (id: string): string => GROUPS.find(g => g[1].test(id))?.[0] ?? OTHER;

/** «Nima qilinadi»: Labda «Tuzat» tugmasi boʻlmagan qoidalar uchun qisqa amal */
const ACT: Record<string, string> = {
  'genplan-zone': 'Bosh rejaga oʻzgartirish kiritish',
  'density-84': 'Aholi zichligini kamaytirish',
  'umn-66': 'Yer usti qavatlari maydonini kamaytirish',
  'school': 'Maktab uchun yer uchastkasi ajratish',
  'red-line-39': 'Bogʻcha va maktabni qizil chiziqdan uzoqlashtirish',
  'street-profiles': 'Koʻcha profillarini 20-jadvalga moslash',
  'green-36': 'Umumiy foydalanishdagi bogʻ ajratish',
  'green-86': 'Turar joy zonasida yashil hududni koʻpaytirish',
  'trees-474': 'Butalarni landshaftga qoʻshish',
  'play-89': 'Maydonchalarni tomlarga ham joylash (92-band)',
  'waste-346': 'Xoʻjalik maydonchalarini qoʻshish',
  'west-facing': 'Xonadon rejasida yoʻnalishni tekshirish',
  'spacing-79': 'Binolar oraligʻini insolyatsiya bilan asoslash',
  'hovli-79-3': 'Insolyatsiya hisobi bilan asoslash',
  'fire-666-low': 'Yongʻin mashinasi uchun oʻtish yoʻli qoʻshish',
  'water-981': 'Amaldagi hujjatni aniqlash',
  'green-474': 'Koʻkalamzorlashtirishni koʻpaytirish',
  'fire-666': 'Hovlilarga yongʻin yoʻlagi qoʻshish',
  'play-91': 'Birlashgan maydoncha qoʻshish',
  'szz-217': 'Binolarni SMZ dan chiqarish',
  'qab-szz': 'Binolarni qabriston SMZ dan chiqarish',
  'qab-100': 'Binolarni qabristondan uzoqlashtirish',
  'elu-1050': 'Binolarni ELU muhofaza zonasidan chiqarish',
  'elu-251': 'ELU ostidagi yerni turar joy hududidan chiqarish',
  'fasad-yongin-6191': 'Yonmaydigan fasad qoplamasini tanlash',
  'szz-219': 'SMZ ni koʻkalamzorlashtirish',
};

const STW: Record<Exclude<MeyStatus, 'na'>, string> = { pass: 'bajarilgan', fail: 'bajarilmagan', review: 'koʻrib chiqiladi' };
/** sarlavha oxiridagi qavs ichidagi izohsiz («Turar joy zonasining yashil hududi (≥ 30 %)» → «… hududi») */
const short = (s: string): string => { const t = s.replace(/\s*\([^()]*\)\s*$/, '').replace(/[,:;]\s*$/, '').trim() || s, i = t.indexOf(' — ');
  return i > 0 && t.slice(0, i).includes(' ') ? t.slice(0, i) : t; };
/** manba: hujjat (qavs ichidagisiz) va bandning birinchi qismi */
export function srcShort(doc: string, clause: string): string {
  const d = short(doc.split(/ \| |;/)[0].replace(/\s*\([^()]*\)/g, '').replace(/^SHNQ\b/, 'ShNQ')), c = clause.split(/[;(,]/)[0].trim();
  return c && /^\d/.test(c) ? `${d}, ${c}` : d;   // band raqam bilan boshlanmasa («qizil chiziq ichida…») — faqat hujjat
}
/** manba tarjimasi: hujjat va band alohida (band — «84-band» → «cl. 84» kabi qoidalar bilan) */
const srcTr = (doc: string, clause: string, tr: (s: string) => string): string => { const [d, ...c] = srcShort(doc, clause).split(', '); return [tr(d), ...(c.length ? [tr(c.join(', '))] : [])].join(', '); };
const slash = (u?: string) => !!u && u.startsWith('/');

/** jadval qatori */
interface Row { r: MeyRule; n: number }
interface Grp { name: string; rows: Row[]; /** yigʻilgan bajarilgan talablar */ fold: MeyRule[] }
export interface MeyCalc {
  groups: Grp[]; app: MeyRule[]; na: MeyRule[]; n: { pass: number; fail: number; review: number }; all: number;
  /** jadvaldagi raqami (yigʻilganlarda yoʻq) */ num: Map<string, number>;
}

const TW = 754, HEAD = 18, RH = 13, GH = 16;
/** reyestr: mavzular, raqamlar; sigʻmasa bajarilganlar yigʻiladi (eng koʻp bajarilgani bor mavzudan boshlab) */
export function meyCalc(rules: MeyRule[], room = PH - HEAD): MeyCalc | null {
  const app = rules.filter(r => r.status !== 'na'), na = rules.filter(r => r.status === 'na');
  if (app.length < 3) return null;
  const by = new Map<string, MeyRule[]>();
  // bosh reja zonasi — mavzuning birinchi qatori (loyihaning asosiy huquqiy sharti)
  for (const r of [...app.filter(x => x.id === 'genplan-zone'), ...app.filter(x => x.id !== 'genplan-zone')]) { const g = groupOf(r.id); if (!by.has(g)) by.set(g, []); by.get(g)!.push(r); }
  const order = [...GROUPS.map(g => g[0]), OTHER].filter(g => by.has(g));
  const fold = new Set<string>();
  const height = () => order.reduce((t, g) => { const rs = by.get(g)!, f = fold.has(g), k = f ? rs.filter(r => r.status !== 'pass').length + (rs.some(r => r.status === 'pass') ? 1 : 0) : rs.length; return t + GH + k * RH; }, 0);
  const cand = order.filter(g => by.get(g)!.some(r => r.status === 'pass')).sort((a, b) => by.get(b)!.filter(r => r.status === 'pass').length - by.get(a)!.filter(r => r.status === 'pass').length);
  for (const g of cand) { if (height() <= room) break; fold.add(g); }
  const numOf = new Map<string, number>(); let n = 0;
  const groups: Grp[] = order.map(g => {
    const rs = by.get(g)!, f = fold.has(g);
    const rows = rs.filter(r => !f || r.status !== 'pass').map(r => ({ r, n: ++n }));
    for (const x of rows) numOf.set(x.r.id, x.n);
    return { name: g, rows, fold: f ? rs.filter(r => r.status === 'pass') : [] };
  });
  const c = (s: MeyStatus) => app.filter(r => r.status === s).length;
  return { groups, app, na, n: { pass: c('pass'), fail: c('fail'), review: c('review') }, all: rules.length, num: numOf };
}

/** qiymat matni: son va birlik (Lab reyestri kabi); talab bor, loyihada umuman yoʻq — «loyihada yoʻq» */
function valText(r: MeyRule, tr: (s: string) => string): string {
  if (r.value == null || !Number.isFinite(r.value)) return '—';
  // bosh reja zonasi: qiymat — uchastkaning mos boʻlmagan qismi, %
  if (r.id === 'genplan-zone') return r.value > 0 ? tf(tr('${v} % mos emas'), { v: num(r.value, 0) }) : tr('toʻliq mos');
  if (r.value === 0 && r.status === 'fail' && r.unit && !slash(r.unit)) return tr('loyihada yoʻq');
  const d = r.digits ?? (Math.abs(r.value) < 100 && Math.abs(r.value - Math.round(r.value)) > 1e-6 ? 1 : 0);
  return `${num(r.value, d)}${r.unit ? ' ' + tr(r.unit) : ''}`;
}
function limText(r: MeyRule, tr: (s: string) => string): string {
  if (r.id === 'genplan-zone') return tr('toʻliq mos');
  const l = (r.limit ?? '').replace(/\s*\(.*$/, '').trim().replace(/\b\d{4,}\b/g, m => num(Number(m)));
  if (!l || l === '—') return '—';
  // birlik faqat sof son chegaraga qoʻshiladi («≤ 400» → «≤ 400 kishi/ga»; «H × 0,25» — yoʻq); «/ 29 seksiya» dan — ot («0 seksiya»)
  const u = slash(r.unit) ? r.unit!.replace(/^\/\s*[\d\s]*/, '') : r.unit;
  return `${tr(l)}${u && /^[≤≥<>=\s]*[\d\s.,–\u00a0-]+$/.test(l) ? ' ' + tr(u) : ''}`;
}
/** matnni enga sigʻdirish («…» bilan) */
/** matn eni: tw Archivo lotinida ≈ 10 % keng, kirillda biroz tor (brauzer shriftida tekshirilgan) */
const tw2 = (s: string, fs: number, wt = 400): number => tw(s, fs, wt) * (/[\u0400-\u04ff]/.test(s) ? 1.04 : 0.9);
function fit(s: string, w: number, fs: number, wt = 400): string {
  if (tw2(s, fs, wt) <= w) return s;
  let v = s; while (v.length > 3 && tw2(v + '…', fs, wt) > w) v = v.slice(0, -1);
  return v.trimEnd() + '…';
}

export function meyPage(M: MeyIn, tr: (s: string) => string, uid = 'my'): string | null {
  const C = meyCalc(M.rules); if (!C) return null;
  const o: string[] = [];
  const FS = 9.5;
  // ustunlar: x (chap chegara) va en
  const X = { n: 0, t: 22, m: 296, l: 404, h: 506, s: 592 }, W = { t: 272, m: 106, l: 100, h: 84, s: TW - 592 };
  /* ---------- chap: reyestr jadvali ---------- */
  o.push(tx(X.n, 11, tr('№'), { fs: FS, w: 600 }), tx(X.t, 11, tr('Talab'), { fs: FS, w: 600 }), tx(X.m, 11, tr('Meʼyor'), { fs: FS, w: 600 }),
    tx(X.l, 11, tr('Loyihada'), { fs: FS, w: 600 }), tx(X.h, 11, tr('Holat'), { fs: FS, w: 600 }), tx(X.s, 11, tr('Manba'), { fs: FS, w: 600 }));
  o.push(`<line x1="0" y1="${HEAD - 1}" x2="${TW}" y2="${HEAD - 1}" stroke="${INK}" stroke-width=".8"/>`);
  let y = HEAD;
  for (const g of C.groups) {
    o.push(tx(0, y + GH - 4, fit(tr(g.name), TW, FS, 600), { fs: FS, w: 600 }), `<line x1="0" y1="${n2(y + GH)}" x2="${TW}" y2="${n2(y + GH)}" stroke="${HAIR}" stroke-width=".7"/>`);
    y += GH;
    for (const { r, n } of g.rows) {
      const b = y + RH - 3.5, st = r.status as Exclude<MeyStatus, 'na'>, bad = st === 'fail';
      o.push(tx(X.n, b, String(n), { fs: FS, c: MUT }),
        tx(X.t, b, fit(short(tr(r.title)), W.t - 6, FS), { fs: FS }),
        tx(X.m, b, fit(limText(r, tr), W.m - 6, FS), { fs: FS }),
        tx(X.l, b, fit(valText(r, tr), W.l - 6, FS), { fs: FS }),
        tx(X.h, b, fit(tr(STW[st]), W.h - 4, FS, bad ? 600 : 400), { fs: FS, w: bad ? 600 : 400, c: st === 'pass' ? MUT : INK }),
        tx(X.s, b, fit(srcTr(r.doc, r.clause, tr), W.s, FS), { fs: FS, c: MUT }));
      y += RH;
      o.push(`<line x1="0" y1="${n2(y)}" x2="${TW}" y2="${n2(y)}" stroke="${RULE}" stroke-width=".6"/>`);
    }
    if (g.fold.length) {
      // bajarilgan talablar bir qatorda: «Yana 5 ta talab bajarilgan: …»
      const head = tf(tr('Yana ${n} ta talab bajarilgan:'), { n: g.fold.length }), hw = tw2(head, FS) + 6;
      o.push(tx(X.t, y + RH - 3.5, head, { fs: FS, c: MUT }), tx(X.t + hw, y + RH - 3.5, fit(g.fold.map(r => short(tr(r.title)).toLowerCase()).join(', '), TW - X.t - hw, FS), { fs: FS, c: MUT }));
      y += RH;
      o.push(`<line x1="0" y1="${n2(y)}" x2="${TW}" y2="${n2(y)}" stroke="${RULE}" stroke-width=".6"/>`);
    }
  }

  /* ---------- oʻng: xulosa ---------- */
  const RX = 790, RW = PW - RX, { pass: a, fail: b, review: c } = C.n;
  const lead = [tf(tr('Lab tekshiruvi loyihaga ${n} ta meʼyoriy talabni qoʻlladi, ${m} tasi shu loyihaga tegishli.'), { n: C.all, m: C.app.length }),
    b && c ? tf(tr('${a} tasi bajarilgan, ${b} tasi bajarilmagan, ${c} tasi keyingi bosqichda koʻrib chiqiladi.'), { a, b, c })
      : b ? tf(tr('${a} tasi bajarilgan, ${b} tasi bajarilmagan.'), { a, b })
        : c ? tf(tr('${a} tasi bajarilgan, ${c} tasi keyingi bosqichda koʻrib chiqiladi.'), { a, c }) : tr('Hammasi bajarilgan.')];
  const LP = para(RX, 0, RW, lead.join(' '), { fs: 13, lh: 19 });
  o.push(LP.svg);

  /* «Nima qilinadi»: bajarilmagan va koʻrib chiqiladigan talablar, jadval raqami bilan */
  // bir xil amal (masalan ikki qoidada «Turar qavatlarni kamaytirish») — bitta qator, raqamlari birga
  const todo: { n: string; fail: boolean; t: string }[] = [];
  for (const x of C.groups.flatMap(g => g.rows).filter(q => q.r.status !== 'pass')) {
    const t = x.r.fix ? tr(x.r.fix) : ACT[x.r.id] ? tr(ACT[x.r.id]) : tr(x.r.status === 'fail' ? 'Loyihani meʼyorga moslashtirish' : 'Keyingi bosqichda tekshirish'), was = todo.find(q => q.t === t);
    if (was) { was.n += `, ${x.n}`; was.fail ||= x.r.status === 'fail'; } else todo.push({ n: String(x.n), fail: x.r.status === 'fail', t });
  }
  // qoʻllanmaydiganlar — oxirgi xatboshi
  const naT = C.na.length ? `${tf(tr('Qoʻllanmaydi, ${n} ta:'), { n: C.na.length })} ${C.na.slice(0, 5).map(r => short(tr(r.title)).toLowerCase()).join(', ')}${C.na.length > 5 ? ' ' + tr('va boshqalar') : ''}.` : '';
  const tail = para(RX, 0, RW, `${naT} ${tr('Lab talqini, davlat ekspertizasi emas.')}`.trim(), { fs: 9, lh: 12.5, c: MUT });

  /* kalit reja: koʻrib chiqiladigan binolar (eng koʻpi 3 qoida) */
  const A = M.axo, nb = A?.blds.length ?? 0;
  type Mk = { r: MeyRule; n: number; k: 'h45' | 'thick' | 'dot' | 'ring' | 'seg' };
  const marks: Mk[] = [];
  if (A && nb) {
    const cand = C.groups.flatMap(g => g.rows).filter(x => x.r.status !== 'pass' && ((x.r.bids?.length && x.r.bids.length < nb * 0.9) || x.r.rings?.length || x.r.segs?.length))
      .sort((p, q) => (p.r.status === 'fail' ? 0 : 1) - (q.r.status === 'fail' ? 0 : 1) || (q.r.bids?.length ?? 0) - (p.r.bids?.length ?? 0) || p.n - q.n);
    const fills: Mk['k'][] = ['h45', 'thick', 'dot'];
    for (const x of cand) {
      if (marks.length >= 3) break;
      const k: Mk['k'] | undefined = x.r.bids?.length && x.r.bids.length < nb * 0.9 ? fills.find(f => !marks.some(m => m.k === f)) : x.r.rings?.length ? (marks.some(m => m.k === 'ring') ? undefined : 'ring') : (marks.some(m => m.k === 'seg') ? undefined : 'seg');
      if (k) marks.push({ r: x.r, n: x.n, k });
    }
  }
  const soc = A?.blds.filter(q => q.soc) ?? [];
  const mtmN = C.num.get('mtm');
  const legendN = marks.length + (soc.length ? 1 : 0);

  // balandliklar: xulosa | kalit reja | belgilar | «Nima qilinadi» | qoʻllanmaydi
  const ACTH = 14, top = LP.h + 22, actHead = 20, tailH = tail.h + 6;
  let actRows = todo.length;
  const fixed = () => 18 + 8 + legendN * 15 + (legendN ? 12 : 0) + actHead + actRows * ACTH + (todo.length > actRows ? ACTH : 0) + 14 + tailH;
  const MINK = 120;
  while (actRows > 4 && PH - top - fixed() < MINK) actRows--;
  let KH = A && nb ? Math.min(230, PH - top - fixed()) : 0;
  const KH1 = A && nb ? Math.min(260, PH - top - fixed() + legendN * 15) : 0;
  let yy = top;
  if (A && nb && KH >= 80) {
    const pts = [...A.site.flat(), ...A.blds.flatMap(q => q.r)];
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const [px, py] of pts) { x0 = Math.min(x0, px); y0 = Math.min(y0, py); x1 = Math.max(x1, px); y1 = Math.max(y1, py); }
    const pad = 8, SC = [500, 1000, 1500, 2000, 2500, 3000, 4000, 5000, 7500, 10000, 15000, 20000, 25000, 50000];
    // belgilar reja ostida yoki (reja shunda yirikroq chiqsa) oʻng yonida — katta uchastkada kalit reja 1:50 000 da oʻqilmas edi
    const tanla = (w: number, h: number) => SC.find(n => (x1 - x0 + 2 * pad) * mpx(n) <= w && (y1 - y0 + 2 * pad) * mpx(n) <= h) ?? SC[SC.length - 1], YON = 190;
    const N0 = tanla(RW, KH), N1 = legendN ? tanla(RW - YON - 18, KH1) : N0, yon = N1 < N0, N = yon ? N1 : N0, S = mpx(N); if (yon) KH = KH1;
    const kw = Math.min(RW, (x1 - x0 + 2 * pad) * S); KH = Math.min(KH, (y1 - y0 + 2 * pad) * S);
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, ky = yy + 18;
    const P = (p: XY): string => `${n2(RX + kw / 2 + (p[0] - cx) * S)} ${n2(ky + KH / 2 - (p[1] - cy) * S)}`, ring = (r: XY[]) => `M${r.map(P).join('L')}Z`;
    o.push(tx(RX, yy + 11, tr('Qayerda, kalit reja'), { fs: 11, w: 600 }) + tx(RX + tw2(tr('Qayerda, kalit reja'), 11, 600) + 10, yy + 11, `M 1:${num(N)}`, { fs: 10, c: MUT }));
    const pat = (id: string, body: string, sz: number, rot = 0) => `<pattern id="${uid}-${id}" width="${sz}" height="${sz}" patternUnits="userSpaceOnUse"${rot ? ` patternTransform="rotate(${rot})"` : ''}>${body}</pattern>`;
    let g = `<defs><clipPath id="${uid}-kc"><rect x="${n2(RX)}" y="${n2(ky)}" width="${n2(kw)}" height="${n2(KH)}"/></clipPath>`
      + pat('h45', `<line x1="0" y1="0" x2="0" y2="3" stroke="${INK}" stroke-width=".6"/>`, 3, 45)
      + pat('dot', `<circle cx="1.75" cy="1.75" r=".7" fill="${INK}"/>`, 3.5) + `</defs>`;
    g += `<rect x="${n2(RX)}" y="${n2(ky)}" width="${n2(kw)}" height="${n2(KH)}" fill="#fff" stroke="${G3}" stroke-width=".5"/><g clip-path="url(#${uid}-kc)">`;
    for (const s of A.streets) g += `<path d="${ring(s)}" fill="${G1}" stroke="${G2}" stroke-width=".4"/>`;
    for (const r of A.site) g += `<path d="${ring(r)}" fill="none" stroke="${INK}" stroke-width=".9"/>`;
    const byId = new Map(A.blds.map(q => [q.id, q]));
    for (const q of A.blds) g += `<path d="${ring(q.r)}" fill="${q.soc ? ACC : '#fff'}" stroke="${INK}" stroke-width=".45"/>`;
    for (const m of marks) {
      if (m.k === 'ring') { for (const r of m.r.rings ?? []) g += `<path d="${ring(r)}" fill="none" stroke="${INK}" stroke-width=".7" stroke-dasharray="2 1.5"/>`; continue; }
      if (m.k === 'seg') { for (const [p, q] of m.r.segs ?? []) g += `<path d="M${P(p)}L${P(q)}" stroke="${INK}" stroke-width="1.6"/>`; continue; }
      for (const id of m.r.bids ?? []) {
        const q = id ? byId.get(id) : undefined; if (!q) continue;
        g += m.k === 'thick' ? `<path d="${ring(q.r)}" fill="none" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/>` : `<path d="${ring(q.r)}" fill="url(#${uid}-${m.k})" stroke="none"/>`;
      }
    }
    // shimol
    const ax = RX + kw - 10, ay = ky + 10;
    g += `</g><path d="M${n2(ax)} ${n2(ay + 12)}L${n2(ax)} ${n2(ay)}M${n2(ax - 3)} ${n2(ay + 5)}L${n2(ax)} ${n2(ay)}L${n2(ax + 3)} ${n2(ay + 5)}" fill="none" stroke="${INK}" stroke-width=".7"/>`;
    o.push(g);
    yy = ky + KH + 10;
    // belgilar
    const LX = RX + kw + 18; let ly = ky;
    const sw = (inner: string, n: number | undefined, t: string) => {
      if (yon) {
        const ls = wrap(t, (PW - LX - 40) / tw2(t, 9.5) * tw(t, 9.5), 9.5).slice(0, 3);
        o.push(`<g transform="translate(${n2(LX)} ${n2(ly)})"><rect x=".5" y=".5" width="17" height="9" fill="#fff" stroke="${INK}" stroke-width=".45"/>${inner}</g>` + (n ? tx(LX + 24, ly + 8.5, String(n), { fs: 9.5, c: MUT }) : '') + ls.map((l, i) => tx(LX + 40, ly + 8.5 + i * 12, l, { fs: 9.5 })).join(''));
        ly += ls.length * 12 + 6; return;
      }
      o.push(`<g transform="translate(${n2(RX)} ${n2(yy)})"><rect x=".5" y=".5" width="17" height="9" fill="#fff" stroke="${INK}" stroke-width=".45"/>${inner}</g>`
        + (n ? tx(RX + 24, yy + 8.5, String(n), { fs: 9.5, c: MUT }) : '') + tx(RX + 42, yy + 8.5, fit(t, RW - 42, 9.5), { fs: 9.5 }));
      yy += 15;
    };
    const cnt = (r: MeyRule) => r.bids?.length ? tf(tr('${n} bino'), { n: r.bids.length }) : r.rings?.length ? tf(tr('${n} zona'), { n: r.rings.length }) : '';
    for (const m of marks) {
      const inner = m.k === 'h45' ? `<rect x=".5" y=".5" width="17" height="9" fill="url(#${uid}-h45)"/>` : m.k === 'dot' ? `<rect x=".5" y=".5" width="17" height="9" fill="url(#${uid}-dot)"/>`
        : m.k === 'thick' ? `<rect x="1.2" y="1.2" width="15.6" height="7.6" fill="none" stroke="${INK}" stroke-width="1.8"/>` : m.k === 'ring' ? `<rect x="1.5" y="1.5" width="15" height="7" fill="#fff" stroke="${INK}" stroke-width=".7" stroke-dasharray="2 1.5"/>`
          : `<line x1="1" y1="5" x2="17" y2="5" stroke="${INK}" stroke-width="1.6"/>`;
      const c2 = cnt(m.r);
      sw(inner, m.n, short(tr(m.r.title)) + (c2 ? `, ${c2}` : ''));
    }
    if (soc.length) sw(`<rect x=".5" y=".5" width="17" height="9" fill="${ACC}" stroke="${INK}" stroke-width=".45"/>`, mtmN, tr('Bogʻcha'));
    yy = Math.max(yy, yon ? ly : 0) + 12;
  }
  /* «Nima qilinadi» */
  if (todo.length) {
    const nw = Math.max(24, ...todo.slice(0, actRows).map(t => tw2(t.n, FS) + 8));
    o.push(tx(RX, yy + 11, tr('№'), { fs: FS, w: 600 }), tx(RX + nw, yy + 11, tr('Nima qilinadi'), { fs: FS, w: 600 }),
      `<line x1="${RX}" y1="${n2(yy + actHead - 3)}" x2="${PW}" y2="${n2(yy + actHead - 3)}" stroke="${INK}" stroke-width=".8"/>`);
    yy += actHead - 3;
    for (const t of todo.slice(0, actRows)) {
      o.push(tx(RX, yy + ACTH - 4, t.n, { fs: FS, c: MUT }), tx(RX + nw, yy + ACTH - 4, fit(t.t, RW - nw, FS, t.fail ? 600 : 400), { fs: FS, w: t.fail ? 600 : 400 }));
      yy += ACTH;
      o.push(`<line x1="${RX}" y1="${n2(yy)}" x2="${PW}" y2="${n2(yy)}" stroke="${RULE}" stroke-width=".6"/>`);
    }
    if (todo.length > actRows) {
      const rest = todo.slice(actRows);
      o.push(tx(RX + nw, yy + ACTH - 4, fit(`${tf(tr('yana ${n} ta'), { n: rest.length })}: ${rest.map(t => t.n).join(', ')}`, RW - nw, FS), { fs: FS, c: MUT }));
      yy += ACTH;
    }
    yy += 14;
  }
  o.push(`<g transform="translate(0 ${n2(Math.max(yy, PH - tail.h))})">${tail.svg}</g>`);
  return o.join('');
}

