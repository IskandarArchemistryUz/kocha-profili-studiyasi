/**
 * Master reja telefonda (23.12.2026, egasi: «Ilova kodini boshlasa boʻladi»). Asos — tasdiqlangan prototip.
 * Telefon — koʻrish, tekshirish, javob berish: chizma butun ekranda, pastda toʻrt boʻlim, mazmun varaqda.
 * Loyiha hujjati bu yerdan HECH QACHON oʻzgarmaydi: qavat taklifi va eski versiya faqat sahnada va hisobda koʻrsatiladi.
 * Raqam va meʼyorlar — muharrirning oʻz hisobidan (Computed, allRules). Matnlar textContent bilan chiqadi.
 */
import './telefon.css';
import { h, svgIcon, fmt, toast } from '../dom';
import { tr, tf } from '../../i18n';
import { sokin, kutYoz } from '../kolba';
import { isDark, toggleTheme } from '../theme';
import { frame, type XY } from '../../core/geo';
import { bLevels } from '../../core/levels';
import { useDef } from '../../core/uses';
import { unitList, unitAt, type Unit } from '../../core/units';
import type { Building, Project } from '../../core/doc';
import type { Result } from '../../norms/rules';
import type { Computed } from '../../workers/compute';
import type { Scene3D } from '../../scene/scene';
import { getVia, canWrite, type Via } from '../../storage/via';
import { versiyaOl } from '../../storage/cloud';
import { teamKey, listComments, addComment, patchComment, listAssign, listVersions, labelVersion, guestList, guestAdd, guestApprove, type Comment, type GuestComment, type Person, type TeamRole, type Version, type Approval } from '../../storage/collab';
import { current as currentUser, check as checkAuth, onAuth } from '../../account/session';
import { loginDialog } from '../../account/login';
import { farq, eskiHolat, type Ozgarish } from './farq';
import { IK, ib, varaq, chizgich, surib, imo, yur } from './qism';
import { yordamchi, type Yordamchi, type YordamchiHost } from './yordamchi';

export interface TelefonHost {
  stage: HTMLElement; scene: Scene3D;
  doc(): Project; last(): Computed | null; rules(): Result[]; step(): number;
  hisob(d: Project): Promise<Computed>;
  sahna(d: Project): void;
  ulashish(): Promise<void>; mijozga(): void; qatlamlar(): void; toliq(): void; chiqish(): void; hisobOyna(): void;
  inbox: HTMLElement; saqlash(): string; yordamchi: YordamchiHost;
}
export interface Telefon { yangila(): void; kuzat(): void; mavzu(cid: number): void; dispose(): void }
type Bolim = 'reja' | 'savol' | 'meyor' | 'raqam';
type Izoh = (Comment | GuestComment) & { assignee?: string | null; team?: boolean };
interface Jamoa { sk: string | null; token: string | null; role: TeamRole | 'guest'; me: string; items: Izoh[]; odam: Person[]; ver: Version[]; tas: Approval[]; v: number }

const UST = 52, PAST = 64, MAQUL = 'Maʼqullandi';
const qisqa = (w: string): string => (w.includes('@') ? w.split('@')[0] : w);
const harf = (w: string): string => { const n = qisqa(w).replace(/[^\p{L}\p{N}]+/gu, ' ').trim().split(' '); return ((n[0]?.[0] ?? '') + (n[1]?.[0] ?? n[0]?.[1] ?? '')).toUpperCase(); };
const odamB = (w: string, k = ''): HTMLElement => h('span', { class: `tel-od${k}`, 'aria-hidden': 'true' }, harf(w));
/** kun.oy — brauzerda til lugʻati boʻlmasa ham bir xil oʻqiladi */
const kunOy = (iso: string): string => { const d = new Date(iso), i = (n: number): string => String(n).padStart(2, '0'); return `${i(d.getDate())}.${i(d.getMonth() + 1)}`; };
const vaqt = (iso: string): string => { const s = (Date.now() - new Date(iso).getTime()) / 1e3; return s < 60 ? tr('hozir') : s < 3600 ? tf('${n} daq oldin', { n: Math.floor(s / 60) }) : s < 86400 ? tf('${n} soat oldin', { n: Math.floor(s / 3600) }) : kunOy(iso); };
const ishora = (d: number, k = 0): string => (Math.abs(d) < 0.5 / 10 ** k ? '' : `${d > 0 ? '+' : '−'}${fmt(Math.abs(d), k)}`);
const markaz = (r: XY[]): XY => { let A = 0, x = 0, y = 0; r.forEach((p, i) => { const q = r[(i + 1) % r.length], c = p[0] * q[1] - q[0] * p[1]; A += c; x += (p[0] + q[0]) * c; y += (p[1] + q[1]) * c; }); return Math.abs(A) < 1e-6 ? r[0] : [x / 3 / A, y / 3 / A]; };

export function telefon(H: TelefonHost): Telefon {
  let Y: Yordamchi | null = null;
  const S = H.scene, el = h('div', { class: 'tel' }), nishonQ = h('div', { class: 'tel-nishonlar' }), c = S.renderer.domElement;
  let bolim: Bolim = 'reja', ichki = '', hajm = false, tirik = true, J: Jamoa | null = null, jsabab: '' | 'kirish' | 'local' | 'view' | 'oflayn' | 'kut' = 'kut', korik = false, uyHalf = 0, tepaN = 0, variant = false, natija: Computed | null = null;
  const son = (b: Bolim): HTMLElement => el.querySelector(`.tel-past [data-b=${b}] .tel-son`)!;

  /* ---------- yuqori qator ---------- */
  const nom = h('b', {}, H.doc().name), kichik = h('small', {}, '');
  const ust = h('header', { class: 'tel-ust' }, ib(IK.chap, tr('Loyihalar'), () => H.chiqish()), h('button', { type: 'button', class: 'tel-nom', id: 'telVer', onclick: () => versiyalar() }, nom, kichik), H.inbox, ib(IK.nuqta, tr('Yana'), () => menyu(), { id: 'telMenyu' }));
  const hajB = ib(IK.hajm, tr('Hajm'), () => { hajm = !hajm; burish(); }, { id: 'telHajm', 'aria-pressed': 'false' }); hajB.classList.add('suz');
  const past = h('nav', { class: 'tel-past', 'aria-label': tr('Boʻlimlar') }, ...([['reja', 'Reja'], ['savol', 'Savollar'], ['meyor', 'Meʼyorlar'], ['raqam', 'Raqamlar']] as [Bolim, string][]).map(([k, t]) => h('button', { type: 'button', 'data-b': k, 'aria-current': k === 'reja' ? 'page' : 'false', onclick: () => tanla(k) }, h('span', { class: 'ik' }, svgIcon(IK[k]), h('span', { class: 'tel-son', hidden: true })), h('span', {}, tr(t)))));
  const yorB = ib(IK.yordam, tr('Yordamchi'), () => yordam(), { id: 'telYordam', hidden: 'true' }); yorB.classList.add('suz');
  el.append(nishonQ, ust, h('div', { class: 'tel-suzlar' }, hajB, yorB), past); H.stage.append(el);

  /* ---------- kamera: ochiq qism markazi doim chizma ustida ---------- */
  const ostki = (b: number): number => PAST + Math.min(b, el.clientHeight * 0.5);
  const inset = (b: number): void => { S.viewInset = { left: 0, right: 0, top: UST + (nishonQ.childElementCount ? 32 : 0), bottom: ostki(b) }; };
  const v = varaq(el, PAST, (b, qolda) => {
    el.classList.toggle('baland', b > el.clientHeight * 0.62); Y?.balandlik(b); if (!qolda) return;
    const e = S.viewInset.bottom ?? 0, y = ostki(b); if (Math.abs(e - y) < 0.5) return; inset(b); S.surEkranda((y - e) / 2);
  });
  const halqa = (): XY[] => { const d = H.doc(), f = frame(d.origin); return (d.site?.rings[0] ?? []).map(p => f.toLocal(p)); };
  const nuqtalar = (r: XY[], z = 0): [number, number, number][] => r.flatMap(p => { const g = S.H(p[0], p[1]); return (z ? [[p[0], p[1], g], [p[0], p[1], g + z]] : [[p[0], p[1], g]]) as [number, number, number][]; });
  const baland = (n: number): number => { const B = el.clientHeight - PAST; return n <= 1 ? B * n : n; };
  function kad(r: XY[], n: number, ms = 520, z = 0): void { if (!r.length) return; inset(baland(n)); S.sigdir(nuqtalar(r, hajm ? z || 24 : 0), sokin() ? 0 : ms); }
  function uy(n: number, ms = 520): void { const r = halqa(); if (r.length) { inset(baland(n)); uyHalf = S.sigdir(nuqtalar(r, hajm ? 24 : 0), sokin() ? 0 : ms); } }
  function koz(b: boolean): void { if (b !== hajm || S.mode !== (b ? 'axo' : 'plan')) { hajm = b; S.setView(b ? 'axo' : 'plan'); } hajB.setAttribute('aria-pressed', String(hajm)); }
  let joriy: { r: XY[]; n: number; z?: number } | null = null;
  function burish(): void { koz(hajm); if (joriy) kad(joriy.r, joriy.n, 420, joriy.z); else uy(v.bal() > 120 ? 0.56 : 92, 420); }
  const quti = (r: XY[]): [number, number, number, number] => [Math.min(...r.map(p => p[0])), Math.min(...r.map(p => p[1])), Math.max(...r.map(p => p[0])), Math.max(...r.map(p => p[1]))];
  const atrof = (p: XY, m: number): XY[] => [[p[0] - m, p[1] - m], [p[0] + m, p[1] - m], [p[0] + m, p[1] + m], [p[0] - m, p[1] + m]];
  /** barmoq qoʻyib yuborilganda: chizma qochib ketgan boʻlsa — qaytadi */
  function qaytar(): void {
    const r = halqa(), m = S.ochiqMarkaz(); if (!r.length || !m) return; const [x0, y0, x1, y1] = quti(r), px = Math.min(x1, Math.max(x0, m.p[0])), py = Math.min(y1, Math.max(y0, m.p[1])), half = uyHalf ? Math.min(m.half, uyHalf * 1.9) : m.half;
    if (Math.hypot(px - m.p[0], py - m.p[1]) < 0.5 && half >= m.half - 0.01) return; S.surYer(px - m.p[0], py - m.p[1], half, sokin() ? 0 : 300);
  }
  const barmoq = new Set<number>(); let bos: { x: number; y: number; t: number; uz: number } | null = null, teg = 0;
  const pd = (e: PointerEvent): void => { barmoq.add(e.pointerId); clearTimeout(bos?.uz); clearTimeout(teg); if (barmoq.size > 1) { bos = null; return; } const x = e.clientX, y = e.clientY; bos = { x, y, t: e.timeStamp, uz: window.setTimeout(() => { if (!bos) return; bos = null; const p = S.pick(x, y); if (p && !korik) { navigator.vibrate?.(12); if (ichki === 'yordam') H.yordamchi.tanla(S.pickBuilding(x, y) ?? null); else yangi(p); } }, 480) }; };
  const pm = (e: PointerEvent): void => { if (bos && Math.hypot(e.clientX - bos.x, e.clientY - bos.y) > 8) { clearTimeout(bos.uz); bos = null; } };
  const pu = (e: PointerEvent): void => { if (!barmoq.delete(e.pointerId)) return; if (bos) { clearTimeout(bos.uz); const q = bos; bos = null; if (e.type === 'pointerup' && !korik) { const id = S.pickBuilding(q.x, q.y); if (ichki === 'yordam') H.yordamchi.tanla(id ?? null); else if (id) bino(id); else if (ichki === 'bino') yop(); } } if (!barmoq.size) teg = window.setTimeout(qaytar, 60); };
  c.addEventListener('pointerdown', pd); window.addEventListener('pointermove', pm); window.addEventListener('pointerup', pu); window.addEventListener('pointercancel', pu);
  S.barmoq = true;

  /* ---------- umumiy ---------- */
  const sarl = (matn: string, orqa: (() => void) | null, ...ong: Node[]): HTMLElement => h('div', { class: 'tel-sr' }, orqa && ib(IK.chap, tr('Orqaga'), orqa), h('h2', {}, matn), ...ong);
  const yopB = (fn: () => void = () => yop()): HTMLElement => ib(IK.yop, tr('Yopish'), fn, { 'data-yop': '' });
  const tg = (matn: string, fn: () => void, x: Record<string, string> = {}, asos = false): HTMLButtonElement => h('button', { type: 'button', class: `tel-tg${asos ? ' q' : ''}`, onclick: fn, ...x }, matn);
  const qator = (chap: Node | null, b: string, s: string, ong: Node | null, fn: () => void, x: Record<string, string> = {}): HTMLElement => h('button', { type: 'button', class: 'tel-qt', onclick: fn, ...x }, chap, h('span', { class: 'm' }, h('b', {}, b), s ? h('small', {}, s) : null), ong);
  /** Sahnani loyihaning oʻz holatiga qaytarish */
  function toza(): void { Y?.yop(); tepaN++; S.select(null); S.setIssues(H.doc(), null); S.setHoverBuildings(H.doc(), null); S.setFocusAreas(null); if (variant) { variant = false; H.sahna(H.doc()); } vaqtincha = null; joriy = null; belgila(0); nishonlar(); }
  let vaqtincha: XY | null = null;
  const bolimQoy = (b: Bolim): void => { bolim = b; past.querySelectorAll('button').forEach(q => q.setAttribute('aria-current', q.dataset.b === b ? 'page' : 'false')); };
  function tanla(b: Bolim): void { if (korik) korikYop(); toza(); ichki = ''; bolimQoy(b); ({ reja, savol: savollar, meyor: meyorlar, raqam: raqamlar })[b](); }
  function yop(): void { tanla('reja'); }
  let U: { doc: Project; u: Unit[] } | null = null;
  const dahalar = (): Unit[] => { const d = H.doc(); if (U?.doc !== d) { let u: Unit[] = []; try { u = unitList(d); } catch { /* rejada hali daha yoʻq */ } U = { doc: d, u }; } return U!.u; };
  const joyNomi = (a: { x?: number; y?: number; unit?: string } | null): string => a?.unit || (a && Number.isFinite(a.x) && Number.isFinite(a.y) ? unitAt(dahalar(), [a.x!, a.y!])?.code : '') || tr('Reja');
  const uch = (d: Project, b: Building): XY[] => b.footprint.map(frame(d.origin).toLocal);
  const binoNomi = (b: Building): string => { const u = unitAt(dahalar(), markaz(uch(H.doc(), b))); return u ? `${u.code}, ${tr(useDef(b.use).name)}` : tr(useDef(b.use).name); };

  /* ---------- Reja ---------- */
  const hozirgiV = (): Version | null => J?.ver[0] ?? null;
  const tasdiqli = (x: number): string | null => { const a = J?.tas.find(q => q.version === x); if (a) return a.name; return J?.ver.find(q => q.version === x)?.label?.includes(MAQUL) ? tr(MAQUL) : null; };
  /** solishtiriladigan versiya: oxirgi maʼqullangani, boʻlmasa oldingisi */
  const asosV = (): number | null => { const q = (J?.ver ?? []).slice(1); return (q.find(x => tasdiqli(x.version)) ?? q[0])?.version ?? null; };
  function reja(): void {
    const d = H.doc(), n = hozirgiV(), x = J?.v ?? 0, t = x ? tasdiqli(x) : null; uy(92);
    if (!d.site) { v.qoy([h('div', { class: 'tel-chor' }, h('div', { class: 'm' }, h('b', {}, tr('Uchastka hali chizilmagan')), h('small', {}, tr('Uni kompyuterda yoki toʻliq koʻrinishda chizasiz'))), tg(tr('Toʻliq koʻrinish'), H.toliq, {}, true))], [92]); return; }
    const kim = n?.by ? qisqa(n.by) : '', ga = H.last()?.d.siteHa, apt = H.last()?.d.apartments, hudud = [ga ? `${fmt(ga, 2)} ${tr('ga')}` : '', d.buildings.length ? tf('${n} ta bino', { n: d.buildings.length }) : ''].filter(Boolean).join(', ') || d.name;
    v.qoy([h('div', { class: 'tel-chor' }, t ? h('span', { class: 'tel-mhr' }, svgIcon(IK.ok)) : n?.by ? odamB(n.by, ' y') : null,
      h('div', { class: 'm' }, h('b', {}, x ? (t ? tf('${n}-versiya maʼqullangan', { n: x }) : tf('${n}-versiya', { n: x })) : hudud), h('small', {}, x ? [kim, n ? vaqt(n.created) : ''].filter(Boolean).join(', ') : apt ? `${fmt(apt)} ${tr('xonadon')}` : '')),
      J && !t ? tg(tr('Koʻrish'), () => void korikBoshla(), { id: 'telKorik' }, true) : J ? tg(tr('Versiyalar'), versiyalar) : null)], [92]);
  }
  function versiyalar(): void {
    if (korik) korikYop(); if (!J?.ver.length) { if (bolim !== 'reja' || ichki) yop(); return; } toza(); bolimQoy('reja'); ichki = 'ver'; uy(0.62);
    const ko = J.v;
    v.qoy([sarl(tr('Versiyalar'), null, yopB()), ...J.ver.map(q => { const t = tasdiqli(q.version); return qator(q.by ? odamB(q.by, ' y') : null, q.label && !q.label.includes(MAQUL) ? q.label : tf('${n}-versiya', { n: q.version }), [q.by ? qisqa(q.by) : '', vaqt(q.created), t ? tr(MAQUL) : ''].filter(Boolean).join(', '), q.version === ko ? svgIcon(IK.ok) : svgIcon(IK.farq), () => { if (q.version !== ko) void korikBoshla(q.version); }, { 'data-v': String(q.version) }); })], [0.62, 0.94]);
  }
  function menyu(): void {
    if (korik) korikYop(); toza(); bolimQoy('reja'); ichki = 'menyu'; const m = currentUser(), z = H.saqlash();
    v.qoy([sarl(H.doc().name, null, yopB()), z ? h('p', { class: 'tel-nt' }, z) : null,
      qator(svgIcon(IK.odamlar), tr('Ulashish'), '', null, () => void H.ulashish().then(() => jamoaYukla()), { id: 'telUlash' }),
      H.doc().buildings.some(b => b.floors > 0) ? qator(svgIcon(IK.korsat), tr('Mijozga koʻrsatish'), '', null, H.mijozga, { 'data-t': 'mijozga' }) : null,
      H.doc().buildings.length ? qator(svgIcon(IK.qatlam), tr('Qatlamlarga ajratish'), '', null, H.qatlamlar, { 'data-t': 'qatlamlar' }) : null,
      qator(svgIcon(isDark() ? IK.quyosh : IK.oy), tr(isDark() ? 'Yorugʻ rejim' : 'Tungi rejim'), '', null, () => { toggleTheme(); menyu(); }),
      qator(svgIcon(IK.odam), m ? tr('Hisob') : tr('Hisobga kirish'), m?.email ?? '', null, () => { if (m) H.hisobOyna(); else void loginDialog(); }),
      qator(svgIcon(IK.ekran), tr('Toʻliq koʻrinish'), tr('Kompyuterdagi ekran, hamma asboblar bilan'), null, H.toliq, { id: 'telToliq' })], [0.56, 0.94]);
  }

  /* ---------- versiyani birma-bir koʻrib chiqish ---------- */
  async function korikBoshla(eskiV = asosV()): Promise<void> {
    if (!J) return; toza(); ichki = 'korik'; const n = ++tepaN;
    if (eskiV == null || J.token) { korikOxiri([]); return; }
    v.qoy([h('div', { class: 'tel-chor' }, kutYoz(tr('Yuklanmoqda…')))], [92]);
    try { const e = await versiyaOl(H.doc().id, eskiV); if (n !== tepaN || !tirik) return; const O = farq(e, H.doc()); if (O.length) korikQadam(O, e, eskiV, 0); else korikOxiri([]); }
    catch (x) { if (n === tepaN && tirik) { toast((x as Error).message); yop(); } }
  }
  const korikKir = (): void => { korik = true; el.classList.add('korikda'); };
  function korikYop(): void { korik = false; el.classList.remove('korikda'); toza(); nishonlar(); }
  const nomO = (o: Ozgarish): [string, string, string] => { const k = o.ids.length; return o.tur === 'qavat' ? [tf('${n} ta bino: ${a} → ${b} qavat', { n: k, a: o.eski!, b: o.yangi! }), `${o.eski} ${tr('qavat')}`, `${o.yangi} ${tr('qavat')}`] : [o.tur === 'joy' ? tf('${n} ta bino shakli yoki joyi oʻzgardi', { n: k }) : o.tur === 'yangi' ? tf('${n} ta bino qoʻshildi', { n: k }) : o.tur === 'yoq' ? tf('${n} ta bino olib tashlandi', { n: k }) : tr('Koʻchalar oʻzgardi'), tr('Oldin'), tr('Hozir')]; };
  function korikQadam(O: Ozgarish[], e: Project, ev: number, i: number): void {
    korikKir(); nishonlar(); const o = O[i], d = H.doc(), eskiD = eskiHolat(d, e, o), [t, a, b] = nomO(o); koz(o.tur === 'qavat' || o.tur === 'yangi' || o.tur === 'yoq'); let tm = 0, n = ++tepaN;
    const qoy = (yangi: boolean): void => { variant = !yangi; const p = yangi ? d : eskiD; H.sahna(p); S.setHoverBuildings(p, yangi ? (o.tur === 'yoq' ? null : o.ids) : o.eskilar.map(q => q.id)); seg.querySelectorAll('button').forEach((q, k) => q.setAttribute('aria-pressed', String(!!k === yangi))); };
    const seg = h('div', { class: 'tel-seg', role: 'group', 'aria-label': tf('${n}-versiya', { n: ev }) }, h('button', { type: 'button', onclick: () => { clearTimeout(tm); qoy(false); } }, a), h('button', { type: 'button', onclick: () => { clearTimeout(tm); qoy(true); } }, b));
    const r = o.halqalar.flat(), bor = (k: number): void => { clearTimeout(tm); if (k >= O.length) korikOxiri(O); else if (k >= 0) korikQadam(O, e, ev, k); };
    const karta = h('div', { class: 'tel-krt' }, h('div', { class: 'tel-kbo' }, bolak(O.length, i), yopB(() => { clearTimeout(tm); yop(); })), h('h2', {}, t), seg, h('div', { class: 'tel-amal' }, tg(tr('Savol berish'), () => { clearTimeout(tm); korikYop(); yangi(r.length ? markaz(o.halqalar[0]) : markaz(halqa()), t); }), tg(tr('Maʼqul'), () => bor(i + 1), { id: 'telMaqul' }, true)));
    let x = 0; imo(karta, { sur: dx => { x += dx; karta.style.transform = `translateX(${x * 0.9}px)`; }, qoy: vx => { const q = x; x = 0; if (q < -70 || vx < -0.5) bor(i + 1); else if ((q > 70 || vx > 0.5) && i > 0) bor(i - 1); else if (q) yur(240, k => { karta.style.transform = `translateX(${q * 0.9 * (1 - k)}px)`; }); } });
    v.qoy([karta], [236]); joriy = { r: r.length ? kengroq(r) : halqa(), n: 236 }; kad(joriy.r, 236, 700); qoy(false); tm = window.setTimeout(() => { if (tirik && korik && n === tepaN) qoy(true); }, 1500);
  }
  const kengroq = (r: XY[]): XY[] => { const [x0, y0, x1, y1] = quti(r), m = Math.max(0, 70 - Math.max(x1 - x0, y1 - y0)) / 2 + 8; return [[x0 - m, y0 - m], [x1 + m, y0 - m], [x1 + m, y1 + m], [x0 - m, y1 + m]]; };
  const bolak = (n: number, i: number): HTMLElement => h('div', { class: 'tel-bol', role: 'img', 'aria-label': `${Math.min(i + 1, n)} / ${n}` }, ...Array.from({ length: Math.min(n, 12) }, (_, k) => h('i', { class: k < i ? 'bor' : k === i ? 'shu' : '' })));
  function korikOxiri(O: Ozgarish[]): void {
    if (variant) { variant = false; H.sahna(H.doc()); } S.setHoverBuildings(H.doc(), null); korikKir(); nishonlar(); koz(false); joriy = null; const f = H.rules().filter(r => r.status === 'fail').length, g = J?.token && J.role === 'guest';
    const ism = g ? h('input', { class: 'tel-kirit', id: 'telIsm', maxlength: 80, placeholder: tr('Ismingiz'), 'aria-label': tr('Ismingiz') }) : null;
    v.qoy([h('div', { class: 'tel-krt' }, h('div', { class: 'tel-kbo' }, bolak(O.length, O.length), yopB()), h('h2', {}, O.length ? tr('Hammasi koʻrildi') : tf('${n}-versiya', { n: J?.v ?? 1 })), h('p', { class: 'tel-nt' }, f ? tf('${n} ta meʼyor hali bajarilmagan', { n: f }) : tr('Meʼyorlar bajarilgan')), ism, surib(tr('Maʼqullash uchun suring'), 'telTasdiq', () => void maqulla(ism?.value.trim() ?? '')))], [ism ? 292 : 236]); uy(236, 700);
  }
  async function maqulla(ism: string): Promise<void> {
    if (!J) return; const x = J.v;
    try {
      if (J.token) { if (!ism) { toast(tr('Avval ismingizni yozing')); korikOxiri([]); return; } await guestApprove(J.token, { name: ism, version: x }); }
      else if (J.role === 'comment') await addComment(J.sk!, { body: tf('${n}-versiyani maʼqulladim', { n: x }), anchor: null });
      else { const l = J.ver.find(q => q.version === x)?.label; await labelVersion(J.sk!, x, l && !l.includes(MAQUL) ? `${l}, ${MAQUL}` : MAQUL); }
      navigator.vibrate?.(24); const m = h('div', { class: 'tel-muhr', role: 'status' }, h('b', {}, tr(MAQUL)), h('small', {}, `${tf('${n}-versiya', { n: x })}, ${new Date().toLocaleDateString('ru-RU')}`)); el.append(m); window.setTimeout(() => { yur(400, q => { m.style.opacity = String(1 - q); }, () => m.remove()); }, 2400);
      await jamoaYukla(); if (tirik) yop();
    } catch (e) { toast((e as Error).message); korikOxiri([]); }
  }

  /* ---------- Savollar ---------- */
  const bosh = (): Izoh[] => (J?.items ?? []).filter(q => q.parent == null);
  const menga = (q: Izoh): boolean => !q.resolved && !!J && q.assignee === J.me && q.author !== J.me;
  function nishonlar(): void {
    if (korik) { nishonQ.replaceChildren(); return; }
    nishonQ.replaceChildren(...bosh().filter(q => !q.resolved && Number.isFinite(q.anchor?.x) && Number.isFinite(q.anchor?.y)).map(q => h('button', { type: 'button', class: `tel-ns${menga(q) ? ' men' : ''}`, 'data-yon': '', 'data-cid': q.cid, 'data-x': q.anchor!.x, 'data-y': q.anchor!.y, 'aria-label': `${joyNomi(q.anchor)}: ${q.body.slice(0, 60)}`, onclick: () => savol(q.cid) }, h('i'), odamB(q.author))),
      ...(vaqtincha ? [h('span', { class: 'tel-ns yangi', 'data-x': vaqtincha[0], 'data-y': vaqtincha[1] }, h('i'), h('span', { class: 'tel-od' }, svgIcon(IK.qosh)))] : [])); kuzat();
  }
  function belgila(cid: number): void { nishonQ.querySelectorAll<HTMLElement>('.tel-ns').forEach(e => { e.classList.toggle('tan', +(e.dataset.cid ?? 0) === cid && !!cid); e.classList.toggle('xir', !!cid && +(e.dataset.cid ?? 0) !== cid); }); }
  function kuzat(): void { const r = el.getBoundingClientRect(); nishonQ.querySelectorAll<HTMLElement>('.tel-ns').forEach(e => { const x = +e.dataset.x!, y = +e.dataset.y!, p = S.toScreen(x, y, S.H(x, y)); e.style.transform = `translate(${p.x - r.left}px,${p.y - r.top}px)`; }); }
  function sonla(): void { const n = bosh().filter(menga).length, s = son('savol'); s.hidden = !n; s.textContent = String(n); }
  /** Jamoa boʻlimiga kirish toʻsiqlari — kompyuterdagi «Jamoa» paneli bilan bir xil tartib */
  function tosiq(): HTMLElement[] {
    if (jsabab === 'kut') return [sarl(tr('Savollar'), null), kutYoz(tr('Yuklanmoqda…'))];
    const m: Record<string, [string, string, () => void]> = { kirish: [tr('Savollarni koʻrish uchun hisobga kiring'), tr('Hisobga kirish'), () => void loginDialog()], local: [tr('Jamoani taklif qilsangiz, savol va javoblar shu yerda boʻladi'), tr('Ulashish'), () => void H.ulashish().then(() => jamoaYukla())], view: [tr('Havola orqali ochilgan loyihada izohlar koʻrinmaydi. Izoh yozish uchun egasi sizni pochta orqali taklif qilishi kerak.'), '', () => undefined], oflayn: [tr('Internet yoʻq'), tr('Qayta urinish'), () => void jamoaYukla()] };
    const [t, b, f] = m[jsabab] ?? m.oflayn; return [sarl(tr('Savollar'), null), h('div', { class: 'tel-bosh' }, h('p', {}, t), b ? tg(b, f, { id: 'telTosiq' }, true) : null)];
  }
  const savolQator = (q: Izoh): HTMLElement => { const n = (J?.items ?? []).filter(z => z.parent === q.cid).length; return qator(odamB(q.author, ' y'), q.body, [joyNomi(q.anchor), n ? tf('${n} ta javob', { n }) : '', vaqt(q.created)].filter(Boolean).join(', '), menga(q) ? h('i', { class: 'tel-nq' }) : null, () => savol(q.cid), { 'data-cid': String(q.cid) }); };
  function savollar(): void {
    uy(0.56); if (!J) { v.qoy(tosiq(), [0.56, 0.94]); return; } const Q = bosh().slice().reverse(), g = (t: string, l: Izoh[]): (HTMLElement | null)[] => (l.length ? [h('div', { class: 'tel-guruh' }, t), ...l.map(savolQator)] : []);
    v.qoy([sarl(tr('Savollar'), null, tg(tr('Yangi'), () => { v.bor(0); yangi(S.ochiqMarkaz()?.p ?? markaz(halqa())); }, { id: 'telYangi' })), ...(Q.length ? [...g(tr('Sizdan javob kutmoqda'), Q.filter(menga)), ...g(tr('Jamoada'), Q.filter(q => !q.resolved && !menga(q))), ...g(tr('Yopilgan'), Q.filter(q => q.resolved))] : [h('p', { class: 'tel-nt' }, tr('Rejada joyni bosib turing, savol shu joyga bogʻlanadi'))])], [0.56, 0.94]);
  }
  function savol(cid: number): void {
    const q = J?.items.find(z => z.cid === cid); if (!q || !J) return; if (korik) korikYop(); toza(); ichki = `savol:${cid}`; bolimQoy('savol'); belgila(cid);
    if (Number.isFinite(q.anchor?.x) && Number.isFinite(q.anchor?.y)) { joriy = { r: atrof([q.anchor!.x!, q.anchor!.y!], 45), n: 0.56 }; kad(joriy.r, 0.56, 620); } else uy(0.56);
    const k = h('textarea', { class: 'tel-kirit', id: 'telJavob', rows: 1, maxlength: 2000, placeholder: tr('Javob yozing'), 'aria-label': tr('Javob') }), javob = J.items.filter(z => z.parent === cid);
    const yubor = async (): Promise<void> => { const t = k.value.trim(); if (!t || !J) { k.focus(); return; } yb.disabled = true; try { if (J.token) { const nm = ismOl(); if (!nm) { yb.disabled = false; return; } await guestAdd(J.token, { name: nm, body: t, parent: cid }); } else await addComment(J.sk!, { body: t, parent: cid }); await jamoaYukla(true); if (tirik && ichki === `savol:${cid}`) savol(cid); } catch (e) { yb.disabled = false; toast((e as Error).message); } };
    const yb = ib(IK.yubor, tr('Yuborish'), () => void yubor(), { id: 'telJavobYubor' }); yb.classList.add('q');
    const hal = J.token ? null : ib(q.resolved ? IK.qayta : IK.ok, tr(q.resolved ? 'Qayta ochish' : 'Hal qilindi'), () => void patchComment(J!.sk!, cid, { resolved: !q.resolved }).then(() => jamoaYukla(true)).then(() => tirik && tanla('savol')).catch(e => toast((e as Error).message)), { id: 'telHal' });
    const xat = (z: Izoh, i: number): HTMLElement => h('div', { class: `tel-xt${i ? '' : ' bir'}` }, odamB(z.author, i ? '' : ' y'), h('div', {}, h('small', {}, `${qisqa(z.author)}${!i && z.assignee ? ` → ${qisqa(z.assignee)}` : ''}, ${vaqt(z.created)}`), h('p', {}, z.body)));
    v.qoy([sarl(joyNomi(q.anchor), () => tanla('savol'), ...(hal ? [hal] : [])), h('div', { class: 'tel-oqim' }, ...[q, ...javob].map(xat)), h('div', { class: 'tel-yoz' }, k, yb)], [0.56, 0.94]);
  }
  /** Mehmon (havola) ismini bir marta yozadi — kompyuterdagi panel bilan bitta kalit */
  function ismOl(): string { let s = ''; try { s = localStorage.getItem('tm-guest-name') ?? ''; } catch { /* */ } const i = el.querySelector<HTMLInputElement>('#telIsm'); if (i?.value.trim()) { s = i.value.trim(); try { localStorage.setItem('tm-guest-name', s); } catch { /* */ } } if (!s) toast(tr('Avval ismingizni yozing')); return s; }
  function yangi(p: XY, matn = ''): void {
    if (!J) { tanla('savol'); return; } toza(); ichki = 'yangi'; bolimQoy('savol'); vaqtincha = p; nishonlar(); joriy = { r: atrof(p, 45), n: 0.6 }; kad(joriy.r, 0.6, 520); const u = unitAt(dahalar(), p); let kim: string | null = null;
    const k = h('textarea', { class: 'tel-kirit', id: 'telSavolMatn', rows: 3, maxlength: 2000, placeholder: tr('Shu joy haqida savol'), 'aria-label': tr('Savollar') }); k.value = matn;
    const od = J.odam.filter(o => o.email !== J!.me), qo = h('div', { class: 'tel-qator', 'data-yon': '', role: 'group', 'aria-label': tr('Kimga') }, ...od.map(o => h('button', { type: 'button', 'data-kim': o.email, 'aria-pressed': 'false', onclick: (e: Event) => { kim = kim === o.email ? null : o.email; qo.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget && !!kim))); } }, odamB(o.email, ' y'), h('span', {}, qisqa(o.email)))));
    const ism = J.token ? h('input', { class: 'tel-kirit', id: 'telIsm', maxlength: 80, placeholder: tr('Ismingiz'), 'aria-label': tr('Ismingiz') }) : null; if (ism) try { ism.value = localStorage.getItem('tm-guest-name') ?? ''; } catch { /* */ }
    const b = tg(tr('Yuborish'), () => void (async () => {
      const t = k.value.trim(); if (!t || !J) { k.focus(); return; } b.disabled = true; const anchor = { x: Math.round(p[0] * 10) / 10, y: Math.round(p[1] * 10) / 10, step: H.step(), ...(u ? { unit: u.code } : {}) };
      try { let cid: number; if (J.token) { const nm = ismOl(); if (!nm) { b.disabled = false; return; } cid = (await guestAdd(J.token, { name: nm, body: t, anchor })).comment.cid; } else cid = (await addComment(J.sk!, { body: t, anchor, assignee: kim })).comment.cid; await jamoaYukla(true); if (tirik) savol(cid); }
      catch (e) { b.disabled = false; toast((e as Error).message); }
    })(), { id: 'telYubor' }, true); b.classList.add('keng');
    v.qoy([sarl(u?.code ?? tr('Yangi savol'), null, yopB(() => tanla(matn ? 'reja' : 'savol'))), k, ism, od.length ? qo : null, b], [0.6, 0.94]);
  }

  /* ---------- bino ---------- */
  function bino(id: string): void {
    const d = H.doc(), b = d.buildings.find(x => x.id === id); if (!b) return; toza(); ichki = 'bino'; bolimQoy('reja'); S.select(id); const n = tepaN, r = uch(d, b), LV = bLevels(d.settings, b), m = markaz(r); koz(true); joriy = { r: kengroq(r), n: 0.56, z: LV.h }; kad(joriy.r, 0.56, 620, LV.h);
    let f = b.floors, t = 0; const jd = h('div', { class: 'tel-jd' }), nomi = binoNomi(b);
    const taklif = tg(tr('Taklif yuborish'), () => yangi(m, `${nomi}: ${b.floors} → ${f} ${tr('qavat')}`), { id: 'telTaklif' }, true); taklif.disabled = true;
    const yoz = (y: Computed | null): void => { const a = H.last(), z = y ?? a, q = (k: string, id2: string, g: (c: Computed) => number, bir: string, kas = 0): HTMLElement => h('div', {}, h('span', {}, k), h('b', {}, z ? `${fmt(g(z), kas)} ${bir}` : '—'), h('small', { 'data-farq': id2 }, y && a ? ishora(g(y) - g(a), kas) : '')); const nb = { ...b, floors: f }, h1 = bLevels(d.settings, nb).h;
      jd.replaceChildren(h('div', {}, h('span', {}, tr('Balandlik')), h('b', {}, `${fmt(h1, 1)} m`), h('small', {}, ishora(h1 - LV.h, 1))), h('div', { class: 'tel-guruh' }, tr('Butun loyihada')), q(tr('Umumiy maydon'), 'gfa', c2 => c2.d.gfa, 'm²'), q(tr('Xonadonlar'), 'apt', c2 => c2.d.apartments, ''), q(tr('Uy-joy fondi zichligi'), 'zich', c2 => c2.d.housingDensity, 'm²/ga')); };
    const ozgar = (x: number, oxir: boolean): void => { f = x; taklif.disabled = f === b.floors; if (!oxir) { yoz(null); return; } clearTimeout(t); t = window.setTimeout(() => { if (n !== tepaN) return; if (f === b.floors) { if (variant) { variant = false; H.sahna(d); } yoz(null); return; }
      const nd: Project = { ...d, buildings: d.buildings.map(q => (q.id === id ? { ...q, floors: f, ...(q.tiers ? { tiers: q.tiers.filter(w => w.from < f) } : {}) } : q)) }; variant = true; H.sahna(nd); const s = f; if (H.last()) void H.hisob(nd).then(c2 => { if (tirik && n === tepaN && s === f) yoz(c2); }); }, 160); };
    yoz(null); v.qoy([sarl(nomi, null, yopB()), chizgich({ min: 1, max: Math.max(25, b.floors + 6), v: b.floors, nom: tr('Qavatlar'), birlik: tr('qavat'), id: 'qavat', ozgar }), jd, h('div', { class: 'tel-amal' }, tg(tr('Savol berish'), () => yangi(m)), taklif)], [0.56, 0.94]);
  }

  /* ---------- Yordamchi: muharrirning oʻz paneli varaqda ---------- */
  Y = yordamchi(H.yordamchi, {
    v, tugma: yorB, sarl: () => sarl(tr('Yordamchi'), null, yopB()), tg: (matn, fn, x) => tg(matn, fn, x, true),
    kamera: (n, keng) => { const r = halqa(); if (!keng || !r.length) { joriy = null; uy(n, 420); return; } const [x0, y0, x1, y1] = quti(r), m = Math.max(x1 - x0, y1 - y0) * 0.07; joriy = { r: [[x0 - m, y0 - m], [x1 + m, y0 - m], [x1 + m, y1 + m], [x0 - m, y1 + m]], n }; kad(joriy.r, n, 420); },
    joyi: w => { const p = nuqtaJoyi(w); if (p.length) { joriy = { r: kengroq(p), n: 92 }; kad(joriy.r, 92, 560); } },
  });
  function yordam(): void { if (korik) korikYop(); toza(); ichki = 'yordam'; bolimQoy('reja'); koz(true); Y?.och(); }

  /* ---------- Meʼyorlar ---------- */
  const HOLAT: Record<Result['status'], string> = { fail: 'mos emas', review: 'koʻrib chiqish', pass: 'mos', na: 'baholanmadi' };
  const qiymat = (r: Result): string => (r.value != null ? `${fmt(r.value, r.digits ?? 0)}${r.unit ? `${r.unit.startsWith('/') ? '' : ' '}${tr(r.unit)}` : ''}` : tr(HOLAT[r.status]));
  function meyorlar(joyida = false): void {
    if (!joyida) uy(0.56); const R = H.rules(), n = (s: Result['status']): number => R.filter(r => r.status === s).length; if (!H.last()) { v.qoy([sarl(tr('Meʼyorlar'), null), kutYoz(tr('Hisoblanmoqda…'))], [0.56, 0.94]); return; }
    const q = (r: Result): HTMLElement => qator(h('i', { class: `tel-ht ${r.status}` }), tr(r.title), r.limit ? tf('kerak: ${v}', { v: tr(r.limit) }) : '', h('span', { class: `o ${r.status}` }, r.value != null ? qiymat(r) : ''), () => meyor(r), { 'data-meyor': r.id, 'data-st': r.status }), g = (s: Result['status']): HTMLElement[] => R.filter(r => r.status === s).map(q), qol = h('div', { class: 'tel-qolgan', hidden: true });
    const och = tg(tf('Qolgan ${n} ta meʼyor', { n: n('pass') + n('na') }), () => { qol.append(...g('pass'), ...g('na')); qol.hidden = false; och.remove(); }); och.classList.add('keng');
    const M = [sarl(n('fail') ? tf('${n} ta meʼyor bajarilmagan', { n: n('fail') }) : tr('Meʼyorlar bajarilgan'), null), h('div', { class: 'tel-ulush', 'aria-hidden': 'true' }, ...(['pass', 'review', 'fail', 'na'] as const).filter(n).map(s => h('i', { class: s, style: `flex:${n(s)}` }))), h('div', { class: 'tel-ulm' }, ...(['pass', 'review', 'na'] as const).map(s => h('span', {}, `${n(s)} ${tr(HOLAT[s])}`))), ...g('fail'), ...g('review'), n('pass') + n('na') ? och : null, qol]; if (joyida) v.almash(M); else v.qoy(M, [0.56, 0.94]);
  }
  const joyi = (r: Result): XY[] => (r.where ? nuqtaJoyi(r.where) : []);
  function nuqtaJoyi(w: NonNullable<Result['where']>): XY[] { const d = H.doc(), s = new Set(w.bids ?? []); return [...d.buildings.filter(b => s.has(b.id)).flatMap(b => uch(d, b)), ...(w.pts ?? []), ...(w.rings ?? []).flat(), ...(w.segs ?? []).flat()]; }
  function meyor(r: Result): void {
    toza(); ichki = 'meyor'; const p = r.status === 'pass' ? [] : joyi(r); if (p.length) { S.setIssues(H.doc(), r.where!, false); joriy = { r: kengroq(p), n: 0.56 }; kad(joriy.r, 0.56, 620); } else uy(0.56);
    const m: XY = p.length ? markazQ(p) : markaz(halqa());
    v.qoy([sarl(tr(r.title), () => tanla('meyor')), h('div', { class: 'tel-mbk' }, h('b', { class: r.status }, qiymat(r)), r.limit ? h('small', {}, tf('kerak: ${v}', { v: tr(r.limit) })) : null), r.fix ? h('p', { class: 'tel-my' }, tr(r.fix.hint)) : null, r.note ? h('p', { class: r.fix ? 'tel-nt' : 'tel-my' }, tr(r.note)) : null, h('p', { class: 'tel-nt tel-manba' }, [r.source.doc, r.source.clause].filter(Boolean).map(x => tr(x)).join(', ')), h('div', { class: 'tel-amal' }, tg(tr('Savol berish'), () => yangi(m, tr(r.title)), {}, true))], [0.56, 0.94]);
  }
  const markazQ = (p: XY[]): XY => { const [a, b, x, y] = quti(p); return [(a + x) / 2, (b + y) / 2]; };

  /* ---------- Raqamlar ---------- */
  function raqamlar(joyida = false): void {
    const L = H.last(); if (!joyida) { koz(true); uy(0.56); } if (!L) { v.qoy([sarl(tr('Raqamlar'), null), kutYoz(tr('Hisoblanmoqda…'))], [0.56, 0.94]); return; }
    natija = L; const d = L.d, k = (id: string, s: string, t: string): HTMLElement => h('div', {}, h('b', { 'data-son': id }, s), h('span', {}, t)), X = Object.entries(d.aptByRooms ?? {}).map(([a, b]) => [+a, b] as const).filter(x => x[1] > 0).sort((a, b) => a[0] - b[0]), jami = X.reduce((s, x) => s + x[1], 0);
    const M = [sarl(d.siteHa ? `${fmt(d.siteHa, 2)} ${tr('ga')}` : tr('Raqamlar'), null), h('div', { class: 'tel-kpi' }, k('apt', fmt(d.apartments), tr('xonadon')), k('gfa', fmt(d.gfa), tr('umumiy maydon, m²')), k('pop', fmt(d.population), tr('Aholi')), k('zich', fmt(d.housingDensity), tr('uy-joy fondi, m²/ga')), k('far', fmt(d.far, 2), 'FAR'), k('qavat', fmt(d.avgFloors, 1), tr('Oʻrt. qavat'))),
      ...(jami ? [h('div', { class: 'tel-guruh' }, tr('Xonadonlar')), h('div', { class: 'tel-aralash' }, ...X.map(([a, b]) => h('div', { style: `flex:${Math.max(b / jami, 0.12)}` }, h('i'), h('b', {}, `${fmt(b / jami * 100)} %`), h('small', {}, tf('${n} xonali', { n: a })), h('small', {}, fmt(b)))))] : []),
      ...(dahalar().length ? [h('div', { class: 'tel-guruh' }, tr('Dahalar')), ...dahalar().map(u => qator(null, u.code, tr(useDef(u.use).name), h('span', { class: 'o' }, `${fmt(u.area / 1e4, 2)} ${tr('ga')}`), () => { S.setFocusAreas([{ rings: u.rings, z: 0 }], 0xf0b323); joriy = { r: kengroq(u.rings[0]), n: 92 }; v.bor(0); kad(joriy.r, 92, 560); }))] : [])]; if (joyida) v.almash(M); else v.qoy(M, [0.56, 0.94]);
  }

  /* ---------- jamoa maʼlumoti ---------- */
  let jn = 0;
  async function jamoaYukla(jim = false): Promise<void> {
    const n = ++jn, id = H.doc().id; let y: Jamoa | null = null, s: typeof jsabab = '';
    try {
      const via: Via | null = await getVia(id);
      if (via?.token && via.mode === 'review') { const g = await guestList(via.token); y = { sk: null, token: via.token, role: 'guest', me: '', items: g.items, odam: [], ver: [], tas: g.approvals, v: g.version }; }
      else if (!(currentUser() ?? await checkAuth().catch(() => null))) s = via?.token ? 'view' : 'kirish';
      else { const k = await teamKey(id); if ('no' in k) s = k.no; else { const [a, b, q] = await Promise.all([listComments(k.sk), listAssign(k.sk).catch(() => null), listVersions(k.sk).catch(() => null)]), ver = (q?.items ?? []).slice().sort((l, m) => m.version - l.version); y = { sk: k.sk, token: null, role: a.role, me: a.me, items: a.items, odam: b?.people ?? [], ver, tas: q?.approvals ?? [], v: ver[0]?.version ?? 0 }; } }
      if (y && !canWrite(via) && y.role === 'edit') y.role = 'comment';
    } catch { s = 'oflayn'; }
    if (!tirik || n !== jn) return; J = y; jsabab = s; sonla(); nishonlar(); kichik.textContent = y?.v ? tf('${n}-versiya', { n: y.v }) + (tasdiqli(y.v) ? `, ${tr(MAQUL).toLowerCase()}` : '') : '';
    if (jim || korik) return; if (bolim === 'savol' && !ichki) savollar(); else if (bolim === 'reja' && !ichki) reja();
  }
  const auth = onAuth(() => void jamoaYukla()), tk = window.setInterval(() => { if (document.visibilityState === 'visible' && J && !(document.activeElement instanceof HTMLTextAreaElement)) void jamoaYukla(true); }, 60_000);

  let meyorK = '';
  function yangila(): void {
    nom.textContent = H.doc().name; const n = H.rules().filter(r => r.status === 'fail').length, s = son('meyor'); s.hidden = !n; s.textContent = String(n); if (korik || ichki) return;
    if (H.last() !== natija) { natija = H.last(); if (bolim === 'raqam') raqamlar(true); } if (bolim === 'meyor') { const k = H.rules().map(r => r.id + r.status + (r.value ?? '')).join(); if (k !== meyorK) meyorlar(true); meyorK = k; } else if (bolim === 'reja' && !J) reja();
  }
  // klaviatura ochilganda varaq uning ustida qoladi
  const vv = window.visualViewport, kl = (): void => { if (vv) { el.style.height = `${vv.height}px`; el.style.transform = `translateY(${vv.offsetTop}px)`; } }; vv?.addEventListener('resize', kl); vv?.addEventListener('scroll', kl);
  const aylan = new ResizeObserver(() => { if (barmoq.size) return; if (joriy) kad(joriy.r, joriy.n, 0, joriy.z); else uy(v.bal() > 120 ? v.bal() : 92, 0); }); aylan.observe(H.stage);
  koz(false); reja(); uy(92, 0); yangila(); void jamoaYukla();
  return { yangila, kuzat, mavzu: cid => { void jamoaYukla(true).then(() => savol(cid)); }, dispose: () => {
    tirik = false; tepaN++; clearInterval(tk); auth(); aylan.disconnect(); clearTimeout(bos?.uz); clearTimeout(teg); c.removeEventListener('pointerdown', pd); window.removeEventListener('pointermove', pm); window.removeEventListener('pointerup', pu); window.removeEventListener('pointercancel', pu); vv?.removeEventListener('resize', kl); vv?.removeEventListener('scroll', kl);
    v.dispose(); S.barmoq = false; S.viewInset = { left: 0, right: 0 }; toza(); el.remove(); } };
}
