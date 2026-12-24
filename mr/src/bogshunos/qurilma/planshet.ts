/**
 * Bogʻshunos planshetda (23.12.2026): 10 qadam bitta chizgʻichda. Barmoq rejani suradi, qalam chizadi (yoʻl, zona, daraxt qatori, guruh), daraxt va maydoncha paneldan
 * rejaga olib kelinadi. Pastda vaqt: tahlilda soat, loyihada fasl. Kesim reja bilan bir oʻqda va bir masshtabda. Har oʻzgarish kompyuterdagi tahrirlar roʻyxatiga yoziladi.
 */
import '../../ui/telefon/telefon.css';
import './qurilma.css';
import { h, svgIcon, toast } from '../../ui/dom';
import { tr, tf } from '../../i18n';
import { isDark, onTheme, toggleTheme } from '../../ui/theme';
import { parda } from '../../ui/parda';
import { kutYoz, sokin } from '../../ui/kolba';
import { chizgich, ib, imo, yur } from '../../ui/telefon/qism';
import { tebran, type Nq } from '../../ui/telefon/barmoq';
import { oyna } from '../../ui/telefon/oyna';
import { ELEM, EL_GROUPS, blockRing, type ElKey } from '../dastur';
import { TIERS } from '../catalog';
import { TIER_W, ZONE_N, type Edit, yolOrtasi, type ZoneKind } from '../edits';
import { GRP, bandMln, jamiMln, PRICE0 } from '../narx';
import { NET, NKS, type NK } from '../nets';
import type { MPoly, Variant, XY } from '../types';
import { chek, css, devorgacha, hx, ichida, kunChiq, kunRaqam, masofa, muqobil, mx, osish, polida, qatorlar, quyosh, quyoshTori, soatY, tojUlush, ulush, uySoya, type Dar, type Mdl, type Rgb, type Tekis, type Tur } from './model';
import { fmt, hovli as chizuvchi, kesim as kesimChizma, kichik, qomat, taraf, type Holat, type Tegildi, type Ust } from './chizma';
import { sana, soatTasma, yilTasma, type Tasma } from './tasma';
import { xarita, type Xarita } from './xarita';
import { joyTekshir, modelYasa, toqinMatn, yadro, yaqinJoy, ziddiyat, type BgHost, type Kam } from './yadro';
import { izohForma, izohNishon, izohOqim, izohlar, type HIzoh } from './izoh';
import { IK, SUZGICH, ahvol, chegara, hovliTanlov, joyQator, kamKorsat, kamQator, rejaUlash, tugma, vinoska, xossa } from './umumiy';

const QADAM: [string, string][] = [
  ['Topshiriq', '<path d="M12 21s-7-6.2-7-11.5a7 7 0 0114 0C19 14.8 12 21 12 21zM12 7.5a2 2 0 100 4 2 2 0 000-4z"/>'], ['Mavjud holat', IK.qoshni], ['Tahlil', IK.quyosh], ['Dastur', IK.odamlar], ['Konsepsiya', '<path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z"/>'],
  ['Master reja', IK.reja], ['Koʻkalamzorlashtirish', IK.daraxt], ['Jihozlash va tarmoqlar', '<path d="M13 3L5.5 13.5H12L11 21l7.5-10.5H12z"/>'], ['Iqtisod', IK.raqam], ['Albom', '<path d="M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6"/>'],
];
const YON = 312, QCH = 60, UST = 52, TIKYON = 330, VQ = 76, FOYDA: [string, string][] = [['bolalar', 'Bolalar'], ['oila', 'Oilalar'], ['yoshlar', 'Yoshlar'], ['keksalar', 'Keksalar'], ['sport', 'Sport bilan shugʻullanuvchilar'], ['mgn', 'Harakati cheklanganlar'], ['sayyoh', 'Sayyohlar'], ['ishchi', 'Atrofdagi ishchilar']];
const KUNLAR: [number, string][] = [[81, '22-mart'], [173, '22-iyun'], [265, '22-sentabr'], [356, '22-dekabr']], BYUD = 25, YOQ: Rgb = [200, 58, 42], HA: Rgb = [63, 130, 74];
type Sel = { t: 'dar'; x: number; y: number } | { t: 'blk'; id: string } | { t: 'yol'; ref: string } | { t: 'zona'; j: number } | { t: 'kam'; id: string } | { t: 'izoh' } | null;
type Kadr = Partial<Holat> & { _el: number };
type Guruh = { tur: 'qator' | 'guruh'; l: Tekis; d: number; T: number; P: [number, number, boolean][] };
type Yuk = { tur: 'dar'; t: Tur; x: number; y: number; X: string } | { tur: 'el'; k: ElKey; x: number; y: number; X: string };
type Num = Record<string, number>;
const uzun = (l: Tekis): number => { let s = 0; for (let i = 2; i < l.length; i += 2) s += Math.hypot(l[i] - l[i - 2], l[i + 1] - l[i - 1]); return s; }, yuza = (r: Tekis): number => { let s = 0; for (let i = 0; i < r.length; i += 2) { const j = (i + 2) % r.length; s += r[i] * r[j + 1] - r[j] * r[i + 1]; } return Math.abs(s) / 2; };
const mpYuza = (m: MPoly | undefined): number => (m ?? []).reduce((s, p) => s + p.reduce((a, r, i) => a + (i ? -1 : 1) * yuza(r.flat()), 0), 0), tekis = (q: XY[]): Tekis => q.flatMap(z => [z[0], z[1]]), juft = (l: Tekis): XY[] => { const O: XY[] = []; for (let i = 0; i < l.length; i += 2) O.push([l[i], l[i + 1]]); return O; }, orta = (r: Tekis): [number, number] => { let x = 0, y = 0; for (let i = 0; i < r.length; i += 2) { x += r[i]; y += r[i + 1]; } return [x / r.length * 2, y / r.length * 2]; };
/** qalam izini soddalashtirish (Duglas–Peker) va silliqlash (Cheykin) */
function sodda(q: XY[], e: number): XY[] { if (q.length < 3) return q; const a = q[0], b = q[q.length - 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; let m = 0, k = 0; for (let i = 1; i < q.length - 1; i++) { const d = L < .01 ? Math.hypot(q[i][0] - a[0], q[i][1] - a[1]) : Math.abs((q[i][0] - a[0]) * (b[1] - a[1]) - (q[i][1] - a[1]) * (b[0] - a[0])) / L; if (d > m) { m = d; k = i; } } return m < e ? [a, b] : [...sodda(q.slice(0, k + 1), e).slice(0, -1), ...sodda(q.slice(k), e)]; }
function silliqla(q: XY[], yop: boolean): XY[] { for (let n = 0; n < 2; n++) { const O: XY[] = yop ? [] : [q[0]]; for (let i = 0; i < (yop ? q.length : q.length - 1); i++) { const a = q[i], b = q[(i + 1) % q.length]; O.push([a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25], [a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75]); } if (!yop) O.push(q[q.length - 1]); q = O; } return q; }
const r1 = (p: XY): XY => [Math.round(p[0] * 100) / 100, Math.round(p[1] * 100) / 100];

export function bgPlanshet(H: BgHost): { yangila(): void; dispose(): void } {
  const K = yadro(H), chapq = ((): boolean => { try { return localStorage.getItem('lab-chapqol') === '1'; } catch { return false; } })(), el = h('div', { class: `tel bgpl${chapq ? ' chapqol' : ''}` }), sah = h('div', { class: 'bgsah' }), kut = h('div', { class: 'bgkut' }), O = oyna(el);
  let X: Xarita | null = null, KO: Kadr[] = [], p = 6, qad = 6, qk: (() => void) | null = null, tirik = true, boshlandi = false, sel: Sel = null, gur: Guruh | null = null, yuk: Yuk | null = null, iz: (XY[] & { b?: number[] }) | null = null, izE: Nq = { x: 0, y: 0 }, qalamda = false, N: (() => void)[] = [], OY = 3.45, YIL = 10, SOAT = 11, kun = 0, qsu = 0, rej: 'oy' | 'yil' = 'oy', suz = 'ham', tunq = false, kq: ReturnType<typeof qomat> | null = null, kor: { k: string; M: Mdl } | null = null, varq = 0, oxirgi: Mdl | null = null, yangiYol = '';
  const kes = { x: 0, y: 0, bor: false }, EL: Record<number, number> = {}, tarmK = new Set<NK>(NKS), W = (): number => el.clientWidth, B = (): number => el.clientHeight, tik = (): boolean => B() > W(), M = (): Mdl => K.M()!, V = (): Variant | null => K.V(), J = izohlar(H, () => pinlar());

  /* ---------- yuqori chiziq ---------- */
  const nm = h('b'), nk = h('small'), kp = h('div', { class: 'bgkp' }), KB: Record<string, HTMLElement> = {}; for (const [k, t] of [['yash', 'yashil'], ['toj', 'toj qoplami'], ['dar', 'daraxt'], ['kam', 'kamchilik']] as const) { KB[k] = h('b'); kp.append(k === 'kam' ? h('button', { type: 'button', id: 'bgKam', onclick: () => { qadamga(5); } }, KB[k], h('span', {}, tr(t))) : h('span', {}, KB[k], h('span', {}, tr(t)))); }
  const tg = (ik: string, t: string, id: string, fn: () => void): HTMLButtonElement => ib(ik, t, fn, { id, 'aria-pressed': 'false' }) as HTMLButtonElement;
  const orqa = ib(IK.orqaga, tr('Qaytarish'), () => { sel = null; gur = null; K.qayt(); }, { id: 'bgOrqaga' }) as HTMLButtonElement, qb = tg(IK.qalam, tr('Barmoq bilan chizish'), 'bgQalam', () => qalamQoy(!qalamda)), kb = tg(IK.kesim, tr('Kesim'), 'bgKesimB', () => kesimQoy(!kes.bor)), hb = tg(IK.hajm, tr('Hajmli koʻrinish'), 'bgHajm', () => { EL[qad] = X!.S.el > 80 ? 57 : 90; kolar(); X!.uch(sof(KO[qad]), 520); belgilar(); });
  H.root.append(el); el.append(sah); const vin = vinoska(el);
  el.append(h('header', { class: 'tel-ust' }, ib(IK.chap, tr('Orqaga'), () => H.chiqish(), { id: 'bgOrqa' }), h('button', { type: 'button', class: 'tel-nom', id: 'bgNom', onclick: () => { const L = hovliTanlov(K, () => O.yop()); if (L.length) O.och(L); } }, nm, nk), kp, h('div', { class: 'chong' }, orqa, qb, kb, hb, ib(IK.nuqta, tr('Yana'), () => menyu(), { id: 'bgMenyu' }))));
  function qalamQoy(b: boolean): void { qalamda = b; qb.setAttribute('aria-pressed', String(b)); el.classList.toggle('qalamda', b); if (b) { if (qad !== 5 && qad !== 6) qadamga(5); toast(tr(qad === 6 ? 'Qator uchun chiziq, guruh uchun aylana chizing' : 'Yoʻl uchun chiziq, zona uchun aylana chizing')); } }
  function menyu(): void { const q = (t: string, ik: string, id: string, fn: () => void): HTMLElement => h('button', { type: 'button', class: 'tel-qt', id, onclick: () => { O.yop(); fn(); } }, svgIcon(ik), h('span', { class: 'm' }, h('b', {}, t))); O.och([q(tr('Rejani rasm qilib ulashish'), IK.ulash, 'bgRasm', () => void rejaUlash(el, H.site()?.name ?? '')), q(tr(isDark() ? 'Kunduzgi koʻrinish' : 'Tungi koʻrinish'), isDark() ? IK.quyosh : IK.oy, 'bgMavzu', () => toggleTheme()), q(tr('Toʻliq koʻrinish'), IK.ekran, 'bgToliq', () => H.toliqKor())]); }
  function kpi(): void { const v = V(), L = K.kamchi().length, P_ = H.ekish(); KB.yash.textContent = v ? `${fmt(v.m.greenPct, 1)} %` : '–'; KB.yash.classList.toggle('fail', !!v && v.m.greenPct < H.norma().yashil); KB.toj.textContent = P_ ? `${fmt(P_.canopy1, 1)} %` : '–'; KB.dar.textContent = String(M().dar.filter(t => M().tur[t.t].g !== 'buta').length); KB.kam.textContent = String(L); KB.kam.classList.toggle('fail', L > 0); }

  /* ---------- qadam chizgʻichi ---------- */
  const chT = h('i', { class: 'ch' }), qn = h('span', { class: 'qn' }), QB = QADAM.map(([n, ik], i) => h('button', { type: 'button', 'data-q': i, tabindex: -1, 'aria-label': tf('${n}-qadam: ${m}', { n: i + 1, m: tr(n) }) }, svgIcon(ik))), qdm = h('div', { class: 'bgqd', role: 'slider', tabindex: 0, 'aria-label': tr('Qadamlar'), 'aria-valuemin': 1, 'aria-valuemax': 10 }, chT, ...QB, qn); el.append(qdm);
  { let bos = false, sudr = false, x0 = 0, y0 = 0; const joy = (e: PointerEvent): number => { const r = qdm.getBoundingClientRect(); return chek((tik() ? (e.clientX - r.left) / r.width : (e.clientY - r.top) / r.height) * 10 - .5, 0, 9); };
    qdm.addEventListener('pointerdown', e => { if (!X || !K.M()) return; bos = true; sudr = false; x0 = e.clientX; y0 = e.clientY; try { qdm.setPointerCapture(e.pointerId); } catch { /* */ } });
    qdm.addEventListener('pointermove', e => { if (!bos || (!sudr && Math.hypot(e.clientX - x0, e.clientY - y0) < 8)) return; if (!sudr) { sudr = true; tark(); qk?.(); qk = null; X!.tox(); } p = joy(e); holatQoy(p); qdmChiz(true); });
    const t = (e: PointerEvent): void => { if (!bos) return; bos = false; const i = Math.round(joy(e)); if (!sudr) { qadamga(i); return; } const a = p; qad = i; kirdi(i); panel(); qk = yur(260, u => { p = a + (i - a) * u; holatQoy(p); qdmChiz(); }); }; qdm.addEventListener('pointerup', t); qdm.addEventListener('pointercancel', t);
    qdm.addEventListener('keydown', e => { const d = ({ ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 } as Num)[e.key]; if (d && X) { e.preventDefault(); qadamga(chek(qad + d, 0, 9)); } }); }
  function qdmChiz(yozuv = false): void { const i = Math.round(p), t = tik(); QB.forEach((b, n) => { b.classList.toggle('bor', n <= p + .3); b.classList.toggle('shu', n === i); }); chT.style.transform = `scale${t ? 'X' : 'Y'}(${(p + .5) / 10})`; qdm.setAttribute('aria-valuenow', String(i + 1)); qdm.setAttribute('aria-valuetext', tr(QADAM[i][0])); qn.textContent = tr(QADAM[i][0]); qn.classList.toggle('bor', yozuv); qn.style.left = t ? `${(p + .5) * 10}%` : ''; qn.style.top = t ? '' : `${(p + .5) * 10}%`; }

  /* ---------- vaqt tasmasi va kesim ---------- */
  const vb = h('b'), vs = h('small'), vj = h('div', { class: 'bgvj' }), vseg = h('div', { class: 'tel-seg', role: 'group', 'aria-label': tr('Tasma') }, ...([['oy', 'Fasl'], ['yil', 'Oʻsish']] as const).map(([k, t]) => h('button', { type: 'button', 'data-r': k, 'aria-pressed': String(k === rej), onclick: () => { rej = k; vseg.querySelectorAll<HTMLElement>('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.r === k))); vaqt(); } }, tr(t)))), vq = h('div', { class: 'bgv' }, h('div', { class: 'bgvb' }, vb, vs), vj, vseg);
  const ksc = h('canvas'), ksl = h('span', { class: 'bgkl' }), ks = h('div', { class: 'bgks', 'aria-label': tr('Kesim A–A') }, ksc, ksl), ka = h('div', { class: 'bgka', role: 'slider', tabindex: 0, 'aria-label': tr('Kesim chizigʻi') }, h('i', {}, 'A')); el.append(ks, vq, ka); let tm: Tasma | null = null, st: Tasma | null = null;
  const vaqtTur = (i: number): 'soat' | 'yil' | null => (i === 2 ? 'soat' : i >= 4 && i <= 6 ? 'yil' : null), KSB = (i: number): boolean => i === 2 || (i >= 4 && i <= 8), ksB = (): number => (tik() ? 168 : 190);
  const oyQoy = (v: number): void => { OY = v; X!.S.oy = v; if (qad !== 2) X!.S.kun = kunRaqam(v); X!.chiz(); vaqtM(); kq?.chiz(v, YIL); };
  function vaqt(): void {
    const t = vaqtTur(qad); el.classList.toggle('vaqtli', !!t); if (!t) return; vseg.hidden = t !== 'yil';
    if (t === 'soat') { st ??= soatTasma({ M, kun: () => X!.S.kun, v: SOAT, id: 'bgSoat', ozgar: v => { SOAT = v; X!.S.soat = v; X!.chiz(); vaqtM(); soyaM(); } }); st.boya(); vj.replaceChildren(st.el); }
    else if (rej === 'oy') { tm ??= yilTasma({ M, qator: () => qatorlar(M()), v: OY, id: 'bgYil', nom: tr('Fasl'), bal: 40, ozgar: oyQoy }); tm.boya(); tm.qoy(OY); vj.replaceChildren(tm.el); }
    else vj.replaceChildren(chizgich({ min: 0, max: 20, v: YIL, kat: 26, har: 5, id: 'yil', nom: tr('Ekilganidan keyingi yil'), birlik: '', ozgar: v => { YIL = v; X!.S.yil = v; X!.chiz(); vaqtM(); kq?.chiz(OY, v); } }));
    vaqtM();
  }
  let tojK: [unknown, number, number] = [null, -1, 0]; const toj = (y: number): number => { if (tojK[0] !== K.M() || tojK[1] !== y) tojK = [K.M(), y, tojUlush(M(), y) * 100]; return tojK[2]; };
  function vaqtM(): void { if (qad === 2) { vb.textContent = soatY(X!.S.soat); vs.textContent = tf('soyada ${n} %', { n: Math.round(uySoya(M(), X!.S.soat, X!.S.kun) * 100) }); } else if (rej === 'oy') { vb.textContent = sana(OY); vs.textContent = ahvol(M(), OY); } else { vb.textContent = YIL ? tf('${n}-yil', { n: YIL }) : tr('Ekilgan kuni'); vs.textContent = tf('Toj qoplami ${n} %', { n: fmt(toj(YIL), YIL < 8 ? 1 : 0) }); } }
  function kesimQoy(b: boolean, jim = false): void { if (b && !kes.bor) { const m = M().bb; if (!ichida(M().site, kes.x, kes.y)) { kes.x = (m[0] + m[2]) / 2; kes.y = (m[1] + m[3]) / 2; } } kes.bor = b; el.classList.toggle('kesimli', b); kolar(); belgilar(); if (!jim) X!.uch(sof(KO[qad]), 520); else X!.chiz(); }
  const chuq = (): number => { const a = X!.S.th * Math.PI / 180; return -kes.x * Math.sin(a) + kes.y * Math.cos(a); }, kesSur = (dy: number): void => { const s = X!.s; s.tayyor(); const x = s.X(kes.x, kes.y), y = s.Y(kes.x, kes.y), g = s.yerda(x, y + dy), m = M().bb; kes.x = chek(g[0], m[0], m[2]); kes.y = chek(g[1], m[1], m[3]); X!.chiz(); };
  function kesimChiz(): void {
    if (!kes.bor || !ks.offsetWidth || !X || !K.M()) return; const w = ks.offsetWidth, b = ks.offsetHeight, d = Math.min(2.5, (devicePixelRatio || 1) * 1.2), c = ksc.getContext('2d')!; if (ksc.width !== Math.round(w * d) || ksc.height !== Math.round(b * d)) { ksc.width = Math.round(w * d); ksc.height = Math.round(b * d); } c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, w, b);
    kesimChizma(c, M(), w, b, X.s, chuq(), { ox: ks.offsetLeft, past: 30, nur: qad === 2, qogoz: hx(isDark() ? '161617' : 'ffffff') }); ksl.textContent = tf('A–A, ${n} qarab', { n: taraf(X.S.th).toLowerCase() }); ka.style.transform = `translate(${chapq && !tik() ? W() - QCH - 58 : tik() ? 14 : QCH + 14}px,${(X.s.Y(kes.x, kes.y) - 22).toFixed(1)}px)`;
  }
  imo(ka, { bos: () => X?.tox(), sur: (_, dy) => kesSur(dy) }); ka.addEventListener('keydown', e => { const d = ({ ArrowUp: -8, ArrowDown: 8 } as Num)[e.key]; if (d) { e.preventDefault(); kesSur(d); } });

  /* ---------- sahna holatlari ---------- */
  const past = (): number => (vaqtTur(qad) ? VQ : 0) + (kes.bor && KSB(qad) ? ksB() : 0);
  function chet(): [number, number, number, number] { if (tik()) return [UST + 22, 26, TIKYON + 56 + past() + 20, 26]; const a = YON + 26, b = QCH + 26; return [UST + 26, chapq ? b : a, past() + 24, chapq ? a : b]; }
  const sof = (k: Kadr): Partial<Holat> => { const { _el, ...q } = k; void _el; return q; };
  function kolar(): void {
    if (!X || !B() || !K.M()) return; const c = chet(), bb = M().bb, k = (i: number, el0: number, th: number, s: Partial<Holat>): Kadr => { const e = EL[i] ?? el0; return { ...X!.sig([...bb, e > 80 ? 0 : 12], c, e, th), qirq: 3, uySoya: 0, dar: 1, loy: 1, zon: 1, mr: 1, tarm: 0, chiroq: 0, oqlar: 0, yozuv: 1, tun: isDark() || (i === 7 && tunq) ? 1 : 0, ...s, _el: e }; };
    KO = [k(0, 56, -24, { qirq: 40, uySoya: 1, dar: 0, loy: 0, zon: 0, yozuv: 0 }), k(1, 90, 0, { dar: 0, loy: 0, zon: 0 }), k(2, 90, 0, { dar: 0, loy: 0, zon: 0, uySoya: 1, yozuv: 0 }), k(3, 90, 0, { dar: .25 }), k(4, 57, 0, {}), k(5, 90, 0, { dar: .4, oqlar: 1 }), k(6, 57, 0, {}), k(7, 90, 0, { dar: .3, tarm: 1, chiroq: 1 }), k(8, 57, 0, { yozuv: 0 }), k(9, 90, 0, {})];
  }
  const ara = (a: Num, b: Num, t: number, S: Num, f: Num = {}, u = 0): void => { for (const z in a) if (z !== '_el') S[z] = (z === 'k' ? Math.exp(Math.log(a.k) + Math.log(b.k / a.k) * t) : a[z] + (b[z] - a[z]) * t) + (f[z] ?? 0) * u; };
  function holatQoy(q: number): void { const i = Math.min(8, Math.floor(q)), t = q - i; ara(KO[i] as unknown as Num, KO[i + 1] as unknown as Num, t * t * (3 - 2 * t), X!.S as unknown as Num); varaqKor(); X!.chiz(); }
  function qadamga(i: number, ms?: number, bitdi?: () => void): void {
    if (!X || !K.M()) return; tark(); qk?.(); X.tox(); const a = p, S = X.S as unknown as Num, f: Num = {}; qad = i; kolar(); const z = KO[Math.round(a)] as unknown as Num; for (const k in z) if (k !== '_el') f[k] = S[k] - z[k]; kirdi(i); panel();
    qk = yur(ms ?? 560 + 110 * Math.abs(i - a), t => { p = a + (i - a) * t; const q = Math.min(8, Math.floor(p)); ara(KO[q] as unknown as Num, KO[q + 1] as unknown as Num, p - q, S, f, (1 - t) ** 2); varaqKor(); X!.chiz(); qdmChiz(); }, bitdi);
  }
  function belgilar(): void { orqa.disabled = !K.qaytsa(); kb.setAttribute('aria-pressed', String(kes.bor)); hb.setAttribute('aria-pressed', String((KO[qad]?._el ?? 90) < 80)); kb.disabled = !KSB(qad); hb.disabled = qad === 9; qb.disabled = qad === 9; }
  function kirdi(i: number): void { if (!KSB(i) && kes.bor) { kes.bor = false; el.classList.remove('kesimli'); kolar(); } if (i !== 7) tunq = false; if (i !== 5 && i !== 6 && qalamda) qalamQoy(false); X!.S.kun = i === 2 ? KUNLAR[kun][0] : kunRaqam(OY); X!.S.soat = i === 2 ? SOAT : 11; vaqt(); belgilar(); el.classList.toggle('izohli', i === 5 || i === 6); }
  function tark(): void { sel = null; gur = null; kq = null; qsu = 0; kor = null; vin.uz(); if (X) Object.assign(X.S, { tanl: -1, xira: 0, tur: null, zona: null, zonaT: null, tarmK: qad === 7 ? tarmK : null }); }

  /* ---------- panel ---------- */
  const tn = h('div', { class: 'yon-t' }), yon = h('aside', { class: 'yon', 'aria-label': tr('Qadam sozlamalari') }, tn); el.append(yon, kut); let panelK = '';
  type Bola = HTMLElement | null | false | undefined; const olin = (q: Bola[]): HTMLElement[] => q.filter((x): x is HTMLElement => !!x);
  /** ikki ustun: yotiqda ustma-ust, tikda yonma-yon */
  function qoy(kalit: string, bosh: HTMLElement, ...U: Bola[][]): void { const s = kalit === panelK ? tn.scrollTop : 0, yangi = kalit !== panelK; panelK = kalit; tn.replaceChildren(bosh, h('div', { class: `bgus${U.length < 2 ? ' bir' : ''}` }, ...U.map(u => h('div', {}, ...olin(u))))); tn.dataset.p = kalit; tn.scrollTop = s; if (yangi && !sokin()) tn.animate([{ opacity: 0, transform: tik() ? 'translateY(8px)' : 'translateX(10px)' }, { opacity: 1, transform: 'none' }], { duration: 220, easing: 'cubic-bezier(.2,.8,.2,1)' }); }
  const sarl = (m: string, ong?: Bola): HTMLElement => h('div', { class: 'tel-sr' }, h('h2', {}, m), ong || null), yopB = (): HTMLElement => ib(IK.yop, tr('Yopish'), () => { yop(); }, { id: 'bgYop' }), gu = (t: string): HTMLElement => h('div', { class: 'tel-guruh' }, tr(t)), amal = (...q: Bola[]): HTMLElement => h('div', { class: 'tel-amal' }, ...olin(q));
  const qt = (n: string, i: string | null, o: string | HTMLElement | null, fn?: ((e: Event) => void) | null, a: Record<string, unknown> = {}): HTMLElement => h(fn ? 'button' : 'div', { ...(fn ? { type: 'button', onclick: fn } : {}), class: 'tel-qt', ...a }, h('span', { class: 'm' }, h('b', {}, n), i ? h('small', {}, i) : null), o === null ? null : h('span', { class: 'o' }, o));
  const chq = (ok: boolean, n: string, o: string, i: string | null = null): HTMLElement => h('div', { class: 'tel-qt' }, h('i', { class: `chh${ok ? '' : ' yoq'}` }, svgIcon(ok ? IK.ok : IK.diqqat)), h('span', { class: 'm' }, h('b', {}, n), i ? h('small', {}, i) : null), o ? h('span', { class: 'o' }, o) : null);
  /** tanlangan narsadan panel sarlavhasigacha ingichka chiziq */
  const bogla = (f: () => [number, number], e: HTMLElement): void => vin.bogla(f, () => { const a = e.getBoundingClientRect(), b = el.getBoundingClientRect(), y = yon.getBoundingClientRect(); return tik() ? [a.left - b.left + 40, y.top - b.top] : [(chapq ? y.right : y.left) - b.left, a.top - b.top + 16]; });
  function yop(): void { tark(); kolar(); panel(); X!.uch(sof(KO[qad]), 420); }
  function panel(): void {
    if (!X || !K.M()) return; if (gur) { guruhP(); return; } if (sel) { const s = sel; if (s.t === 'dar') { const t = M().dar.find(d => Math.hypot(d.x - s.x, d.y - s.y) < .4); if (t) { daraxtP(t); return; } } else if (s.t === 'blk') { if (V()?.blocks?.some(b => b.id === s.id)) { blokP(s.id); return; } } else if (s.t === 'yol') { if (yollar().some(y => y.ref === s.ref)) { yolP(s.ref); return; } } else if (s.t === 'zona') { if (H.tahrirlar()[s.j]?.t === 'zone') { zonaP(s.j); return; } } else if (s.t === 'kam') { const k = K.kamchi().find(q => q.id === s.id); if (k) { kamP(k); return; } } else return; tark(); }
    PN[qad](); X.chiz();
  }
  const kutQ = (): HTMLElement => h('div', { class: 'bgkq' }, kutYoz(H.band() || tr('Hisoblanmoqda…')));

  /* 1. Topshiriq */
  const PN: (() => void)[] = [() => {
    const T = H.topshiriq(), m = M(), f = m.B.map(b => b.f).filter(Boolean), ms = Number(V()?.qc?.map(q => /^Aholi/.test(q.k) ? q.v.replace(/\D/g, '') : '').join('') ?? 0), goal = h('textarea', { class: 'tel-kirit', id: 'bgMaqsad', rows: 2, placeholder: tr('Masalan: soyali sayr joyi, bolalar koʻz oldida'), 'aria-label': tr('Maqsad') }) as HTMLTextAreaElement; goal.value = T.goal; goal.onchange = () => H.topshiriqYoz({ goal: goal.value.trim() });
    const ch = h('div', { class: 'bgch' }, ...FOYDA.map(([k, n]) => h('button', { type: 'button', class: 'chcp', 'data-f': k, 'aria-pressed': String(T.users.includes(k)), onclick: (e: Event) => { const U = H.topshiriq().users, b = !U.includes(k); H.topshiriqYoz({ users: b ? [...U, k] : U.filter(x => x !== k) }); (e.currentTarget as HTMLElement).setAttribute('aria-pressed', String(b)); tebran(5); } }, tr(n))));
    qoy('0', sarl(tr('Topshiriq')), [qt(tr('Hovli'), f.length ? tf('${n} bino, ${f} qavat', { n: m.B.length, f: Math.min(...f) === Math.max(...f) ? String(f[0]) : `${Math.min(...f)}–${Math.max(...f)}` }) : null, tf('${n} ga', { n: fmt(yuza(m.site) / 1e4, 2) })), ms ? qt(tr('Aholi'), null, fmt(ms)) : null, gu('Kimlar uchun'), ch], [gu('Maqsad'), goal, gu('Byudjet chegarasi'), chizgich({ min: 0, max: 200, v: Math.round((T.budget ?? 0) / BYUD), kat: 11, har: 20, bel: 4, id: 'byudjet', nom: tr('Byudjet chegarasi'), birlik: '', yoz: v => (v ? tf('${n} mln', { n: fmt(v * BYUD) }) : tr('Chegarasiz')), ozgar: (v, o) => { if (o) H.topshiriqYoz({ budget: v ? v * BYUD : null }); } })]);
  }, () => {
    /* 2. Mavjud holat */
    const v = V(), A = H.tahlil(), m = M(), Z = (['bolalar', 'sport_mavjud', 'xojalik', 'yongin'] as const).filter(k => v?.prog[k]?.length), NZ: Record<string, string> = { bolalar: 'Bolalar maydoni', sport_mavjud: 'Sport maydoni', xojalik: 'Xoʻjalik maydonchasi', yongin: 'Yongʻin yoʻlagi' };
    const R = Z.map(k => qt(tr(NZ[k]), null, `${fmt(mpYuza(v!.prog[k]))} m²`, e => { const b = X!.S.zona !== k; X!.S.zona = b ? k : null; R.forEach(r => r.setAttribute('aria-pressed', String(b && r === e.currentTarget))); const z = m.zona.find(q => q.k === k); if (b && z) { const o = orta(z.p[0]); bogla(() => [X!.s.X(...o), X!.s.Y(...o)], e.currentTarget as HTMLElement); } else vin.uz(); X!.chiz(); }, { 'data-z': k, 'aria-pressed': 'false' }));
    qoy('1', sarl(tr('Mavjud holat')), [...R, !R.length && h('p', { class: 'tel-nt' }, tr('Master rejada bu hovlida maydoncha yoʻq'))], [v?.gates.length ? qt(tr('Kirishlar'), null, String(v.gates.length), () => puls()) : null, qt(tr('Mavjud daraxtlar'), null, String(m.eski.length)), A ? qt(tr('Yer nishabi'), tr('oʻrtacha'), `${fmt(A.relief.slopeMed, 1)} %`) : null, A && A.pop.r300 ? qt(tr('300 m ichida yashaydi'), null, fmt(A.pop.r300)) : null, amal(tugma(tr('Master rejada ochish'), () => H.chiqish()))]);
  }, () => {
    /* 3. Tahlil */
    const G = quyoshTori(M(), KUNLAR[kun][0]), sg = h('div', { class: 'bgch ikki' }, ...KUNLAR.map(([d, n], i) => h('button', { type: 'button', class: 'chcp', 'data-kun': d, 'aria-pressed': String(i === kun), onclick: () => { kun = i; const a = X!.S.kun; panel(); yur(600, t => { X!.S.kun = a + (d - a) * t; X!.chiz(); }, () => { st?.boya(); vaqtM(); soyaM(); }); } }, n.replace(/-(.+)/, (_, o: string) => `-${tr(o)}`))));
    const lg = h('div', { class: 'bglg', hidden: !qsu }, h('i'), h('span', {}, '0'), h('span', {}, '5'), h('span', {}, tr('10 soat'))), kr = h('div', { class: 'tel-seg', role: 'group', 'aria-label': tr('Koʻrinish') }, ...([[0, 'Soya'], [1, 'Quyosh soati']] as const).map(([v, t]) => h('button', { type: 'button', 'data-qs': v, 'aria-pressed': String(!!qsu === !!v), onclick: () => { kr.querySelectorAll<HTMLElement>('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.qs === String(v)))); lg.hidden = !v; const a = qsu; yur(420, e => { qsu = a + (v - a) * e; X!.S.uySoya = 1 - qsu; X!.chiz(); }); } }, tr(t))));
    SM.b = h('b'); SM.s = h('p', { class: 'tel-nt' }); qoy('2', sarl(tr('Tahlil')), [h('div', { class: 'bgmb' }, SM.b, h('span', {}, tr('hovli soyada'))), SM.s, kr, lg, gu('Kun'), sg], [qt(tr('Kun boʻyi quyosh'), tr('hovli boʻylab oʻrtacha'), tf('${n} soat', { n: fmt(G.m, 1) })), qt(tr('2 soatdan kam quyosh'), tr('soyaga chidamli oʻsimlik kerak'), `${Math.round(G.oz * 100)} %`), amal(tugma(tr('Kunni koʻrsatish'), () => { const c = kunChiq(X!.S.kun); st!.qoy(c[0]); SOAT = X!.S.soat = c[0]; st!.bor(c[1], 4600); }, { ik: IK.quyosh, id: 'bgKunYur' }))]); soyaM();
  }, () => {
    /* 4. Dastur: meʼyor va yangi elementlar */
    const v = V(); if (!v) { qoy('kut', sarl(tr('Dastur')), [kutQ()]); return; } const bl = v.blocks ?? [];
    const U = (v.qc ?? []).flatMap(q => { const m = /^([\d ]+) \/ ([\d ]+) m²$/.exec(q.v); if (!m) return []; const a = +m[1].replace(/ /g, ''), b = +m[2].replace(/ /g, ''), o = Math.max(b * 1.18, a) || 1; return [h('div', { class: 'bgu' }, h('span', {}, tr(q.k)), h('b', { class: a < b * .99 ? 'fail' : '' }, `${fmt(a)} / ${fmt(b)}`), h('div', { class: 'bgul' }, h('i', { class: a < b * .99 ? 'kam' : '', style: `width:${Math.min(100, a / o * 100)}%` }), h('em', { style: `left:${b / o * 100}%` })))]; });
    const E = EL_GROUPS.slice(0, 3).map(([g, ks]) => h('div', {}, gu(g), h('div', { class: 'bgpt el' }, ...ks.map(k => { const d = ELEM[k], e = d.w / d.d, w = Math.min(54, 40 * e), b = h('button', { type: 'button', class: 'bgpk', 'data-el': k, 'aria-label': tf('${n}, rejaga suring', { n: tr(d.n) }) }, h('i', { class: 'bgmy' }, h('i', { style: `width:${w}px;height:${w / e}px` })), h('span', {}, tr(d.n)), h('small', {}, `${fmt(d.w, d.w % 1 ? 1 : 0)} × ${fmt(d.d, d.d % 1 ? 1 : 0)} m`)); olib(b, () => ({ tur: 'el', k, x: 0, y: 0, X: '' }), () => toast(tr('Rejaga surib olib boring'))); return b; }))));
    qoy('3', sarl(tr('Dastur')), [U.length ? h('div', { class: 'tel-guruh' }, tr('Bor / kerak, m²')) : null, ...U, bl.length ? gu('Rejadagi elementlar') : null, ...bl.map(b => qt(tr(ELEM[b.el].n), null, `${fmt(ELEM[b.el].w * ELEM[b.el].d)} m²`, () => qadamga(5, undefined, () => blokOch(b.id)), { 'data-blk': b.id }))], E);
  }, () => {
    /* 5. Konsepsiya: uch variant */
    const Q = H.V(); if (!Q) { qoy('kut', sarl(tr('Konsepsiya')), [kutQ()]); return; } const t0 = H.tanlangan(), tan = kor?.k ?? t0;
    const R = (['A', 'B', 'C'] as const).filter(k => Q[k]).map(k => { const cv = h('canvas') as HTMLCanvasElement, v = Q[k]; void mini(cv, k); return h('button', { type: 'button', class: 'bgvk', 'data-var': k, 'aria-pressed': String(k === tan), onclick: () => { if ((kor?.k ?? t0) === k) return; tebran(5); void korsat(k); } }, cv, h('span', {}, h('b', {}, tr(v.name)), h('small', {}, tf('yashil ${n} %', { n: fmt(v.m.greenPct, 1) })), h('small', {}, tf('${n} element', { n: (v.blocks ?? []).length })))); });
    qoy('4', sarl(tr('Konsepsiya')), [h('div', { class: 'bgvv' }, ...R), tan === t0 ? h('p', { class: 'bgtn' }, svgIcon(IK.ok), tr('Tanlangan')) : amal(tugma(tr('Shu variantni tanlash'), () => { kor = null; H.variant(tan as 'A' | 'B' | 'C'); K.yangila(); }, { q: true, id: 'bgVarTanla' }))]);
  }, () => {
    /* 6. Master reja */
    const v = V(); if (!v) { qoy('kut', sarl(tr('Master reja')), [kutQ()]); return; } const E = H.tahrirlar(), yo = yollar(), L = K.kamchi(), Y = K.joyida();
    qoy('5', sarl(tr('Master reja')), [...(v.blocks ?? []).map(b => qt(tr(ELEM[b.el].n), null, `${fmt(ELEM[b.el].w, ELEM[b.el].w % 1 ? 1 : 0)} × ${fmt(ELEM[b.el].d, ELEM[b.el].d % 1 ? 1 : 0)} m`, () => blokOch(b.id), { 'data-blk': b.id })), ...yo.filter(y => y.ref[0] === 'a').map((y, i) => qt(tf('${n}-yangi yoʻl', { n: i + 1 }), null, `${fmt(uzun(y.l))} m`, () => yolOch(y.ref), { 'data-yol': y.ref })), ...E.flatMap((e, j) => (e.t === 'zone' ? [qt(tr(ZONE_N[e.kind]), tr('qoʻlda chizilgan'), `${fmt(yuza(tekis(e.ring)))} m²`, () => zonaOch(j), { 'data-zona': j })] : [])), qt(tr('Yoʻllar uzunligi'), null, `${fmt(yo.reduce((s, y) => s + uzun(y.l), 0))} m`), amal(tugma(tr('Yoʻl yoki zona chizish'), () => qalamQoy(!qalamda), { ik: IK.qalam, id: 'bgChiz' }))],
      [h('div', { class: 'tel-guruh' }, L.length ? tf('${n} ta kamchilik', { n: L.length }) : tr('Kamchilik yoʻq')), ...L.map(k => kamQator(k, () => kamOch(k))), Y.length ? gu('Joyida') : null, ...Y.map(joyQator)]);
  }, () => ekishP(), () => tarmoqP(), () => narxP(), () => albomP()];
  const SM: { b?: HTMLElement; s?: HTMLElement } = {}; function soyaM(): void { if (qad !== 2 || !SM.b || !X) return; SM.b.textContent = `${Math.round(uySoya(M(), X.S.soat, X.S.kun) * 100)} %`; SM.s!.textContent = tf('quyosh balandligi ${n}°', { n: fmt(Math.max(0, quyosh(X.S.soat, X.S.kun).bal)) }); }
  let pul = 0; function puls(): void { yur(1500, t => { pul = t; X!.chiz(); }, () => { pul = 0; X!.chiz(); }); }

  /* variantlar: kichik reja va kattasini oldindan koʻrish. Ekish rejasi har variantga bir marta hisoblanadi */
  const VM = new Map<Variant, Promise<Mdl>>(); function varModel(k: string): Promise<Mdl> { const v = H.V()![k]; let q = VM.get(v); if (!q) { q = k === H.tanlangan() && K.M() ? Promise.resolve(M()) : H.boshqaEkish(k as 'A').then(g => modelYasa(H, v, g, null)); if (VM.size > 6) VM.clear(); VM.set(v, q); } return q; }
  async function mini(cv: HTMLCanvasElement, k: string): Promise<void> { const m = await varModel(k); if (!tirik) return; const s = chizuvchi(cv, () => m, () => false), b = m.bb, en = 96; s.olcham(en, en, 2.5); Object.assign(s.S, { k: en * .94 / Math.max(b[2] - b[0], b[3] - b[1]), cx: (b[0] + b[2]) / 2, cy: (b[1] + b[3]) / 2, el: 90, th: 0, oy: OY, yil: YIL, kun: kunRaqam(OY), soya: 0, yozuv: 0, tun: isDark() ? 1 : 0 }); s.draw(); }
  function erish(f: () => void): void { const a = sah.querySelector<HTMLCanvasElement>('canvas.bgx'); if (!a || sokin()) { f(); return; } const q = h('canvas', { class: 'bger' }) as HTMLCanvasElement; q.width = a.width; q.height = a.height; q.getContext('2d')!.drawImage(a, 0, 0); a.after(q); f(); q.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 420, easing: 'ease-out' }).onfinish = () => q.remove(); }
  async function korsat(k: string): Promise<void> { const m = k === H.tanlangan() ? null : await varModel(k); if (qad !== 4 || !tirik) return; erish(() => { kor = m ? { k, M: m } : null; X!.chiz(); }); panel(); }

  /* ---------- 6-qadam: element, yoʻl, zona, kamchilik ---------- */
  const yollar = (): { ref: string; l: Tekis; w: number; g: XY[] }[] => (V()?.paths ?? []).map((q, i) => ({ ref: q.ref ?? `o${i}`, l: tekis(q.g), w: q.w, g: q.g }));
  const blok = (id: string) => V()?.blocks?.find(b => b.id === id), halqaB = (id: string): Tekis => { const b = blok(id)!, s = X!.S.sur[id] ?? [0, 0]; return tekis(blockRing(b)).map((q, i) => q + s[i % 2]); };
  function blokOch(id: string): void { tark(); sel = { t: 'blk', id }; panel(); } function yolOch(ref: string): void { tark(); sel = { t: 'yol', ref }; panel(); } function zonaOch(j: number): void { tark(); sel = { t: 'zona', j }; panel(); } function kamOch(k: Kam): void { tark(); sel = { t: 'kam', id: k.id }; panel(); X!.uch(X!.sig(k.d?.length ? chegara(k.d, 12) : M().bb, chet(), 90, 0), 640); }
  /** maydoncha joyi: hovli ichida, boshqa maydoncha, uy va daraxtga tegmaydi */
  function joyQ(r: Tekis, siz: string | null): { n: string; o: string; ok: boolean }[] {
    const m = M(), P_ = juft(r), c = orta(r), Q = [...P_, c], dv = Math.min(...P_.map(q => devorgacha(m, q[0], q[1]))), n = m.dar.filter(t => m.tur[t.t].g !== 'buta' && ichida(r, t.x, t.y)).length, us = m.zona.some(z => z.k !== 'otloq' && z.k !== 'botqoq' && !(siz && z.id === siz) && (Q.some(q => polida(z.p, q[0], q[1])) || [...juft(z.p[0]), orta(z.p[0])].some(q => ichida(r, q[0], q[1]))));
    return [{ n: tr('Uy devorigacha'), o: `${fmt(dv, 1)} m`, ok: dv > .5 }, { n: tr('Hovli chegarasi'), o: Q.every(q => ichida(m.site, q[0], q[1])) ? tr('ichida') : tr('tashqarida'), ok: Q.every(q => ichida(m.site, q[0], q[1])) }, { n: tr('Boshqa maydoncha'), o: us ? tr('ustida') : tr('tegmaydi'), ok: !us }, { n: tr('Daraxtlar'), o: n ? tf('${n} ta ichida', { n }) : tr('tegmaydi'), ok: !n }];
  }
  let blokY: (() => void) | null = null;
  function blokP(id: string): void {
    const b = blok(id)!, d = ELEM[b.el], T = h('div'), bo = sarl(tr(d.n), yopB()); blokY = () => T.replaceChildren(...joyQ(halqaB(id), id).map(q => chq(q.ok, q.n, q.o))); blokY();
    X!.S.zonaT = d.zone; const bur = (g: number): void => { K.qosh([{ t: 'blk', id, a: b.a + g * Math.PI / 180 }]); tebran(8); };
    qoy(`blk:${id}`, bo, [h('p', { class: 'tel-nt' }, `${fmt(d.w, d.w % 1 ? 1 : 0)} × ${fmt(d.d, d.d % 1 ? 1 : 0)} m. ${tr('Rejada ushlab suring')}`), T], [amal(tugma(tr('90° burish'), () => bur(90), { ik: IK.qayta, id: 'bgBur' }), tugma(tr('Olib tashlash'), () => { tark(); K.qosh([{ t: 'blk', id, del: true }]); panel(); }, { ik: IK.ochir, id: 'bgOlib' }))]);
    bogla(() => { const o = orta(halqaB2(id)); return [X!.s.X(...o), X!.s.Y(...o)]; }, bo); X!.chiz();
  }
  let hb2: Tekis = [0, 0, 0, 0]; const halqaB2 = (id: string): Tekis => (blok(id) ? (hb2 = halqaB(id)) : hb2);
  function yolP(ref: string): void {
    const y = yollar().find(q => q.ref === ref)!, yq = M().dar.filter(t => M().tur[t.t].g !== 'buta' && masofa(t.x, t.y, y.l) - y.w / 2 < .7), bo = sarl(ref[0] === 'a' ? tr('Yangi yoʻl') : tr('Yoʻl'), yopB()), j = +ref.slice(1);
    const eni = (v: number): void => { const w = v / 4; K.ozgart(E => { if (ref[0] === 'a') return E.map((e, i) => (i === j && e.t === 'path' ? { ...e, w } : e)); const i = E.findIndex(e => e.t === 'path-set' && e.ref === ref); return i >= 0 ? E.map((e, n) => (n === i ? { ...e, w } as Edit : e)) : [...E, { t: 'path-set', ref, p: yolOrtasi(y.g), w }]; }); };
    X!.S.tur = yq.length ? t => yq.includes(t) : null; qoy(`yol:${ref}`, bo, [chizgich({ min: 4, max: 24, v: chek(Math.round(y.w * 4), 4, 24), kat: 22, har: 4, id: 'yolEni', nom: tr('Yoʻl eni'), birlik: 'm', yoz: v => fmt(v / 4, v % 4 ? 2 : 0), ozgar: (v, o) => { if (o && v !== Math.round(y.w * 4)) eni(v); } }), qt(tr('Uzunligi'), null, `${fmt(uzun(y.l))} m`), chq(!yq.length, tr('Daraxtlar'), yq.length ? tf('${n} ta yaqin', { n: yq.length }) : tr('joyida'), tr('yoʻl chetidan kamida 0,7 m'))],
      [amal(yq.length ? tugma(tr('Daraxtni surish'), () => surish(yq), { q: true }) : null, tugma(tr('Oʻchirish'), () => { tark(); if (ref[0] === 'a') tahrirOl(j); else K.qosh([{ t: 'path-del', i: j, p: yolOrtasi(y.g) }]); panel(); }, { ik: IK.ochir, id: 'bgYolOch' }))]);
    const o = yolOrtasi(y.g); bogla(() => [X!.s.X(...o), X!.s.Y(...o)], bo); X!.chiz();
  }
  /** qoʻshilgan yoʻl yoki zonani olib tashlash: keyingi yoʻllarning havolasi (a<j>) bittaga suriladi */
  const tahrirOl = (j: number): void => K.ozgart(E => E.filter((e, i) => i !== j && !(e.t === 'path-set' && e.ref === `a${j}`)).map(e => (e.t === 'path-set' && e.ref[0] === 'a' && +e.ref.slice(1) > j ? { ...e, ref: `a${+e.ref.slice(1) - 1}` } : e)));
  const ZT: [ZoneKind, string][] = [['gulzor', 'Gulzor'], ['otloq', 'Oʻtloq'], ['maydon', 'Maydoncha']];
  function zonaP(j: number): void {
    const e = H.tahrirlar()[j] as Extract<Edit, { t: 'zone' }>, r = tekis(e.ring), bo = sarl(tr(ZONE_N[e.kind]), yopB());
    qoy(`zona:${j}`, bo, [h('div', { class: 'tel-seg', role: 'group', 'aria-label': tr('Zona turi') }, ...ZT.map(([k, n]) => h('button', { type: 'button', 'data-zt': k, 'aria-pressed': String(k === e.kind), onclick: () => { if (k !== e.kind) K.ozgart(E => E.map((q, i) => (i === j ? { ...e, kind: k } : q))); } }, tr(n)))), qt(tr('Maydoni'), null, `${fmt(yuza(r))} m²`), ...joyQ(r, null).filter((_, i) => i !== 2).map(q => chq(q.ok, q.n, q.o))], [amal(tugma(tr('Oʻchirish'), () => { tark(); tahrirOl(j); panel(); }, { ik: IK.ochir, id: 'bgZonaOch' }))]);
    const o = orta(r); bogla(() => [X!.s.X(...o), X!.s.Y(...o)], bo); X!.chiz();
  }
  function kamP(k: Kam): void {
    const D = k.d ?? [], m = D[0], bb = M().bb, bo = sarl(k.n, yopB()); kamKorsat(X!, k);
    qoy(`kam:${k.id}`, bo, [h('p', { class: 'bgm' }, k.o), k.m ? h('p', { class: 'bgm' }, k.m) : null, k.b ? h('p', { class: 'tel-nt' }, k.b) : null], [amal(k.net ? tugma(tr('Surib berish'), () => { tark(); surish(D); panel(); }, { q: true, id: 'bgSur' }) : k.tur !== undefined && m ? tugma(tr('Almashtirish'), () => daraxtOch(m), { q: true }) : null, tugma(tr('Izoh'), () => izohYoz(m ? [m.x, m.y] : [(bb[0] + bb[2]) / 2, (bb[1] + bb[3]) / 2], k.n), { ik: IK.savol }))]);
    if (m) bogla(() => [X!.s.X(m.x, m.y), X!.s.Y(m.x, m.y)], bo);
  }
  function surish(D: Dar[]): void {
    const Q = D.map(t => ({ t, a: [t.x, t.y] as const, b: yaqinJoy(M(), t) })), ok = Q.filter(j => j.b); if (!ok.length) { toast(tr('5 m ichida mos joy topilmadi')); return; }
    yur(700, v => { for (const j of ok) { j.t.x = j.a[0] + (j.b![0] - j.a[0]) * v; j.t.y = j.a[1] + (j.b![1] - j.a[1]) * v; } X!.chiz(); }, () => { for (const j of ok) { j.t.x = j.a[0]; j.t.y = j.a[1]; } K.sur(ok.map(j => ({ t: j.t, x: j.b![0], y: j.b![1] }))); toast(Q.length > ok.length ? tf('${n} daraxt surildi, ${m} tasiga joy yoʻq', { n: ok.length, m: Q.length - ok.length }) : tf('${n} daraxt surildi', { n: ok.length })); });
  }

  /* ---------- 7. Koʻkalamzorlashtirish ---------- */
  function ekishP(): void {
    const m = M(), P_ = H.ekish(), u = ulush(m), F = [...SUZGICH, ['but', 'Buta', (T: Tur) => T.g === 'buta'] as (typeof SUZGICH)[number]], C: Num = {}; for (const t of m.dar) C[t.t] = (C[t.t] ?? 0) + 1; const pl = h('div', { class: 'bgpt' }); let bel = -1;
    const ch = h('div', { class: 'chtp' }, ...F.map(([k, n]) => h('button', { type: 'button', class: 'chcp', 'data-s': k, 'aria-pressed': String(k === suz), onclick: () => { suz = k; ch.querySelectorAll<HTMLElement>('.chcp').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.s === suz))); toldir(); } }, tr(n))));
    const toldir = (): void => { const f = F.find(q => q[0] === suz)![2]; X!.S.tur = suz === 'ham' ? null : t => f(M().tur[t.t]); X!.chiz(); pl.replaceChildren(...m.tur.filter(f).sort((a, b) => (C[b.i] ?? 0) - (C[a.i] ?? 0)).map(T => { const b = h('button', { type: 'button', class: 'bgpk', 'data-tur': T.l, 'aria-pressed': 'false', 'aria-label': tf('${n}, rejaga suring', { n: T.n }) }, kichik(m, T.i, 60), h('span', {}, T.n), C[T.i] ? h('em', {}, String(C[T.i])) : null); olib(b, () => ({ tur: 'dar', t: T, x: 0, y: 0, X: '' }), () => { bel = bel === T.i ? -1 : T.i; pl.querySelectorAll('.bgpk').forEach(q => q.setAttribute('aria-pressed', String(q === b && bel >= 0))); X!.S.tur = bel < 0 ? null : t => t.t === bel; X!.chiz(); }); return b; })); };
    qoy('6', sarl(tr('Koʻkalamzorlashtirish')), [P_ ? h('div', { class: 'bgf3' }, ...([['Mahalliy', P_.native, true], ['Kam suv', P_.lowWater, true], ['Eng koʻp tur', u.u, u.u <= 10]] as [string, number, boolean][]).map(([n, v, ok]) => h('div', {}, h('b', { class: ok ? '' : 'fail' }, `${fmt(v, v < 20 ? 1 : 0)} %`), h('small', {}, tr(n))))) : null, ch], [pl]); toldir();
  }
  function daraxtOch(t: Dar): void { tark(); sel = { t: 'dar', x: t.x, y: t.y }; const f = (): void => { panel(); }; if (qad !== 6) { const s = sel; qadamga(6, 460, () => { sel = s; panel(); }); } else f(); }
  let daraxtY: (() => void) | null = null;
  function daraxtP(t: Dar): void {
    const m = M(), T = m.tur[t.t], S = X!.S, D = h('div'), bo = sarl(T.n, yopB()), buta = T.g === 'buta'; S.tanl = t.i; S.xira = .5; S.tur = null; kq = qomat(M, t, tik() ? 220 : 264, 200); kq.chiz(OY, YIL);
    daraxtY = () => { const L = joyTekshir(M(), t.x, t.y, t.t, t); D.replaceChildren(...(L.length ? L.slice(0, 3).map(q => chq(false, q[0], q[2] ? `${fmt(q[1], 1)} m` : '', q[2] ? tf('kamida ${n} m', { n: fmt(q[2], 1) }) : null)) : [chq(true, tr('Uy devorigacha'), `${fmt(devorgacha(M(), t.x, t.y), 1)} m`)])); }; daraxtY();
    qoy(`dar:${t.x.toFixed(1)},${t.y.toFixed(1)}:${t.t}`, bo, [h('p', { class: 'bgl' }, T.l), kq.el, xossa(T)], [D, ...(buta ? [] : [gu('Oʻrniga'), h('div', { class: 'chtp bgmq' }, ...muqobil(m, t).map(q => h('button', { type: 'button', 'data-tur': q.l, onclick: () => { K.almashtir(t, q.i); tebran(8); tm?.boya(); sel = { t: 'dar', x: t.x, y: t.y }; yur(460, v => { t.g = v; X!.chiz(); }, () => { delete t.g; X!.chiz(); }); panel(); } }, kichik(m, q.i, 56), h('b', {}, q.n)))), amal(tugma(tr('Izoh'), () => izohYoz([t.x, t.y], T.n), { ik: IK.savol }), tugma(tr('Olib tashlash'), () => { yur(260, v => { t.g = Math.max(.02, 1 - v); X!.chiz(); }, () => { tark(); K.ochir(t); panel(); }); }, { ik: IK.ochir, id: 'bgOlib' }))])]);
    bogla(() => [X!.s.X(t.x, t.y), X!.s.Y(t.x, t.y, osish(T, X!.S.yil) * T.bal * .55)], bo); X!.chiz();
  }
  function joylar(q: Pick<Guruh, 'tur' | 'l' | 'd' | 'T'>): [number, number, boolean][] {
    const O_: [number, number, boolean][] = [], l = q.l, ok = (x: number, y: number): boolean => !joyTekshir(M(), x, y, q.T).length && !O_.some(z => z[2] && Math.hypot(z[0] - x, z[1] - y) < 1);
    if (q.tur === 'qator') { const U = uzun(l), n = Math.max(1, Math.floor(U / q.d)), b0 = (U - n * q.d) / 2; let j = 0, y = 0; for (let i = 0; i <= n; i++) { const a = b0 + i * q.d; while (j + 4 < l.length && y + Math.hypot(l[j + 2] - l[j], l[j + 3] - l[j + 1]) < a) { y += Math.hypot(l[j + 2] - l[j], l[j + 3] - l[j + 1]); j += 2; } const u = Math.hypot(l[j + 2] - l[j], l[j + 3] - l[j + 1]) || 1, t = chek((a - y) / u, 0, 1), x0 = l[j] + (l[j + 2] - l[j]) * t, y0 = l[j + 1] + (l[j + 3] - l[j + 1]) * t; O_.push([x0, y0, ok(x0, y0)]); } return O_; }
    const xs = l.filter((_, i) => !(i % 2)), ys = l.filter((_, i) => i % 2), a0 = Math.min(...xs), a1 = Math.max(...xs), b1 = Math.max(...ys); let qa = 0; for (let b = Math.min(...ys) + q.d * .3; b < b1; b += q.d * .866, qa++) for (let a = a0 + q.d * (qa % 2 ? .75 : .25); a < a1; a += q.d) if (ichida(l, a, b)) O_.push([a, b, ok(a, b)]); return O_;
  }
  function guruhOch(tur: Guruh['tur'], l: Tekis): void { tark(); const d = 6, S = M().tur.filter(T => tur === 'guruh' || T.g !== 'buta').map(T => ({ T, n: joylar({ tur, l, d, T: T.i }).filter(z => z[2]).length })).sort((a, b) => b.n - a.n || +b.T.oz - +a.T.oz); guT = S.map(q => q.T); gur = { tur, l, d, T: guT[0].i, P: [] }; panel(); }
  let guT: Tur[] = [];
  function guruhP(): void {
    const g = gur!, sn = h('p', { class: 'tel-nt' }), eb = tugma('', () => { const T = M().tur[g.T], P_ = g.P.filter(z => z[2]); if (!P_.length) return; tebran(16); tark(); K.qosh(P_.map((z): Edit => ({ t: T.g === 'buta' ? 'shrub' : 'tree', p: r1([z[0], z[1]]), sp: T.l }))); ustga(P_.map(z => [z[0], z[1]]), T); panel(); }, { q: true, id: 'bgEk' });
    const hisob = (): void => { g.P = joylar(g); const n = g.P.filter(z => z[2]).length; sn.textContent = g.P.length > n ? tf('${n} joyga sigʻmaydi', { n: g.P.length - n }) : ''; eb.textContent = tf('${n} ta ekish', { n }); eb.disabled = !n; X!.chiz(); }, tl = h('div', { class: 'chtp bgmq' }, ...guT.map(T => h('button', { type: 'button', 'data-tur': T.l, 'aria-pressed': String(T.i === g.T), onclick: (e: Event) => { g.T = T.i; tl.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget))); hisob(); } }, kichik(M(), T.i, 56), h('b', {}, T.n))));
    qoy('guruh', sarl(tr(g.tur === 'qator' ? 'Daraxt qatori' : 'Daraxt guruhi'), yopB()), [gu('Oraliq'), chizgich({ min: 4, max: 20, v: g.d * 2, kat: 20, har: 2, id: 'oraliq', nom: tr('Oraliq'), birlik: 'm', yoz: v => fmt(v / 2, v % 2 ? 1 : 0), ozgar: v => { g.d = v / 2; hisob(); } }), sn], [gu('Tur'), tl, amal(eb)]); hisob();
  }
  /** hisob kelguncha yangi daraxtlar chizmada darhol koʻrinadi */
  function ustga(P_: [number, number][], T: Tur): void { const m = M(), n0 = 1e6 + m.dar.length, Y: Dar[] = P_.map((q, i) => ({ i: n0 + i, x: q[0], y: q[1], cr: T.g === 'buta' ? 3 : T.cr, t: T.i, g: .02 })); m.dar.push(...Y); yur(620, v => { Y.forEach(t => { t.g = Math.max(.02, v); }); X!.chiz(); }, () => { Y.forEach(t => { delete t.g; }); X!.chiz(); }); }

  /* ---------- 8. Tarmoqlar ---------- */
  function tarmoqP(): void {
    const D = H.mod(); X!.S.tarmK = tarmK; if (!D) { qoy('kut', sarl(tr('Jihozlash va tarmoqlar')), [kutQ()]); return; } const Z = new Map<string, Dar[]>(); for (const z of ziddiyat(M())) Z.set(z.k, [...(Z.get(z.k) ?? []), z.d]); const zn = [...new Set([...Z.values()].flat())], Nn = D.nets, L = new Map<NK, number>(); for (const q of M().tarmoq) L.set(q.k, (L.get(q.k) ?? 0) + uzun(q.l));
    const R = NKS.filter(k => L.has(k)).map(k => h('button', { type: 'button', class: 'tel-qt bgtr', 'data-net': k, 'aria-pressed': String(tarmK.has(k)), onclick: (e: Event) => { if (!tarmK.delete(k)) tarmK.add(k); (e.currentTarget as HTMLElement).setAttribute('aria-pressed', String(tarmK.has(k))); X!.chiz(); } }, h('i', { style: `--c:${NET[k].c}` }), h('span', { class: 'm' }, h('b', {}, tr(NET[k].n)), Z.has(k) ? h('small', { class: 'fail' }, tf('${n} daraxt yaqin', { n: Z.get(k)!.length })) : null), h('span', { class: 'o' }, `${fmt(L.get(k)!)} m`)));
    const tun = h('button', { type: 'button', class: 'tel-qt', id: 'bgTun', role: 'switch', 'aria-checked': String(tunq), onclick: () => { tunq = !tunq; tun.setAttribute('aria-checked', String(tunq)); const a = X!.S.tun, b = tunq || isDark() ? 1 : 0; kolar(); yur(900, t => { X!.S.tun = a + (b - a) * t; X!.chiz(); }); } }, h('span', { class: 'm' }, h('b', {}, tr('Tungi yoritish')), h('small', {}, tf('${n} chiroq', { n: M().chiroq.length }))), h('i', { class: 'bgkal' }));
    qoy('7', sarl(tr('Jihozlash va tarmoqlar')), [...R, zn.length ? amal(tugma(tf('${n} daraxtni surib berish', { n: zn.length }), () => surish(zn), { q: true, id: 'bgSur' })) : chq(true, tr('Daraxtlar trassadan uzoqda'), '')], [tun, ...Nn.light.filter(q => q.n).map(q => qt(tr(TIERS[q.tier as keyof typeof TIERS]?.n ?? 'Maydonchalar'), tf('${n} chiroq', { n: q.n }), `${fmt(q.lux, q.lux % 1 ? 1 : 0)} lk`)), qt(tr('Elektr yuklamasi'), null, `${fmt(Nn.kw.total, 1)} kVt`), qt(tr('Sugʻorish'), tr('sutkasiga'), `${fmt(Nn.water.irr[0])}–${fmt(Nn.water.irr[1])} m³`)]);
  }

  /* ---------- 9. Iqtisod ---------- */
  let narxOch = ''; function narxP(): void {
    const D = H.mod(); if (!D) { qoy('kut', sarl(tr('Iqtisod')), [kutQ()]); return; } const S = D.smeta, bud = H.topshiriq().budget, f = (v: number, d = 0): string => fmt(v, d), G = S.byGrp.filter(g => g.sum > 0).sort((a, b) => b.sum - a.sum), ok = bud === null || S.hi / 1e6 <= bud;
    const L = S.lines.map(l => { const nom = D.nom[l.k] ?? [l.n, l.u, ''], b = qt(nom[0], `${fmt(l.q, l.q < 10 && l.q % 1 ? 1 : 0)} ${nom[1]}`, l.sum !== null ? `${bandMln(l.sumLo!, l.sumHi!, f)} ${tr('mln')}` : tr('narxsiz'), () => { narxOch = narxOch === l.k ? '' : l.k; panel(); }, { 'data-narx': l.k, 'aria-expanded': String(narxOch === l.k) }); if (l.sum === null) b.classList.add('sok');
      if (narxOch !== l.k) return b; const kitob = PRICE0.find(q => q.k === l.k)?.hi ?? 0, m0 = Math.max(l.hi ?? 0, kitob, 1000) * 2.5, qd = 10 ** Math.floor(Math.log10(m0 / 100)) * (m0 / 100 / 10 ** Math.floor(Math.log10(m0 / 100)) > 5 ? 10 : m0 / 100 / 10 ** Math.floor(Math.log10(m0 / 100)) > 2 ? 5 : 2), n = kitob || l.hi ? Math.ceil(m0 / qd) : 200, q1 = kitob || l.hi ? qd : 50_000;
      return h('div', { class: 'bgnx' }, b, chizgich({ min: 0, max: n, v: chek(Math.round((l.p ?? 0) / q1), 0, n), kat: 10, har: 20, bel: 2, id: 'narx', nom: tf('${n} narxi', { n: nom[0] }), birlik: '', yoz: v => (v ? tf('${n} ming soʻm', { n: fmt(v * q1 / 1000, q1 < 1000 ? 1 : 0) }) : tr('Narxsiz')), ozgar: (v, o) => { if (!o) return; H.narxYoz(l.k, v ? v * q1 : null); panel(); } }), l.src ? h('p', { class: 'tel-nt' }, l.src) : null); });
    qoy('8', sarl(tr('Iqtisod')), [h('div', { class: `bgmb${ok ? '' : ' osh'}` }, h('b', {}, jamiMln(S, f)), h('span', {}, tr('mln soʻm')), S.unpriced ? h('small', {}, tf('${n} band narxsiz', { n: S.unpriced })) : null), h('div', { class: 'bgnl' }, ...G.map((g, i) => h('i', { style: `flex-grow:${g.sum};opacity:${1 - i * .18}` }))), ...G.map(g => qt(tr(GRP[g.grp] ?? g.grp), null, bandMln(g.lo, g.hi, v => fmt(v, 0)))), bud !== null ? chq(ok, tr('Byudjet chegarasi'), `${fmt(bud)} ${tr('mln')}`) : null], [gu('Narxini oʻzgartirish uchun bandni bosing'), ...L]);
  }

  /* ---------- 10. Albom: haqiqiy A3 varaqlar ---------- */
  const vr = h('img', { class: 'bgvi', alt: '' }) as HTMLImageElement, vrE = h('div', { class: 'bgvr', hidden: true }, vr); sah.append(vrE); let VL: { id: string; title: string; url: string }[] | null = null, vlK: unknown = null, vlIsh = false;
  function varaqKor(): void { const t = chek(p - 8.2, 0, .8) / .8, bor = VL && qad === 9 ? t : 0; vrE.hidden = t <= 0; vrE.style.opacity = String(t); vr.style.opacity = bor ? '1' : '0'; }
  async function varaqOl(): Promise<void> { if (vlIsh || !H.tayyor()) return; vlIsh = true; const k = K.M(); try { const L = await H.varaqlar(); VL?.forEach(v => URL.revokeObjectURL(v.url)); VL = L.map(v => ({ id: v.id, title: v.title, url: URL.createObjectURL(new Blob([v.svg], { type: 'image/svg+xml' })) })); vlK = k; varq = chek(varq, 0, Math.max(0, VL.length - 1)); } finally { vlIsh = false; } if (tirik && qad === 9) panel(); }
  function albomP(): void {
    if (!VL || vlK !== K.M()) { qoy('kut', sarl(tr('Albom')), [kutQ()]); vr.style.opacity = '0'; void varaqOl(); return; }
    const qoyV = (i: number): void => { varq = i; const v = VL![i]; if (!v) return; vr.src = v.url; vr.alt = v.title; vr.style.opacity = '1'; tn.querySelectorAll<HTMLElement>('[data-v]').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.v! === i))); if (!sokin()) vr.animate([{ opacity: .2, transform: 'translateX(14px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'ease-out' }); };
    qoy('9', sarl(tr('Albom'), h('span', { class: 'tel-nt' }, 'A3')), [...VL.map((v, i) => h('button', { type: 'button', class: 'tel-qt', 'data-v': i, 'aria-pressed': 'false', onclick: () => qoyV(i) }, h('i', { class: 'bgrq' }, String(i + 1)), h('span', { class: 'm' }, h('b', {}, v.title))))], [amal(tugma(tr('PDF yuklab olish'), () => { void H.pdf(); }, { ik: IK.ulash, q: true, id: 'bgPdf' }))]); qoyV(varq);
  }
  imo(vrE, { qoy: (vx, _, s) => { if (s && VL && Math.abs(vx) > .2) { const i = chek(varq + (vx < 0 ? 1 : -1), 0, VL.length - 1); if (i !== varq) { varq = i; panel(); } } } });

  /* ---------- paneldan rejaga olib kelish ---------- */
  const ELR = (y: Extract<Yuk, { tur: 'el' }>): Tekis => { const d = ELEM[y.k], w = d.w / 2, b = d.d / 2; return [y.x - w, y.y - b, y.x + w, y.y - b, y.x + w, y.y + b, y.x - w, y.y + b]; };
  function olib(b: HTMLElement, yasa: () => Yuk, bosildi: () => void): void {
    b.classList.add('olinadi'); let id = -1, x0 = 0, y0 = 0, e_: HTMLElement | null = null, q: Yuk | null = null, ic = false, sich = false;
    b.addEventListener('pointerdown', e => { if (id >= 0 || e.button > 0) return; id = e.pointerId; x0 = e.clientX; y0 = e.clientY; sich = false; });
    b.addEventListener('pointermove', e => {
      if (e.pointerId !== id) return; if (!e_) { if (Math.hypot(e.clientX - x0, e.clientY - y0) < 9) return; try { b.setPointerCapture(id); } catch { /* */ } sich = true; q = yasa(); X!.tox(); e_ = h('div', { class: 'bgush' }, q.tur === 'dar' ? kichik(M(), q.t.i, 64) : h('i')); el.append(e_); b.classList.add('ushl'); tebran(8); if (X!.S.el < 80) X!.uch({ el: 90 }, 260); }
      const r = el.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; e_.style.transform = `translate(${x - 32}px,${y - 52}px)`; const c = chet(); ic = x > c[3] - 20 && x < r.width - c[1] + 20 && y > UST && y < r.height - c[2] + 10; e_.classList.toggle('ich', ic);
      if (ic) { X!.s.tayyor(); const g = X!.s.yerda(x, y - (e.pointerType === 'mouse' ? 0 : 34)); q!.x = g[0]; q!.y = g[1]; if (q!.tur === 'dar') { const L = joyTekshir(M(), g[0], g[1], q!.t.i); q!.X = L.length ? toqinMatn(L[0]) : ''; } else { const L = joyQ(ELR(q!), null).slice(0, 3).find(z => !z.ok); q!.X = L ? `${L.n}: ${L.o}` : ''; } yuk = q; } else yuk = null; X!.chiz();
    });
    const t = (e: PointerEvent): void => {
      if (e.pointerId !== id) return; id = -1; const u = e_, z = yuk; e_ = null; yuk = null; b.classList.remove('ushl'); if (!u) { if (e.type === 'pointerup') bosildi(); return; }
      if (z && !z.X && ic && e.type === 'pointerup') { u.remove(); tebran(12); if (z.tur === 'dar') { K.qosh([{ t: z.t.g === 'buta' ? 'shrub' : 'tree', p: r1([z.x, z.y]), sp: z.t.l }]); ustga([[z.x, z.y]], z.t); tm?.boya(); panel(); } else K.qosh([{ t: 'blk-add', el: z.k, p: r1([z.x, z.y]), a: 0 }]); }
      else { if (z?.X) toast(z.X); u.style.transition = 'opacity .3s'; u.style.opacity = '0'; window.setTimeout(() => u.remove(), 320); } if (KO[qad]) X!.uch(sof(KO[qad]), 420); X!.chiz();
    }; b.addEventListener('pointerup', t); b.addEventListener('pointercancel', t); b.addEventListener('contextmenu', e => { if (sich) e.preventDefault(); });
  }

  /* ---------- chizma ustidagi qatlamlar ---------- */
  const yozuv = (c: CanvasRenderingContext2D, m: string, x: number, y: number, fon: string, siyoh: string, chiziq = ''): void => { c.font = '600 14px Archivo,Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; const w = c.measureText(m).width / 2 + 9; c.fillStyle = fon; c.beginPath(); c.roundRect(x - w, y - 13, w * 2, 26, 8); c.fill(); if (chiziq) { c.strokeStyle = chiziq; c.lineWidth = 1; c.stroke(); } c.fillStyle = siyoh; c.fillText(m, x, y + 1); };
  const ortki: Ust = (c, s) => { if (qsu < .02) return; const G = quyoshTori(M(), KUNLAR[kun][0]), T = X!.S.tun, q0: Rgb = T ? [44, 52, 70] : [142, 158, 176], q1: Rgb = T ? [120, 96, 40] : [250, 226, 150], q2: Rgb = T ? [190, 130, 40] : [240, 160, 50], e = G.h / 2 + .05; c.save(); c.beginPath(); s.halqa(M().site); c.clip(); c.globalAlpha = qsu * .92; for (const g of G.g) { const t = Math.min(1, g[2] / 10); c.beginPath(); s.halqa([g[0] - e, g[1] - e, g[0] + e, g[1] - e, g[0] + e, g[1] + e, g[0] - e, g[1] + e]); c.fillStyle = css(t < .5 ? mx(q0, q1, t * 2) : mx(q1, q2, t * 2 - 1)); c.fill(); } c.restore(); };
  const ustki: Ust = (c, s, col) => {
    const ink = col.ink, v = V(), S = X!.S; if ((qad === 1 || pul) && v) for (const g of v.gates) { const x = s.X(...g.p), y = s.Y(...g.p); if (pul) { c.beginPath(); c.arc(x, y, 8 + 34 * pul, 0, 6.3); c.strokeStyle = css(HA, 1 - pul); c.lineWidth = 2.5; c.stroke(); } c.beginPath(); c.arc(x, y, g.main ? 7 : 5, 0, 6.3); c.fillStyle = css(HA); c.fill(); c.strokeStyle = css(col.yol); c.lineWidth = 2; c.stroke(); }
    if (sel?.t === 'yol') { const y = yollar().find(q => q.ref === (sel as { ref: string }).ref); if (y) { c.beginPath(); s.chiziq(y.l); c.strokeStyle = css([240, 179, 35]); c.lineWidth = 2.5; c.stroke(); for (const q of [y.l.slice(0, 2), y.l.slice(-2)]) { c.beginPath(); c.arc(s.X(q[0], q[1]), s.Y(q[0], q[1]), 6, 0, 6.3); c.fillStyle = css(col.yol); c.fill(); c.strokeStyle = css(ink); c.lineWidth = 2; c.stroke(); } } }
    const Y: Tekis[] = sel?.t === 'blk' && blok(sel.id) ? [halqaB(sel.id)] : sel?.t === 'zona' ? [tekis((H.tahrirlar()[sel.j] as Extract<Edit, { t: 'zone' }>)?.ring ?? [])] : []; for (const r of Y) if (r.length) { c.beginPath(); s.halqa(r); c.strokeStyle = css(ink); c.lineWidth = 2; c.stroke(); }
    for (const e of kutar) { c.beginPath(); if (e.yop) { s.halqa(e.l); c.fillStyle = css(HA, .16); c.fill(); } else s.chiziq(e.l); c.strokeStyle = e.yop ? css(ink, .5) : css(col.yol); c.lineWidth = e.yop ? 1.2 : Math.max(3, e.w * s.k() * e.t); c.lineCap = c.lineJoin = 'round'; c.stroke(); }
    if (gur?.P.length) { const T = M().tur[gur.T], cr = (T.g === 'buta' ? 3 : T.cr) / 2 * s.k(), sp = Math.sin(S.el * Math.PI / 180); c.beginPath(); if (gur.tur === 'guruh') s.halqa(gur.l); else s.chiziq(gur.l); c.setLineDash([5, 5]); c.strokeStyle = css(ink, .5); c.lineWidth = 1.2; c.stroke(); c.setLineDash([]); for (const g of gur.P) { const x = s.X(g[0], g[1]), y = s.Y(g[0], g[1]), r = g[2] ? HA : YOQ; c.beginPath(); c.ellipse(x, y, cr, cr * sp, 0, 0, 6.3); c.fillStyle = css(r, g[2] ? .2 : .06); c.fill(); c.strokeStyle = css(r, g[2] ? .95 : .5); c.lineWidth = 1.4; c.stroke(); c.beginPath(); c.moveTo(x - 4, y); c.lineTo(x + 4, y); c.moveTo(x, y - 4); c.lineTo(x, y + 4); c.stroke(); } }
    if (yuk) { const r = yuk.X ? YOQ : HA, x = s.X(yuk.x, yuk.y), y = s.Y(yuk.x, yuk.y); let tp: number; c.beginPath(); if (yuk.tur === 'dar') { const R = Math.max(8, (yuk.t.g === 'buta' ? 3 : yuk.t.cr) / 2 * s.k()); c.arc(x, y, R, 0, 6.3); tp = y - R; } else { s.halqa(ELR(yuk)); tp = s.Y(yuk.x, yuk.y + ELEM[yuk.k].d / 2); } c.fillStyle = css(r, .24); c.fill(); c.strokeStyle = css(r); c.lineWidth = 2; c.stroke(); c.beginPath(); c.moveTo(x - 6, y); c.lineTo(x + 6, y); c.moveTo(x, y - 6); c.lineTo(x, y + 6); c.stroke(); yozuv(c, yuk.X || (yuk.tur === 'dar' ? yuk.t.n : tr(ELEM[yuk.k].n)), x, Math.max(UST + 20, tp - 22), css(r), '#fff'); }
    if (surr?.t === 'dar') { const t = surr.d, L = joyTekshir(M(), t.x, t.y, t.t, t); if (L.length) yozuv(c, toqinMatn(L[0]), s.X(t.x, t.y), s.Y(t.x, t.y) + 28, css(YOQ), '#fff'); }
    if (kes.bor) { const yk = s.Y(kes.x, kes.y), t = tik(), x0 = (t ? 0 : chapq ? YON : QCH) + (chapq && !t ? 14 : 42), x1 = (t ? W() : chapq ? W() - QCH : W() - YON) - (chapq && !t ? 42 : 14); c.strokeStyle = css(ink); c.setLineDash([14, 4, 2, 4]); c.lineWidth = 1.5; c.beginPath(); c.moveTo(x0, yk); c.lineTo(x1, yk); c.stroke(); c.setLineDash([]); c.fillStyle = css(ink); c.lineWidth = 3; for (const z of [x0, x1]) { c.beginPath(); c.moveTo(z, yk); c.lineTo(z, yk - 13); c.stroke(); c.beginPath(); c.moveTo(z - 5, yk - 12); c.lineTo(z + 5, yk - 12); c.lineTo(z, yk - 21); c.fill(); } }
    if (iz && iz.length > 1) { c.strokeStyle = css(ink); c.lineCap = c.lineJoin = 'round'; for (let i = 1; i < iz.length; i++) { c.lineWidth = 1.4 + 2.6 * (iz.b?.[i] || .4); c.beginPath(); c.moveTo(s.X(...iz[i - 1]), s.Y(...iz[i - 1])); c.lineTo(s.X(...iz[i]), s.Y(...iz[i])); c.stroke(); } }
  };

  /* ---------- qalam ---------- */
  /** hisob kelguncha yangi yoʻl va zona chizmada turadi */
  let kutar: { l: Tekis; yop: boolean; w: number; t: number }[] = []; const yer = (q: Nq): XY => { X!.s.tayyor(); return X!.s.yerda(q.x, q.y); };
  const qBos = (q: Nq): void => { X!.tox(); iz = [yer(q)]; iz.b = [.4]; izE = q; }, qSur = (q: Nq): void => { if (!iz || Math.hypot(q.x - izE.x, q.y - izE.y) < 1.8) return; izE = q; iz.push(yer(q)); iz.b!.push((q as Nq & { bosim?: number }).bosim || .5); X!.chiz(); }, qQoy = (): void => { const q = iz; iz = null; if (q) tani(q); };
  function yopish(z: XY): XY { let m = 3.2, o: XY = z; for (const y of yollar()) for (let i = 0; i + 3 < y.l.length; i += 2) { const a = y.l, dx = a[i + 2] - a[i], dy = a[i + 3] - a[i + 1], t = chek(((z[0] - a[i]) * dx + (z[1] - a[i + 1]) * dy) / (dx * dx + dy * dy || 1), 0, 1), x = a[i] + dx * t, w = a[i + 1] + dy * t, d = Math.hypot(x - z[0], w - z[1]); if (d < m) { m = d; o = [x, w]; } } for (const g of V()?.gates ?? []) { const d = Math.hypot(g.p[0] - z[0], g.p[1] - z[1]) - .6; if (d < m) { m = d; o = g.p; } } return o; }
  function tani(q: XY[]): void {
    X!.chiz(); if (q.length < 4) return; let L = 0; for (let i = 1; i < q.length; i++) L += Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]); const a = q[0], b = q[q.length - 1], yop_ = L > 9 && Math.hypot(b[0] - a[0], b[1] - a[1]) < L * .28, S = sodda(q, .45), halqa = (): XY[] => { let R = sodda(q, .5); if (R.length > 3) R = R.slice(0, -1); return silliqla(R, true).map(r1); };
    if (qad === 5 && !yop_ && L > 4) { S[0] = yopish(S[0]); S[S.length - 1] = yopish(S[S.length - 1]); const g = silliqla(S, false).map(r1), w = TIER_W.soqmoq, e = { l: tekis(g), yop: false, w, t: 0 }; tebran(12); kutar.push(e); yur(460, t => { e.t = t; X!.chiz(); }); yangiYol = `a${H.tahrirlar().length}`; K.qosh([{ t: 'path', g, tier: 'soqmoq', w }]); return; }
    if (qad === 5 && yop_) { const r = halqa(), j = H.tahrirlar().length; if (r.length < 6) return; tebran(12); kutar.push({ l: tekis(r), yop: true, w: 0, t: 1 }); K.qosh([{ t: 'zone', kind: 'gulzor', ring: r }]); zonaOch(j); return; }
    if (qad === 6 && yop_) { guruhOch('guruh', tekis(halqa())); return; } if (qad === 6 && L > 6) { guruhOch('qator', tekis(silliqla(S, false))); return; }
    izohYoz([q.reduce((s, z) => s + z[0], 0) / q.length, q.reduce((s, z) => s + z[1], 0) / q.length]);
  }

  /* ---------- izohlar ---------- */
  function pinlar(): void { if (!X) return; N.forEach(f => f()); N = J.ochiq().map(q => X!.nishon({ x: q.x, y: q.y, el: izohNishon(q, () => izohOch(q)) })); }
  function izohOch(q: HIzoh): void { tark(); sel = { t: 'izoh' }; const bo = sarl(tr('Izoh'), yopB()); qoy('izoh', bo, izohOqim(J, q, y => { const z = y ? null : J.hammasi().find(w => w.c.cid === q.c.cid); if (z) izohOch(z); else yop(); })); bogla(() => [X!.s.X(q.x, q.y), X!.s.Y(q.x, q.y)], bo); X!.chiz(); }
  function izohYoz(g: [number, number], nom = ''): void { tark(); sel = { t: 'izoh' }; const [bosh, ...q] = izohForma(J, g, nom ? tf('${n} haqida', { n: nom }) : tr('Shu joy haqida'), () => yop()); bosh.append(yopB()); qoy('yozish', bosh, q); bogla(() => [X!.s.X(...g), X!.s.Y(...g)], bosh); X!.chiz(); }

  /* ---------- barmoq ---------- */
  type Surr = { t: 'dar'; d: Dar; a: [number, number] } | { t: 'blk'; id: string } | { t: 'kes' } | { t: 'qalam' }; let surr: Surr | null = null, suY = 0;
  function teg(q: Tegildi): void {
    if (gur || qad === 9) return; if (q?.t === 'dar' && (qad === 4 || qad === 6) && !kor) { tebran(5); daraxtOch(q.d); return; } if (qad === 6) { if (sel) yop(); return; }
    if (qad === 5 && q) { if (q.t === 'zona' && q.id && blok(q.id)) { tebran(5); blokOch(q.id); return; } const g = q.t === 'dar' ? [q.d.x, q.d.y] as const : 'g' in q ? q.g : null; if (g) { const j = H.tahrirlar().findIndex(e => e.t === 'zone' && ichida(tekis(e.ring), g[0], g[1])); if (j >= 0) { zonaOch(j); return; } const y = yollar().map(z => ({ z, d: masofa(g[0], g[1], z.l) - z.w / 2 })).sort((a, b) => a.d - b.d)[0]; if (y && y.d < .6) { yolOch(y.z.ref); return; } } if (sel) yop(); return; }
    if (qad === 1 && q?.t === 'zona') tn.querySelector<HTMLElement>(`[data-z=${q.k}]`)?.click(); if (qad === 2 && q && 'g' in q && qsu) { const g = q.g, e = quyoshTori(M(), KUNLAR[kun][0]).g.slice().sort((a, b) => Math.hypot(a[0] - g[0], a[1] - g[1]) - Math.hypot(b[0] - g[0], b[1] - g[1]))[0]; if (e) toast(tf('Bu joyga ${n} soat quyosh tushadi', { n: fmt(e[2], 1) })); }
  }
  function sur0(q: Nq): boolean { surr = null; const u = X!.s.hit(q.x, q.y); suY = q.y; if (sel?.t === 'dar' && u?.t === 'dar' && u.d.i === X!.S.tanl && M().tur[u.d.t].g !== 'buta') surr = { t: 'dar', d: u.d, a: [u.d.x, u.d.y] }; else if (sel?.t === 'blk' && blok(sel.id) && ichida(halqaB(sel.id), ...yer(q))) surr = { t: 'blk', id: sel.id }; else if (kes.bor && Math.abs(q.y - X!.s.Y(kes.x, kes.y)) < 14) surr = { t: 'kes' }; else if (qalamda) { surr = { t: 'qalam' }; qBos(q); } return !!surr; }
  function sur(dx: number, dy: number, q: Nq): void { const s = surr; if (!s) return; if (s.t === 'qalam') { qSur(q); return; } if (s.t === 'kes') { kesSur(q.y - suY); suY = q.y; return; } const a = yer({ x: q.x - dx, y: q.y - dy }), b = yer(q), u = b[0] - a[0], v = b[1] - a[1]; if (s.t === 'dar') { s.d.x += u; s.d.y += v; daraxtY?.(); } else { const z = X!.S.sur[s.id] ?? [0, 0]; X!.S.sur[s.id] = [z[0] + u, z[1] + v]; blokY?.(); } X!.chiz(); }
  function sur1(): void {
    const s = surr; surr = null; if (!s) return; if (s.t === 'qalam') { qQoy(); return; }
    if (s.t === 'dar') { const t = s.d, L = joyTekshir(M(), t.x, t.y, t.t, t), b = [t.x, t.y], a = s.a; if (L.length) { toast(toqinMatn(L[0])); yur(380, v => { t.x = b[0] + (a[0] - b[0]) * v; t.y = b[1] + (a[1] - b[1]) * v; X!.chiz(); }, () => daraxtY?.()); return; } const g = r1([t.x, t.y]); [t.x, t.y] = a; sel = { t: 'dar', x: g[0], y: g[1] }; K.sur([{ t, x: g[0], y: g[1] }]); }
    else if (s.t === 'blk') { const z = X!.S.sur[s.id], b = blok(s.id); if (!z || !b) return; const L = joyQ(halqaB(s.id), s.id).slice(0, 3).find(q => !q.ok); if (L) { toast(`${L.n}: ${L.o}`); yur(380, v => { X!.S.sur[s.id] = [z[0] * (1 - v), z[1] * (1 - v)]; X!.chiz(); }, () => { delete X!.S.sur[s.id]; blokY?.(); X!.chiz(); }); return; } K.qosh([{ t: 'blk', id: s.id, p: r1([b.p[0] + z[0], b.p[1] + z[1]]) }]); }
    X!.chiz();
  }

  /* ---------- holat ---------- */
  function kutQur(): void {
    const s = K.holat(); kut.hidden = s === 'tayyor'; el.classList.toggle('kutda', !kut.hidden); if (kut.hidden) return;
    if (s === 'kut') { const m = H.band() || tr('Yuklanmoqda…'), e = kut.querySelector('.kb-yoz span'); if (e) e.textContent = m; else kut.replaceChildren(kutYoz(m)); return; }
    if (s === 'xato') { kut.replaceChildren(h('div', { class: 'tel-bosh' }, h('p', {}, H.xato()), tugma(tr('Qayta urinish'), () => H.qayta(), { q: true }))); return; }
    const L = H.hovlilar(); kut.replaceChildren(h('div', { class: 'tel-bosh' }, h('p', {}, tr(L.length ? 'Hovlini tanlang' : 'Hovli tanlanmagan. Loyihani ochib, Bogʻshunosga oʻting.')), ...(L.length ? hovliTanlov(K, () => undefined) : [tugma(tr('Loyihalarim'), () => H.chiqish(), { q: true })])));
  }
  function kirish(n: number): void { if (parda() && n < 60) { window.setTimeout(() => kirish(n + 1), 80); return; } if (p !== 0 || !tirik) return; qk = yur(2300, t => { p = 6 * t; holatQoy(p); qdmChiz(t < 1); }, () => { qdmChiz(); X!.chiz(); }); }
  function boshla(): void {
    if (boshlandi) return; boshlandi = true; xarita(sah, { model: () => kor?.M ?? K.M(), ekilgan: () => false, teg, uzun: g => { tebran(12); izohYoz(g); }, ikki: () => { kolar(); X!.uch(sof(KO[qad]), 460); }, chizildi: () => { vin.chiz(); kesimChiz(); }, sur0, sur, sur1, qalam: { bos: qBos, sur: qSur, qoy: qQoy },
      boshla: x => { X = x; Object.assign(x.S, { oy: OY, yil: YIL, soat: SOAT, orta: ortki, usti: ustki }); kolar(); Object.assign(x.S, sof(KO[6])); kirdi(6); panel(); pinlar(); kpi(); qdmChiz(); if (!sokin()) { p = 0; holatQoy(0); qdmChiz(); kirish(0); } } });
  }
  function yangila(): void {
    const m = K.M(); nm.textContent = H.site()?.name ?? tr('Bogʻshunos'); nk.textContent = m ? `${tf('${n} ga', { n: fmt(yuza(m.site) / 1e4, 2) })}, ${tr(V()?.name ?? '')}`.replace(/, $/, '') : ''; el.classList.toggle('hisobda', !!m && !H.tayyor()); kutQur(); if (!m) return; if (!boshlandi) boshla(); if (!X) return; belgilar();
    if (m === oxirgi) { if (panelK === 'kut' && ((qad === 9 && H.tayyor()) || (qad !== 9 && V() && (qad < 7 || H.mod())))) panel(); return; } const boshqa = oxirgi && oxirgi.site.join() !== m.site.join(); oxirgi = m; X.S.sur = {}; kutar = []; tm?.boya(); st?.boya(); if (surr?.t === 'dar') surr = null; kolar(); kpi();
    if (boshqa) { tark(); kes.bor = false; el.classList.remove('kesimli'); X.uch(sof(KO[qad]), 520); } if (yangiYol && yollar().some(y => y.ref === yangiYol)) { const r = yangiYol; yangiYol = ''; if (qad === 5) { yolOch(r); X.chiz(); return; } } if (sel?.t !== 'izoh' && !el.querySelector('.ushl')) panel(); pinlar(); vaqtTur(qad) && vaqtM(); X.chiz();
  }
  let burch = tik(); el.classList.toggle('tik', burch); const joyla = (): void => { if (!X || !K.M()) return; const b = tik(); el.classList.toggle('tik', b); kolar(); if (b !== burch) { burch = b; panel(); vaqt(); } qdmChiz(); if (!sel && !gur) { X.tox(); qk?.(); p = qad; Object.assign(X.S, sof(KO[qad])); varaqKor(); } X.chiz(); }, ro = new ResizeObserver(() => { el.classList.toggle('tik', tik()); if (boshlandi && X && p === qad) joyla(); }); ro.observe(el);
  const uz = K.tingla(yangila), uzT = onTheme(() => window.setTimeout(() => { if (!X || !K.M()) return; kolar(); X.S.tun = KO[qad].tun!; tm?.boya(); st?.boya(); if (!gur && sel?.t !== 'izoh') panel(); X.chiz(); }, 0)); yangila();
  return { yangila: () => K.yangila(), dispose: () => { tirik = false; uz(); uzT?.(); ro.disconnect(); X?.dispose(); J.dispose(); K.dispose(); VL?.forEach(v => URL.revokeObjectURL(v.url)); el.remove(); } };
}
