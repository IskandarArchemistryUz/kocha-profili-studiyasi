/**
 * Binokor planshetda (23.12.2026): epyur. Reja, fasad va hajm bitta binodan, reja bilan fasad bitta oʻqda turadi: qaysi birida oʻzgarmasin, uchalasi birga yangilanadi.
 * Tomdan tortilsa qavat, birinchi qavatdan tortilsa chiqqan qism, devordan tortilsa xona oʻzgaradi. Qalam fasadga deraza chizadi. Varaqlar dvijokning oʻz A1 chizmalari.
 */
import '../../ui/telefon/telefon.css';
import './qurilma.css';
import { tr, tf } from '../../i18n';
import { h, svgIcon, toast } from '../../ui/dom';
import { isDark, toggleTheme } from '../../ui/theme';
import { kutYoz, sokin } from '../../ui/kolba';
import { parda } from '../../ui/parda';
import { chizgich, ib, imo } from '../../ui/telefon/qism';
import { tebran, type Nq } from '../../ui/telefon/barmoq';
import { oyna } from '../../ui/telefon/oyna';
import { toliqTanla } from '../../ui/telefon/qurilma';
import { vinoska } from '../../bogshunos/qurilma/umumiy';
import { izohForma, izohNishon, izohOqim } from '../../bogshunos/qurilma/izoh';
import { kartaRasmi, ombori, yukla, type Dvijok } from './dvijok';
import { model, oraliqM, son, type Chet, type Holat, type Joy, type Model, type Op, type Taklif, type Tegish, type Tek, type VaraqT } from './model';
import { sahna, type Sahna } from './sahna';
import { binIzoh, IZOH_SOZ, mrLoyiha, projectHref } from './izoh';
import { buyruqP, IK, juft, katakP, lift, qatorT, qoplamaP, sarl, seg, taklifP, tekJoy, tekP, tekQator, tugma, xonaOp, xonaP, xonaTan, type XonaH } from './qism';
import { rasmUlash, svgRasm } from './telefon';

type Kor = 'epyur' | 'hajm' | 'fasad' | 'reja' | 'varaq';
type Ish = 'bino' | 'qop' | 'tek' | 'buy';
interface Quti { x: number; y: number; w: number; h: number }
const UST = 52, YON = 312, REL = 60, TIKYON = 330, TIKREL = 56, ORA = 62;
const KR: ([Kor | Ish, string, string] | null)[] = [['epyur', 'Epyur', IK.epyur], ['hajm', 'Hajm', IK.bino], ['fasad', 'Fasad', IK.fasad], ['reja', 'Reja', IK.xona], null, ['qop', 'Fasad qoplamasi', IK.qop], ['tek', 'Tekshiruv', IK.tek], ['buy', 'Buyruq', IK.buyruq], ['varaq', 'Varaq', IK.varaq]];

export async function binPlanshet(root: HTMLElement): Promise<{ dispose(): void }> {
  const chapq = ((): boolean => { try { return localStorage.getItem('lab-chapqol') === '1'; } catch { return false; } })(), el = h('div', { class: `tel bkpl kutda${chapq ? ' chapqol' : ''}` }), kut = h('div', { class: 'bkkut' }, kutYoz(tr('Yuklanmoqda…'))), O = oyna(el); root.classList.add('bin-qur'); root.append(el);
  let m: Model | null = null, H: Sahna | null = null, F: Sahna | null = null, kur: Kor = 'epyur', ish: Ish = 'bino', tomon: 'K' | 'H' = 'K', tan: Joy | null = null, q = 2, T: { S: Holat } | null = null, qalamda = false, izohli = true, ochildi = false, tirik = true, xp: { yoz(): void } | null = null, cq: { qoy(v: number): void } | null = null, ts = 0; const X: XonaH = { q: 2, uy: 0, xona: null, dev: null };
  const W = (): number => el.clientWidth, B = (): number => el.clientHeight, tik = (): boolean => B() > W(), S = (): Holat => T?.S ?? m!.S;

  /* ---------- tepa qator, ustun, panel ---------- */
  const nm = h('b', { 'data-notr': '' }), nk = h('small'), kp = h('div', { class: 'bkkp' }), chiqish = (): void => { const p = mrLoyiha(); location.href = p ? projectHref(p) : './binokor.html'; };
  const qb = ib(IK.orqaga, tr('Qaytarish'), () => { const t = m?.qaytar(); if (t) { tebran(8); toast(tf('Qaytarildi: ${n}', { n: t })); } }, { id: 'binQaytar', disabled: '' }), qa = ib(IK.qalam, tr('Barmoq bilan chizish'), () => { qalamda = !qalamda; qa.setAttribute('aria-pressed', String(qalamda)); el.classList.toggle('qalamda', qalamda); if (qalamda) { if (kur !== 'epyur' && kur !== 'fasad') bol('epyur'); toast(tr('Fasadga toʻrtburchak chizing: deraza boʻladi')); } }, { id: 'binQalam', 'aria-pressed': 'false' });
  const iz = ib(IK.savol, tr('Izohlar'), () => { izohli = !izohli; iz.setAttribute('aria-pressed', String(izohli)); kadr(); }, { id: 'binIzohK', 'aria-pressed': 'true' });
  const tn = h('div', { class: 'yon-t' }), yon = h('aside', { class: 'yon', 'aria-label': tr('Bino') }, tn), tson = h('span', { class: 'tel-son', hidden: true }), rl = h('nav', { class: 'bkrl', 'aria-label': 'Binokor' }, ...KR.map(x => (x ? h('button', { type: 'button', 'data-b': x[0], 'aria-pressed': 'false', onclick: () => bol(x[0]) }, h('span', { class: 'ik' }, svgIcon(x[2]), x[0] === 'tek' ? tson : null), tr(x[1])) : h('i'))));
  const hq = h('div', { class: 'bkq hajm' }), fq = h('div', { class: 'bkq fasad' }), rq = h('div', { class: 'bkq reja' }), vq = h('div', { class: 'bkvr', hidden: true }), oq = h('div', { class: 'bkoq', 'aria-hidden': 'true' }), nish = h('div', { class: 'tel-nishonlar' }), iz_ = svgIcon('<path/>'); iz_.setAttribute('class', 'bkiz'); iz_.removeAttribute('viewBox');
  el.append(hq, rq, fq, oq, vq, nish, iz_, h('header', { class: 'tel-ust' }, ib(IK.chap, tr('Orqaga'), chiqish, { id: 'binOrqa' }), h('div', { class: 'tel-nom', id: 'binNom' }, nm, nk), kp, h('div', { class: 'chong' }, qb, qa, mrLoyiha() ? iz : null, ib(IK.nuqta, tr('Yana'), () => menyu(), { id: 'binMenyu' }))), rl, yon, kut);
  const vin = vinoska(el);

  /* ---------- joylashuv: epyurda reja fasadning ustida, hajm yonida; boshqa koʻrinishda bitta chizma butun joyni oladi ---------- */
  const soha = (): Quti => (tik() ? { x: 0, y: UST, w: W(), h: B() - UST - TIKYON - TIKREL } : { x: chapq ? YON : REL, y: UST, w: W() - YON - REL, h: B() - UST }), qutila = (e: HTMLElement, k: Quti | null): void => { e.hidden = !k; if (k) { e.style.left = `${k.x}px`; e.style.top = `${k.y}px`; e.style.width = `${k.w}px`; e.style.height = `${k.h}px`; } };
  let fk: Quti = { x: 0, y: 0, w: 1, h: 1 }, hk: Quti = fk, rk: Quti = fk;
  function joylash(): void {
    if (!m) return; const s = soha(); el.classList.toggle('tik', tik()); el.dataset.kor = kur; vq.hidden = kur !== 'varaq';
    if (kur === 'varaq') { qutila(hq, null); qutila(fq, null); qutila(rq, null); vq.style.cssText = `left:${s.x}px;top:${s.y}px;width:${s.w}px;height:${s.h}px`; return; }
    if (kur !== 'epyur') { hk = s; qutila(hq, s); qutila(fq, null); qutila(rq, null); return; }
    const b = m.E.BP.bino(S()), w = Math.round(s.w * .57), eni = b.xr - b.xl, chuq = b.yh - b.yl + 2600, baland = m.E.QB.tepaZ(S()) + 1200, k = Math.min((w - 128) / eni, (s.h - ORA - 44) / (baland + chuq)), hf = Math.round(k * baland + 52);
    fk = { x: s.x, y: s.y + s.h - hf, w, h: hf }; rk = { x: s.x, y: s.y, w, h: s.h - hf }; hk = { x: s.x + w, y: s.y, w: s.w - w, h: s.h }; qutila(hq, hk); qutila(fq, fk); qutila(rq, rk);
  }
  const hChet = (): Chet => (kur === 'epyur' ? { tepa: 16, past: 20, chap: 10, ong: 18 } : kur === 'reja' ? { tepa: 16, past: 16, chap: 16, ong: 62 } : { tepa: 22, past: 26, chap: 26, ong: 62 }), fChet = (): Chet => ({ tepa: 6, past: 8, chap: 12, ong: 36 });

  /* ---------- reja (epyurdagi): masshtabi va oʻqi fasaddan olinadi ---------- */
  let rjK = '', R = { s: 1, ox: 0, oy: 0 };
  const uchlari = (): [number, number] | null => { if (!F) return null; const b = m!.E.BP.bino(S()), y = tomon === 'K' ? b.yl : b.yh, l = F.U.ekranda([b.xl, 0, -y]).x, r = F.U.ekranda([b.xr, 0, -y]).x; return Number.isFinite(l + r) && l !== r ? [l, r] : null; };
  function rejaChiz(): void {
    if (kur !== 'epyur' || !m || !F) return; const X2 = uchlari(); if (!X2) return; const b = m.E.BP.bino(S()), teskari = X2[0] > X2[1], s = Math.abs(X2[1] - X2[0]) / (b.xr - b.xl), chap = Math.min(...X2), past = rk.h - ORA; if (s < .002) return;
    /* hovli tomondan qaralganda reja 180° buriladi: chapdagi xona chapdagi derazaning ustida qoladi */
    R = { s, ox: chap - b.xl * s, oy: past - b.yh * s }; const kal = [s.toFixed(5), R.ox.toFixed(1), R.oy.toFixed(1), teskari, q, X.xona].join(); const g = m.E.CH.reja(S(), Math.min(q, m.E.BP.nQ(S())), R, { sel: null, xona: null, jihozsiz: [] }).svg; if (kal + g === rjK) return; rjK = kal + g;
    const cx = R.ox + (b.xl + b.xr) / 2 * s, cy = R.oy + (b.yl + b.yh) / 2 * s; rq.innerHTML = `<svg width="${rk.w}" height="${rk.h}" viewBox="0 0 ${rk.w} ${rk.h}"><g class="${teskari ? 'tesk' : ''}" style="transform-origin:${cx.toFixed(1)}px ${cy.toFixed(1)}px">${g}</g></svg>`; oqlar(cy + (b.yh - b.yl) / 2 * s);
  }
  /** deraza oraliqlarining oʻqlari rejadan fasadga tushadi, orada eni yoziladi */
  function oqlar(yR: number): void {
    const X2 = uchlari(); if (!X2) return; const b = m!.E.BP.bino(S()), en = b.xr - b.xl, I = m!.E.BP.fasInfo(S(), tomon, 'L2'), chap = Math.min(...X2), k = Math.abs(X2[1] - X2[0]) / en, t: number[] = [0]; for (const z of I.bays) if (z.x1 - t[t.length - 1] > 300) t.push(z.x1); t[t.length - 1] = en;
    const P = t.map(v => chap + v * k), y0 = yR + 6, y1 = fk.y - rk.y + F!.sathY(m!.E.BP.nQ(S()) + 1) - 6, yo = rk.h - 26; let g = P.map(x => `<path d="M${x.toFixed(1)} ${y0.toFixed(1)}V${y1.toFixed(1)}"/>`).join('') + `<path class="q" d="M${P[0].toFixed(1)} ${yo}H${P[P.length - 1].toFixed(1)}"/>` + P.map(x => `<path class="q" d="M${(x - 3.5).toFixed(1)} ${yo + 3.5}l7 -7"/>`).join('');
    for (let i = 1; i < P.length; i++) if (P[i] - P[i - 1] > 26) { const x = (P[i] + P[i - 1]) / 2; g += `<rect x="${(x - 14).toFixed(1)}" y="${yo - 9}" width="28" height="18"/><text x="${x.toFixed(1)}" y="${yo + 4.5}">${son((t[i] - t[i - 1]) / 1000, 1)}</text>`; }
    oq.innerHTML = `<svg width="${rk.w}" height="${Math.max(10, y1 + 10).toFixed(0)}">${g}</svg>`; oq.style.left = `${rk.x}px`; oq.style.top = `${rk.y}px`;
  }
  imo(rq, { teg: e => { if (T || !m) return; const r = rq.getBoundingClientRect(), b = m.E.BP.bino(S()); let x = (e.clientX - r.left - R.ox) / R.s, y = (e.clientY - r.top - R.oy) / R.s; if (tomon === 'H') { x = b.xl + b.xr - x; y = b.yl + b.yh - y; } const z = m.reja(q).xona.find(k => ichida(k.p, x, y)); if (!z || q > 1 && z.u < 0) return; X.xona = z.n; if (z.u >= 0) X.uy = z.u; tebran(5); bol('reja'); } });
  const ichida = (P: { x: number; y: number }[], x: number, y: number): boolean => { let i = false; for (let a = 0, b = P.length - 1; a < P.length; b = a++) if (P[a].y > y !== P[b].y > y && x < (P[b].x - P[a].x) * (y - P[a].y) / (P[b].y - P[a].y) + P[a].x) i = !i; return i; };

  /* ---------- chizma ustidagi narsalar: lift, dastaklar, izohlar ---------- */
  const lf = lift(v => { if (kur === 'hajm') { H!.cam.q = v; H!.burchak(v ? Math.max(46, H!.cam.a) : 34, 520); if (v) q = v; return; } if (!v) { lf.qoy(q); return; } q = v; if (kur === 'reja') { H!.qavat(v); xonaKor(); } else { rjK = ''; rejaChiz(); panel(); } }); lf.el.id = 'binLift'; el.append(lf.el);
  const dk = (id: string, nom: string, ik: string): HTMLElement => { const e = h('div', { class: 'bkdk', id, role: 'img', 'aria-label': nom, hidden: true }, svgIcon(ik)); el.append(e); return e; }, YQ = '<path d="M12 4v16M8.5 7.5 12 4l3.5 3.5M8.5 16.5 12 20l3.5-3.5"/>', tomD = dk('binTomD', tr('Qavatlar soni'), YQ), tomF = dk('binTomF', tr('Qavatlar soni'), YQ), chiqD = dk('binChiqD', tr('Birinchi qavat'), YQ), yozuv = h('div', { class: 'bkyz', hidden: true }); el.append(yozuv);
  const dst = h('i', { class: 'bkdst', hidden: true }, svgIcon('<path d="M7 9.5h10M7 14.5h10M9 6l3-3 3 3M9 18l3 3 3-3"/>')); el.append(dst);
  const qoyJ = (e: HTMLElement, p: [number, number] | null, k: Quti, bur = 0): void => { const b = !!p && p[0] > 0 && p[1] > 0 && p[0] < k.w && p[1] < k.h; e.hidden = !b; if (b) e.style.transform = `translate(${(k.x + p![0]).toFixed(1)}px,${(k.y + p![1]).toFixed(1)}px) rotate(${bur.toFixed(1)}deg)`; };
  const tomJ = (Z: Sahna): [number, number] => { const b = m!.E.BP.bino(S()), y = tomon === 'K' ? b.yl : b.yh, p = Z.U.ekranda([(b.xl + b.xr) / 2, m!.E.QB.tepaZ(S()), -y]); return [p.x, p.y]; };
  /** chiqqan qism yuzasi: joyi va 1 m oldinga ekranda qancha surilishi */
  function chiqJ(): { p: [number, number]; u: [number, number] } | null {
    const E = m!.E, I = E.BP.fasInfo(S(), tomon, 'L1'), c = E.BP.chiqiq(S(), tomon), n = I.bays.length, a = c ? c.T0 : I.bays[Math.max(0, n - 3)].x0, b = c ? c.T1 : I.bays[n - 1].x1, d = c?.d ?? 0, N = (v: number): { x: number; y: number; old: boolean } => H!.U.ekranda(E.QB.dunyoga(I, [(a + b) / 2, 1500, E.BP.QT + v])), P = N(d), Q = N(d + 1000); return P.old ? { p: [P.x, P.y], u: [Q.x - P.x, Q.y - P.y] } : null;
  }
  let N: { j: Joy; el: HTMLElement }[] = [];
  function kadr(): void {
    if (!m || !H || !F || !ochildi) return; const ep = kur === 'epyur', s = soha(), n = m.E.BP.nQ(S()), Z = ep ? F : H, k = ep ? fk : hk, fs = ep || kur === 'fasad' && H.ortomi(), d = Math.min(40, (s.h - 90) / n), o = s.y + s.h / 2; let Y = (i: number): number => o + (n / 2 - i + .5) * d;
    if (ep) rejaChiz(); if (fs) { const L = Array.from({ length: n + 1 }, (_, i) => k.y + Z.sathY(i + 1)); if (L.every((y, i) => !i || L[i - 1] - y > 17)) Y = i => (L[i - 1] + L[i]) / 2; } lf.el.style.right = 'auto'; lf.el.style.left = `${(ep ? fk.x + fk.w : s.x + s.w) - 52}px`; lf.joyla(Y); lf.el.classList.toggle('fs', fs);
    const bosh = ish === 'bino' && !tan && !T && !qalamda, hj = bosh && (ep || kur === 'hajm' && !H.cam.q); qoyJ(tomD, hj ? tomJ(H) : null, hk); qoyJ(tomF, bosh && (ep || kur === 'fasad') ? tomJ(Z) : null, k); const c = hj ? chiqJ() : null; qoyJ(chiqD, c?.p ?? null, hk, c ? Math.atan2(c.u[1], c.u[0]) * 180 / Math.PI + 90 : 0);
    const w = kur === 'reja' ? H.dastakJoy() : null; dst.hidden = !w; if (w) dst.style.transform = `translate(${(hk.x + w[0]).toFixed(1)}px,${(hk.y + w[1]).toFixed(1)}px)`;
    for (const z of N) { const p = izohli && !tan && !T && kur !== 'reja' ? (ep && z.j.f === tomon ? F.ekranda(z.j) : !ep ? H.ekranda(z.j) : null) : null; qoyJ(z.el, p, k); } vin.chiz();
  }
  function ushla(e: HTMLElement, bosh: () => { sur(dx: number, dy: number): string; tugadi(): void }): void { let j: ReturnType<typeof bosh> | null = null; imo(e, { bos: () => { j = bosh(); tebran(8); e.classList.add('ushl'); }, sur: (dx, dy) => { const t = j!.sur(dx, dy), r = e.getBoundingClientRect(), a = el.getBoundingClientRect(); yozuv.hidden = false; yozuv.textContent = t; yozuv.style.transform = `translate(${(r.left - a.left + 46).toFixed(0)}px,${(r.top - a.top + 6).toFixed(0)}px)`; }, qoy: () => { j?.tugadi(); j = null; yozuv.hidden = true; e.classList.remove('ushl'); joylash(); hammaJoy(); panel(); }, teg: () => { j?.tugadi(); j = null; yozuv.hidden = true; e.classList.remove('ushl'); } }); }
  const tomUsh = (Z: () => Sahna) => () => { const n0 = m!.sonlar().n, J = m!.jonli(v => ({ a: 'qavat', n: v })), px = Math.max(8, Math.abs(Z().sathY(3) - Z().sathY(2))); let s = 0, ox = n0; return { sur: (_: number, dy: number) => { s -= dy; const n = Math.max(3, Math.min(16, n0 + Math.round(s / px))); if (n !== ox) { ox = n; J.qoy(n); cq?.qoy(n); tebran(5); } return tf('${n} qavat', { n: ox }); }, tugadi: () => { if (ox !== n0) J.tugadi(); } }; };
  ushla(tomD, tomUsh(() => H!)); ushla(tomF, tomUsh(() => (kur === 'epyur' ? F! : H!)));
  ushla(chiqD, () => { const c = chiqJ(), u = c?.u ?? [1, 0], l = u[0] ** 2 + u[1] ** 2 || 1, d0 = (m!.E.BP.chiqiq(m!.S, tomon)?.d ?? 0) / 1000, S0 = m!.S, J = m!.jonli(v => chiqOp(v, S0)); let s = d0, ox = d0; return { sur: (dx, dy) => { s += (dx * u[0] + dy * u[1]) / l; let n = Math.max(0, Math.min(6, Math.round(s * 2) / 2)); if (n < 1) n = 0; if (n !== ox) { ox = n; J.qoy(n); tebran(4); } return ox ? tf('${n} m oldinga', { n: son(ox, 1) }) : tr('Chiqmagan'); }, tugadi: () => { if (ox !== d0) J.tugadi(); } }; });
  function chiqOp(v: number, S0: Holat): Op | null { const bor = m!.E.BP.chiqiq(S0, tomon), n = m!.oraliqlar(tomon, 1).length; if (v < 1) return bor ? { a: 'chiqiq', f: tomon, d: 0 } : null; return bor ? { a: 'chiqiq', f: tomon, d: v * 1000 } : { a: 'chiqiq', f: tomon, o: [Math.max(1, n - 2), n], d: v * 1000, ust: 'terrassa' }; }

  /* ---------- qalam: toʻrtburchak — deraza, oʻchirib chizish — devor, tom ustida chiziq — yana bir qavat ---------- */
  let st: [number, number][] = [];
  const qalam = (Z: () => Sahna, k: () => Quti) => ({ bor: () => qalamda, bos: (p: Nq) => { st = [[p.x, p.y]]; }, sur: (p: Nq) => { st.push([p.x, p.y]); iz_.querySelector('path')!.setAttribute('d', `M${st.map(([x, y]) => `${(x + k().x).toFixed(1)} ${(y + k().y).toFixed(1)}`).join('L')}`); }, qoy: () => { const P = st; st = []; iz_.querySelector('path')!.removeAttribute('d'); if (P.length < 4 && !qalamda && kur !== 'reja') { const v = Z().U.nur(P[0][0], P[0][1]); try { teg(m!.E.QB.tegish(m!.S, v.O, v.D)); } catch { /* boʻsh joy */ } return; } oqi(Z(), P); } });
  function oqi(Z: Sahna, P: [number, number][]): void {
    if (!m || T || P.length < 4 || !Z.ortomi()) return; const xs = P.map(p => p[0]), ys = P.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), w = x1 - x0, b = y1 - y0, n = m.sonlar().n, uz = P.reduce((a, p, i) => (i ? a + Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]) : 0), 0), px = (Z.sathY(1) - Z.sathY(n + 1)) / (m.E.QB.sath(m.S, n + 1) - m.E.QB.sath(m.S, 1) || 1);
    if (w > 60 && b < w * .25 && y1 < Z.sathY(n + 1) + 6) { const x = n < 16 ? m.amal([{ a: 'qavat', n: n + 1 }]) : tr('Koʻpi bilan 16 qavat'); if (x) toast(x); else { tebran(12); toast(tf('${n} qavat', { n: n + 1 })); } return; }
    const v = Z.U.nur((x0 + x1) / 2, (y0 + y1) / 2), t = ((): Tegish | null => { try { return m!.E.QB.tegish(m!.S, v.O, v.D); } catch { return null; } })(); if (!t?.f || !t.q || !t.o) return; const j: Joy = { f: t.f, q: t.q, o: t.o }, J: { q: [number, number]; o: [number, number] } = { q: [j.q, j.q], o: [j.o, j.o] }, c = m.katak(j.f, j.q, j.o); if (!c) return;
    if (uz > (w + b) * 3.6) { const x = c.k === 'devor' ? '' : m.amal([{ a: 'katak', f: j.f, ...J, k: 'devor' }]); if (x) toast(x); else tebran(12); return; } if (w < 14 || b < 14) return;
    const L: Op[] = []; let K = m.S, d = c.d; if (c.k === 'devor') { const o: Op = { a: 'katak', f: j.f, ...J, k: 'deraza' }; L.push(o); try { K = m.E.BP.apply(K, o); } catch (e) { toast((e as Error).message); return; } d = m.katak(j.f, j.q, j.o, K)?.d ?? null; } if (!d) return;
    const chek = (k: string, z: number, qd: number): number | undefined => { const e = d!.eng[k]; return e ? Math.max(e[0], Math.min(e[1], Math.round(z / qd) * qd)) : undefined; }, o: Op = { a: 'olcham', f: j.f, ...J }, en = chek('w', w / px, 100), by = chek('h', b / px, 100), tk = chek('sill', (Z.sathY(j.q) - y1) / px, 50); if (en) o.w = en; if (by) o.h = by; if (tk !== undefined) o.sill = tk; if (c.k === 'kirish') o.k = 'kirish'; L.push(o);
    const x = m.amal(L); if (x) toast(x); else { tebran(12); tanK(j); }
  }

  /* ---------- tanlash ---------- */
  const faolS = (): Sahna => (kur === 'epyur' ? F! : H!);
  function belgi(L: Joy[]): void { H!.belgi(L); F!.belgi(L.filter(j => j.f === tomon)); }
  function tanK(j: Joy | null): void { tan = j; if (j) { if (j.q !== q) { q = j.q; if (kur !== 'hajm') lf.qoy(q); rjK = ''; } if ((j.f === 'K' || j.f === 'H') && j.f !== tomon) tomonga(j.f, true); tebran(6); vin.bogla(() => { const e = kur === 'epyur' && H!.ekranda(j), k = kur === 'epyur' && !e ? fk : hk, p = e || faolS().ekranda(j) || [k.w, 120]; return [k.x + p[0], k.y + p[1]]; }, () => (tik() ? [W() - 40, B() - TIKYON] : chapq ? [YON, 118] : [W() - YON, 118])); } else { vin.uz(); belgi([]); } panel(); kadr(); }
  function teg(t: Tegish | null): void { if (T || kur === 'varaq') return; if (t?.t === 'qavat') { bol('reja'); return; } if (t && /katak|balkon|element/.test(t.t) && t.f && t.q && t.o) { if (tan && tan.f === t.f && tan.q === t.q && tan.o === t.o) { tanK(null); return; } if (ish !== 'bino') { ish = 'bino'; railQoy(); } tanK({ f: t.f, q: t.q, o: t.o }); return; } if (tan) tanK(null); }
  function uzun(t: Tegish): void {
    if (T || !/katak|balkon|element/.test(t.t) || !t.f || !t.q || !t.o || !m) return; const j: Joy = { f: t.f, q: t.q, o: t.o }, M = m; belgi([j]); const bajar = (f: () => string, ok: string) => () => { O.yop(); const x = f(); toast(x || ok); if (!x) tebran(10); };
    O.och([h('div', { class: 'tel-sr' }, h('h2', {}, tf('${n}-qavat', { n: j.q }))), qatorT(tr('Nusxa olish'), IK.nusxa, 'binNusxa', bajar(() => M.nusxa(j), tr('Nusxa olindi'))), M.nusxaBor() ? qatorT(tr('Qoʻyish'), IK.qoyish, 'binQoyish', bajar(() => M.qoyish(j), tr('Qoʻyildi')), M.nusxaBor()) : null, qatorT(tr('Yoniga takrorlash'), IK.takror, 'binTakror', bajar(() => M.takror(j), tr('Takrorlandi'))), mrLoyiha() ? qatorT(tr('Izoh qoldirish'), IK.savol, 'binIzohYoz', () => { O.yop(); Z.joyi(j); belgi([j]); qoy([sarl(tf('${n}-qavat', { n: j.q }), '', [ib(IK.yop, tr('Yopish'), () => panel(), { id: 'binYop' })]), ...izohForma(Z.I, [0, 0], tr('Izoh'), () => { panel(); toast(tr('Izoh qoldirildi')); }, IZOH_SOZ)]); }) : null], () => { if (!tan) belgi([]); });
  }
  function tomonga(f: 'K' | 'H', jim = false): void { if (f === tomon) return; tomon = f; rjK = ''; F!.tomon(f); H!.tomon(f); if (!jim) panel(); }

  /* ---------- yon panel ---------- */
  function qoy(q1: (HTMLElement | null)[], q2: (HTMLElement | null)[] = []): void { tn.replaceChildren(h('div', { class: 'bkkol' }, ...q1), ...(q2.length ? [h('div', { class: 'bkkol' }, ...q2)] : [])); tn.scrollTop = 0; }
  function panel(): void {
    if (!m || T) return; xp = null; cq = null; if (kur === 'varaq') return varaqP(); if (ish === 'qop') return qoy(qoplamaP(m, { keng: true, xabar: toast })); if (ish === 'tek') return tekKor(); if (ish === 'buy') return qoy([sarl(tr('Buyruq'), ''), ...buyruqP(m, { taklif, xabar: toast })]); if (tan) { const P = katakP(m, tan, { keng: true, belgi, xabar: toast, yop: () => tanK(null) }); return qoy(P.slice(0, 3), P.slice(3)); } if (kur === 'reja') return xonaKor(); binoP();
  }
  const qt = (a: string, b: string, c = ''): HTMLElement => h('div', { class: 'tel-qt bkq2' }, h('span', { class: 'm' }, a, c ? h('small', {}, c) : null), h('span', { class: 'o' }, b));
  function binoP(): void {
    const M = m!, s = M.sonlar(), S0 = M.S, c = M.E.BP.chiqiq(S0, tomon); let J: ReturnType<Model['jonli']> | null = null, C: ReturnType<Model['jonli']> | null = null;
    const qc = chizgich({ min: 3, max: 16, v: s.n, kat: 24, har: 1, birlik: '', nom: tr('Qavatlar soni'), id: 'qavat', yoz: v => String(v), ozgar: (v, ox) => { J ??= M.jonli(n => ({ a: 'qavat', n })); J.qoy(v); if (ox) { J.tugadi(); J = null; joylash(); hammaJoy(); panel(); } } });
    const cc = chizgich({ min: 0, max: 12, v: (c?.d ?? 0) / 500, kat: 20, har: 2, birlik: tr('m'), nom: tr('Birinchi qavat'), id: 'chiqiq', yoz: v => son(v / 2, 1).replace(',0', ''), ozgar: (v, ox) => { C ??= M.jonli(z => chiqOp(z, S0)); C.qoy(v / 2); if (ox) { C.tugadi(); C = null; panel(); } } });
    qoy([sarl(tr('Bino'), '', [seg([['K', tr('Koʻcha')], ['H', tr('Hovli')]], tomon, tr('Fasad tomoni'), f => tomonga(f as 'K' | 'H'))]), h('div', { class: 'tel-guruh' }, tr('Qavatlar soni')), qc, h('div', { class: 'tel-guruh' }, tr('Birinchi qavat oldinga')), cc, c ? h('div', { class: 'bkust2' }, seg([['terrassa', tr('Terrassa')], ['yashil', tr('Yashil tom')], ['tom', tr('Tom')]], c.ust, tr('Chiqqan qism usti'), u => { const x = M.amal([{ a: 'chiqiq', f: tomon, ust: u }]); if (x) toast(x); })) : null],
      [qt(tr('Umumiy maydon'), `${son(s.um, 0)} m²`), qt(tr('Bir qavat'), `${oraliqM(s.qm)} m²`), qt(tr('Xonadonlar'), String(s.uy), tf('${n} tadan har qavatda', { n: oraliqM(s.harQ) })), qt(tr('Binoga kirishlar'), son(s.kirish, 1), tr('koʻchaning 100 m iga')), qt(tr('Koʻchaga ochiq'), `${Math.round(s.ochiq)} %`, tr('birinchi qavat fasadining'))]);
  }
  function xonaKor(): void { xonaTan(m!, X, q); const p = xonaP(m!, X, q, { keng: true, xabar: toast, tanla: () => xonaKor() }); xp = p; qoy(p.el.slice(0, 2), p.el.slice(2)); H!.rejaBelgi(X.xona, X.dev); H!.reja(true, -1); }
  function tekKor(): void {
    const L = m!.tekshiruv(), Q = Z.hammasi(); belgi([]); el.classList.remove('mosemas');
    qoy([sarl(tr('Tekshiruv'), ''), ...L.map(t => tekQator(t, () => tekOch(t)))], !mrLoyiha() ? [] : [h('div', { class: 'tel-guruh' }, tr('Izohlar')), ...(Z.I.sabab() ? [Z.I.tosiq()] : Q.length ? Q.map(z => h('button', { type: 'button', class: 'tel-qt', onclick: () => izohOch(z.q.c.cid) }, h('span', { class: 'm' }, h('b', {}, z.q.c.body), h('small', {}, tf('${n}-qavat', { n: z.j.q }))), z.q.c.resolved ? svgIcon(IK.ok) : null)) : [h('p', { class: 'tel-nt' }, tr('Hali izoh yoʻq. Fasaddagi katakni bosib turing.'))])]);
  }
  function tekOch(t: Tek): void { if (t.id === 'xona' && t.xona != null) { X.xona = t.xona; q = t.q ?? 2; X.uy = Math.max(0, m!.reja(q).xona.find(r => r.n === t.xona)?.u ?? 0); bol('reja'); return; } const J = tekJoy(t, m!.sonlar().n); if (kur === 'reja') { kur = 'epyur'; korQoy(620); railQoy(); } if (J[0]?.f === 'K' || J[0]?.f === 'H') tomonga(J[0].f as 'K' | 'H', true); qoy(tekP(t, { yop: tekKor, tuzat: () => { const x = m!.amal([t.tuz!]); if (x) toast(x); else { toast(tr('Deraza kengaydi')); tekKor(); } } })); belgi(J); el.classList.toggle('mosemas', t.ok === false); }
  function taklif(t: Taklif, matn: string): void {
    const J = juft(t.farq), a = m!.sonlar(), b = m!.sonlar(t.S), n0 = q, kor = (x: boolean): void => { T = { S: x ? m!.S : t.S }; for (const Z_ of [H!, F!]) Z_.korsat(x ? null : t.S); belgi(x ? [] : J); q = Math.min(n0, m!.E.BP.nQ(T.S)); liftYasa(); joylash(); hammaJoy(260); }, fq2 = (n: string, x: string, y: string): HTMLElement | null => (x === y ? null : qt(n, y, tf('${n} edi', { n: x })));
    if (kur === 'reja' || kur === 'varaq') { kur = 'epyur'; korQoy(0); railQoy(); } if (J.length && !J.some(j => j.f === tomon)) tomonga(J[0].f === 'H' ? 'H' : 'K', true); kor(false);
    const P = taklifP(t, matn, { oldin: kor, tugadi: ok => { T = null; for (const Z_ of [H!, F!]) Z_.korsat(null); belgi([]); q = n0; if (ok) { m!.qoy(t.S, t.matn); toast(tr('Qabul qilindi')); } q = Math.min(q, m!.sonlar().n); liftYasa(); joylash(); hammaJoy(); panel(); } }); tn.replaceChildren(h('div', { class: 'bkkol' }, sarl(tr('Buyruq'), ''), ...P), h('div', { class: 'bkkol' }, ...[fq2(tr('Qavatlar soni'), String(a.n), String(b.n)), fq2(tr('Umumiy maydon'), `${son(a.um, 0)} m²`, `${son(b.um, 0)} m²`), fq2(tr('Xonadonlar'), String(a.uy), String(b.uy)), fq2(tr('Koʻchaga ochiq'), `${Math.round(a.ochiq)} %`, `${Math.round(b.ochiq)} %`)].filter((x): x is HTMLElement => !!x), qt(tr('Oʻzgargan kataklar'), String(t.farq.size))));
  }

  /* ---------- varaq: dvijokning oʻz A1 chizmalari ---------- */
  let VL: VaraqT[] = [], vi = 0, vKal = '', vsvg = '', vt = 0; const vz = { k: 1, x: 0, y: 0 };
  /** varaq hisobi uzoqroq: tugma avval bosilgan koʻrinadi, chizma keyingi kadrda keladi */
  function varaqP(): void { if (VL.length) varaqR(); else { qoy([sarl(tr('Varaqlar'), '')]); vq.replaceChildren(h('div', { class: 'bkvk' }, kutYoz(tr('Yuklanmoqda…')))); } clearTimeout(vt); vt = window.setTimeout(() => { if (!tirik || kur !== 'varaq') return; VL = m!.E.VR.tuzilma(m!.S, H!.U.tekis ? null : H!.U); vi = Math.min(vi, VL.length - 1); varaqChiz(); varaqR(); }, 60); }
  function varaqR(): void { const v0 = VL[vi]; qoy([sarl(tr('Varaqlar'), `${vi + 1} / ${VL.length}, ${v0.fnom}`), ...VL.map((v, i) => h('button', { type: 'button', class: 'tel-qt', 'data-v': v.id, 'aria-pressed': String(i === vi), onclick: () => { vi = i; Object.assign(vz, { k: 1, x: 0, y: 0 }); varaqP(); } }, h('span', { class: 'm' }, h('b', {}, tr(v.nom))), h('span', { class: 'o' }, v.n ? `1:${v.n}` : '')))], [h('div', { class: 'tel-amal' }, tugma(tr('Rasm qilib ulashish'), () => void svgRasm(vsvg, VL[vi].W, VL[vi].H, `${nm.textContent}-${VL[vi].nom}`), { q: true, ik: IK.ulash, id: 'binVaraqU' }))]); }
  function varaqChiz(): void { const v = VL[vi]; if (!v) return; if (v.kalit !== vKal || !vq.querySelector('.bkqg')) { vKal = v.kalit; const c = v.chiz(); vsvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${c.W} ${c.H}" font-family="Archivo,Arial,sans-serif">${c.svg}</svg>`; vq.innerHTML = `<div class="bkqg">${vsvg}</div>`; } varaqJoy(); }
  function varaqJoy(): void { const v = VL[vi], q_ = vq.firstElementChild as HTMLElement | null; if (!v || !q_) return; const s = soha(), w = Math.min(s.w - 36, (s.h - 36) * v.W / v.H), b = w * v.H / v.W; q_.style.cssText = `width:${w}px;height:${b}px;transform:translate(${((s.w - w * vz.k) / 2 + vz.x).toFixed(1)}px,${((s.h - b * vz.k) / 2 + vz.y).toFixed(1)}px) scale(${vz.k.toFixed(3)})`; }

  /* ---------- boʻlimlar ---------- */
  const sath = (i: number): string => `+${son(m!.E.QB.sath(S(), i) / 1000, 1)}`, liftYasa = (): void => { lf.yasa(m!.E.BP.nQ(S()), sath); lf.qoy(kur === 'hajm' ? H!.cam.q : q); };
  function railQoy(): void { for (const b of rl.querySelectorAll<HTMLElement>('button')) { const k = b.dataset.b!; b.setAttribute('aria-pressed', String(k === kur || k === ish)); } }
  function hammaJoy(ms = 420): void { if (kur === 'varaq') { varaqJoy(); return; } requestAnimationFrame(() => { if (!tirik) return; H!.joyla(ms); F!.joyla(0); rjK = ''; kadr(); }); }
  function korQoy(ms = 620): void {
    joylash(); el.classList.toggle('varaqda', kur === 'varaq'); lf.el.hidden = kur === 'varaq'; const s = H!; if (kur !== 'reja') s.reja(false); s.cam.f = tomon; if (kur === 'varaq') { kadr(); return; } s.cam.q = kur === 'reja' ? q : 0; liftYasa(); requestAnimationFrame(() => { if (!tirik) return; s.joyla(0); if (kur === 'reja') xonaKor(); else s.burchak(kur === 'fasad' ? 0 : 30, ms); F!.joyla(0); rjK = ''; kadr(); });
  }
  function bol(x: Kor | Ish): void {
    if (!m || T) return; tan = null; vin.uz(); belgi([]); el.classList.remove('mosemas'); if (x === 'epyur' || x === 'hajm' || x === 'fasad' || x === 'reja' || x === 'varaq') { const es = kur; kur = x; if (x === 'reja' || x === 'varaq' || es === 'varaq') ish = 'bino'; if (es === x && ish === 'bino' && x !== 'varaq') H!.butun(); else korQoy(); } else { ish = x === ish ? 'bino' : x; if (kur === 'varaq' || kur === 'reja' && ish !== 'bino') { kur = 'epyur'; korQoy(); } } const qv = ish === 'qop' ? .62 : .1; H!.quyuq(qv); F!.quyuq(qv); railQoy(); panel(); kadr();
  }
  const Z = binIzoh(() => { if (ochildi) { pinlar(); if (ish === 'tek') tekKor(); } });
  function pinlar(): void { nish.replaceChildren(); N = Z.ochiq().map(z => { const e = izohNishon(z.q, () => izohOch(z.q.c.cid)); nish.append(e); return { j: z.j, el: e }; }); kadr(); }
  function izohOch(cid: number): void { const z = Z.hammasi().find(x => x.q.c.cid === cid); if (!z) return; if (z.j.f === 'K' || z.j.f === 'H') tomonga(z.j.f, true); qoy([sarl(tr('Izoh'), tf('${n}-qavat', { n: z.j.q }), [ib(IK.yop, tr('Yopish'), () => { belgi([]); panel(); }, { id: 'binYop' })]), ...izohOqim(Z.I, z.q, yop => { if (yop) { belgi([]); panel(); } else izohOch(cid); })]); belgi([z.j]); }
  function menyu(): void { O.och([kur !== 'varaq' ? qatorT(tr('Rasm qilib ulashish'), IK.ulash, 'binRasm', () => { O.yop(); void rasmUlash(nm.textContent || 'binokor', faolS()); }) : null, qatorT(tr(chapq ? 'Panel oʻngda' : 'Panel chapda'), IK.qayta, 'binChapqol', () => { try { localStorage.setItem('lab-chapqol', chapq ? '0' : '1'); } catch { /* xotira yopiq */ } location.reload(); }), qatorT(tr(isDark() ? 'Kunduzgi koʻrinish' : 'Tungi koʻrinish'), isDark() ? IK.quyosh : IK.oy, 'binMavzu', () => { O.yop(); toggleTheme(); }), qatorT(tr('Toʻliq koʻrinish'), IK.ekran, 'binToliq', () => { toliqTanla(true); location.href = `./binokor.html${location.search}`; }, tr('Kompyuterdagi Binokor'))]); }

  function sonlar(): void { const s = m!.sonlar(); nm.textContent = m!.E.VR.loyihasi(m!.S) || tr('Bino'); nk.textContent = tf('${a} × ${b} m, boʻyi ${c} m', { a: son(s.w, 1), b: son(s.d, 1), c: son(s.b, 1) }); kp.replaceChildren(...([[String(s.n), tr('qavat')], [`${son(s.um, 0)} m²`, tr('umumiy')], [String(s.uy), tr('xonadon')], [`${Math.round(s.ochiq)} %`, tr('koʻchaga ochiq')]] as [string, string][]).map(x => h('span', {}, h('b', {}, x[0]), h('span', {}, x[1])))); qb.disabled = !m!.qaytarsa(); const k = m!.tekshiruv().filter(t => t.ok === false).length + Z.ochiq().length; tson.textContent = String(k); tson.hidden = !k; }
  function ozgardi(tez: boolean): void { if (!ochildi || !m || !H || !F) return; const n = m.E.BP.nQ(m.S); if (q > n) q = n; if (kur !== 'varaq') { H.yangila(); if (kur === 'epyur') F.yangila(); } rjK = ''; liftYasa(); kadr(); if (tez) { xp?.yoz(); return; } clearTimeout(ts); ts = window.setTimeout(() => { if (!tirik) return; sonlar(); if (kur === 'epyur') { joylash(); hammaJoy(0); } if (ish === 'tek' && !el.classList.contains('mosemas')) tekKor(); else if (kur === 'varaq') varaqP(); else if (kur === 'reja' || ish === 'bino' && !tan) panel(); }, 200); }
  let DJ: ReturnType<Model['jonli']> | null = null, dv = 0;
  const dastak = {
    bos: (p: Nq): boolean => { const d = H?.dastakJoy(); if (!d || !X.dev || Math.hypot(p.x - d[0], p.y - d[1]) > 30) return false; dv = m!.reja(X.q).xona.find(x => x.n === X.xona)!.net; DJ = m!.jonli(v => xonaOp(m!, X, v)); return true; },
    sur: ([x, y]: [number, number]): void => { const r = m!.reja(X.q).xona, a = r.find(k => k.n === X.xona)!, z = r.find(k => k.n === m!.boshqa(a.n, X.dev!, X.q)); if (!z) return; const yot = Math.abs(a.y - z.y) > Math.abs(a.x - z.x), o = a.p.map(p => (yot ? p.x : p.y)); dv += (yot ? y * Math.sign(z.y - a.y) : x * Math.sign(z.x - a.x)) * (Math.max(...o) - Math.min(...o)) / 1e6; DJ!.qoy(Math.round(dv * 2) / 2); },
    qoy: (): void => { DJ?.tugadi(); DJ = null; },
  };
  const ro = new ResizeObserver(() => { if (!ochildi) return; joylash(); hammaJoy(0); });

  async function boshla(): Promise<void> {
    let E: Dvijok; try { E = await yukla(); } catch { kut.replaceChildren(h('div', { class: 'tel-bosh' }, h('p', {}, tr('Internet yoʻq')), tugma(tr('Qayta urinish'), () => { kut.replaceChildren(kutYoz(tr('Yuklanmoqda…'))); void boshla(); }, { q: true, id: 'binQayta' }))); el.classList.remove('kutda'); return; }
    if (!el.isConnected) return; m = model(E, ombori(E), ozgardi, () => toast(tr('Brauzer xotirasi toʻldi, oxirgi oʻzgarishlar saqlanmadi'))); q = Math.min(2, m.sonlar().n); joylash();
    H = sahna(hq, m, { chet: hChet, teg, uzun, kadr: () => kadr(), dastak, xona: r => { if (!r) return; if (q > 1) { if (r.u < 0) return; X.uy = r.u; } X.xona = r.n; tebran(5); xonaKor(); }, qalam: qalam(() => H!, () => hk) }); F = sahna(fq, m, { chet: fChet, teg, uzun, kadr: () => kadr(), xona: () => undefined, qulf: true, qalam: qalam(() => F!, () => fk) });
    H.quyuq(.1); F.quyuq(.1); H.yangila(); F.yangila(); F.burchak(0, 0); liftYasa(); ochildi = true; kartaRasmi(E, () => m!.S, H.U); sonlar(); railQoy(); panel(); const tinch = sokin(); H.burchak(tinch ? 30 : 84, 0); H.joyla(0); kut.remove(); el.classList.remove('kutda'); ro.observe(el); pinlar();
    if (tinch) return; const t0 = performance.now(), kir = (): void => { if (!tirik || !H) return; if (parda() && performance.now() - t0 < 6000) { requestAnimationFrame(kir); return; } if (kur === 'epyur' && !tan) H.burchak(30, 1500); }; kir();
  }
  { /* varaq: bitta barmoq suradi, ikki bosish yaqinlashtiradi */ let bz = 0; imo(vq, { sur: (dx, dy) => { if (vz.k > 1) { vz.x += dx; vz.y += dy; varaqJoy(); } }, teg: () => { const t = performance.now(); if (t - bz < 320) { Object.assign(vz, vz.k > 1 ? { k: 1, x: 0, y: 0 } : { k: 2.6, x: 0, y: 0 }); varaqJoy(); } bz = t; } }); }
  await boshla();
  return { dispose: () => { tirik = false; ro.disconnect(); H?.dispose(); F?.dispose(); Z.I.dispose(); el.remove(); } };
}
