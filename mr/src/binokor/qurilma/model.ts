/** Binokor telefon va planshetda: loyiha holati, raqamlar, meʼyorlar va buyruqlar. Hisob Binokorning oʻz dvijogida (public/binokor/), bu yerda faqat ekranga kerakli shakl. */
import { tr, tf } from '../../i18n';

export type Fas = 'K' | 'H' | 'O' | 'C';
export interface Holat { v: number; M: { levels: { h: number }[]; el: { id: string; cat: string; type: string; level?: string }[] }; fas: Record<string, unknown>; qosh?: string[]; [k: string]: unknown }
export type Op = Record<string, unknown> & { a: string };
export interface Oraliq { o: number; oa?: number; x0: number; x1: number; t0: number; t1: number }
export interface FasInfo { L: number; dt?: number; bays: Oraliq[] }
export interface Olchov { t: string; w: number; h: number; sill?: number; e?: number; eng: Record<string, [number, number]> }
interface XonaD { n: number; name?: string; net: number; cx: number; cy: number; netPoly: { x: number; y: number }[] }
interface Yorug { q: number; n: number; nom: string; pol: number; oyna: number; nisbat: number; keys: string[] }
interface Kirit { levels: { id: string }[]; el: { level?: string; cat: string; id: string }[] }
/** dvijokning shu ekranlar ishlatadigan qismi */
export interface Dv {
  BP: {
    sample(): Holat; apply(S: Holat, op: Op): Holat; soz(S: Holat, op: Op, T: Holat): string; yangila(S: Holat): Holat; turlar(S: Holat): Holat; expand(S: Holat, o?: { q?: number }): Kirit; nQ(S: Holat): number; qS(S: Holat, q: number): Holat; joy(S: Holat, f: string, q: number, o: number): { I: FasInfo; b: Oraliq | null }; guruh(q: number): string;
    bino(S: Holat): { xl: number; xr: number; yl: number; yh: number }; fasInfo(S: Holat, f: string, l: string): FasInfo; olchov(S: Holat, I: FasInfo, q: number, b: Oraliq): Olchov | null; katak(S: Holat, I: FasInfo, q: number, b: Oraliq): { k: string }; qiyofa(S: Holat, I: FasInfo, q: number, b: Oraliq): Record<string, string>;
    chiqiq(S: Holat, f: string, o?: number): { d: number; T0: number; T1: number; o0: number; o1: number; ust: string; I: FasInfo } | null; yoruglik(S: Holat, q?: number): Yorug[]; zinaOraliq(S: Holat, f: string, q: number): number[]; kocha(S: Holat): { ochiq: number; kirish: number }; tekshir(S: Holat, X: Kirit, A: unknown): { tur: string; matn: string; keys?: string[] }[];
    eshikXona(S: Holat, id: string): { a: { n: number } | null; b: { n: number } | null } | null; yonXona(S: Holat, id: string): { n: { n: number }[]; t: { n: number }[] }; fasadId(S: Holat): string; chekD(S: Holat, q: number): Record<string, number>; hajmlar(S: Holat, I: FasInfo, q: number): { h: unknown }[]; QT: number;
  };
  /** bino qismlari: q-qavatning tahrirlanadigan rejasi, shu rejadagi yonma-yon qavatlar */
  QM: { modelQ(S: Holat, q: number): Holat; oraliq(S: Holat, q: number): [number, number | null]; belgila(S: Holat, q: number, op: Op): Op };
  MRU: { chet(S: Holat): { L: number; B: number }; guruhlar(S: Holat, l: string): { t: string; n?: number; R: { n: number; name?: string }[] }[] };
  CH: { reja(S: Holat, q: number, R: { s: number; ox: number; oy: number }, o: Record<string, unknown>): { svg: string } };
  QB: { halqa(S: Holat, q: number): { P: { x: number; y: number }[] }; sath(S: Holat, q: number): number; tepaZ(S: Holat): number; tegish(S: Holat, O: number[], D: number[]): Tegish | null; dunyoga(I: FasInfo, p: number[]): number[]; nuq(g: unknown, s: number, d: number): number[] };
  US: { katak(S: Holat, f: string, q: number, o: number): Joyi | null; yonal(I: FasInfo, v: number[]): number[] };
  KTL: { FASAD: { id: string; nom: string }[]; TUR: Record<string, { id: string; nom: string }[]> };
  MT: { namuna(x: { mat: string; ter: string; rang: string }, w: number, h: number, mm?: number): HTMLCanvasElement; M: Record<string, { id: string; nom: string; std: [string, string]; rang: Record<string, [string, string, string?]> }> };
  VR: { loyihasi(S: Holat): string; tuzilma(S: Holat, U: Uch | null): VaraqT[] };
  NX: { ol(S: Holat, m: unknown): { nom: string }; qoy(S: Holat, x: unknown, j: unknown): { L: Op[] }; yon(S: Holat, m: unknown): { x: unknown; J: unknown } };
  TYPES: Record<string, Record<string, { w?: number; h?: number; sill?: number; uz?: string; bearing?: boolean }>>;
  TIL: { til: string; t(s: string): string };
  analyze(X: Kirit): { levels: Record<string, { rooms: XonaD[]; slabArea: number; openings: { o: { id: string; cat: string }; T: { uz?: string } }[] }> };
  UCH: { yarat(c: HTMLCanvasElement, o?: Record<string, unknown>): Uch }; TS: { yarat(c: HTMLCanvasElement): Uch };
}
/** dvijok yigʻadigan bitta chizma varagʻi (birligi 0,5 mm qogʻoz) */
export interface VaraqT { id: string; nom: string; W: number; H: number; fnom: string; n: number; kalit: string; chiz(): { svg: string; W: number; H: number } }
export interface Tegish { t: string; f?: Fas; q?: number; o?: number }
export interface Joyi { I: FasInfo & { S: Holat }; b: Oraliq; z0: number; h: number; Y: { g: { a0: number; a1: number; yon?: boolean } }[] }
export interface Kam { a: number; b: number; m: number; x: number; y: number; z: number }
export interface Uch {
  chiz(S: Holat): void; kesim(S: Holat, o: { qavat: number } | null): void; kamera(k: Partial<Kam> | string, ms?: number): void; K(): Kam; rejim(o: { f: string; m?: number; x?: number; y?: number; chap: number; ong: number; tepa: number; past: number } | null): void; ort(): { k: number; m: number; x: number; y: number } | null; ortSur(o: { m: number; x: number; y: number }): void;
  aylan(a: number, b: number): void; surgi(x0: number, y0: number, x1: number, y1: number): void; zumla(x: number, y: number, k: number): void; yaqin(f: string, x: number, z: number, w: number, h: number, ms: number, burch?: number, b?: number): void; nur(x: number, y: number): { O: number[]; D: number[] }; ekranda(p: number[]): { x: number; y: number; old: boolean };
  olcham(w: number, h: number, d: number, c?: Chet): void; chetla(c: Chet, ms?: number): void; tinglash(f: () => void): void; sor(): void; chegara(): { t: number }; tugat(): void; muzla(b: boolean): void; us?: { quyuq: number }; tekis?: boolean; varaqBurchak(w: number, h: number, t: string): { u: string };
}
export interface Chet { tepa: number; past: number; chap: number; ong: number }

export interface Xona { n: number; nom: string; net: number; tur: string; u: number; /** 35-band boʻyicha kamida necha m²; 0 — talab yoʻq */ kam: number; x: number; y: number; p: { x: number; y: number }[] }
export interface Reja { xona: Xona[]; uy: { x: Xona[]; m: number; n: number }[]; m: number }
export interface Sonlar { n: number; b: number; w: number; d: number; um: number; /** qavat maydoni: eng kichigi va eng kattasi */ qm: [number, number]; uy: number; /** 2-qavatdan yuqorida bir qavatdagi xonadonlar soni */ harQ: [number, number]; ochiq: number; kirish: number }
export interface Tek { id: string; nom: string; kichik: string; v: string; me: string; band: string; ok: boolean | null; keys: string[]; q?: number; xona?: number; tuz?: Op }
export interface Taklif { S: Holat; matn: string; farq: Set<string>; xato?: string }
export interface Joy { f: string; q: number; o: number }

/** dvijokdagi xona nomi interfeys tilida: «Mehmonxona» lugʻatda otel maʼnosida band */
export const xonaNom = (n: string): string => (n === 'Mehmonxona' ? tr('Xonadon mehmonxonasi') : tr(n));
/** loyiha xotirasi (kompyuterdagi Binokor bilan bitta: loyiha.js) */
export interface Ombor { och(): { d: Record<string, unknown> | null; nom: string }; chetga(): void; saqla(d: Record<string, unknown>, nom: string): boolean }
/** ShNQ 2.08.01-24, 35-band: bir xonali kvartirada xona 14, oshxona 6 m²; koʻp xonalida umumiy xona 16, yotoqxona 8, oshxona 8 m². Hammom va hojatxona birga 4, dahliz va yoʻlak birga 4 m² */
function kamlari(L: Xona[], n: number): void {
  for (const r of L) r.kam = r.tur === 'yashash' ? (n > 1 ? 16 : 14) : r.tur === 'yotoq' ? (n > 1 ? 8 : 14) : r.tur === 'oshxona' ? (n > 1 ? 8 : 6) : 0;
  for (const t of ['nam', 'dahliz']) { const G = L.filter(r => r.tur === t).sort((a, b) => b.net - a.net); if (G.length) G[0].kam = Math.max(0, 4 - G.slice(1).reduce((s, r) => s + r.net, 0)); }
}
export const kamMi = (r: Xona): boolean => r.net < r.kam - .005;
export const kamMatn = (v: number): string => `${son(v, v % 1 ? 1 : 0)} m²`;
/** [4, 7] → «4–7», ikkalasi bir xil boʻlsa bitta son */
export const oraliqM = ([a, b]: [number, number]): string => (son(a) === son(b) ? son(a) : `${son(a)}–${son(b)}`);
export const KNOM: Record<string, string> = { deraza: 'Deraza', balkon: 'Balkon', vitrina: 'Vitrina', kirish: 'Kirish', devor: 'Devor', eshik: 'Eshik' };
export const BUY = ['1-qavatni 3 metr oldinga chiqar, ustida terrassa boʻlsin', 'Yotoqxona 14 m² boʻlsin', 'Binoni 9 qavat qil', 'Koʻchaga ikkinchi kirish och', 'Hamma yotoqxonaga balkon qoʻsh'];
export const son = (v: number, d = 0): string => (Math.round(v * 10 ** d) / 10 ** d).toFixed(d).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))(?<!,\d*)/g, ' ');
const nom = (t = ''): string => t.replace(/Kvartira/g, 'Xonadon').replace(/kvartira/g, 'xonadon');
const turi = (t: string): string => (/mehmon/i.test(t) ? 'yashash' : /yotoq|bolalar/i.test(t) ? 'yotoq' : /oshxona/i.test(t) ? 'oshxona' : /hammom|s\/u|hojat/i.test(t) ? 'nam' : /zina|zal/i.test(t) ? 'zina' : /doʻkon|savdo/i.test(t) ? 'dokon' : /ombor/i.test(t) ? 'ombor' : /dahliz|yoʻlak|koridor/i.test(t) ? 'dahliz' : 'boshqa');

export type Model = ReturnType<typeof model>;
export function model(E: Dv, ombor: Ombor | null, ozgardi: (tez: boolean) => void, toldi: () => void = () => undefined) {
  const BP = E.BP; let asl: Record<string, unknown> = {}, tarix: { S: Holat; matn: string }[] = [], buf: { nom: string } | null = null;
  const boshi = (): Holat => BP.apply(BP.apply(BP.sample(), { a: 'fasad', id: 'relyef' }), { a: 'mebH' });   // kompyuterdagi bilan bir xil boshlangʻich bino
  const nomli = (Y: Holat, n: string): Holat => (n && E.VR.loyihasi(Y) !== n ? BP.apply(Y, { a: 'varaq', nom: n }) : Y);
  function ochil(): Holat {
    const { d, nom: n } = ombor?.och() ?? { d: null, nom: '' }, H0 = d?.S as Holat | undefined;
    if (d) { try { if (H0?.M && H0.fas) { const Y = BP.yangila(H0); E.analyze(BP.expand(BP.turlar(Y))); asl = d; return nomli(Y, n); } } catch { /* pastda */ } ombor?.chetga(); }   // buzuq yozuv yonida saqlanadi, namuna ochiladi
    asl = { f: 'K', fasad: 'relyef' }; return nomli(boshi(), n);
  }
  let S = ochil(), aytildi = false;
  const yoz = (tez = false): void => { if (!tez && ombor) { const ha = ombor.saqla({ ...asl, S }, E.VR.loyihasi(S)); if (!ha && !aytildi) toldi(); aytildi = !ha; } ozgardi(tez); };
  const xatoM = (e: unknown): string => nom((e as Error).message || 'Boʻlmadi');

  /* har qavatning oʻz rejasi: ichkariga olingan qavatda xonalar boshqacha */
  const RK = new WeakMap<Holat, Reja[]>(), SK = new WeakMap<Holat, Sonlar>(), DK = new WeakMap<Holat, Record<string, [number, number]>>(), QAV = E.QM;
  /** q-qavat rejasi tahrirlanadigan model: oʻz rejasi bor qismda oʻshaniki */
  const modeli = (q: number, K = S): Holat => QAV.modelQ(K, Math.min(q, BP.nQ(K))), rejasi = (q: number): [number, number | null] => QAV.oraliq(S, q);
  /** har rejaning birinchi qavati: [2] yoki [2, 5, 10] */
  const boshlari = (K = S): number[] => { const n = BP.nQ(K), L: number[] = []; for (let q = 2; q <= n;) { L.push(q); q = (QAV.oraliq(K, q)[1] ?? n) + 1; } return L; };
  const maydon = (P: { x: number; y: number }[]): number => Math.abs(P.reduce((s, p, i) => { const r = P[(i + 1) % P.length]; return s + p.x * r.y - r.x * p.y; }, 0)) / 2e6;
  function reja(q0: number, K = S): Reja {
    const q = Math.min(q0, BP.nQ(K)), Q = q === 1 ? K : BP.qS(K, q), i = q === 1 ? 0 : 1, bor = RK.get(Q) ?? []; if (bor[i]) return bor[i]; RK.set(Q, bor);
    const X = BP.expand(K, { q }), id = `L${q}`, L = E.analyze({ ...X, levels: X.levels.filter(l => l.id === id), el: X.el.filter(e => !e.level || e.level === id) }).levels[id];
    const xona: Xona[] = L.rooms.map(r => ({ n: r.n, nom: nom(r.name), net: r.net, tur: turi(r.name ?? ''), u: -1, kam: 0, x: r.cx, y: r.cy, p: r.netPoly })), topil = new Map(xona.map(r => [r.n, r])), l = BP.guruh(q);
    // xonadonlar kompyuterdagidek sanaladi (MRU.guruhlar): umumiy yoʻlak va zina ularni bir-biriga qoʻshib yubormaydi. Boʻlinmagan xonadon nomidan taniladi: «2 xonali kvartira»
    const G = E.MRU.guruhlar(Q, l).filter(g => g.t === 'kv').map(g => ({ g, x: g.R.map(r => topil.get(r.n)).filter((r): r is Xona => !!r) })).filter(z => z.x.length), yozuvli = new Set(L.rooms.filter(r => /kvartira$/i.test(r.name ?? '')).map(r => r.n)), nomli = (r: Xona): boolean => yozuvli.has(r.n), butun = yozuvli.size > 0;
    const uy = G.filter(z => butun || z.x.some(r => r.tur === 'oshxona')).sort((a, b) => a.x[0].x - b.x[0].x).map(({ g, x }, u) => { const n = x.some(nomli) ? g.n ?? 0 : x.filter(r => r.tur === 'yashash' || r.tur === 'yotoq').length; for (const r of x) r.u = u; kamlari(x, n); return { x, m: x.reduce((s, r) => s + r.net, 0), n }; });
    return bor[i] = { xona, uy, m: maydon(E.QB.halqa(K, q).P) };
  }
  function sonlar(K = S): Sonlar {
    const bor = SK.get(K); if (bor) return bor; const n = BP.nQ(K), b = E.MRU.chet(K), k = BP.kocha(K), R = Array.from({ length: n - 1 }, (_, i) => reja(i + 2, K)), r1 = reja(1, K), chet = (L: number[]): [number, number] => [Math.min(...L), Math.max(...L)], s: Sonlar = { n, b: E.QB.tepaZ(K) / 1000, w: b.L / 1000, d: b.B / 1000, qm: chet(R.length ? R.map(r => r.m) : [r1.m]), um: R.reduce((a, r) => a + r.m, r1.m), uy: R.reduce((a, r) => a + r.uy.length, r1.uy.length), harQ: R.length ? chet(R.map(r => r.uy.length)) : [0, 0], ochiq: k.ochiq, kirish: k.kirish };
    SK.set(K, s); return s;
  }
  const katak = (f: string, q: number, o: number, K = S): { k: string; d: Olchov | null; I: FasInfo; b: Oraliq } | null => { const j = BP.joy(K, f, q, o); if (!j.b) return null; const Q = q > 1 ? BP.qS(K, q) : K; return { k: BP.katak(Q, j.I, q, j.b).k.replace('-', ''), d: BP.olchov(Q, j.I, q, j.b), I: j.I, b: j.b }; };
  const oraliqlar = (f: string, q: number, K = S): number[] => BP.fasInfo(modeli(q, K), f, BP.guruh(q)).bays.map(b => b.oa ?? b.o);
  const yorug = (j: Joy): Yorug | null => { if (j.q === 1) return null; const id = `${j.f}.${j.q}.${j.o}`; try { return BP.yoruglik(S, j.q).find(r => r.keys.includes(id)) ?? null; } catch { return null; } };
  const OCHIQ = new Set(['K', 'H']);

  function tekshiruv(): Tek[] {
    const X = BP.expand(S), T = BP.tekshir(S, X, E.analyze(X)).filter(t => t.tur !== 'yorug'), Y = BP.yoruglik(S), z: Tek[] = [], n = BP.nQ(S);
    if (Y.length) {
      const k = Y.reduce((a, b) => (b.nisbat < a.nisbat ? b : a)), ok = k.nisbat >= .1 - 1e-9; let tuz: Op | undefined;
      if (!ok && k.keys.length) { const [f, qs, os] = k.keys[0].split('.'), q = +qs, o = +os, c = katak(f, q, o); if (c?.d?.eng.w) { const w = Math.min(c.d.eng.w[1], Math.ceil((c.d.w + (k.pol * .1 - k.oyna) * 1e6 / c.d.h) / 50) * 50); if (w > c.d.w) tuz = { a: 'olcham', f, q: boshlari().includes(q) ? rejasi(q) : [q, q], o: [o, o], w }; } }
      z.push({ id: 'yorug', nom: tr('Tabiiy yorugʻlik'), kichik: `${xonaNom(nom(k.nom))}, ${tf('${n}-qavat', { n: k.q })}`, v: `1:${son(1 / k.nisbat, 1)}`, me: tf('kamida ${n}', { n: '1:10' }), band: 'ShNQ 2.08.01-24, 326-band', ok, keys: k.keys, xona: k.n, tuz });
    }
    const B = boshlari(), tor = B.flatMap(q => reja(q).xona.filter(x => x.u >= 0 && x.kam).map(x => ({ x, q }))).sort((a, b) => a.x.net / a.x.kam - b.x.net / b.x.kam)[0];
    if (tor) z.push({ id: 'xona', nom: tr('Xona maydoni'), kichik: xonaNom(tor.x.nom) + (B.length > 1 ? `, ${tf('${n}-qavat', { n: tor.q })}` : ''), v: `${son(tor.x.net, 1)} m²`, me: tf('kamida ${n}', { n: kamMatn(tor.x.kam) }), band: 'ShNQ 2.08.01-24, 35-band', ok: !kamMi(tor.x), keys: [], q: tor.q, xona: tor.x.n });
    const zi = BP.zinaOraliq(S, 'H', 2), f = zi.length ? 'H' : 'K', og = zi.length ? zi : BP.zinaOraliq(S, 'K', 2); if (og.length) { const m = og.reduce((a, o) => { const d = katak(f, 2, o)?.d; return a + (d?.w ? d.w * d.h / 1e6 : 0); }, 0); z.push({ id: 'zina', nom: tr('Zina derazasi'), kichik: tr('har qavatda'), v: `${son(m, 2)} m²`, me: tf('kamida ${n}', { n: '1,2 m²' }), band: 'ShNQ 2.08.01-24, 339-band', ok: m >= 1.2 - 1e-9, keys: og.flatMap(o => Array.from({ length: n - 1 }, (_, i) => `${f}.${i + 2}.${o}`)) }); }
    T.forEach((t, i) => z.push({ id: `x${i}`, nom: nom(t.matn), kichik: '', v: '', me: '', band: '', ok: false, keys: t.keys ?? [] })); if (!T.length) z.push({ id: 'devor', nom: tr('Devor, eshik va deraza'), kichik: tr('bir-biriga tushmagan'), v: '', me: '', band: '', ok: true, keys: [] });
    const k = BP.kocha(S); z.push({ id: 'kocha', nom: tr('Birinchi qavat koʻchaga ochiq'), kichik: tf('100 m ga ${n} ta kirish', { n: son(k.kirish, 1) }), v: `${Math.round(k.ochiq)} %`, me: '', band: '', ok: null, keys: oraliqlar('K', 1).filter(o => /vitrina|kirish/.test(katak('K', 1, o)?.k ?? '')).map(o => `K.1.${o}`) }); return z;
  }
  /** ikki holat orasida oʻzgargan kataklar */
  function farq(A: Holat, B: Holat): Set<string> { const o = new Set<string>(), iz = (K: Holat, f: string, q: number, i: number): string => { const c = katak(f, q, i, K); return c ? `${c.k}|${c.d?.w}|${c.d?.h}|${c.d?.sill}|${Math.round(c.b.x0 / 50)}|${JSON.stringify(BP.qiyofa(K, c.I, q, c.b))}` : ''; }, a = BP.nQ(A), b = BP.nQ(B); for (const f of ['K', 'H']) for (let q = 1; q <= b; q++) for (const i of oraliqlar(f, q, B)) if (q > a || iz(A, f, q, i) !== iz(B, f, q, i)) o.add(`${f}.${q}.${i}`); const c = (K: Holat): string => JSON.stringify((K as { chiq?: unknown }).chiq ?? null); if (c(A) !== c(B)) for (const f of ['K', 'H']) { const e = BP.chiqiq(B, f); if (e) for (let i = e.o0; i <= e.o1; i++) o.add(`${f}.1.${i}`); } return o; }
  function qollab(ops: Op[], K = S): { S: Holat; matn: string } { const M: string[] = []; let T = K; for (const op of ops) { const Y = BP.apply(T, op); M.push(nom(BP.soz(T, op, Y))); T = Y; } return { S: T, matn: M.join('. ') }; }
  const taklif = (ops: Op[]): Taklif => { try { const r = qollab(ops); return { S: r.S, matn: `${r.matn}.`, farq: farq(S, r.S) }; } catch (e) { return { S, matn: '', farq: new Set(), xato: xatoM(e) }; } };

  /* xonani boshqa bitta xonadan ajratgan devor: surilsa ikkalasining maydoni oʻzgaradi */
  function juftlar(q: number): Record<string, [number, number]> { const A = modeli(q); let J = DK.get(A); if (J) return J; J = {}; for (const w of A.M.el) if (w.cat === 'wall' && w.level === 'L2') try { const y = BP.yonXona(A, w.id); if (y.n.length === 1 && y.t.length === 1) J[w.id] = [y.n[0].n, y.t[0].n]; } catch { /* tashqi devor */ } DK.set(A, J); return J; }
  function devori(n: number, q = 2): string | null { const J = juftlar(q), A = modeli(q), ids = Object.keys(J).filter(i => J[i].includes(n)); return ids.find(i => !E.TYPES.wall[A.M.el.find(e => e.id === i)!.type]?.bearing) ?? ids[0] ?? null; }
  const boshqa = (n: number, id: string, q = 2): number | null => { const p = juftlar(q)[id]; return p ? (p[0] === n ? p[1] : p[0]) : null; };
  /** xona maydoni oraligʻi: pastdan 35-band, yuqoridan 326-band; qoʻshni xonaniki ham hisobda */
  function oraliq(n: number, id: string, q = 2): [number, number] | null { const R = reja(q).xona, r = R.find(x => x.n === n), z = R.find(x => x.n === boshqa(n, id, q)); if (!r || !z) return null; const Y = BP.yoruglik(S, q), eng = (x: Xona): number => { const y = Y.find(e => e.n === x.n); return y ? y.oyna * 10 : 1e6; }, j = r.net + z.net; return [Math.max(r.kam, j - eng(z)), Math.min(eng(r), j - z.kam)]; }
  function yorIkki(a: number, b: number | null, q = 2): { nom: string; v: string; ok: boolean } | null { let R: Yorug[]; try { R = BP.yoruglik(S, q); } catch { return null; } const x = R.find(r => r.n === a), y = R.find(r => r.n === b), kam = (r?: Yorug): boolean => !!r && r.nisbat < .1 - 1e-9, s = kam(y) && !kam(x) ? y! : x; return s ? { nom: nom(s.nom), v: `1:${son(1 / s.nisbat, 1)}`, ok: !kam(s) } : null; }

  function tushun(m: string): Taklif | null {
    const t = m.toLowerCase().replace(/[\u2018\u2019'`\u02bc]/g, 'ʻ'), f = /hovli/.test(t) ? 'H' : 'K', O1 = oraliqlar(f, 1), n1 = O1.length; let q: RegExpExecArray | null, op: Op[] = [];
    if (/(oldinga|chiqar|terrassa)/.test(t)) { q = /(\d+(?:[.,]\d+)?)\s*m/.exec(t); op = [{ a: 'chiqiq', f, o: [Math.max(1, n1 - 2), n1], d: Math.round((q ? +q[1].replace(',', '.') : 3) * 1000), ust: /yashil/.test(t) ? 'yashil' : 'terrassa' }]; }
    else if (/kirish/.test(t)) { const o = O1.filter(i => /vitrina|deraza/.test(katak(f, 1, i)?.k ?? '')).pop(); if (o) op = [{ a: 'katak', f, q: [1, 1], o: [o, o], k: 'kirish' }]; }
    else if (/balkon/.test(t)) { const ol = /(olib|oʻchir|kerak emas|yoʻq)/.test(t), faqat = /yotoq/.test(t);
      op = boshlari().flatMap(p => { const yotoq = new Set(faqat ? BP.yoruglik(S, p).filter(r => /yotoq/i.test(r.nom)).flatMap(r => r.keys) : []); return (faqat ? ['K', 'H'] : [f]).flatMap(g => oraliqlar(g, p).filter(i => katak(g, p, i)?.k === (ol ? 'balkon' : 'deraza') && (!faqat || yotoq.has(`${g}.${p}.${i}`))).map((i): Op => ({ a: 'katak', f: g, q: rejasi(p), o: [i, i], k: ol ? 'deraza' : 'balkon' }))); }); }
    else if ((q = /(yotoqxona|mehmonxona|oshxona|bolalar|hammom)[^\d]*(\d+(?:[.,]\d+)?)/.exec(t))) { let xato: Taklif | null = null; for (const p of boshlari()) for (const r of reja(p).xona) { const d = r.nom.toLowerCase().startsWith(q[1]) ? devori(r.n, p) : null; if (!d) continue; const T = taklif([QAV.belgila(S, p, { a: 'xona', id: d, xona: r.n, m2: +q[2].replace(',', '.') })]); if (!T.xato) return T; xato ??= T; } return xato; }
    else if ((q = /(\d+)\s*(?:ta\s*)?qavat(?!ni)/.exec(t))) op = [{ a: 'qavat', n: +q[1] }];
    return op.length ? taklif(op) : null;
  }
  const M_ = (j: Joy) => ({ t: 'katak', f: j.f, q: [j.q, j.q], o: [j.o, j.o] }), urin = (f: () => void): string => { try { f(); return ''; } catch (e) { return xatoM(e); } };
  return {
    E, get S() { return S; }, reja, rejasi, sonlar, katak, oraliqlar, yorug, tekshiruv, farq, taklif, devori, boshqa, oraliq, yorIkki, tushun, OCHIQ,
    /** qaytaradi: xato matni yoki '' */
    amal(ops: Op[], matn?: string): string { return urin(() => { const r = qollab(ops), S0 = S; if (JSON.stringify(r.S) === JSON.stringify(S0)) return; tarix.push({ S: S0, matn: matn ?? r.matn }); if (tarix.length > 100) tarix.shift(); S = r.S; yoz(); }); },
    qoy(T: Holat, matn: string): void { tarix.push({ S, matn }); S = T; yoz(); },
    /** surish: har qadam boshlangʻich holatdan hisoblanadi, tugagach tarixga bitta yozuv */
    jonli(op: (v: number) => Op | null): { qoy(v: number): boolean; tugadi(): void } { const S0 = S; let ox: Op | null = null; return { qoy: v => { const o = op(v); if (!o) { S = S0; ox = null; yoz(true); return true; } try { const T = BP.apply(S0, o); S = T; ox = o; yoz(true); return true; } catch { return false; } }, tugadi: () => { if (ox && JSON.stringify(S) !== JSON.stringify(S0)) tarix.push({ S: S0, matn: nom(BP.soz(S0, ox, S)) }); yoz(); } }; },
    qaytarsa: (): string => tarix.at(-1)?.matn ?? '',
    qaytar(): string { const t = tarix.pop(); if (!t) return ''; S = t.S; yoz(); return t.matn || '…'; },
    nusxa: (j: Joy): string => urin(() => { buf = E.NX.ol(S, M_(j)); }), nusxaBor: () => buf?.nom ?? '',
    qoyish(j: Joy): string { if (!buf) return 'Avval nusxa oling'; let x = ''; const e = urin(() => { x = this.amal(E.NX.qoy(S, buf, M_(j)).L, buf!.nom); }); return e || x; },
    takror(j: Joy): string { let x = ''; const e = urin(() => { const r = E.NX.yon(S, M_(j)); x = this.amal(E.NX.qoy(S, r.x, r.J).L); }); return e || x; },
  };
}
