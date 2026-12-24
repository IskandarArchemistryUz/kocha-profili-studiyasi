/** Joyshunos telefonda (23.12.2026): joyga borganda ochiladigan pasport. Har raqam oʻz xaritasini ochadi; grafik ustida barmoq yursa, xaritada oʻsha joy yonadi. */
import '../../ui/telefon/telefon.css';
import './qurilma.css';
import { tr, tf } from '../../i18n';
import { h, svgIcon, toast } from '../../ui/dom';
import { isDark, onTheme, toggleTheme } from '../../ui/theme';
import { kutYoz, sokin } from '../../ui/kolba';
import { parda } from '../../ui/parda';
import { ib, varaq, yur } from '../../ui/telefon/qism';
import { tebran, type Nq } from '../../ui/telefon/barmoq';
import { oyna } from '../../ui/telefon/oyna';
import { izohForma, izohNishon, izohOqim, type HIzoh } from '../../bogshunos/qurilma/izoh';
import { rejaUlash, tugma } from '../../bogshunos/qurilma/umumiy';
import { joyLoad } from '../../chizmadon/albom/joylashuv';
import { asos, joyTanlov, matnUlash, type Asos, type Darvoza, type Joylik } from './asos';
import { css, marsh, soatM, yaqin, yetgan, type Tekis, type Tolqin, type Xizmat } from './hisob';
import { qh, shaharQur, type Holat, type Usti } from './chizma';
import { fmt, grafik, IK, joyi, kichik, kmm, meyor, mezon, oqi, osmon, PQL, px, QI, radius, sana, XZ, yoqMatn, YUR, type Grafik, type Osmon, type PQ, type Son3 } from './qism';
import { xarita, type Xarita } from './xarita';
import type { Nima, Sanoq } from './manba';

type Bolim = 'joy' | 'quyosh' | 'yurish' | 'sanash';
const UST = 52, PAST = 64, DAQ = 25;
export const NOL: Partial<Holat> = { ...qh(), soya: 0, tik: 0, kuz: 0, reja: 0, yoy: 0, oqim: 0 };
export const TUR: [string, string, string][] = [['piyoda', 'Piyoda', IK.yurish], ['velo', 'Velosiped', IK.velo], ['aravacha', 'Aravacha', IK.odam]];
export const IZOH_SOZ = { soz: ['Yoʻl bor, xaritada yoʻq', 'Suv turib qolgan', 'Daraxt saqlansin'], savol: 'Joyda nima koʻrdingiz?' };
/** xizmatgacha yurish daqiqasi */
export const daqM = (d: number): string => (d / YUR > DAQ ? `${DAQ}+` : fmt(Math.max(1, d / YUR), 0));

export async function joyTelefon(root: HTMLElement): Promise<{ dispose(): void }> {
  const el = h('div', { class: 'tel joytl' }), sah = h('div', { class: 'joysah' }), pan = h('div', { class: 'jyp', id: 'joyPan' }), kut = h('div', { class: 'joykut' }, kutYoz(tr('Yuklanmoqda…'))), O = oyna(el); root.classList.add('joy-qur'); root.append(el);
  const nm = h('b'), nk = h('small'), ust = h('header', { class: 'tel-ust' }, ib(IK.chap, tr('Orqaga'), () => A.chiqish(), { id: 'joyOrqa' }), h('button', { type: 'button', class: 'tel-nom', id: 'joyNom', onclick: () => O.och(joyTanlov(A, () => O.yop())) }, nm, nk), ib(IK.hisobot, tr('Joy pasporti'), () => pasport(), { id: 'joyPasport' }), ib(IK.nuqta, tr('Yana'), () => menyu(), { id: 'joyMenyu' }));
  const past = h('nav', { class: 'tel-past', 'aria-label': tr('Boʻlimlar') }, ...([['joy', 'Pasport', IK.joy], ['quyosh', 'Quyosh', IK.quyosh], ['yurish', 'Yurish', IK.yurish], ['sanash', 'Sanash', IK.odamlar]] as [Bolim, string, string][]).map(([k, t, ik]) => h('button', { type: 'button', 'data-b': k, 'aria-current': 'false', onclick: () => { if (bol !== k || K) tanla(k); } }, h('span', { class: 'ik' }, svgIcon(ik)), h('span', {}, tr(t)))));
  el.append(sah, pan, ust, past, kut);
  let bol: Bolim = 'joy', X: Xarita | null = null, gr: Grafik | null = null, grN = '', os: Osmon | null = null, karta_: (() => void) | null = null, N: (() => void)[] = [], tw: Record<string, () => void> = {}, OQ: { g: [number, number]; b: HTMLElement; och(): void } | null = null, ochildi = false;
  const A: Asos = await asos(n => yangilandi(n), () => pinlar()), d = A.d, J = A.J, S = (): Holat => X!.H;
  const us = varaq(el, 0, (b, q) => { if (q && b <= 47 && karta_) yopq(); }); us.el.hidden = true; us.el.classList.add('usta');

  /* ---------- xarita ---------- */
  const PB = (): number => pan.offsetHeight || 210, bir = (n: string, ms: number, f: (t: number) => void, t?: () => void): void => { tw[n]?.(); tw[n] = yur(ms, f, t); }, toxta = (): void => { for (const f of Object.values(tw)) f(); tw = {}; };
  const sig = (q: number[]) => X!.sig(q, el.classList.contains('sanaydi') ? [UST + 14, 14, PB() + 14, 14] : [UST + 14, 14, PAST + PB() + 14, 14]), kor = (q: number[], z: Partial<Holat> = {}, ms = 680, bitdi?: () => void): void => X?.uch({ ...sig(q), ...z }, ms, bitdi);
  const chiz = (): void => X?.chiz(), sil = (n: 'reja' | 'yil' | 'marshA', ga: number, ms: number): void => { const a = S()[n]; bir(n, ms, t => { S()[n] = a + (ga - a) * t; chiz(); }); };
  const esdi = (): void => { if (sokin()) return; bir('oqim', 2600, t => { S().oqim = 1 - Math.cbrt(1 - t); chiz(); }); };

  /* ---------- karta (ustki varaq) ---------- */
  function och(q: (HTMLElement | null)[], nuq: number[] | null, yopildi: () => void, nom: string): number { const e = karta_; karta_ = null; e?.(); karta_ = yopildi; const D = q.filter((x): x is HTMLElement => !!x); let b = 0; if (!nuq) { const o = h('div', { class: 'tel-tn joyolch' }, ...D); el.append(o); b = Math.min(o.scrollHeight + 24, Math.round(el.clientHeight * .74)); o.remove(); } us.el.hidden = false; us.el.dataset.k = nom; el.classList.add('kartada'); us.qoy(D, nuq ?? [44, b], nuq ? 0 : 1); return b; }
  el.addEventListener('keydown', e => { if (e.key === 'Escape' && karta_) yopq(); });
  function yopq(): void { const f = karta_; if (!f) return; karta_ = null; us.el.hidden = true; el.classList.remove('kartada'); f(); }

  /* ---------- pasport: qatlamlar tasmasi va bitta grafik ---------- */
  const Tb = Object.fromEntries(PQL.map(q => [q, h('button', { type: 'button', role: 'tab', 'data-q': q, 'aria-selected': 'false', 'aria-label': tr(QI[q].nom), onclick: () => qatlam(q) }, svgIcon(QI[q].ik), h('i', {}, h('em', {}, tr(QI[q].qisqa))))])) as unknown as Record<PQ, HTMLElement>, tasma = h('div', { class: 'jyt', role: 'tablist', 'aria-label': tr('Qatlam') }, ...PQL.map(q => Tb[q]));
  /* barmoqni tasma boʻylab yurgizsa qatlamlar ketma-ket ochiladi */
  { let id = -1, x0 = 0; tasma.addEventListener('pointerdown', e => { id = e.pointerId; x0 = e.clientX; }); tasma.addEventListener('pointermove', e => { if (e.pointerId !== id || Math.abs(e.clientX - x0) < 14) return; const b = document.elementFromPoint(e.clientX, tasma.getBoundingClientRect().top + 20)?.closest<HTMLElement>('.jyt button'); if (b && b.dataset.q !== d.qat) { tebran(6); qatlam(b.dataset.q as PQ, 420); } }); for (const n of ['pointerup', 'pointercancel']) tasma.addEventListener(n, () => { id = -1; }); }
  const kat = h('b', { id: 'joySon' }), birl = h('small'), izh = h('span', { class: 'tel-nt', id: 'joyIzoh' }), mzj = h('div'), grj = h('div', { class: 'jyg' });
  const raqam = (a: Son3): void => { kat.textContent = a[0]; birl.textContent = a[1]; izh.textContent = a[2]; };
  const oqiYop = (): void => { OQ?.och(); OQ = null; };
  function oqiQoy(g: [number, number]): void { const t = oqi(J(), d.qat, g[0], g[1], d.yil); oqiYop(); if (!t || !X) return; tebran(5); const b = h('b', {}, t), e = h('div', { class: 'tel-ns jyoq' }, h('i'), b); OQ = { g, b, och: X.nishon({ x: g[0], y: g[1], el: e }) }; }
  const chegara = (q: PQ): number[] => (q === 'aholi' ? [-d.R * 1.04, -d.R * 1.04, d.R * 1.04, d.R * 1.04] : QI[q].bor(J()) ? QI[q].kor(J()) : [-1500, -1500, 1500, 1500]);
  const qatH = (q: PQ): Partial<Holat> => ({ ...NOL, [q]: 1, kes: q === 'relyef' || q === 'shovqin' ? 1 : 0, yil: d.yil, R: d.R });
  function qatlam(q: PQ, ms = 680): void {
    if (!X) return; const almash = d.qat !== q; d.qat = q; for (const k of PQL) Tb[k].setAttribute('aria-selected', String(k === q)); if (q === 'narx') { A.M.narxOl(); void shahar(); } if (almash && q === 'aholi') d.R = 1000; if (almash && q === 'issiq' && J().lst) d.yil = J().lst!.yillar.at(-1)!; if (almash) oqiYop(); X.shahar = q === 'narx'; S().hq = null; S().kesx = J().mk[0]; toldir(); kor(chegara(q), qatH(q), ms); if (q === 'shamol' && J().sham) esdi(); if (q === 'issiq') A.M.yillar();
  }
  /** raqam va grafik; maʼlumot hali yoʻq boʻlsa — bitta ochiq gap */
  function toldir(): void {
    const q = d.qat, I = QI[q], bor = I.bor(J()), mz = bor ? mezon(q) : null; mzj.replaceChildren(...(mz ? [mz] : [])); gr?.tox(); gr = null; grN = ''; pan.classList.toggle('yoq', !bor); if (!bor) { raqam(['', '', yoqMatn(J(), q)]); grj.replaceChildren(); return; }
    raqam(I.son(J())); grN = q; const o = I.grafik(J()); if (q === 'issiq') o.v = Math.max(0, J().lst!.yillar.indexOf(d.yil)); if (q === 'aholi') o.v = (d.R - 300) / 50; gr = grafik({ ...o, id: 'joyGrafik', ozgar: (i, ox) => surildi(q, i, ox) }); grj.replaceChildren(gr.el);
  }
  function surildi(q: PQ, i: number, ox: boolean): void {
    const I = QI[q], s = S(); if (OQ && q !== 'issiq') oqiYop(); raqam(I.son(J(), i));
    if (q === 'issiq') { const y = J().lst!.yillar[Math.round(i)]; if (y !== d.yil && J().lst!.T.has(y)) { d.yil = y; if (OQ) OQ.b.textContent = oqi(J(), q, OQ.g[0], OQ.g[1], y) ?? ''; sil('yil', y, 280); } }
    else if (q === 'aholi') { s.R = d.R = Math.round(radius(i)); if (ox) kor(chegara(q), {}, 380); else chiz(); } else if (q === 'narx') { s.hq = J().narx!.qator[Math.round(i)]; chiz(); } else if (q === 'shamol') { if (ox) esdi(); } else { s.kesx = J().mk[0] + px(i); chiz(); }
  }
  const joyP = (): void => { pan.replaceChildren(tasma, h('div', { class: 'jyq y' }, h('div', { class: 'jys' }, h('div', { class: 'jyr' }, kat, birl), izh), mzj), grj); };
  async function shahar(): Promise<void> { const q = await joyLoad(); if (q && X) { X.Y.shahar(shaharQur(q, J())); chiz(); } }

  /* ---------- quyosh ---------- */
  const qs = h('b', { id: 'joyQuyoshVaqt' }), ql = h('small', { id: 'joyQuyoshSoat' }); let U: Float32Array = new Float32Array(251);
  const seg = (Q: [string, string][], v: () => string, fn: (k: string) => void, nom: string): HTMLElement => { const e = h('div', { class: 'tel-seg', role: 'group', 'aria-label': nom }, ...Q.map(([k, t]) => h('button', { type: 'button', 'data-k': k, 'aria-pressed': String(k === v()), onclick: () => { fn(k); e.querySelectorAll<HTMLElement>('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.k === v()))); tebran(6); } }, tr(t)))); return e; };
  const davr = (s: number): string => { const m = Math.round(s * 12) * 5; return m < 60 ? tf('${m} daqiqa', { m }) : m % 60 ? tf('${s} soat ${m} daqiqa', { s: Math.floor(m / 60), m: m % 60 }) : tf('${s} soat', { s: m / 60 }); };
  const soatla = (): void => { const s = A.quyoshSoat(); qs.textContent = `${sana(d.kun)}, ${soatM(d.soat)}`; ql.textContent = J().hol.bino === 'xato' ? tr('Binolar kelmadi, soyasi hisobga olinmagan') : s < .05 ? tr('Quyosh tushmaydi') : tf('${t} quyosh', { t: davr(s) }); };
  const ufqla = (ms: number): void => { U = A.ufq(); os?.ufq(U, ms); soatla(); };
  function quyoshP(): void {
    os = osmon({ Q: J().Q, kun: d.kun, soat: d.soat, id: 'joyOsmon', ozgar: (k, s) => { d.kun = k; d.soat = s; S().kun = k; S().soat = s; chiz(); soatla(); } });
    pan.replaceChildren(h('div', { class: 'jyq' }, h('div', { class: 'jys' }, h('div', { class: 'jyr k' }, qs), ql), J().lo.length ? seg([['0', 'Loyihasiz'], ['1', 'Loyiha bilan']], () => String(d.loy), k => { d.loy = +k as 0 | 1; sil('reja', d.loy, 620); ufqla(560); }, tr('Nima qurilgan')) : null), os.el); ufqla(0);
  }
  const nuqtaga = (x: number, y: number, ox: boolean): boolean => { if (!A.nuqtaga(x, y)) { if (ox) tebran(16); return false; } S().kx = d.kx; S().ky = d.ky; ufqla(ox ? 300 : 0); chiz(); return true; };
  function quyoshga(ms: number): void { quyoshP(); const s1 = d.soat, K0 = J().Q.chiq(d.kun)[0] + .3, w = Math.max(170, J().yarim[0] + 40), v = Math.max(150, J().yarim[1] + 40), [a, b] = J().mk; Object.assign(S(), { kx: d.kx, ky: d.ky, kun: d.kun }); kor([a - w, b - v, a + w, b + v], { ...NOL, soya: 1, tik: 1, kuz: 1, reja: d.loy }, ms); if (!sokin()) { os!.qoy(d.kun, K0); S().soat = K0; const O2 = os; window.setTimeout(() => { if (bol === 'quyosh' && os === O2) O2!.bor(d.kun, s1, 1500); }, 420); } else S().soat = s1; }

  /* ---------- yurish ---------- */
  const yb = h('b', { id: 'joyYurish' }), ys = h('small', { id: 'joyYetdi' }), xzl = h('div', { class: 'jyx' }); let tnl: { k: string; d: number; m: number } | null = null;
  const T = (): Tolqin | null => A.tolq(), XK = ['maktab', 'savdo', 'bekat'];
  function yurishP(): void { pan.replaceChildren(h('div', { class: 'jyq' }, h('div', { class: 'jys' }, h('div', { class: 'jyr k' }, yb), ys)), grj, xzl); gr = null; grN = ''; yurishG(); }
  function yurishG(): void {
    const t = S().To = T(); if (!t) { const y = J().hol.yol; yb.textContent = tr(y === 'kut' ? 'Yuklanmoqda…' : y === 'xato' ? 'Yoʻllar kelmadi' : 'Yoʻl yoʻq'); ys.textContent = tr(y === 'kut' ? 'Koʻchalar olinyapti' : y === 'xato' ? 'Internetni tekshirib, qayta oching' : 'Nuqtani koʻchaga yaqinroq suring'); grj.replaceChildren(); gr = null; xzl.replaceChildren(); return; }
    const F = Array.from({ length: DAQ + 1 }, (_, m) => yetgan(t, m * YUR).odam), Q = XK.flatMap(k => { const q = yaqin(t, k); return q ? [{ k, d: q.d, a: q.a }] : []; }), be = Q.filter(q => q.d <= DAQ * YUR).map((q): [number, string] => [q.d / YUR, XZ[q.k][1]]);
    if (gr && grN === 'yurish') gr.yangi({ f: i => F[i], belgi: be }); else { grN = 'yurish'; gr = grafik({ tur: 'maydon', n: DAQ + 1, v: d.daq, f: i => F[i], otgan: true, belgi: be, oq: [[0, '0'], [10, '10'], [DAQ, tf('${m} daqiqa', { m: DAQ })]], nom: tr('Yurish vaqti, daqiqa'), id: 'joyDaq', eng: 40, matn: i => tf('${m} daqiqa', { m: Math.round(i) }), ozgar: (i, ox) => { S().daq = d.daq = i; if (tnl && ox && Math.abs(i - tnl.m) > .1) tnl = null; if (!tnl) S().marshA = 0; yurishM(); chiz(); } }); grj.replaceChildren(gr.el); }
    xzl.replaceChildren(...XK.map(k => { const q = Q.find(z => z.k === k), y = !!q && q.d <= meyor(k), m = q ? daqM(q.d) : `${DAQ}+`; return h('button', { type: 'button', class: `jyz ${y ? 'ok' : 'xato'}`, 'data-x': k, disabled: !q, 'aria-label': `${tr(XZ[k][0])}: ${tf('${m} daqiqa', { m })}`, onclick: () => q && yolga(q) }, svgIcon(XZ[k][1]), h('b', {}, tf('${m} daq', { m }))); })); yurishM();
  }
  function yurishM(): void { const t = S().To; if (!t) return; if (tnl && d.daq >= tnl.m - .01) { yb.textContent = tf('${x}: ${m} daqiqa', { x: tr(XZ[tnl.k][0]), m: daqM(tnl.d) }); ys.textContent = tf('${a}, meʼyor ${b}', { a: kmm(tnl.d), b: kmm(meyor(tnl.k)) }); return; } const y = yetgan(t, d.daq * YUR), n = Object.values(y.xiz).reduce((a, b) => a + b, 0); yb.textContent = tf('${m} daqiqa yursa', { m: fmt(d.daq, 0) }); ys.textContent = y.odam < 1 ? (d.daq * YUR < t.d0 ? tf('Koʻchagacha ${n} m, yoʻl yoʻq', { n: fmt(t.d0, 0) }) : tr('Hali birorta uy yoʻq')) : tf('${n} kishi, ${x} ta xizmat', { n: fmt(Math.round(y.odam / 10) * 10, 0), x: n }); }
  function yolga(q: { k: string; d: number; a: Xizmat }): void {
    const M = marsh(J().T!.N, S().To!, q.a), x = M.p.filter((_, i) => !(i & 1)), y = M.p.filter((_, i) => i & 1), m = Math.min(DAQ, Math.ceil(q.d / YUR)); tebran(6); tnl = { k: q.k, d: q.d, m }; d.daq = 0; S().marshA = 0; S().marsh = M.p as Tekis; S().marshU = M.u; gr!.bor(m, 900); sil('marshA', 1, 900); kor([Math.min(...x) - 140, Math.min(...y) - 140, Math.max(...x) + 140, Math.max(...y) + 140], {}, 800);
  }
  const boshJ = (x: number, y: number): void => { d.bx = Math.max(-1900, Math.min(1900, x)); d.by = Math.max(-1900, Math.min(1900, y)); tnl = null; S().marshA = 0; yurishG(); chiz(); };
  function yurishga(ms: number): void { tnl = null; const a = d.daq || 15; yurishP(); S().marshA = 0; const s = S(); s.daq = a; kor([d.bx - 1250, d.by - 1100, d.bx + 1250, d.by + 1100], { ...NOL, yur: 1 }, ms); if (!sokin() && s.To) { s.daq = 0; const g = gr; window.setTimeout(() => { if (bol === 'yurish' && gr === g && g) { g.jim(0); d.daq = 0; g.bor(a, 1900); } }, 380); } }

  /* ---------- sanash ---------- */
  interface Sn { g: Darvoza; n: Record<string, [number, number]>; tur: string; izi: [string, 0 | 1][]; t0: number; od: { s: 0 | 1; t: string; b: number }[]; tm: boolean; q: [HTMLElement, HTMLElement]; vq: HTMLElement; chz: HTMLElement; ob: HTMLButtonElement }
  let K: Sn | null = null, JL: Joylik[] = [], jq = false;
  const JLkor = (): number[] => { const x = [...JL.map(q => q.x), J().mk[0]], y = [...JL.map(q => q.y), J().mk[1]]; return [Math.min(...x) - 260, Math.min(...y) - 200, Math.max(...x) + 260, Math.max(...y) + 200]; };
  function sanashga(ms = 680): void {
    K = null; el.classList.remove('sanaydi'); JL = A.joylar(); const y = J().hol.yol; if (!JL.length) { pan.replaceChildren(h('div', { class: 'jyq' }, h('div', { class: 'jys' }, h('div', { class: 'jyr k' }, h('b', {}, tr(y === 'kut' ? 'Yuklanmoqda…' : y === 'xato' ? 'Yoʻllar kelmadi' : 'Koʻcha topilmadi'))), h('small', {}, tr(y === 'kut' ? 'Koʻchalar olinyapti' : y === 'xato' ? 'Internetni tekshirib, qayta oching' : 'Bu atrofda sanaydigan koʻcha yoʻq'))))); X?.uch({ ...NOL, tar: 1 }, ms); return; }
    pan.replaceChildren(h('div', { class: 'jyq' }, h('div', { class: 'jys' }, h('div', { class: 'jyr k' }, h('b', {}, tr('Qayerda sanaymiz?'))), h('small', {}, tr('Model eng gavjum degan joylar')))), h('div', { class: 'jyj' }, ...JL.map((q, i) => { const s = A.sanoqi(q.x, q.y); return h('button', { type: 'button', 'data-j': String(i), onclick: () => sana_(i) }, h('i', {}, String(i + 1)), h('b', {}, q.nom), h('small', {}, s ? tf('${n} kishi/soat', { n: fmt(A.soat(s), 0) }) : tr('sanalmagan'))); }))); S().ustida = joyUsti; kor(JLkor(), { ...NOL, tar: 1 }, ms);
  }
  const joyUsti: Usti = (c, x, y, C, yoz) => { const a = S().tar; JL.forEach((q, i) => { const u = x(q.x), v = y(q.y); c.beginPath(); c.arc(u, v, 15, 0, 7); c.fillStyle = css(C.chiziq, a); c.fill(); yoz(String(i + 1), u, v + .5, { h: 0, r: C.qogoz, p: 14, q: 700, a }); if (q.bor) yoz(q.nom, u, v + 27, { p: 14, r: C.chiziq, a, h: 4 }); }); };
  function sana_(i: number): void {
    const g = A.darvoza(JL[i]); tebran(8); el.classList.add('sanaydi'); past.classList.add('past'); const n: Sn['n'] = { piyoda: [0, 0], velo: [0, 0], aravacha: [0, 0] }, B0 = h('b', {}, '0'), B1 = h('b', {}, '0');
    const pd = (s: 0 | 1, b: HTMLElement): HTMLElement => { const t = [g.chap, g.ong][s], st = svgIcon(IK.strelka); st.setAttribute('style', `transform:rotate(${(Math.atan2(-g.uy, g.ux) * 180 / Math.PI + (s ? 0 : 180)).toFixed(0)}deg)`); const e = h('button', { type: 'button', class: 'jyo', 'data-s': String(s), 'aria-label': t }, h('span', { class: 'yo' }, st), b, h('small', {}, t)); e.addEventListener('pointerdown', x => { x.preventDefault(); otdi(s, e); }); e.addEventListener('keydown', x => { if (x.key === 'Enter' || x.key === ' ') { x.preventDefault(); otdi(s, e); } }); return e; };
    const ob = ib(IK.orqaga, tr('Oxirgisini oʻchirish'), () => { const z = K?.izi.pop(); if (!K || !z) return; K.n[z[0]][z[1]]--; korsat(); tebran(5); }, { id: 'joyOch' }); ob.disabled = true;
    K = { g, n, tur: 'piyoda', izi: [], t0: 0, od: [], tm: false, q: [B0, B1], vq: h('b', { id: 'joyVaqt' }, '10:00'), chz: h('i'), ob };
    pan.replaceChildren(h('div', { class: 'jyv' }, K.chz), h('div', { class: 'jyq' }, h('div', { class: 'jys' }, h('div', { class: 'jyr k' }, K.vq)), ob, tugma(tr('Tugatish'), () => tugat(), { q: true, id: 'joyTugat' })), h('div', { class: 'jyos' }, pd(0, B0), pd(1, B1)), h('div', { class: 'jysg' }, seg(TUR.map(t => [t[0], t[1]] as [string, string]), () => K?.tur ?? 'piyoda', k => { if (K) K.tur = k; }, tr('Kim oʻtdi'))));
    S().ustida = sanUsti; X!.uch({ ...NOL, tar: .35, cx: g.q.x, cy: g.q.y, k: 1.5, dx: 0, dy: (UST - PB()) / 2 }, 780);
  }
  const korsat = (): void => { if (!K) return; const V = Object.values(K.n); K.q.forEach((e, s) => { e.textContent = String(V.reduce((a, q) => a + q[s], 0)); }); K.ob.disabled = !K.izi.length; };
  function otdi(s: 0 | 1, e: HTMLElement): void { if (!K || K.tm) return; if (!K.t0) { K.t0 = performance.now(); yurit(K); } K.n[K.tur][s]++; K.izi.push([K.tur, s]); K.od.push({ s, t: K.tur, b: performance.now() }); korsat(); tebran(K.tur === 'piyoda' ? 7 : 12); e.classList.remove('urdi'); void e.offsetWidth; e.classList.add('urdi'); if (!jq && !sokin()) { jq = true; const q = (): void => { chiz(); if (K?.od.length) requestAnimationFrame(q); else jq = false; }; q(); } }
  function yurit(k: Sn): void { if (K !== k || k.tm || !el.isConnected) return; const q = Math.max(0, 600 - (performance.now() - k.t0) / 1000); k.vq.textContent = `${Math.floor(q / 60)}:${String(Math.floor(q % 60)).padStart(2, '0')}`; k.chz.style.transform = `scaleX(${(q / 600).toFixed(4)})`; if (q <= 0) { tugat(); return; } window.setTimeout(() => yurit(k), 200); }
  const sanUsti: Usti = (c, X_, Y_, C) => {
    if (!K) return; const g = K.g, x = X_(g.q.x), y = Y_(g.q.y), nx = -g.uy, ny = g.ux, z = performance.now(), uz = (o: { t: string }): number => (o.t === 'velo' ? 900 : 1700); c.beginPath(); c.moveTo(x + nx * 34, y - ny * 34); c.lineTo(x - nx * 34, y + ny * 34); c.strokeStyle = css(C.chiziq); c.lineWidth = 3; c.lineCap = 'round'; c.stroke(); c.lineCap = 'butt'; K.od = K.od.filter(o => z - o.b < uz(o));
    for (const o of K.od) { const t = (z - o.b) / uz(o), s = o.s ? 1 : -1, a = Math.min(1, t * 6, (1 - t) * 4), u = Math.max(0, Math.min(g.U[g.U.length - 1], g.m + s * (-62 + 124 * t))); let i = 1; while (i < g.U.length - 1 && g.U[i] < u) i++; const f = (u - g.U[i - 1]) / (g.U[i] - g.U[i - 1] || 1), P = g.p, wx = P[2 * i - 2] + (P[2 * i] - P[2 * i - 2]) * f, wy = P[2 * i - 1] + (P[2 * i + 1] - P[2 * i - 1]) * f, qx = X_(wx) - nx * s * 4.5, qy = Y_(wy) + ny * s * 4.5; c.beginPath(); if (o.t === 'velo') c.ellipse(qx, qy, 9, 4, Math.atan2(-g.uy, g.ux), 0, 7); else c.arc(qx, qy, o.t === 'aravacha' ? 7 : 5.5, 0, 7); c.fillStyle = css(C.joy, a); c.fill(); if (o.t === 'aravacha') { c.beginPath(); c.arc(qx, qy, 3, 0, 7); c.fillStyle = css(C.qogoz, a); c.fill(); } }
  };
  function tugat(): void { if (!K || K.tm) return; K.tm = true; const k = K, s: Sanoq = { x: k.g.q.x, y: k.g.q.y, nom: k.g.q.nom, daq: k.t0 ? Math.min(10, (performance.now() - k.t0) / 6e4) : 0, n: k.n, t: Date.now() }; past.classList.remove('past'); if (!A.jami(s)) { sanashga(500); return; } if (s.daq >= 1) A.sanoqQosh(s); natija(s, k.g); }
  function natija(s: Sanoq, g: Darvoza): void {
    el.classList.remove('sanaydi'); const n = A.jami(s), V = Object.values(s.n), ch = V.reduce((a, q) => a + q[0], 0), f = ch / n, kam = s.daq < 1, qisqa_ = s.daq < 5, t = (k: string, m: string): string => { const q = s.n[k][0] + s.n[k][1]; return q ? `, ${tf(m, { n: q })}` : ''; };
    pan.replaceChildren(h('div', { class: 'jyq' }, h('div', { class: 'jys' }, h('div', { class: 'jyr' }, h('b', { id: 'joyNatija' }, kam ? String(n) : `${qisqa_ ? '≈ ' : ''}${fmt(A.soat(s), 0)}`), h('small', {}, tr(kam ? 'kishi' : 'kishi/soat'))), h('span', { class: 'tel-nt' }, (kam ? tr('Soatlik son uchun kamida bir daqiqa sanang') : tf('${m} daqiqada ${n} kishi', { m: fmt(s.daq, s.daq >= 9.9 ? 0 : 1), n })) + t('velo', '${n} velosiped') + t('aravacha', '${n} aravacha') + (qisqa_ && !kam ? `. ${tr('Aniq son uchun 10 daqiqa sanang')}` : '')))), h('div', { class: 'jyb' }, h('div', { style: `width:${f * 100}%` }, h('b', {}, String(ch))), h('div', { class: 'o', style: `width:${(1 - f) * 100}%` }, h('b', {}, String(n - ch)))), h('div', { class: 'jybn' }, h('span', {}, g.chap), h('span', {}, g.ong)), h('div', { class: 'tel-amal' }, tugma(tr('Boshqa joy'), () => sanashga(560), { id: 'joyBoshqa', q: kam }), kam ? null : tugma(tr('Modelni moslash'), () => moslash(), { q: true, id: 'joyMosla' })));
    K = null; S().ustida = null; X!.uch({ ...NOL, tar: 1 }, 500);
  }
  /** sanalgan son ÷ model kuchi: shundan butun tarmoq kishi/soatga oʻtadi (taxmin deb yoziladi) */
  function moslash(): void {
    const k = A.koef(), q = J(), F = q.oqim!, N0 = q.T!.N, E: { x: number; y: number; v: number }[] = [...JL], c = JLkor(); N0.segs.map((g, i) => ({ x: (N0.xy[g[0]][0] + N0.xy[g[1]][0]) / 2, y: (N0.xy[g[0]][1] + N0.xy[g[1]][1]) / 2, v: F[i] })).filter(z => z.v > .15 && z.x > c[0] + 80 && z.x < c[2] - 80 && z.y > c[1] && z.y < c[3]).sort((a, b) => b.v - a.v).forEach(z => { if (E.length < 10 && E.every(r => Math.hypot(r.x - z.x, r.y - z.y) > 420)) E.push(z); });
    S().ustida = (_, x, y, C, yoz) => { for (const z of E) yoz(`≈ ${fmt(Math.round(z.v * k / 5) * 5, 0)}`, x(z.x), y(z.y) - 13, { p: 13, q: 700, r: C.chiziq, a: S().tar }); }; kor(c, { tar: 1 }, 700);
    pan.replaceChildren(h('div', { class: 'jyq' }, h('div', { class: 'jys' }, h('div', { class: 'jyr k' }, h('b', { id: 'joyMos' }, tr('Koʻchalar kishi/soatda'))), h('small', {}, tf('${n} joyda sanaldi. Qolgan koʻchalar model boʻyicha taxmin.', { n: A.M.sanoq().length }))), tugma(tr('Yana sanash'), () => sanashga(500), { id: 'joyYana' })));
  }

  /* ---------- pasport varagʻi, menyu, izohlar ---------- */
  function qatorlar(): { q: PQ | 'quyosh' | 'yurish' | 'sanash'; nom: string; ik: string; s: Son3 }[] {
    const t = T(), b = yaqin(t, 'bekat'), Q = J().Q, sn = A.M.sanoq().at(-1), bal = (k: number): string => fmt(Q.joy(Q.peshin(k), k).bal, 0), I = (q: PQ) => ({ q, nom: QI[q].nom, ik: QI[q].ik, s: QI[q].bor(J()) ? QI[q].son(J()) : (['–', '', yoqMatn(J(), q)] as Son3) });
    return [I('issiq'), { q: 'quyosh', nom: 'Quyosh', ik: IK.quyosh, s: [`${bal(356)}° / ${bal(173)}°`, '', tr('peshinda, 22-dekabr va 22-iyunda')] }, I('relyef'), I('shamol'), I('shovqin'), { q: 'yurish', nom: 'Yurish', ik: IK.yurish, s: b ? [daqM(b.d), tr('daqiqa'), tf('eng yaqin bekatgacha, ${n}', { n: kmm(b.d) })] : ['–', '', tr(J().hol.yol === 'kut' ? 'Yuklanmoqda…' : '25 daqiqada bekat yoʻq')] }, I('aholi'), I('narx'), { q: 'sanash', nom: 'Odam oqimi', ik: IK.odamlar, s: sn ? [fmt(A.soat(sn), 0), tr('kishi/soat'), sn.nom] : ['–', '', tr('joyda hali sanalmagan')] }];
  }
  function pasport(): void {
    A.M.narxOl(); const R = qatorlar(); och([h('div', { class: 'tel-sr' }, h('h2', {}, tr('Joy pasporti')), h('span', { class: 'tel-nt' }, J().nom)), ...R.map(r => { const I = r.q in QI ? (r.q as PQ) : null; return h('button', { type: 'button', class: 'tel-qt jyqt', 'data-p': r.q, onclick: () => { yopq(); if (I) { d.qat = I; tanla('joy'); } else tanla(r.q as Bolim); } }, h('span', { class: 'jyk' }, I && QI[I].bor(J()) ? kichik(J(), I) : svgIcon(r.ik)), h('span', { class: 'm' }, h('b', {}, tr(r.nom)), h('small', {}, r.s[2])), h('span', { class: 'o' }, r.s[0], r.s[1] ? h('small', {}, ` ${r.s[1]}`) : null)); }), h('p', { class: 'tel-nt jymb' }, manbalar(A)), h('div', { class: 'tel-amal' }, tugma(tr('Ulashish'), () => void matnUlash(`${tr('Joy pasporti')}: ${J().nom}`, matn(R)), { ik: IK.ulash, q: true, id: 'joyUlash' }))], [.74, .94], () => undefined, 'pasport');
  }
  const matn = (R: ReturnType<typeof qatorlar>): string => [`${tr('Joy pasporti')}: ${J().nom} (${J().c[1].toFixed(5)}, ${J().c[0].toFixed(5)})`, ...R.filter(r => r.s[0] !== '–').map(r => `${tr(r.nom)}: ${[r.s[0], r.s[1]].filter(Boolean).join(' ')}, ${r.s[2]}`), manbalar(A)].join('\n');
  function menyu(): void {
    const q = (t: string, ik: string, id: string, fn: () => void): HTMLElement => h('button', { type: 'button', class: 'tel-qt', id, onclick: () => { O.yop(); fn(); } }, svgIcon(ik), h('span', { class: 'm' }, h('b', {}, t))), n = A.I.ochiq().length;
    O.och([q(tr('Boshqa joy'), IK.joy, 'joyBoshqaJoy', () => O.och(joyTanlov(A, () => O.yop()))), q(tr('Xaritani rasm qilib ulashish'), IK.ulash, 'joyRasm', () => void rejaUlash(el, J().nom, 'canvas.joyx', 'joyshunos')), A.loyihaId ? q(n ? tf('Izohlar: ${n}', { n }) : tr('Izohlar'), IK.savol, 'joyIzohlar', () => izohRoy()) : null, q(tr(isDark() ? 'Kunduzgi koʻrinish' : 'Tungi koʻrinish'), isDark() ? IK.quyosh : IK.oy, 'joyMavzu', () => toggleTheme()), q(tr('Toʻliq koʻrinish'), IK.ekran, 'joyToliq', () => A.toliq())]);
  }
  function pinlar(): void { if (!X) return; for (const f of N) f(); N = (bol === 'yurish' || bol === 'sanash' ? [] : A.I.ochiq()).filter(q => Math.hypot(q.x, q.y) < 2600).map(q => X!.nishon({ x: q.x, y: q.y, el: izohNishon(q, () => izohOch(q)) })); }
  const joyga = (x: number, y: number, b: number): void => X!.uch({ cx: x, cy: y, k: Math.max(S().k, .62), dx: 0, dy: (UST - b) / 2 }, 460), qaytar = (): void => { if (bol === 'joy') kor(chegara(d.qat), {}, 420); };
  function izohRoy(): void { const I = A.I.hammasi(); O.och([h('div', { class: 'tel-sr' }, h('h2', {}, tr('Izohlar'))), ...(A.I.sabab() ? [A.I.tosiq()] : I.length ? I.map(q => h('button', { type: 'button', class: `tel-qt${q.c.resolved ? ' hal' : ''}`, onclick: () => { O.yop(); izohOch(q); } }, h('span', { class: 'm' }, h('b', {}, q.c.body)), q.c.resolved ? svgIcon(IK.ok) : null)) : [h('p', { class: 'tel-nt' }, tr('Hali izoh yoʻq. Xaritani bosib turing.'))])]); }
  function izohOch(q: HIzoh): void { const b = och(izohOqim(A.I, q, yop => { if (yop) yopq(); else { const z = A.I.hammasi().find(w => w.c.cid === q.c.cid); if (z) izohOch(z); } }), null, qaytar, 'izoh'); joyga(q.x, q.y, b); }
  function izohYoz(g: [number, number]): void { const b = och(izohForma(A.I, g, tr('Shu joyga izoh'), () => { yopq(); toast(tr('Izoh qoldirildi')); }, IZOH_SOZ), null, qaytar, 'izohYoz'); joyga(g[0], g[1], b); }
  function uzun(g: [number, number], _p: Nq): void { if (K) return; tebran(12); const tahlil = (): void => { O.yop(); A.M.kochir(J().fr.toGeo(g), ''); }; O.och([h('button', { type: 'button', class: 'tel-qt', id: 'joyTahlil', onclick: tahlil }, svgIcon(IK.joy), h('span', { class: 'm' }, h('b', {}, tr('Shu joyni tahlil qilish')), h('small', {}, joyi(J(), g[0])))), A.loyihaId ? h('button', { type: 'button', class: 'tel-qt', id: 'joyIz', onclick: () => { O.yop(); izohYoz(g); } }, svgIcon(IK.savol), h('span', { class: 'm' }, h('b', {}, tr('Izoh yozish')))) : null]); }

  /* ---------- boʻlimlar ---------- */
  function tanla(b: Bolim, ms = 680): void { if (!X) return; yopq(); toxta(); oqiYop(); os?.tox(); os = null; gr?.tox(); gr = null; grN = ''; K = null; S().ustida = null; X.shahar = false; bol = b; pinlar(); el.dataset.b = b; el.classList.remove('sanaydi'); past.classList.remove('past'); pan.classList.remove('yoq'); past.querySelectorAll<HTMLElement>('button').forEach(q => q.setAttribute('aria-current', q.dataset.b === b ? 'page' : 'false')); if (b === 'joy') { joyP(); qatlam(d.qat, ms); } else if (b === 'quyosh') quyoshga(ms); else if (b === 'yurish') yurishga(ms); else sanashga(ms); }
  const KN = h('div', { class: 'jykn', 'aria-hidden': 'true' }); let sq: [number, number] = [0, 0];
  const nomla = (): void => { nm.textContent = J().nom; nk.textContent = J().manzil; };
  function kutish(): void { const H = J().hol, tay = H.yol === 'bor' || H.bino === 'bor', xato = H.yol === 'xato' && H.bino === 'xato'; if (tay && !kut.hidden) { kut.hidden = true; el.classList.remove('kutda'); if (X && !ochildi) { ochildi = true; tanla('joy', 0); } } else if (!tay && !ochildi) { kut.hidden = false; el.classList.add('kutda'); if (xato) kut.replaceChildren(h('div', { class: 'tel-bosh' }, h('p', {}, tr('Xarita maʼlumoti kelmadi. Internetni tekshiring.')), h('button', { type: 'button', class: 'tel-tg q', id: 'joyQayta', onclick: () => { kut.replaceChildren(kutYoz(tr('Yuklanmoqda…'))); A.M.kochir(J().c, J().nom); } }, tr('Qayta urinish')))); } }
  const NQ: Partial<Record<Nima, PQ>> = { dem: 'relyef', lst: 'issiq', ah: 'aholi', sham: 'shamol', narx: 'narx', yol: 'shovqin' };
  function yangilandi(n: Nima): void {
    nomla(); if (n !== 'joy' || !J().B.length) X?.Y.tozala(); if (n === 'joy' && J().hol.yol === 'kut' && J().hol.bino === 'kut' && ochildi) { ochildi = false; for (const f of N) f(); N = []; oqiYop(); X?.Y.shahar(null); if (X) S().To = null; pinlar(); } kutish(); if (!X || !ochildi) return; Object.assign(S(), { kx: d.kx, ky: d.ky });
    if (bol === 'joy') { if (NQ[n] === d.qat) { if (n === 'lst' && gr && J().lst!.T.size > 1 && gr.v() !== undefined) { const L = J().lst!, o = QI.issiq.grafik(J()); gr.yangi({ n: o.n, f: o.f, oq: o.oq, matn: o.matn }); if (Math.abs(gr.v() - L.yillar.indexOf(d.yil)) > .1) gr.jim(L.yillar.indexOf(d.yil)); } else qatlam(d.qat, 420); } }
    else if (bol === 'quyosh' && n === 'bino') quyoshga(420); else if (bol === 'yurish' && (n === 'yol' || n === 'bino' || n === 'ah')) { yurishG(); } else if (bol === 'sanash' && !K && n === 'yol') sanashga(); chiz();
  }
  X = xarita(sah, {
    D: J, chet: () => [UST, 0, PAST + PB(), 0], boshla: x => { X = x; Object.assign(x.H, x.sig([-1600, -1600, 1600, 1600], [UST, 14, PAST + 210, 14])); sah.append(KN); pinlar(); const q = (n: number): void => { if (parda() && n < 60) window.setTimeout(() => q(n + 1), 80); else kutish(); }; q(0); },
    teg: (g, p) => { if (K || !X) return; if (karta_ && us.el.dataset.k !== 'izohYoz') { yopq(); return; } if (bol === 'quyosh') nuqtaga(g[0], g[1], true); else if (bol === 'yurish') { const a = d.daq || 15; boshJ(g[0], g[1]); if (gr) { gr.jim(0); d.daq = 0; gr.bor(a, 1100); } } else if (bol === 'sanash') { const i = JL.findIndex(z => Math.hypot(X!.Y.X(z.x) - p.x, X!.Y.Y(z.y) - p.y) < 30); if (i >= 0 && S().ustida === joyUsti) sana_(i); } else if (d.qat === 'narx' && J().narx) { let e = 640, m = 0; for (const q of J().narx!.katak) { const u = Math.hypot(q.x - g[0], q.y - g[1]); if (q.n > 0 && u < e) { e = u; m = q.m; } } if (m && gr) gr.bor(J().narx!.qator.indexOf(m), 360); } else oqiQoy(g); },
    uzun, ikki: () => { if (bol === 'joy') kor(chegara(d.qat), {}, 420); },
    sur0: p => { if (K || (bol !== 'quyosh' && bol !== 'yurish')) return false; const m = bol === 'quyosh' ? [d.kx, d.ky] : [d.bx, d.by], x = X!.Y.X(m[0]), y = X!.Y.Y(m[1]); if (Math.hypot(p.x - x, p.y - y) > 34) return false; sq = [x - p.x, y - p.y]; tebran(6); return true; },
    sur: (_dx, _dy, p) => { const g = X!.Y.yerda(p.x + sq[0], p.y + sq[1]); if (bol === 'quyosh') nuqtaga(g[0], g[1], false); else boshJ(g[0], g[1]); }, sur1: () => { if (bol === 'quyosh') ufqla(300); },
    chizildi: () => { KN.hidden = bol !== 'yurish'; if (!KN.hidden) KN.style.transform = `translate(${X!.Y.X(d.bx).toFixed(1)}px,${X!.Y.Y(d.by).toFixed(1)}px)`; sah.classList.toggle('uzoq', S().k < .08); },
  });
  nomla(); el.dataset.b = bol; const mav = onTheme(() => gr?.yangi());
  return { dispose: () => { mav(); toxta(); X?.dispose(); us.dispose(); A.dispose(); el.remove(); } };
}
/** har raqam qayerdan olingani: pasport oxirida bitta qator */
export function manbalar(A: Asos): string { const J = A.J(); return `${tr('Manba')}: ${['OpenStreetMap', J.lst ? (J.lst.landsat ? 'Landsat' : 'MODIS') : '', J.ah?.cite ?? '', J.sham ? tf('${n} stansiyasi, ${d}', { n: J.sham.s.name, d: kmm(J.sham.km * 1000) }) : '', J.narx ? 'uybor.uz' : ''].filter(Boolean).join(', ')}`; }
