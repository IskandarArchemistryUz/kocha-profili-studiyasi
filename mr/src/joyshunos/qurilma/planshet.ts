/**
 * Joyshunos planshetda (23.12.2026): tahlil stoli. Panelda joy pasporti, har qatori ham raqam, ham qatlam, ham boshqaruv. Kalka ikkinchi qatlamni ustiga qoʻyadi.
 * Qalam yopiq chiziq tortsa — maydon hisobi, ochiq tortsa — kesim; kesim yoʻlga aylansa, yurish vaqti qayta hisoblanadi. Hammasidan bitta A3 varaq yigʻiladi.
 */
import '../../ui/telefon/telefon.css';
import './qurilma.css';
import { tr, tf } from '../../i18n';
import { h, svgIcon, toast } from '../../ui/dom';
import { isDark, onTheme, toggleTheme } from '../../ui/theme';
import { kutYoz, sokin } from '../../ui/kolba';
import { parda } from '../../ui/parda';
import { ib, imo, yur } from '../../ui/telefon/qism';
import { tebran, type Nq } from '../../ui/telefon/barmoq';
import { oyna } from '../../ui/telefon/oyna';
import { izohForma, izohNishon, izohOqim, type HIzoh } from '../../bogshunos/qurilma/izoh';
import { rejaUlash, tugma, vinoska } from '../../bogshunos/qurilma/umumiy';
import { joyLoad } from '../../chizmadon/albom/joylashuv';
import { asos, joyTanlov, type Asos } from './asos';
import { boylab, chek, css, marsh, maydonSon, qiy, quyoshli, soatM, sodda, tolqin, uzunlik, yaqin, yetgan, type Tekis, type Tolqin, type Xizmat } from './hisob';
import { qh, shaharQur, type Holat, type Qat, type QH, type Usti } from './chizma';
import { fmt, grafik, IK, kmm, lstFarq, meyor, mezon, oqi, osmonga, px, QI, radius, sana, shvEng, taxta, ushla, XZ, yoqMatn, YUR, type Grafik, type PQ } from './qism';
import { xarita, type Xarita } from './xarita';
import { daqM, IZOH_SOZ, NOL } from './telefon';
import { varaqYasa, VQAT, type VQ, type Varaq } from './varaq';
import type { Joy, Nima } from './manba';

type Qator = PQ | 'quyosh' | 'yurish' | 'sanash';
type Shakl = { t: 'maydon' | 'kesim'; p: Tekis; nuq: number; och: number; G?: (t: number) => [number, number] };
type Kolam = 'shahar' | 'atrof' | 'uchastka';
const UST = 52, YON = 312, REL = 60, TIKYON = 352, DAQ = 25, ROW: [Qator, string, string][] = [['issiq', 'Yozgi harorat', IK.issiq], ['quyosh', 'Quyosh', IK.quyosh], ['relyef', 'Relyef', IK.relyef], ['shamol', 'Shamol', IK.shamol], ['shovqin', 'Shovqin', IK.shovqin], ['yurish', 'Yurish', IK.yurish], ['aholi', 'Aholi', IK.odamlar], ['narx', 'Uy narxi', IK.narx], ['sanash', 'Odam oqimi', IK.odam]];
const KALKA: PQ[] = ['issiq', 'relyef', 'shovqin', 'aholi'], KESIM: Partial<Record<PQ, [string, string, number]>> = { issiq: ['Yozgi harorat', '°C', 1], relyef: ['Relyef', 'm', 1], shovqin: ['Shovqin', 'dB', 0] }, UCHKUN = [356, 81, 173];
const ism = (q: Qator): string => tr(ROW.find(r => r[0] === q)![1]), qatlammi = (q: string): q is PQ => q in QI;

export async function joyPlanshet(root: HTMLElement): Promise<{ dispose(): void }> {
  const chapq = ((): boolean => { try { return localStorage.getItem('lab-chapqol') === '1'; } catch { return false; } })(), el = h('div', { class: `tel joypl${chapq ? ' chapqol' : ''}` }), sah = h('div', { class: 'joysah' }), kut = h('div', { class: 'joykut' }, kutYoz(tr('Yuklanmoqda…'))), O = oyna(el); root.classList.add('joy-qur'); root.append(el);
  let X: Xarita | null = null, faol: Qator = 'yurish', kor_: 'pasport' | 'shakl' | 'varaq' = 'pasport', qalamda = false, izohli = true, varaqda = false, ochildi = false, tirik = true, N: (() => void)[] = [], tw: Record<string, () => void> = {}, st: [number, number][] | null = null, sh: Shakl | null = null, gr: Grafik | null = null, grN = '', kn: Kunlar | null = null, UF: Float32Array | null = null, sq: ['quyosh' | 'kuz' | 'bosh' | 'chiz', number, number] | null = null, OQ: { g: [number, number]; b: HTMLElement; och(): void } | null = null, ESK: Record<string, number> | null = null, YZ: (() => void) | null = null, SHQ = false, vaqt = 0;
  const A: Asos = await asos(n => yangilandi(n), () => pinlar()), d = A.d, J = A.J, S = (): Holat => X!.H, W = (): number => el.clientWidth, B = (): number => el.clientHeight, tik = (): boolean => B() > W();
  d.qat = 'issiq'; d.loy = J().lo.length ? 1 : 0;

  /* ---------- tepa qator ---------- */
  const nm = h('b'), nk = h('small'), kp = h('div', { class: 'jykp' }), tg = (ik: string, t: string, id: string, b: boolean, fn: () => void): HTMLButtonElement => ib(ik, t, fn, { id, 'aria-pressed': String(b) }) as HTMLButtonElement;
  const qb = tg(IK.qalam, tr('Barmoq bilan chizish'), 'joyQalam', false, () => { qalamda = !qalamda; qb.setAttribute('aria-pressed', String(qalamda)); el.classList.toggle('qalamda', qalamda); if (qalamda) { if (varaqda) varaq(false); toast(tr('Chiziq torting: kesim. Aylantirib yoping: maydon.')); } });
  const zb = tg(IK.savol, tr('Izohlar'), 'joyIzohK', true, () => { izohli = !izohli; zb.setAttribute('aria-pressed', String(izohli)); el.classList.toggle('izohsiz', !izohli); });
  const tn = h('div', { class: 'yon-t' }), yon = h('aside', { class: 'yon', 'aria-label': tr('Joy pasporti') }, tn), qog = h('div', { class: 'jyvr', hidden: true }), KN = h('div', { class: 'jykn', 'aria-hidden': 'true' });
  el.append(sah, qog, h('header', { class: 'tel-ust' }, ib(IK.chap, tr('Orqaga'), () => A.chiqish(), { id: 'joyOrqa' }), h('button', { type: 'button', class: 'tel-nom', id: 'joyNom', onclick: () => O.och(joyTanlov(A, () => O.yop())) }, nm, nk), kp, h('div', { class: 'chong' }, qb, A.loyihaId ? zb : null, ib(IK.nuqta, tr('Yana'), () => menyu(), { id: 'joyMenyu' }))), yon);
  const vin = vinoska(el);

  /* ---------- kamera ---------- */
  const soha = (): { x: number; y: number; w: number; h: number } => (tik() ? { x: 0, y: UST, w: W(), h: B() - UST - TIKYON - 56 } : { x: chapq ? YON : REL, y: UST, w: W() - YON - REL, h: B() - UST }), chet = (b = 14): number[] => { const s = soha(); return [s.y + b, W() - s.x - s.w + b, B() - s.y - s.h + b, s.x + b]; };
  const bir = (n: string, ms: number, f: (t: number) => void, t?: () => void): void => { tw[n]?.(); tw[n] = yur(ms, f, t); }, toxta = (): void => { for (const f of Object.values(tw)) f(); tw = {}; window.clearTimeout(vaqt); }, chiz = (): void => X?.chiz(), keyin = (ms: number, f: () => void): void => { window.clearTimeout(vaqt); vaqt = window.setTimeout(() => { if (tirik) f(); }, ms); };
  const KOR = (m: Kolam): number[] => { const [x, y] = J().mk, [a, b] = J().yarim; return m === 'shahar' ? QI.narx.kor(J()) : m === 'atrof' ? [x - 1500, y - 1300, x + 1500, y + 1300] : [x - Math.max(170, a + 40), y - Math.max(150, b + 40), x + Math.max(170, a + 40), y + Math.max(150, b + 40)]; };
  const kamera = (q: number[], z: Partial<Holat> = {}, ms = 760, bitdi?: () => void): void => { if (X) X.uch({ ...X.sig(q, chet()), ...z }, ms, bitdi); }, kolam = (): Kolam => (S().k < .06 ? 'shahar' : S().k > .7 ? 'uchastka' : 'atrof'), Rq = (): number => { const s = soha(); return Math.min(s.w, s.h) * .455 - 14; };
  const qkadr = (): number[] => { const s = soha(), r = Math.min(s.w, s.h) / 2 / Math.max(.9, Rq() / 175); return [d.kx - r, d.ky - r, d.kx + r, d.ky + r]; };
  function kolamga(m: Kolam): void { if (varaqda) varaq(false); if (!X) return; X.shahar = m === 'shahar'; if (m === 'shahar') void shahar(); if (faol === 'quyosh') { S().yR = Rq(); kamera(m === 'uchastka' ? qkadr() : KOR(m), m === 'uchastka' ? { yoy: 1, soya: 1, kuz: 1 } : { yoy: 0, soya: 0, kuz: 0 }, 900); } else kamera(KOR(m), {}, 900); }
  async function shahar(): Promise<void> { if (SHQ) return; const q = await joyLoad().catch(() => null); if (q && X && tirik) { SHQ = true; X.Y.shahar(shaharQur(q, J())); chiz(); } }

  /* ---------- pasport ---------- */
  const QR = new Map<Qator, { el: HTMLElement; bt: HTMLElement; o: HTMLElement; ichi: HTMLElement }>(); let ong: HTMLElement | null = null, izh = h('span', { class: 'tel-nt' }), uT: Tolqin | null = null, uK = '';
  /** tepadagi raqamlar doim uchastka markazidan, boshlanish nuqtasi surilsa ham */
  const uchT = (): Tolqin | null => { const q = J(), k = `${q.c}|${q.hol.yol}|${q.hol.bino}|${q.hol.ah}|${q.T?.yangi.length ?? 0}|${d.loy}`; if (k !== uK) { uK = k; uT = q.T ? tolqin(q.T, q.B.concat(q.lo, q.qosh), q.A, q.mk[0], q.mk[1], (DAQ + 1) * YUR) : null; } return uT; };
  function qiymat(q: Qator): [string, string] {
    if (qatlammi(q)) { if (!QI[q].bor(J())) return [J().hol[({ issiq: 'lst', relyef: 'dem', shamol: 'sham', shovqin: 'yol', aholi: 'ah', narx: 'narx' } as const)[q]] === 'kut' ? '…' : '–', '']; const s = QI[q].son(J()); return [s[0], s[1]]; }
    if (q === 'quyosh') return [fmt(quyoshli(J().Q, UF ??= A.ufq(), d.kun).s, 1), tr('soat')]; if (q === 'yurish') { const t = A.tolq(); return t ? [fmt(Math.round(yetgan(t, d.daq * YUR).odam / 10) * 10, 0), tr('kishi')] : [J().hol.yol === 'kut' ? '…' : '–', '']; }
    const z = A.M.sanoq().at(-1); return z ? [fmt(A.soat(z), 0), tr('kishi/soat')] : ['–', ''];
  }
  const qoyQ = (q: Qator, v: string, b?: string): void => { const o = QR.get(q)?.o; if (!o) return; o.replaceChildren(v, ...(b === undefined ? [...o.querySelectorAll('small')] : b ? [h('small', {}, b)] : [])); };
  function sonlar(): void {
    for (const [q] of ROW) { const v = qiymat(q); qoyQ(q, v[0], v[1]); } const t = uchT(), f = J().lst ? lstFarq(J(), J().lst!.yillar.at(-1)!) : null, daq = (k: string): string => { const q = yaqin(t, k); return t ? tf('${m} daq', { m: q ? daqM(q.d) : `${DAQ}+` }) : '…'; };
    kp.replaceChildren(...([[daq('bekat'), tr('bekatgacha')], [daq('maktab'), tr('maktabgacha')], f === null ? null : [`${f < 0 ? '−' : '+'}${fmt(Math.abs(f), 1)}°`, tr('atrofdan')], J().shv ? [`${fmt(shvEng(J()), 0)} ${tr('dB')}`, tr('shovqin')] : null] as ([string, string] | null)[]).filter((x): x is [string, string] => !!x).map(x => h('span', {}, h('b', {}, x[0]), h('span', {}, x[1]))));
  }
  function pasport(): void {
    kor_ = 'pasport'; QR.clear(); yon.classList.remove('shaklda'); ong = tik() ? h('div', { class: 'jyong' }) : null;
    const ch = h('div', { class: 'jypas' }, ...ROW.map(([q, t, ik]) => { const o = h('span', { class: 'o' }), ichi = h('div', { class: 'jyqi' }, h('div')), bt = h('button', { type: 'button', class: 'jyqb', 'data-q': q, 'aria-expanded': 'false', onclick: () => ochish(q) }, svgIcon(ik), h('b', {}, tr(t)), o), e = h('div', { class: 'jyqa' }, bt, ong ? null : ichi); QR.set(q, { el: e, bt, o, ichi }); return e; }));
    tn.replaceChildren(ong ? h('div', { class: 'jytk' }, ch, ong) : ch); sonlar(); belgi(true);
  }
  function belgi(tez = false): void {
    gr?.tox(); gr = null; grN = ''; kn = null; const T = tafsil(faol);
    for (const [q, z] of QR) { const a = q === faol, i = z.ichi.firstElementChild as HTMLElement; z.el.classList.toggle('och', a); z.bt.setAttribute('aria-expanded', String(a)); if (ong) continue; if (a) i.replaceChildren(T); else if (i.firstChild) window.setTimeout(() => { if (!z.el.classList.contains('och')) i.replaceChildren(); }, tez ? 0 : 340); }
    ong?.replaceChildren(h('h2', {}, ism(faol)), T);
  }
  /** qator bosildi: qatlam almashadi; masshtab faqat kerak boʻlsa oʻzgaradi */
  function ochish(q: Qator): void { if (varaqda) varaq(false); shaklYop(); oqiYop(); yzYop(); faol = q; el.dataset.q = q; if (qatlammi(q)) d.qat = q; if (kor_ !== 'pasport') pasport(); else belgi(); qoyQat(q); }
  const qatH = (q: PQ): Partial<Holat> => ({ ...NOL, [q]: 1, kes: q === 'relyef' || q === 'shovqin' ? 1 : 0, yil: d.yil, R: d.R });
  function qoyQat(q: Qator, ms = 760): void {
    if (!X) return; const m = kolam(), s = S(); s.marshA = 0; s.hq = null; ESK = null; s.kesx = J().mk[0]; X.shahar = q === 'narx'; pinlar();
    if (q === 'narx') { A.M.narxOl(); void shahar(); kamera(QI.narx.bor(J()) ? QI.narx.kor(J()) : KOR('atrof'), qatH('narx'), ms); return; }
    if (q === 'quyosh') { Object.assign(s, { kx: d.kx, ky: d.ky, kun: d.kun, yR: Rq() }); kamera(qkadr(), { ...NOL, soya: 1, tik: 1, kuz: 1, yoy: 1, reja: d.loy }, ms); if (!sokin() && ms) { const k = J().Q.chiq(d.kun)[0], s1 = d.soat; s.soat = k; bir('soat', 1900, t => { s.soat = k + (s1 - k) * t; kn?.qoy(d.kun, s.soat); chiz(); }); } else s.soat = d.soat; return; }
    let z: Partial<Holat>; if (q === 'yurish') { s.To = A.tolq(); z = { ...NOL, yur: 1 }; } else if (q === 'sanash') { A.joylar(); z = { ...NOL, tar: 1 }; } else { if (q === 'issiq') { if (J().lst) d.yil = J().lst!.yillar.at(-1)!; A.M.yillar(); } if (q === 'aholi') d.R = 1000; z = qatH(q); }
    if (q === 'shamol') { const [x, y] = J().mk; kamera([x - 440, y - 400, x + 440, y + 400], z, ms); if (!sokin()) bir('oqim', 2600, t => { s.oqim = 1 - Math.cbrt(1 - t); chiz(); }); } else if (m !== 'atrof') kamera(KOR('atrof'), z, ms); else X.uch(z, ms && 520);
    if (q === 'yurish' && ms) toLqin();
  }
  function toLqin(): void { const g = gr, a = d.daq || 15; if (sokin() || !g || grN !== 'yurish') { S().daq = d.daq = a; chiz(); return; } g.jim(0); S().daq = d.daq = 0; g.bor(a, 1700); }

  /* ---------- qator ichi ---------- */
  function tafsil(q: Qator): HTMLElement {
    izh = h('span', { class: 'tel-nt', id: 'joyIzoh' }); if (q === 'quyosh') return quyoshT(); if (q === 'yurish') return yurishT(); if (q === 'sanash') return sanashT(); const I = QI[q]; if (!I.bor(J())) { izh.textContent = yoqMatn(J(), q); return h('div', { class: 'jydt' }, izh); }
    const o = I.grafik(J()); izh.textContent = I.son(J())[2]; if (q === 'issiq') o.v = Math.max(0, J().lst!.yillar.indexOf(d.yil)); if (q === 'aholi') o.v = (d.R - 300) / 50; grN = q;
    gr = grafik({ ...o, id: 'joyGrafik', ozgar: i => { const s = S(), v = I.son(J(), i); qoyQ(q, v[0]); izh.textContent = v[2]; if (OQ && q !== 'issiq') oqiYop(); if (q === 'issiq') { const y = J().lst!.yillar[Math.round(i)]; if (y !== d.yil && J().lst!.T.has(y)) { d.yil = y; if (OQ) OQ.b.textContent = oqi(J(), q, OQ.g[0], OQ.g[1], y) ?? ''; const a = s.yil; bir('yil', 260, t => { s.yil = a + (y - a) * t; chiz(); }); } } else if (q === 'aholi') s.R = d.R = Math.round(radius(i)); else if (q === 'narx') s.hq = J().narx!.qator[Math.round(i)]; else if (q !== 'shamol') s.kesx = J().mk[0] + px(i); chiz(); } });
    return h('div', { class: 'jydt' }, h('div', { class: 'jyq y' }, izh, mezon(q)), gr.el);
  }
  const quyoshYoz = (): void => { izh.textContent = J().hol.bino === 'xato' ? tr('Binolar kelmadi, soyasi hisobga olinmagan') : `${sana(d.kun)}, ${soatM(d.soat)}`; }, ufqla = (): void => { UF = A.ufq(); kn?.ufq(UF); qoyQ('quyosh', qiymat('quyosh')[0]); };
  function quyoshT(): HTMLElement {
    UF = A.ufq(); quyoshYoz(); kn = kunlar({ J, kun: d.kun, soat: d.soat, ufq: UF, ozgar: (k, s, ox) => { tw.soat?.(); d.kun = k; d.soat = s; S().soat = s; S().kun = k; quyoshYoz(); chiz(); if (ox) ufqla(); } });
    const sg = J().lo.length ? h('div', { class: 'tel-seg', role: 'group', 'aria-label': tr('Nima qurilgan') }, ...([['0', 'Loyihasiz'], ['1', 'Loyiha bilan']] as const).map(([k, t]) => h('button', { type: 'button', 'data-k': k, 'aria-pressed': String(+k === d.loy), onclick: (e: Event) => { d.loy = +k as 0 | 1; for (const b of (e.currentTarget as HTMLElement).parentElement!.children) b.setAttribute('aria-pressed', String((b as HTMLElement).dataset.k === k)); tebran(6); const a = S().reja; bir('reja', 620, t => { S().reja = a + (d.loy - a) * t; chiz(); }); ufqla(); } }, tr(t)))) : null;
    return h('div', { class: 'jydt' }, izh, kn.el, sg);
  }
  let yurYangi: (() => void) | null = null;
  function yurishT(): HTMLElement {
    const XK = ['maktab', 'savdo', 'bekat'], xz = h('div', { class: 'jyxr' }), grj = h('div'), yo = h('div', { class: 'jyxr' });
    yurYangi = () => {
      const t = S().To = A.tolq(); qoyQ('yurish', ...qiymat('yurish')); if (!t) { const y = J().hol.yol; izh.textContent = tr(y === 'kut' ? 'Koʻchalar olinyapti' : y === 'xato' ? 'Internetni tekshirib, qayta oching' : 'Nuqtani koʻchaga yaqinroq suring'); grj.replaceChildren(); gr = null; xz.replaceChildren(); }
      else {
        const F = Array.from({ length: DAQ + 1 }, (_, m) => yetgan(t, m * YUR).odam), Q = XK.flatMap(k => { const q = yaqin(t, k); return q ? [{ k, d: q.d, a: q.a }] : []; }), be = Q.filter(q => q.d <= DAQ * YUR).map((q): [number, string] => [q.d / YUR, XZ[q.k][1]]), yoz = (): void => { izh.textContent = tf('${m} daqiqa yursa', { m: fmt(d.daq, 0) }); };
        if (gr && grN === 'yurish') gr.yangi({ f: i => F[i], belgi: be }); else { grN = 'yurish'; gr = grafik({ tur: 'maydon', n: DAQ + 1, v: d.daq, f: i => F[i], otgan: true, belgi: be, oq: [[0, '0'], [10, '10'], [DAQ, tf('${m} daqiqa', { m: DAQ })]], nom: tr('Yurish vaqti, daqiqa'), id: 'joyDaq', eng: 40, matn: i => tf('${m} daqiqa', { m: Math.round(i) }), ozgar: (i, ox) => { S().daq = d.daq = i; if (!ox) S().marshA = 0; qoyQ('yurish', qiymat('yurish')[0]); yoz(); chiz(); } }); grj.replaceChildren(gr.el); } yoz();
        xz.replaceChildren(...XK.map(k => { const q = Q.find(z => z.k === k), mos = !!q && q.d <= meyor(k), e = ESK?.[k]; return h('button', { type: 'button', class: 'tel-qt', 'data-x': k, disabled: !q, onclick: () => q && yolga(t, q) }, svgIcon(XZ[k][1]), h('span', { class: 'm' }, h('b', {}, tr(XZ[k][0])), h('small', {}, q ? tf('${a}, meʼyor ${b}', { a: kmm(q.d), b: kmm(meyor(k)) }) : tf('meʼyor ${n}', { n: kmm(meyor(k)) }))), h('span', { class: `o${mos ? '' : ' fail'}` }, e && q && e - q.d > 40 ? h('s', {}, daqM(e)) : null, tf('${m} daq', { m: q ? daqM(q.d) : `${DAQ}+` }))); }));
      }
      yo.replaceChildren(...(J().T?.yangi ?? []).map((p, i) => h('div', { class: 'tel-qt', 'data-yol': String(i) }, svgIcon(IK.yurish), h('span', { class: 'm' }, h('b', {}, tr('Yangi yoʻl')), h('small', {}, kmm(uzunlik(p)))), ib(IK.ochir, tr('Yangi yoʻlni oʻchirish'), () => yolOch(i))))); 
    }; yurYangi(); return h('div', { class: 'jydt' }, izh, grj, xz, yo);
  }
  function yolga(t: Tolqin, q: { a: Xizmat; d: number }): void {
    const M = marsh(J().T!.N, t, q.a), x = M.p.filter((_, i) => !(i & 1)), y = M.p.filter((_, i) => i & 1), s = S(); tebran(6); s.marshA = 0; gr?.bor(Math.min(DAQ, Math.ceil(q.d / YUR)), 900); kamera([Math.min(...x) - 160, Math.min(...y) - 160, Math.max(...x) + 160, Math.max(...y) + 160], {}, 800);
    keyin(sokin() ? 0 : 940, () => { if (faol !== 'yurish') return; s.marsh = M.p; s.marshU = M.u; bir('marsh', 900, e => { s.marshA = e; chiz(); }); });
  }
  function sanashT(): HTMLElement {
    const L = A.joylar(), n = A.M.sanoq().length; izh.textContent = !L.length ? tr(J().hol.yol === 'kut' ? 'Koʻchalar olinyapti' : 'Bu atrofda sanaydigan koʻcha yoʻq') : n ? tf('${n} joyda sanaldi. Qolgan koʻchalar model boʻyicha taxmin.', { n }) : tr('Koʻcha qalinligi model boʻyicha. Aniq sonni telefon bilan joyda sanang.');
    return h('div', { class: 'jydt' }, izh, h('div', { class: 'jyxr' }, ...L.map((q, i) => { const s = A.sanoqi(q.x, q.y); return h('button', { type: 'button', class: 'tel-qt', 'data-j': String(i), onclick: () => { tebran(6); kamera([q.x - 330, q.y - 280, q.x + 330, q.y + 280], {}, 800); } }, h('i', { class: 'jyra' }, String(i + 1)), h('span', { class: 'm' }, h('b', {}, q.nom), s ? h('small', {}, tf('${m} daqiqada ${n} kishi', { m: fmt(s.daq, s.daq >= 9.9 ? 0 : 1), n: A.jami(s) })) : null), h('span', { class: 'o' }, s ? fmt(A.soat(s), 0) : h('small', {}, tr('sanalmagan')))); })));
  }

  /* ---------- qalam: maydon va kesim ---------- */
  const shaklYop = (): void => { if (!sh) return; sh = null; vin.uz(); chiz(); }, orqa = (): void => { shaklYop(); yzYop(); pasport(); };
  function tugadi(): void {
    const P = st; st = null; if (!X || !P || P.length < 3) { chiz(); return; } let l = 0; for (let i = 1; i < P.length; i++) l += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); if (l < 34) { chiz(); return; }
    const a = P[0], b = P[P.length - 1], yo = Math.hypot(a[0] - b[0], a[1] - b[1]) < Math.max(26, l * .16) && l > 110, Q = P.map(p => X!.Y.yerda(p[0], p[1])), e = 2.4 / S().k, m = Q.length >> 1, p = (yo ? [...sodda(Q.slice(0, m + 1), e).slice(0, -1), ...sodda(Q.slice(m), e)] : sodda(Q, e)).flat(); tebran(10);
    const o: Shakl = sh = { t: yo ? 'maydon' : 'kesim', p, nuq: -1, och: 0 }; if (varaqda) varaq(false); yur(420, t => { o.och = t; chiz(); }); if (yo) maydonP(o); else kesimP(o); ulaV(o);
  }
  function ulaV(o: Shakl): void { vin.uz(); if (tik()) return; let g: [number, number] = [o.p[o.p.length - 2], o.p[o.p.length - 1]]; if (o.t === 'maydon') for (let i = 0; i < o.p.length; i += 2) if (chapq ? o.p[i] < g[0] : o.p[i] > g[0]) g = [o.p[i], o.p[i + 1]]; vin.bogla(() => { const s = soha(); return [chek(X!.Y.X(g[0]), s.x, s.x + s.w), chek(X!.Y.Y(g[1]), s.y, B())]; }, () => [chapq ? YON : W() - YON, 92]); }
  function panelga(nom: string, kichik: string, ...q: (HTMLElement | null)[]): void { kor_ = 'shakl'; gr?.tox(); gr = null; grN = ''; kn = null; QR.clear(); yon.classList.add('shaklda'); tn.scrollTop = 0; tn.replaceChildren(h('div', { class: 'jyor' }, ib(IK.chap, tr('Pasportga qaytish'), orqa, { id: 'joyQayt2' }), h('h2', {}, nom), h('small', {}, kichik)), h('div', { class: 'jykol' }, ...q.filter((x): x is HTMLElement => !!x))); }
  const qt = (a: string, b: string, c = ''): HTMLElement => h('div', { class: 'tel-qt' }, h('span', { class: 'm' }, h('b', {}, a), c ? h('small', {}, c) : null), h('span', { class: 'o' }, b));
  function maydonP(o: Shakl): void {
    const M = maydonSon(J(), o.p, d.yil); panelga(tr('Maydon'), tf('${n} ga', { n: fmt(M.ga, M.ga < 10 ? 2 : 1) }), h('div', {}, qt(tr('Binolar'), tf('${n} ta', { n: fmt(M.bino, 0) })), J().ah ? qt(tr('Aholi'), `≈ ${fmt(Math.round(M.odam / 5) * 5, 0)}`) : null, qt(tr('Qurilish ulushi'), M.ulush > 0 && M.ulush < .01 ? '< 1 %' : `${fmt(M.ulush * 100, 0)} %`, tr('binolar yer maydonida')), qt(tr('Koʻchalar'), kmm(M.kocha))),
      h('div', {}, M.issiq === null ? null : qt(tr('Yozgi harorat'), `${fmt(M.issiq, 1)} °C`, tf(M.farq! < 0 ? 'atrofdan ${n}° salqin' : 'atrofdan ${n}° issiq', { n: fmt(Math.abs(M.farq!), 1) })), M.dB === null ? null : qt(tr('Shovqin'), `${fmt(M.dB, 0)} ${tr('dB')}`, tf('eng yuqorisi ${n} dB, model', { n: fmt(M.dBeng!, 0) })), M.z0 === null ? null : qt(tr('Balandlik'), `${fmt(M.z0, 0)}–${fmt(M.z1!, 0)} ${tr('m')}`, tf('farqi ${n} m', { n: fmt(M.z1! - M.z0, 1) }))));
  }
  function kesimP(o: Shakl): void {
    const u = uzunlik(o.p), G = o.G = boylab(o.p), bor = (q: PQ): boolean => (q === 'issiq' ? !!J().lst?.T.get(d.yil) : q === 'relyef' ? !!J().demS : q === 'shovqin' ? !!J().shv : false), q = qatlammi(faol) && KESIM[faol] && bor(faol) ? faol : (['relyef', 'shovqin', 'issiq'] as PQ[]).find(bor); const yol = tugma(tr('Shu yerdan yoʻl oʻtsin'), () => yolQil(), { ik: IK.yurish, q: true, id: 'joyYol' }); yol.disabled = !J().T;
    if (!q) { panelga(tr('Kesim'), kmm(u), yol); return; } const [nom, br, n] = KESIM[q]!, F = Array.from({ length: 101 }, (_, i) => { const [x, y] = G(i / 100); return q === 'issiq' ? qiy(J().lst!.T.get(d.yil)!, x, y) : qiy(q === 'relyef' ? J().demS! : J().shv!, x, y); }), kt = h('b'), tx = h('span', { class: 'tel-nt' }), yz = (i: number): void => { kt.textContent = fmt(F[Math.round(i)], n); tx.textContent = tf('${n} masofada', { n: kmm(i / 100 * u) }); };
    const g = grafik({ tur: 'maydon', n: 101, v: 50, f: i => F[i], oq: [[0, '0'], [100, kmm(u)]], nom: tr('Kesim boʻylab'), id: 'joyKesim', ozgar: i => { yz(i); o.nuq = i / 100; chiz(); } }); yz(50); o.nuq = .5;
    panelga(tr('Kesim'), `${kmm(u)}, ${tr(nom).toLocaleLowerCase()}`, h('div', {}, h('div', { class: 'jyr' }, kt, h('small', {}, br === 'm' || br === 'dB' ? tr(br) : br)), tx, g.el), h('div', {}, qt(tr('Oraliq'), `${fmt(Math.min(...F), n)}–${fmt(Math.max(...F), n)} ${br === 'm' || br === 'dB' ? tr(br) : br}`), q === 'relyef' ? qt(tr('Oʻrtacha nishab'), `${fmt(Math.abs(F[100] - F[0]) / u * 100, 1)} %`) : null, yol)); gr = g;
  }
  /** kesim chizigʻi yoʻlga aylanadi: tarmoq qayta tuziladi, yurish vaqti oldin va keyin yonma-yon */
  function yolQil(): void {
    if (!sh || !J().T) return; const p = sh.p, t0 = A.tolq(), E: Record<string, number> = {}; for (const k of ['maktab', 'savdo', 'bekat']) E[k] = yaqin(t0, k)?.d ?? 0; const o0 = t0 ? yetgan(t0, DAQ * YUR).odam : 0; A.M.yangi([...J().T!.yangi, p]); A.yangila('yol'); uK = ''; tebran(12); shaklYop(); faol = 'yurish'; el.dataset.q = faol; d.daq = DAQ; ESK = E; pasport(); S().To = A.tolq(); kamera(KOR('atrof'), { ...NOL, yur: 1 }, 700); toLqin(); const t1 = A.tolq(), o1 = t1 ? yetgan(t1, DAQ * YUR).odam : 0, r = (v: number): string => fmt(Math.round(v / 10) * 10, 0);
    toast(o1 - o0 > 20 ? tf('${m} daqiqada yetadiganlar: ${a} oʻrniga ${b} kishi', { m: DAQ, a: r(o0), b: r(o1) }) : tr('Bu yoʻl yurish vaqtini oʻzgartirmadi'));
  }
  function yolOch(i: number): void { A.M.yangi(J().T!.yangi.filter((_, k) => k !== i)); A.yangila('yol'); uK = ''; ESK = null; S().To = A.tolq(); S().marshA = 0; sonlar(); if (faol === 'yurish' && kor_ === 'pasport') yurYangi?.(); chiz(); }

  /** ustki chizma: sanash joylari, tugagan shakl, qalam izi */
  const ustki: Usti = (c, X_, Y_, C, yoz) => {
    if (faol === 'sanash') A.joylar().forEach((q, i) => { const x = X_(q.x), y = Y_(q.y), z = A.sanoqi(q.x, q.y), a = S().tar; c.beginPath(); c.arc(x, y, 14, 0, 7); c.fillStyle = css(z ? C.joy : C.chiziq, a); c.fill(); yoz(String(i + 1), x, y + .5, { h: 0, r: C.qogoz, p: 14, q: 700, a }); if (z) yoz(tf('${n} kishi/soat', { n: fmt(A.soat(z), 0) }), x, y + 26, { p: 14, q: 700, r: C.joy, a, h: 4 }); });
    if (sh) {
      const p = sh.p; c.beginPath(); for (let i = 0; i < p.length; i += 2) { if (i) c.lineTo(X_(p[i]), Y_(p[i + 1])); else c.moveTo(X_(p[i]), Y_(p[i + 1])); } c.lineJoin = c.lineCap = 'round'; if (sh.t === 'maydon') { c.closePath(); c.fillStyle = css(C.joy, .16 * sh.och); c.fill(); } c.strokeStyle = css(C.qogoz, .9); c.lineWidth = 6; c.stroke(); c.strokeStyle = css(sh.t === 'maydon' ? C.joy : C.chiziq); c.lineWidth = 2.4; c.stroke(); c.lineCap = 'butt';
      if (sh.t === 'kesim') { for (const [i, j] of [[0, 2], [p.length - 2, p.length - 4]]) { const ax = X_(p[i]), ay = Y_(p[i + 1]), bx = X_(p[j]), by = Y_(p[j + 1]), l = Math.hypot(ax - bx, ay - by) || 1, nx = -(ay - by) / l, ny = (ax - bx) / l; c.beginPath(); c.moveTo(ax + nx * 8, ay + ny * 8); c.lineTo(ax - nx * 8, ay - ny * 8); c.stroke(); } if (sh.G && sh.nuq >= 0) { const g = sh.G(sh.nuq); c.beginPath(); c.arc(X_(g[0]), Y_(g[1]), 7.5, 0, 7); c.fillStyle = css(C.joy); c.fill(); c.lineWidth = 2.6; c.strokeStyle = css(C.qogoz); c.stroke(); } }
    }
    if (st && st.length > 1) { c.beginPath(); st.forEach((q, i) => (i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]))); c.strokeStyle = css(C.chiziq); c.lineWidth = 2.6; c.lineCap = c.lineJoin = 'round'; c.stroke(); c.lineCap = 'butt'; }
  };

  /* ---------- kalka: ustiga qoʻyiladigan ikkinchi qatlam ---------- */
  let kal: { x: number; y: number; w: number; h: number; q: PQ; T: QH; el: HTMLElement; nom: HTMLElement } | null = null;
  function kalkaQat(q: PQ): void { if (!kal) return; if (q === 'issiq') A.M.yillar(); kal.q = q; kal.T = qh({ [q as Qat]: 1 }); kal.nom.textContent = tr(QI[q].nom); kal.el.querySelectorAll<HTMLElement>('[data-k]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.k === q))); if (S().kal) S().kal!.T = kal.T; chiz(); }
  function kalka(): void {
    if (!X) return; if (kal) { const a = { ...kal }; kal = null; a.el.remove(); relsYoz(); yur(260, t => { S().kal = { x: a.x + a.w * .5 * t, y: a.y + a.h * .5 * t, w: a.w * (1 - t), h: a.h * (1 - t), T: a.T }; chiz(); }, () => { S().kal = null; chiz(); }); return; }
    if (varaqda) varaq(false); if (kolam() === 'shahar') { X.shahar = false; kamera(KOR('atrof'), {}, 620, () => { if (!kal && !varaqda && kolam() !== 'shahar') kalka(); }); return; }
    const s = soha(), w = Math.min(330, s.w * .5), b = Math.min(290, s.h * .5), nom = h('b'), bosh = h('div', { class: 'jykh' }, nom, ...KALKA.map(q => h('button', { type: 'button', 'data-k': q, 'aria-label': tf('Kalkada: ${n}', { n: tr(QI[q].nom) }), 'aria-pressed': 'false', onclick: (e: MouseEvent) => { if (!e.detail) kalkaQat(q); } }, svgIcon(QI[q].ik)))), bu = h('button', { type: 'button', class: 'jykb', 'aria-label': tr('Kalka oʻlchami') }), e = h('div', { class: 'jykl kir', id: 'joyKalka' }, bosh, bu); let o = [0, 0];
    kal = { x: s.x + s.w * .5 - w * .2, y: s.y + s.h * .5 - b * .42, w, h: b, q: 'issiq', T: qh(), el: e, nom }; el.insertBefore(e, yon); const K = kal;
    imo(bosh, { bos: () => { o = [K.x, K.y]; }, sur: (dx, dy) => { o[0] += dx; o[1] += dy; joylaK(o[0], o[1], K.w, K.h); }, teg: q => { const t = document.elementFromPoint(q.clientX, q.clientY)?.closest<HTMLElement>('[data-k]'); if (t) { tebran(5); kalkaQat(t.dataset.k as PQ); } } }); imo(bu, { bos: () => { o = [K.w, K.h]; }, sur: (dx, dy) => { o[0] += dx; o[1] += dy; joylaK(K.x, K.y, o[0], o[1]); } });
    kalkaQat(faol === 'issiq' ? 'aholi' : 'issiq'); joylaE(); relsYoz(); yur(420, t => { if (kal !== K) return; S().kal = { x: K.x + K.w / 2 * (1 - t), y: K.y + K.h / 2 * (1 - t), w: K.w * t, h: K.h * t, T: K.T }; chiz(); }, () => { if (kal !== K) return; e.classList.remove('kir'); joylaK(K.x, K.y, K.w, K.h); });
  }
  const joylaE = (): void => { if (kal) Object.assign(kal.el.style, { left: `${kal.x}px`, top: `${kal.y}px`, width: `${kal.w}px`, height: `${kal.h}px` }); };
  function joylaK(x: number, y: number, w: number, b: number): void { if (!kal) return; const s = soha(); w = chek(w, 236, Math.max(236, s.w - 24)); b = chek(b, 110, Math.max(110, s.h - 70)); Object.assign(kal, { x: chek(x, s.x + 6, s.x + s.w - w - 6), y: chek(y, s.y + 50, s.y + s.h - b - 6), w, h: b }); S().kal = { x: kal.x, y: kal.y, w, h: b, T: kal.T }; joylaE(); chiz(); }

  /* ---------- oʻqish, izohlar ---------- */
  const oqiYop = (): void => { OQ?.och(); OQ = null; }, yzYop = (): void => { YZ?.(); YZ = null; };
  function oqiQoy(g: [number, number]): void { const t = oqi(J(), faol, g[0], g[1], d.yil); oqiYop(); if (!t || !X) return; tebran(5); const b = h('b', {}, t); OQ = { g, b, och: X.nishon({ x: g[0], y: g[1], el: h('div', { class: 'tel-ns jyoq' }, h('i'), b) }) }; }
  function pinlar(): void { if (!X) return; for (const f of N) f(); N = A.I.ochiq().filter(q => Math.hypot(q.x, q.y) < 2600).map(q => X!.nishon({ x: q.x, y: q.y, el: izohNishon(q, () => izohOch(q)) })); }
  const joyga = (x: number, y: number): void => { const c = chet(0); X!.uch({ cx: x, cy: y, k: Math.max(S().k, .62), dx: (c[3] - c[1]) / 2, dy: (c[0] - c[2]) / 2 }, 460); };
  function izohOch(q: HIzoh): void { if (varaqda) varaq(false); shaklYop(); yzYop(); panelga(tr('Izoh'), '', h('div', {}, ...izohOqim(A.I, q, yop => { const z = yop ? null : A.I.hammasi().find(w => w.c.cid === q.c.cid); if (z) izohOch(z); else orqa(); }))); joyga(q.x, q.y); }
  function izohYoz(g: [number, number]): void { oqiYop(); yzYop(); shaklYop(); YZ = X!.nishon({ x: g[0], y: g[1], el: h('div', { class: 'tel-ns' }, h('i'), h('span', { class: 'jyyz' }, '+')) }); panelga(tr('Yangi izoh'), '', h('div', {}, ...izohForma(A.I, g, tr('Shu joyga izoh'), () => { orqa(); toast(tr('Izoh qoldirildi')); }, IZOH_SOZ))); }
  function izohRoy(): void { const I = A.I.hammasi(); O.och([h('div', { class: 'tel-sr' }, h('h2', {}, tr('Izohlar'))), ...(A.I.sabab() ? [A.I.tosiq()] : I.length ? I.map(q => h('button', { type: 'button', class: `tel-qt${q.c.resolved ? ' hal' : ''}`, onclick: () => { O.yop(); izohOch(q); } }, h('span', { class: 'm' }, h('b', {}, q.c.body)), q.c.resolved ? svgIcon(IK.ok) : null)) : [h('p', { class: 'tel-nt' }, tr('Hali izoh yoʻq. Xaritani bosib turing.'))])]); }
  function menyu(): void {
    const q = (t: string, ik: string, id: string, fn: () => void): HTMLElement => h('button', { type: 'button', class: 'tel-qt', id, onclick: () => { O.yop(); fn(); } }, svgIcon(ik), h('span', { class: 'm' }, h('b', {}, t))), n = A.I.ochiq().length;
    O.och([q(tr('Boshqa joy'), IK.joy, 'joyBoshqaJoy', () => O.och(joyTanlov(A, () => O.yop()))), q(tr('Xaritani rasm qilib ulashish'), IK.ulash, 'joyRasm', () => void rejaUlash(el, J().nom, 'canvas.joyx', 'joyshunos')), A.loyihaId ? q(n ? tf('Izohlar: ${n}', { n }) : tr('Izohlar'), IK.savol, 'joyIzohlar', () => izohRoy()) : null, q(tr(isDark() ? 'Kunduzgi koʻrinish' : 'Tungi koʻrinish'), isDark() ? IK.quyosh : IK.oy, 'joyMavzu', () => toggleTheme()), q(tr('Toʻliq koʻrinish'), IK.ekran, 'joyToliq', () => A.toliq())]);
  }

  /* ---------- A3 varaq ---------- */
  const VQB = Object.fromEntries(VQAT.map(q => [q, true])) as Record<VQ, boolean>; let V: Varaq | null = null, vtox: (() => void) | null = null;
  function varaq(v: boolean): void { if (varaqda === v) return; varaqda = v; yzYop(); oqiYop(); el.classList.toggle('varaqda', v); if (v) { if (kal) kalka(); shaklYop(); varaqP(); varaqCh(true); } else { vtox?.(); V = null; qog.hidden = true; qog.replaceChildren(); pasport(); } relsYoz(); }
  function varaqCh(kir = false): void {
    vtox?.(); const s = soha(), w = Math.max(200, Math.min(s.w - 36, (s.h - 36) * 1.41414)), k = w / 420, dp = Math.min(2.5, (devicePixelRatio || 1) * 1.25), cv = h('canvas', { id: 'joyVaraq', role: 'img', 'aria-label': tr('Joy pasporti') }) as HTMLCanvasElement; Object.assign(qog.style, { left: `${s.x + (s.w - w) / 2}px`, top: `${s.y + (s.h - w / 1.41414) / 2}px`, width: `${w}px`, height: `${w / 1.41414}px` }); qog.hidden = false; qog.replaceChildren(cv);
    V = varaqYasa(A, VQAT.filter(q => VQB[q]), uchT(), k * dp); const Q = V; if (!kir || sokin()) { Q.chiz(cv, 1); return; } const r = qog.getBoundingClientRect(), y = yon.getBoundingClientRect(), t0: [number, number] = [(y.left + 40 - r.left) / k, (y.top + 60 - r.top) / k]; vtox = yur(900, t => Q.chiz(cv, t, t0), undefined);
  }
  function varaqP(): void {
    kor_ = 'varaq'; gr?.tox(); gr = null; grN = ''; kn = null; QR.clear(); yon.classList.add('shaklda'); tn.scrollTop = 0; const bor = (q: VQ): boolean => q === 'quyosh' || QI[q].bor(J());
    tn.replaceChildren(h('div', { class: 'jyor' }, ib(IK.chap, tr('Pasportga qaytish'), () => varaq(false), { id: 'joyQayt2' }), h('h2', {}, tr('Varaq')), h('small', {}, 'A3')), h('div', { class: 'jykol jyvl' }, ...VQAT.map(q => { if (!bor(q)) VQB[q] = false; const b = h('button', { type: 'button', class: 'tel-qt', 'data-v': q, disabled: !bor(q), 'aria-pressed': String(VQB[q]), onclick: () => { VQB[q] = !VQB[q]; b.setAttribute('aria-pressed', String(VQB[q])); tebran(5); varaqCh(); } }, svgIcon(ROW.find(r => r[0] === q)![2]), h('span', { class: 'm' }, h('b', {}, ism(q))), h('i', { class: 'jyok' }, svgIcon(IK.ok))); return b; })), tugma(tr('Varaqni ulashish'), () => void ulash(), { ik: IK.ulash, q: true, id: 'joyVaraqUl' }));
  }
  /** bosma sifat: A3 ≈ 200 dpi */
  async function ulash(): Promise<void> { if (!V) return; const t = h('div'), cv = h('canvas', { class: 'joyv' }) as HTMLCanvasElement; t.append(cv); varaqYasa(A, VQAT.filter(q => VQB[q]), uchT(), 8).chiz(cv, 1); await rejaUlash(t, `${tr('Joy pasporti')}-${J().nom}`, 'canvas.joyv', 'joyshunos'); }

  /* ---------- chap ustun ---------- */
  const RL: [string, string, string][] = [['shahar', 'Shahar', IK.metro], ['atrof', 'Atrof', IK.yurish], ['uchastka', 'Uchastka', IK.joy], ['kalka', 'Kalka', '<rect x="3.5" y="3.5" width="17" height="17" rx="2"/><path d="M10 10h10.5M10 10v10.5M14 14l3 3M17 14l-3 3"/>'], ['varaq', 'Varaq', IK.hisobot]], rl = h('nav', { class: 'jyrl', 'aria-label': 'Joyshunos' }, ...RL.map(([k, t, ik], i) => h('button', { type: 'button', 'data-m': k, class: i === 3 ? 'aj' : '', 'aria-pressed': 'false', onclick: () => { tebran(5); if (k === 'kalka') kalka(); else if (k === 'varaq') varaq(!varaqda); else kolamga(k as Kolam); } }, svgIcon(ik), h('span', {}, tr(t))))); let rlE = '';
  el.append(rl, kut);
  function relsYoz(): void { const o = varaqda || !X ? '' : kolam(), k = `${o}|${!!kal}|${varaqda}`; if (k === rlE) return; rlE = k; rl.querySelectorAll<HTMLElement>('button').forEach(b => { const m = b.dataset.m; b.setAttribute('aria-pressed', String(m === o || (m === 'kalka' && !!kal) || (m === 'varaq' && varaqda))); }); }

  /* ---------- xaritada barmoq ---------- */
  function sudBosh(p: Nq): boolean {
    if (varaqda) return false; const Y = X!.Y, s = S();
    if (faol === 'quyosh' && s.yoy > .5) { if (s.qp && Math.hypot(p.x - s.qp[0], p.y - s.qp[1]) < 36) { sq = ['quyosh', s.qp[0] - p.x, s.qp[1] - p.y]; tw.soat?.(); tebran(6); return true; } const x = Y.X(d.kx), y = Y.Y(d.ky); if (Math.hypot(p.x - x, p.y - y) < 30) { sq = ['kuz', x - p.x, y - p.y]; tebran(6); return true; } }
    if (faol === 'yurish') { const x = Y.X(d.bx), y = Y.Y(d.by); if (Math.hypot(p.x - x, p.y - y) < 32) { sq = ['bosh', x - p.x, y - p.y]; s.marshA = 0; tebran(6); return true; } } return false;
  }
  const boshJ = (x: number, y: number): void => { d.bx = chek(x, -1900, 1900); d.by = chek(y, -1900, 1900); ESK = null; S().marshA = 0; if (kor_ === 'pasport' && faol === 'yurish') yurYangi?.(); else S().To = A.tolq(); chiz(); }, kuzQoy = (x: number, y: number, ox: boolean): boolean => { if (!A.nuqtaga(x, y)) return false; S().kx = d.kx; S().ky = d.ky; if (ox) ufqla(); chiz(); return true; };
  function sudSur(p: Nq): void {
    if (!sq) return; const x = p.x + sq[1], y = p.y + sq[2], Y = X!.Y; if (sq[0] === 'chiz') { izQosh(p); return; } if (sq[0] === 'quyosh') { const dx = x - Y.X(d.kx), dy = y - Y.Y(d.ky), R = S().yR, z = osmonga(J().Q, (Math.atan2(dy, dx) * 180 / Math.PI + 450) % 360, 90 * (1 - Math.min(R * .998, Math.hypot(dx, dy)) / R)); if (z.kun !== d.kun && z.tort) tebran(8); d.kun = S().kun = z.kun; d.soat = S().soat = z.soat; kn?.qoy(z.kun, z.soat); if (kor_ === 'pasport') quyoshYoz(); chiz(); return; }
    const g = Y.yerda(x, y); if (sq[0] === 'kuz') kuzQoy(g[0], g[1], false); else boshJ(g[0], g[1]);
  }
  function sudQoy(): void { const q = sq?.[0]; sq = null; if (q === 'chiz') tugadi(); else if (q === 'quyosh' || q === 'kuz') { ufqla(); if (q === 'kuz') qmarkaz(); } }
  /** doira chetdan chiqib ketsa, xarita kuzatuvchini oʻrtaga oladi */
  function qmarkaz(): void { const x = X!.Y.X(d.kx), y = X!.Y.Y(d.ky), s = soha(), R = S().yR + 8; if (x - R < s.x || x + R > s.x + s.w || y - R < s.y || y + R > s.y + s.h) kamera(qkadr(), {}, 420); }
  const izQosh = (p: Nq): void => { if (!st) return; const o = st[st.length - 1]; if (Math.hypot(p.x - o[0], p.y - o[1]) < 2) return; st.push([p.x, p.y]); chiz(); };
  function teg(g: [number, number]): void {
    if (varaqda || !X || !ochildi) return; if (kor_ === 'shakl' && !YZ) { orqa(); return; }
    if (faol === 'quyosh') { if (S().yoy <= .5) return; if (!kuzQoy(g[0], g[1], true)) tebran(16); else qmarkaz(); } else if (faol === 'yurish') { boshJ(g[0], g[1]); toLqin(); } else if (faol === 'narx') { let e = 640, m = 0; for (const q of J().narx?.katak ?? []) { const u = Math.hypot(q.x - g[0], q.y - g[1]); if (q.n > 0 && u < e) { e = u; m = q.m; } } if (m) gr?.bor(J().narx!.qator.indexOf(m), 360); } else if (faol !== 'sanash') oqiQoy(g);
  }

  /* ---------- yuklanish va yangilanish ---------- */
  const nomla = (): void => { nm.textContent = J().nom; nk.textContent = J().manzil; }; let kerak = 0;
  function kutish(): void {
    const H = J().hol, tay = H.yol === 'bor' || H.bino === 'bor', xato = H.yol === 'xato' && H.bino === 'xato'; if (tay && !kut.hidden) { kut.hidden = true; el.classList.remove('kutda'); if (X && !ochildi) { ochildi = true; faol = 'yurish'; el.dataset.q = faol; pasport(); const s = S(); s.To = A.tolq(); s.daq = d.daq; A.M.narxOl(); kamera(KOR('atrof'), { ...NOL, yur: 1 }, 0); toLqin(); relsYoz(); } }
    else if (!tay && !ochildi) { kut.hidden = false; el.classList.add('kutda'); if (xato) kut.replaceChildren(h('div', { class: 'tel-bosh' }, h('p', {}, tr('Xarita maʼlumoti kelmadi. Internetni tekshiring.')), h('button', { type: 'button', class: 'tel-tg q', id: 'joyQayta', onclick: () => { kut.replaceChildren(kutYoz(tr('Yuklanmoqda…'))); A.M.kochir(J().c, J().nom); } }, tr('Qayta urinish')))); }
  }
  const NQ: Partial<Record<Nima, Qator[]>> = { dem: ['relyef'], lst: ['issiq'], ah: ['aholi', 'yurish'], sham: ['shamol'], narx: ['narx'], yol: ['shovqin', 'yurish', 'sanash'], bino: ['quyosh', 'yurish'], oqim: ['sanash'] };
  function yangilandi(n: Nima): void {
    nomla(); if (n !== 'joy' || !J().B.length) X?.Y.tozala(); if (n === 'joy' && J().hol.yol === 'kut' && J().hol.bino === 'kut' && ochildi) { ochildi = false; if (varaqda) varaq(false); if (kal) kalka(); shaklYop(); oqiYop(); yzYop(); toxta(); SHQ = false; X?.Y.shahar(null); if (X) S().To = null; uK = ''; } if (n === 'bino' || n === 'joy') UF = null; pinlar(); kutish(); if (!X || !ochildi) return; Object.assign(S(), { kx: d.kx, ky: d.ky });
    if (n === 'lst' && gr && grN === 'issiq' && kor_ === 'pasport') { const L = J().lst!, o = QI.issiq.grafik(J()); gr.yangi({ n: o.n, f: o.f, oq: o.oq, matn: o.matn }); if (Math.abs(gr.v() - L.yillar.indexOf(d.yil)) > .1) gr.jim(L.yillar.indexOf(d.yil)); }
    else if (NQ[n]?.includes(faol) && kor_ === 'pasport' && !kerak) kerak = requestAnimationFrame(() => { kerak = 0; if (!tirik || kor_ !== 'pasport') return; if (faol === 'yurish') yurYangi?.(); else belgi(true); if (qatlammi(faol) && n !== 'yol') qoyQat(faol, 420); });
    if (kor_ === 'pasport') sonlar(); chiz();
  }
  X = xarita(sah, {
    D: J, chet: () => chet(0), boshla: x => { X = x; Object.assign(x.H, x.sig(KOR('atrof'), chet())); x.H.ustida = ustki; sah.append(KN); pinlar(); const q = (n: number): void => { if (parda() && n < 60) window.setTimeout(() => q(n + 1), 80); else kutish(); }; q(0); },
    teg, uzun: g => { if (!varaqda && !qalamda && A.loyihaId) izohYoz(g); }, ikki: () => kamera(faol === 'quyosh' ? qkadr() : KOR(kolam()), {}, 420), harakat: oqiYop,
    sur0: p => { if (varaqda) return false; if (sudBosh(p)) return true; if (!qalamda) return false; st = [[p.x, p.y]]; sq = ['chiz', 0, 0]; return true; }, sur: (_x, _y, p) => sudSur(p), sur1: sudQoy,
    qalam: { bos: p => { if (varaqda) return; X!.tox(); if (!sudBosh(p)) { st = [[p.x, p.y]]; sq = ['chiz', 0, 0]; } }, sur: sudSur, qoy: sudQoy },
    chizildi: () => { relsYoz(); vin.chiz(); if (kal && S().k < .055) kalka(); KN.hidden = faol !== 'yurish' || S().yur < .5 || S().k < .06; if (!KN.hidden) KN.style.transform = `translate(${X!.Y.X(d.bx).toFixed(1)}px,${X!.Y.Y(d.by).toFixed(1)}px)`; sah.classList.toggle('uzoq', S().k < .08); },
  });
  let burch = tik(); el.classList.toggle('tik', burch); const ro = new ResizeObserver(() => { const b = tik(); el.classList.toggle('tik', b); if (!ochildi || !X) return; window.setTimeout(() => { if (!tirik || !X) return; if (kal) joylaK(kal.x, kal.y, kal.w, kal.h); if (varaqda) { varaqP(); varaqCh(); return; } if (b !== burch) { burch = b; if (kor_ === 'pasport') pasport(); if (sh) ulaV(sh); } S().yR = Rq(); const m = kolam(); kamera(faol === 'quyosh' && m === 'uchastka' ? qkadr() : faol === 'shamol' ? [J().mk[0] - 440, J().mk[1] - 400, J().mk[0] + 440, J().mk[1] + 400] : KOR(m), {}, 0); }, 40); }); ro.observe(el);
  nomla(); const mav = onTheme(() => { gr?.yangi(); if (varaqda) varaqCh(); });
  return { dispose: () => { tirik = false; mav(); ro.disconnect(); toxta(); X?.dispose(); A.dispose(); el.remove(); } };
}

/* ---------- uch kun, har biri bitta yoʻl: toʻq qismi — shu nuqtaga quyosh tushgan soatlar ---------- */
interface Kunlar { el: HTMLElement; ufq(u: Float32Array): void; qoy(kun: number, soat: number): void }
function kunlar(o: { J(): Joy; kun: number; soat: number; ufq: Float32Array; ozgar(kun: number, soat: number, oxirgi: boolean): void }): Kunlar {
  let kun = o.kun, soat = o.soat, U = o.ufq, ks = -1; const Q = o.J().Q, x0 = 62, x1 = 38, T0 = 4.8, T1 = 20.2, X = (t: number, w: number): number => x0 + (t - T0) / (T1 - T0) * (w - x0 - x1), F = '13px Archivo,Arial,sans-serif', el = h('div', { class: 'jyk3', role: 'slider', tabindex: '0', id: 'joyKunlar', 'aria-label': tr('Quyosh soati') });
  const aria = (): void => { el.setAttribute('aria-valuenow', String(Math.round(soat * 4) / 4)); el.setAttribute('aria-valuetext', `${sana(kun)}, ${soatM(soat)}`); };
  const T = taxta(el, (c, w, b, R) => {
    const r = R('--bz'), s = R('--ink'), so = R('--muted'), xo = R('--faint'), kk = kun > 200 ? kun - 365 : kun; c.textBaseline = 'middle';
    UCHKUN.forEach((k, j) => { const y = 17 + j * 30, D = quyoshli(Q, U, k), P = D.P, a = k === kun; c.font = `${a ? 700 : 500} ${F}`; c.fillStyle = a ? s : so; c.textAlign = 'left'; c.fillText(sana(k, true), 0, y); c.textAlign = 'right'; c.fillText(fmt(D.s, 1), w, y); c.beginPath(); c.moveTo(X(P[0][3], w), y); c.lineTo(X(P[P.length - 1][3], w), y); c.strokeStyle = xo; c.lineWidth = 1.5; c.stroke(); c.beginPath(); let on = false; P.forEach((p, i) => { if (p[2] && !on) { c.moveTo(X(p[3], w), y); on = true; } if (on && (!p[2] || i === P.length - 1)) { c.lineTo(X(p[3], w), y); on = false; } }); c.lineWidth = 9; c.strokeStyle = r; c.globalAlpha = a ? 1 : .42; c.stroke(); c.globalAlpha = 1; });
    c.font = '500 11.5px Archivo,Arial,sans-serif'; c.fillStyle = so; c.textAlign = 'center'; for (const t of [6, 9, 12, 15, 18]) c.fillText(String(t), X(t, w), b - 6);
    const x = X(soat, w), y = 17 + 30 * (kk < 81 ? (kk + 9) / 90 : 1 + (kk - 81) / 92); c.beginPath(); c.moveTo(x, 4); c.lineTo(x, b - 15); c.strokeStyle = s; c.lineWidth = 1.2; c.stroke(); c.beginPath(); c.arc(x, y, 7.5, 0, 7); c.fillStyle = r; c.fill(); c.lineWidth = 2.6; c.strokeStyle = R('--surface'); c.stroke();
  });
  const nuq = (px_: number, py: number, ox: boolean): void => { const w = T.ol()[0], k = UCHKUN[chek(Math.round((py - 17) / 30), 0, 2)], z = Q.chiq(k); soat = chek(px_ > x0 - 12 ? T0 + (px_ - x0) / (w - x0 - x1) * (T1 - T0) : soat, z[0] + .02, z[1] - .02); if (Math.floor(soat) !== ks || k !== kun) tebran(3); ks = Math.floor(soat); kun = k; T.q(); aria(); o.ozgar(kun, soat, ox); };
  ushla(el, { sur: (x, y) => nuq(x, y, false), qoy: (x, y, s) => { if (s) o.ozgar(kun, soat, true); else nuq(x, y, true); } }); el.addEventListener('keydown', e => { const i = ({ ArrowRight: .25, ArrowLeft: -.25 } as Record<string, number>)[e.key]; if (!i) return; e.preventDefault(); const z = Q.chiq(kun); soat = chek(soat + i, z[0] + .02, z[1] - .02); T.q(); aria(); o.ozgar(kun, soat, true); }); aria();
  return { el, ufq: u => { U = u; T.q(); }, qoy: (k, s) => { kun = k; soat = s; T.q(); aria(); } };
}
