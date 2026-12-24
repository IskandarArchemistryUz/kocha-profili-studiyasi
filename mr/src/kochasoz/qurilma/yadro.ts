/**
 * Koʻchasoz telefon va planshetda: holat va amallar (23.12.2026, egasi: telefon va planshet uchun alohida ekran).
 * Haqiqiy holat — kompyuterdagi Kesim oynasining oʻzi (boards/b.ts nusxasi, saqlanishi ham oʻsha): bu yerda zonalarga doimiy raqam,
 * qaytarish, ikki tomonni birga oʻzgartirish va meʼyorni bir bosishda tuzatish qoʻshiladi. Hisob va chizma ikkinchi, koʻrinmas nusxada
 * bajariladi — barmoq surilayotgan paytdagi oraliq holatlar saqlanib qolmaydi.
 */
import { tr } from '../../i18n';
import type { DCLogic } from '../dc';
import { TUR, chek, r2, yol, type Bolakcha, type Chizma, type Yozuv, type Zona } from './chizma';

export type KsZona = [string, number, Record<string, unknown>?];
/** tayyor kesim: nomi, —, zonalar, ShNQ toifasi, Dizayn-kod turi, rejadagi elementlar, loyiha profili, nechta koʻchada */
export type Kesim = [string, unknown, KsZona[], string, string, unknown[]?, string?, number?];
export interface Guruh { id: string; n: string; roy: Kesim[] }
export interface Band { st: 'ok' | 'warn' | 'bad'; n: string; src: string; v: string }
export interface Quvur { k: string; x: number; d: number }
export interface KsHolat { els: KsZona[]; rl: number; sk: string; uk: string; bL: number; bR: number; eL?: string; eR?: string; gfx: 0 | 1; U: Quvur[]; showU: boolean; PL: { z: number }[]; tplName: string; tgS?: string; pjSel?: string; PJ?: { id: string; n: string; streets: string[]; els: KsZona[]; sk: string; uk: string; pend: boolean }[]; MY?: Kesim[]; TPL?: Kesim[]; view: number; uSkip?: string[] }
export interface KsHost {
  root: HTMLElement; inst: DCLogic; Motor: new (p: Record<string, unknown>) => DCLogic; guruhlar(): Guruh[];
  chiqish(): void; toliqKor(): void; loyiha(): string | null; loyihaNomi(): Promise<string>;
}
export type Hodisa = 'eni' | 'tuz' | 'kesim' | 'korinish';
interface Natija extends Chizma { _UC: [string, string, string, ...unknown[]][]; checks: Band[]; z: { items: { n: string; c: string }[] }; pjOn: boolean; auto(): void; pjApply(): void; _SKP: Record<string, [string, number, number, number, number, number, string]>; _DKP: Record<string, [number, number, number, number, number, string, string]>; }
const TARIX = ['els', 'rl', 'sk', 'uk', 'PL', 'U', 'uSkip', 'tplName', 'tgS', 'pjSel'] as const;

export function yadro(H: KsHost) {
  const inst = H.inst as DCLogic<KsHolat>, motor = new H.Motor({}) as DCLogic<KsHolat>, T: string[] = [], tin = new Set<(n: Hodisa, oxirgi: boolean) => void>();
  let raqam = 1, els: Zona[] = [], juft = true, avtoU = false, ozi = false;
  const S = (): KsHolat => inst.state;
  const zona = (t: string, w: number, o: Record<string, unknown> = {}): Zona => ({ id: raqam++, t, w, o: { ...o } });
  const xom = (E: Zona[] = els): KsZona[] => E.map(e => [e.t, r2(e.w), { ...e.o }]);
  const ol = (): void => { els = S().els.map(e => zona(e[0], e[1], e[2])); };
  const jam = (E: Zona[] = els): number => r2(E.reduce((a, e) => a + e.w, 0));
  const xabar = (n: Hodisa, oxirgi = true): void => tin.forEach(f => f(n, oxirgi));

  /* ---------- hisob ---------- */
  function motorga(E: Zona[], o: Partial<KsHolat> & { sel?: number } = {}): Natija {
    const s = S(); motor.state = { ...motor.state, ...s, sel: 0, selU: -1, zm: undefined, vw: 1100, view: 0, noCap: false, els: xom(E.filter(e => e.w > 0.04)), PL: E === els ? s.PL : [], ...o } as unknown as KsHolat;
    const v = motor.renderVals() as unknown as Natija & { kx0: string; kpx: string; kg: string | number }; return { ...v, kx0: +v.kx0, kpx: +v.kpx, kg: +v.kg };
  }
  const hisob = (o?: Partial<KsHolat>, E: Zona[] = els): Chizma => { const v = motorga(E, { U: S().showU ? S().U : [], ...o }); return { draw: v.draw as Bolakcha[], txt: v.txt as Yozuv[], kx0: v.kx0, kpx: v.kpx, kg: v.kg }; };
  const { _SKP: jadval, _DKP: turlar, _UC: uc } = motorga(ol2());
  function ol2(): Zona[] { if (!els.length) ol(); return els; }
  /** «Qizil chiziqlarga sigʻish» roʻyxatda takrorlanmaydi: u koʻcha eni qatorida turadi */
  const bandlar = (E: Zona[] = els): Band[] => motorga(E).checks.filter(c => c.n !== 'Qizil chiziqlarga sigʻish');
  /** zona uchun meʼyor oraligʻi (m): ShNQ toifasi va Dizayn-kod turidan; cheklov yoʻq boʻlsa null */
  function meyor(t: string): [number, number] | null {
    const a = jadval[S().sk], b = turlar[S().uk], m = TUR[t].m[1], q = t === 'piy' ? Math.max(a[3], b[0]) : t === 'mebel' ? b[2] : t === 'yash' ? b[3] : t === 'front' ? b[4] : t === 'velo' ? 1.5 : t === 'bus' ? 3.5 : 0;
    return t === 'qat' ? (a[1] ? [a[1], a[2]] : null) : q ? [q, t === 'bus' ? 4 : m] : null;
  }
  const mosmi = (e: Zona): boolean => { const m = meyor(e.t); return !m || (e.w >= m[0] - 0.001 && e.w <= m[1] + 0.001); };
  const bandTuri = (n: string): string => (/bufer ≥ 0,5|↔ velo|velo ↔/i.test(n) ? 'velo' : /B1/.test(n) ? 'mebel' : /B2|Daraxt/.test(n) ? 'yash' : /B3|Terrasa/.test(n) ? 'front' : /Velo/.test(n) ? 'velo' : /Turargoh|turargoh|Manevr/.test(n) ? 'park' : /Harakat/.test(n) ? 'qat' : /ajratuvchi/i.test(n) ? 'med' : /Piyoda/.test(n) ? 'piy' : /transporti/.test(n) ? 'bus' : /Qirgʻoq/.test(n) ? 'kanal' : '');

  /* ---------- yozish ---------- */
  function yoz(n: Hodisa, p: Partial<KsHolat> = {}): void {
    ozi = true; inst.setState({ els: xom(), ...p }); ozi = false;
    if (avtoU && S().U.length && !('U' in p)) avto(); xabar(n);
  }
  function saqla(): void { const s = S() as unknown as Record<string, unknown>; T.push(JSON.stringify({ ...Object.fromEntries(TARIX.map(k => [k, s[k]])), els: xom(), avtoU })); if (T.length > 40) T.shift(); }
  function qayt(): boolean { const j = T.pop(); if (!j) return false; const { avtoU: a, ...p } = JSON.parse(j) as KsHolat & { avtoU: boolean }; avtoU = a; ozi = true; inst.setState({ tgS: undefined, uSkip: [], ...p }); ozi = false; ol(); xabar('kesim'); return true; }
  /** rejadagi elementlar (terrasa, bekat…) zonasi bilan koʻchadi, zonasi olib tashlansa — ular ham */
  function tuz(fn: () => void): void { const eski = els.slice(); fn(); yoz('tuz', { PL: S().PL.map(p => ({ ...p, z: els.indexOf(eski[p.z]) })).filter(p => p.z >= 0) }); }
  const juftI = (i: number): number => { const j = els.length - 1 - i; return juft && j !== i && els[j]?.t === els[i]?.t ? j : -1; };
  function eni(i: number, w: number, oxirgi: boolean): void { const j = juftI(i); els[i].w = w; if (j >= 0) els[j].w = w; if (oxirgi) yoz('eni'); else xabar('eni', false); }
  /** ikki zona chegarasini surish (i — oʻngdagi zona): W0 — boshlangʻich enlar, q — metr. Ikki tomon birga boʻlsa, roʻparadagi chegara ham koʻzguda suriladi */
  function chegaraSur(i: number, W0: number[], q: number, oxirgi: boolean): void {
    const n = els.length, D = new Map<number, number>(), qosh_ = (j: number, d: number): void => { if (els[j]) D.set(j, (D.get(j) ?? 0) + d); }, bir = (a: number, b: number): boolean => els[a]?.t === els[b]?.t;
    qosh_(i - 1, 1); qosh_(i, -1); if (juft && i * 2 !== n && bir(i - 1, n - i) && bir(i, n - 1 - i)) { qosh_(n - i, 1); qosh_(n - 1 - i, -1); }
    let a = -1e9, b = 1e9; for (const [j, d] of D) { if (!d) continue; const m = TUR[els[j].t].m, x = (Math.min(W0[j], m[0]) - W0[j]) / d, y = (Math.max(W0[j], i === 0 || i === n ? m[1] : 1e6) - W0[j]) / d; a = Math.max(a, Math.min(x, y)); b = Math.min(b, Math.max(x, y)); }
    const k = chek(q, a, b); for (const [j, d] of D) els[j].w = r2(W0[j] + d * k); if (oxirgi) yoz('eni'); else xabar('eni', false);
  }
  /** kompyuterdagi kabi: turning birinchi ikki elementi yoqilgan */
  const yangi = (t: string): Zona => { const o: Record<string, unknown> = {}; (SUKUT[t] ?? []).forEach(k => { o[k] = true; }); return zona(t, TUR[t].w, o); };
  function qosh(t: string, i: number, juftsiz = false): Zona {
    saqla(); const e = yangi(t), n = els.length, j = juft && !juftsiz && t !== 'med' && t !== 'kanal' && i !== n / 2 ? n - i : -1;
    tuz(() => { if (j < 0) els.splice(i, 0, e); else if (j >= i) { els.splice(j, 0, yangi(t)); els.splice(i, 0, e); } else { els.splice(i, 0, e); els.splice(j, 0, yangi(t)); } }); return e;
  }
  function ochir(i: number): void { const j = juftI(i), k = new Set([i, j]); if (els.length - (j >= 0 ? 2 : 1) < 1) return; saqla(); tuz(() => { els = els.filter((_, q) => !k.has(q)); }); }
  function kochir(i: number, j: number): void { if (i === j || !els[i]) return; saqla(); tuz(() => { els.splice(j, 0, els.splice(i, 1)[0]); }); }
  function bol(i: number, w: number): void { const e = els[i]; if (!e || e.w < 0.6) return; saqla(); const q = r2(chek(w, 0.3, e.w - 0.3)); tuz(() => { els.splice(i + 1, 0, zona(e.t, r2(e.w - q), e.o)); e.w = q; }); }
  /** zonadagi elementlar: nomi va yoqilganmi (kompyuterdagi roʻyxatning oʻzi) */
  function narsalar(i: number): { k: string; n: string; on: boolean }[] { const v = motorga(els, { sel: i }); return v.z.items.map((q, j) => ({ k: NARSA[els[i].t][j], n: q.n, on: !!q.c })).filter(q => !/\(grafika\)/.test(q.n)); }
  function belgi(i: number, k: string, on: boolean): void { saqla(); const j = juftI(i); els[i].o = { ...els[i].o, [k]: on }; if (j >= 0) els[j].o = { ...els[j].o, [k]: on }; yoz('tuz'); }

  /* ---------- koʻcha eni ---------- */
  /** qizil chiziqqa keltirish: ortiqcha yoki boʻsh metr meʼyordan zaxirasi eng katta zonalarga 5 sm dan boʻlinadi */
  function sigdir(): void {
    saqla(); let f = r2(jam() - S().rl), n = 0; const past = (e: Zona): number => meyor(e.t)?.[0] ?? TUR[e.t].m[0], bor = els.filter(e => (f < 0 ? e.t === 'yash' || e.t === 'piy' || e.t === 'front' : e.w > past(e) + 0.05)), Q = bor.length ? bor : els;
    while (Math.abs(f) > 0.004 && n++ < 4000) { Q.sort((a, b) => (f > 0 ? b.w - past(b) - (a.w - past(a)) : a.w - b.w)); const q = Math.min(0.05, Math.abs(f)); if (f > 0 && Q[0].w - q < 0.3) break; Q[0].w = r2(Q[0].w - Math.sign(f) * q); f = r2(f - Math.sign(f) * q); }
    yoz('tuz');
  }
  function chegara(): void { saqla(); yoz('tuz', { rl: jam() }); }
  const sozla = (p: Partial<KsHolat>, n: Hodisa = 'korinish'): void => { yoz(n, p); };
  function toifa(p: { sk?: string; uk?: string }): void { saqla(); yoz('tuz', p); }

  /* ---------- meʼyorni bir bosishda tuzatish: nusxada sinaladi, band chindan yopilsagina taklif qilinadi ---------- */
  const nusxa = (): Zona[] => els.map(e => ({ ...e, o: { ...e.o } }));
  function davola(c: Band, E: Zona[]): boolean {
    const t = bandTuri(c.n), m = /≥\s*([\d]+(?:[.,]\d+)?)/.exec(c.n), q = m ? +m[1].replace(',', '.') : 0; if (!t || t === 'kanal') return false;
    const y = (): [number, number] => { let a = -1, b = -1; E.forEach((e, i) => { if (yol(e.t)) { if (a < 0) a = i; b = i; } }); return [a, b]; };
    if (t === 'velo' && /0,5/.test(c.n)) { for (let i = E.length - 1; i >= 0; i--) if (E[i].t === 'velo') { if (E[i + 1] && yol(E[i + 1].t)) E.splice(i + 1, 0, zona('mebel', 0.5)); if (E[i - 1] && yol(E[i - 1].t)) E.splice(i, 0, zona('mebel', 0.5)); } return true; }
    if (t === 'qat') { const l = meyor('qat'); if (!l) return false; E.forEach(e => { if (e.t === 'qat') e.w = chek(e.w, l[0], l[1]); }); return true; }
    if (!q || /Daraxt|Manevr/.test(c.n)) return false;
    if (t === 'velo' || t === 'med' || t === 'park' || t === 'bus' || /Terrasa/.test(c.n)) { E.forEach(e => { if (e.t === t) e.w = Math.max(e.w, q); }); return true; }
    const [a, b] = y(); if (a < 0) return false;
    for (const chap of [false, true]) {   // oʻng tomon birinchi: chapga qoʻshilsa raqamlar siljiydi
      const I = E.map((e, i) => ({ e, i })).filter(z => (chap ? z.i < a : z.i > b)), bor = I.filter(z => z.e.t === t || (t === 'yash' && z.e.t === 'velo')), kam = r2(q - bor.reduce((s, z) => s + z.e.w, 0)), oz = bor.filter(z => z.e.t === t).sort((x, z) => z.e.w - x.e.w)[0];
      if (kam <= 0.001) continue; if (oz) { oz.e.w = r2(oz.e.w + kam); continue; }
      const e = zona(t, kam, t === 'yash' ? { daraxt: true } : t === 'mebel' ? { fonar: true } : {}), yolda = chap ? a : b + 1, chet = chap ? 0 : E.length, mb = chap ? E[a - 1]?.t === 'mebel' : E[b + 1]?.t === 'mebel', fr = chap ? E[0]?.t === 'front' : E[E.length - 1]?.t === 'front';
      E.splice(t === 'mebel' ? yolda : t === 'front' ? chet : t === 'yash' ? yolda + (mb ? (chap ? -1 : 1) : 0) : chet + (fr ? (chap ? 1 : -1) : 0), 0, e);
    }
    return true;
  }
  function tuzatma(c: Band): (() => void) | null {
    if (c.st !== 'bad') return null; const E = nusxa(); if (!davola(c, E)) return null;
    if (bandlar(E).some(x => x.st === 'bad' && bandTuri(x.n) === bandTuri(c.n) && x.n === c.n)) return null;
    return () => { saqla(); tuz(() => { const id = new Map(els.map(e => [e.id, e])); els = E.map(e => { const q = id.get(e.id); if (!q) return e; q.w = e.w; return q; }); }); };
  }

  /* ---------- yer osti tarmoqlari ---------- */
  function avto(): void { motorga(els, { U: [], uSkip: [] }).auto(); ozi = true; inst.setState({ U: motor.state.U, uSkip: motor.state.uSkip, showU: true }); ozi = false; }
  /** qoʻlda qoʻyilgan tarmoqlar oʻchmaydi, faqat yashiriladi */
  function tarmoq(on: boolean): void { if (on && !S().U.length) { avtoU = true; avto(); } else { ozi = true; inst.setState({ showU: on }); ozi = false; } xabar('korinish'); }

  /* ---------- tayyor kesimlar va loyiha koʻchalari ---------- */
  function guruhlar(): Guruh[] {
    const s = S(), PJ = s.PJ ?? [];
    return [...(PJ.length ? [{ id: 'pj', n: 'Loyiha koʻchalari', roy: PJ.map(p => [p.n, null, p.els, p.sk, p.uk, [], p.id, p.streets.length] as Kesim) }] : []), ...(s.MY?.length ? [{ id: 'my', n: 'Mening kesimlarim', roy: s.MY }] : []), { id: 'ks', n: 'Namunalar', roy: s.TPL ?? [] }, ...H.guruhlar()];
  }
  const tanlangan = (g: string, k: Kesim): boolean => (g === 'pj' ? S().pjSel === k[6] && (!S().tgS || S().tgS === 'pj') : S().tgS === g && S().tplName === k[0]);
  function kesimOl(g: string, k: Kesim): void {
    saqla(); avtoU = false; const w = r2(k[2].reduce((a, e) => a + e[1], 0)); ozi = true;
    inst.setState({ els: k[2].map(e => [e[0], e[1], { ...e[2] }] as KsZona), rl: w, tplName: k[0], tgS: g, sk: k[3], uk: k[4], U: [], uSkip: [], PL: (k[5] ?? []).map(p => ({ ...(p as { z: number }) })), ...(g === 'pj' ? { pjSel: k[6] } : {}) }); ozi = false; ol(); xabar('kesim');
  }
  const loyihaK = () => (S().PJ ?? []).find(p => p.id === S().pjSel) ?? null;
  const sof = (E: KsZona[]): string => JSON.stringify(E.map(e => [e[0], r2(e[1]), e[2] ?? {}]));
  /** loyiha koʻchasi oʻzgargan: «Qoʻllash» koʻrinadi */
  const qollasaBoladi = (): boolean => { const p = loyihaK(); return !!p && (sof(p.els) !== sof(xom()) || p.sk !== S().sk || p.uk !== S().uk); };
  function qolla(): void { yoz('korinish'); (inst.renderVals() as unknown as Natija).pjApply(); T.length = 0; }

  // tashqaridan kelgan oʻzgarish: loyiha koʻchalari yuklandi, «Qoʻllash» yozildi
  let kechik = 0; inst.__r = () => { if (ozi) return; clearTimeout(kechik); kechik = window.setTimeout(() => { if (sof(S().els) !== sof(xom())) { ol(); T.length = 0; xabar('kesim'); } else xabar('korinish'); }, 0); };
  return {
    S, els: () => els, jam, hisob, bandlar, meyor, mosmi, bandTuri, tuzatma, saqla, qayt, tarix: () => T.length, eni, chegaraSur, qosh, ochir, kochir, bol, narsalar, belgi, juft: () => juft, juftQoy: (b: boolean) => { juft = b; }, sigdir, chegara, sozla, toifa, tarmoq, guruhlar, kesimOl, tanlangan, qollasaBoladi, qolla, loyihaK,
    toifalar: () => Object.entries(jadval).map(([k, v]) => ({ k, n: v[0], t: v[6] })), kochaTurlari: () => Object.entries(turlar).map(([k, v]) => ({ k, n: k === 'M1' ? 'M1–M2' : k, t: v[6] })),
    zonaniTopish: (n: string) => els.find(e => e.t === bandTuri(n)) ?? null, zona, tingla: (f: (n: Hodisa, oxirgi: boolean) => void) => { tin.add(f); return () => { tin.delete(f); }; }, dispose: () => { clearTimeout(kechik); tin.clear(); inst.__r = undefined; },
    /** yer osti tarmoqlari: nomi, rangi va chuqurligi */ quvurlar: () => { const s = S(); return s.showU ? s.U.map(u => { const c = uc.find(q => q[0] === u.k); return { n: c?.[1] ?? u.k, c: c?.[2] ?? '#888888', d: u.d }; }) : []; },
    nomi: () => tr(S().tplName || 'Koʻcha'),
  };
}
export type Yadro = ReturnType<typeof yadro>;
/** boards/b.ts `IT` jadvali tartibida: element kalitlari */
export const NARSA: Record<string, string[]> = { front: ['kafe', 'gul', 'orin', 'velot'], piy: ['odam'], mebel: ['fonar', 'belgi'], yash: ['daraxt', 'buta', 'orin', 'velot'], velo: ['velochi'], park: ['mashina', 'dchontak', 'bekat', 'parklet'], qat: ['mashina', 'zebra'], bus: ['avtobus', 'bekat'], tram: ['tramvay', 'tayanch'], med: ['daraxt', 'fonar', 'orolcha'], ariq: ['yopiq', 'koprik'], kanal: ['panjara', 'bufer', 'koprik'] };
const SUKUT: Record<string, string[]> = Object.fromEntries(Object.entries(NARSA).map(([k, v]) => [k, v.slice(0, 2)]));
