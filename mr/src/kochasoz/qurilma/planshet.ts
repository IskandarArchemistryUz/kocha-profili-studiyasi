/**
 * Koʻchasoz planshetda (23.12.2026): kesim va reja bitta oʻqda, orasida zonalar qatori. Zona pastdan tortib qoʻyiladi, chegarasi barmoq bilan
 * suriladi, uzoq bosilsa koʻchadi. Qalam darhol ishlaydi: tik chiziq zonani boʻladi, chalkash chiziq olib tashlaydi, doira daraxt qoʻyadi.
 */
import '../../ui/telefon/telefon.css';
import './qurilma.css';
import { h, svgIcon, toast } from '../../ui/dom';
import { tr, tf } from '../../i18n';
import { isDark, onTheme, toggleTheme } from '../../ui/theme';
import { ib, imo, chizgich, yur } from '../../ui/telefon/qism';
import { barmoq, tebran, type Nq } from '../../ui/telefon/barmoq';
import { oyna } from '../../ui/telefon/oyna';
import { TUR, chek, chiz as chizV, kanvas, r2, rang, son, toza, tus, type Chizma, type Zona } from './chizma';
import { yadro, type KsHost } from './yadro';
import { IK, bandQator, bandRoyxat, kesimlar, kesimRoyxat, quvurRoy, toifaTanlov, ulush, zonaIk } from './roy';
import { KORINISH } from './kesim';
import { kesimUlash } from './ulash';
import { enChizgich, type KsEkran } from './telefon';

const YON = 312, UST = 52, QAT = 60, NS = 'http://www.w3.org/2000/svg', /** koʻcha yonidagi boʻsh joy (ikki tomoni birga), m */ CHET = 6.4, /** dvigatel rejasining koʻrinadigan boʻyi, birlik */ REJA = 508;
const QALAM = '<path d="M4 20l1.2-4.6L16.4 4.2a2 2 0 0 1 2.8 0l.6.6a2 2 0 0 1 0 2.8L8.6 18.8z"/><path d="M14 6.6l3.4 3.4"/>';
type Bolim = 'meyor' | 'andoza' | 'tarmoq';

export function ksPlanshet(H: KsHost): KsEkran {
  const K = yadro(H), chap = ((): boolean => { try { return localStorage.getItem('lab-chapqol') === '1'; } catch { return false; } })();
  const el = h('div', { class: `tel kspl${chap ? ' chapqol' : ''}` }), tik = (): boolean => (el.clientHeight || innerHeight) > (el.clientWidth || innerWidth);
  let tan = 0, kor = 0, EK: Zona[] | null = null, V0!: Chizma, V1!: Chizma, bolim: Bolim = 'meyor', guruh: string | null = null, qalamda = false, bino: '' | 'bL' | 'bR' = '', iz: [number, number][] | null = null, tirik = true, panelZ: Zona | null = null, loy = '';
  /** k — birlik masshtabi, M — px/m, OX — chizma boshi; zm — necha barobar yaqin, zc — ekran oʻrtasi koʻcha oʻqidan necha metr, kesY — kesimni tik surish */
  let k = 1, M = 30, OX = 0, zm = 1, zc = 0, zmax = 3, kesY = 0, rejY = 0, en = 26, kX = 0, kY = 0, kz = 1;
  const o = { w: 0, b: 0, s1: 0, s2: 0, r2: 0, yer: 0 }; let zt = (): void => undefined, morf = (): void => undefined;

  const cv = h('canvas'), sah = h('div', { class: 'kspm', role: 'img', 'aria-label': tr('Koʻcha kesimi') }, cv), qat = h('div', { class: 'kqat' }), pal = h('div', { class: 'kpal' }), tn = h('div', { class: 'yon-t' }), yon = h('aside', { class: 'yon', 'aria-label': tr('Kesim') }, tn), qv = h('div', { class: 'qvt', hidden: true });
  const vin = document.createElementNS(NS, 'svg'), vl = document.createElementNS(NS, 'path'), vd = document.createElementNS(NS, 'circle'); vin.setAttribute('class', 'vin'); vd.setAttribute('r', '3.5'); vin.append(vl, vd);
  const nm = h('b'), nk = h('small'), orqa = ib(IK.orqaga, tr('Qaytarish'), () => { K.qayt(); }, { id: 'ksOrqaga' }), ql = ib(QALAM, tr('Qalam'), () => { qalamda = !qalamda; ql.setAttribute('aria-pressed', String(qalamda)); el.classList.toggle('qalamda', qalamda); if (qalamda) { korinish(0); toast(tr('Tik chiziq zonani boʻladi, chalkash chiziq olib tashlaydi')); } }, { id: 'ksQalam', 'aria-pressed': 'false' });
  const usl = ib(IK.uslub, tr('Rangli yoki chizma'), () => { K.sozla({ gfx: K.S().gfx ? 0 : 1 }); }, { id: 'ksUslub', 'aria-pressed': String(!!K.S().gfx) });
  const qoll = h('button', { type: 'button', class: 'tel-tg q kich', id: 'ksQolla', hidden: true, onclick: () => { K.qolla(); tebran(18); toast(tr('Master rejaga qoʻllandi')); belgilar(); } }, tr('Qoʻllash'));
  const seg = h('div', { class: 'tel-seg kso', role: 'group', 'aria-label': tr('Koʻrinish') }, ...([[0, 'Kesim va reja'], [3, 'Koʻz balandligi'], [2, 'Akso']] as [number, string][]).map(([v, t]) => h('button', { type: 'button', 'data-v': v, 'aria-pressed': String(!v), onclick: () => korinish(v) }, tr(t))));
  const ust = h('header', { class: 'tel-ust' }, ib(IK.chap, tr('Orqaga'), () => H.chiqish(), { id: 'ksOrqa' }), h('button', { type: 'button', class: 'tel-nom', onclick: () => kochalar() }, nm, nk), seg, h('div', { class: 'chong' }, orqa, ql, usl, qoll, ib(IK.nuqta, tr('Yana'), () => menyu(), { id: 'ksMenyu' })));
  const mp = h('p'), mi = h('i'), mn = h('button', { type: 'button', class: 'kmn', 'aria-label': tr('Butun koʻcha') }, mp, mi);
  el.append(sah, qat, pal, yon, qv, mn, vin, ust); H.root.append(el); const O = oyna(el);
  void H.loyihaNomi().then(n => { loy = n; belgilar(); });

  /* ---------- oʻlchamlar ---------- */
  const X = (z: number): number => OX + (V0.kx0 + z * V0.kpx) * k, E = (): Zona[] => EK ?? K.els(), rl = (): number => K.S().rl, U = (): boolean => K.S().showU && K.S().U.length > 0;
  /** keng koʻchada reja oʻz joyini toʻldirmaydi — kesimga koʻproq joy beriladi */
  function olcha(): void { const w = sah.clientWidth, b = sah.clientHeight, s1 = Math.max(Math.round((b - QAT) * (U() ? 0.6 : 0.47)), Math.min(b - QAT - 120, b - QAT - Math.floor(REJA * w / (en * V0.kpx)))); Object.assign(o, { w, b, s1, s2: s1 + QAT, r2: b }); qat.style.top = `${UST + s1}px`; qat.style.width = `${w}px`; }
  function hisobla(): void { V0 = K.hisob(undefined, E()); V1 = K.hisob({ view: 1, U: [] }, E()); en = Math.max(rl(), K.jam(E())) + CHET; olcha(); joyla(); }
  function joyla(): void {
    if (!o.w) return; const k1 = o.w / (en * V0.kpx); zmax = Math.max(2.5, 120 / (k1 * V0.kpx)); zm = chek(zm, 1, zmax); k = k1 * zm; M = k * V0.kpx;
    const q = Math.max(0, (en - o.w / M) / 2); zc = chek(zc, -q, q); OX = o.w / 2 - (V0.kx0 + ((en - CHET) / 2 + zc) * V0.kpx) * k;
    const ch = U() ? Math.round(Math.min(3.5 * M, o.s1 * 0.55)) : 0; kesY = zm > 1.01 ? chek(kesY, U() ? ch - 3.5 * M : 0, Math.max(0, V0.kg * k - o.s1 + 22 + ch)) : 0;
    o.yer = o.s1 - 22 - ch + kesY; rejY = chek(rejY, Math.min(0, o.r2 - o.s2 - REJA * k), 36 * k);
  }
  /** Akso va koʻz balandligi */
  function kadr(): { k: number; x: number; y: number } { const a = kor === 2, k0 = a ? Math.min(o.w / 900, o.b / 560) : Math.max(o.w / 1100, o.b / 640), q = k0 * kz, y0 = a ? o.b / 2 - 340 * k0 : o.b / 2 - 340 * k0 + 8, qx = Math.abs(1100 * q - o.w) / 2, qy = (kz - 1) * o.b / 2; kX = chek(kX, -qx, qx); kY = chek(kY, -qy, qy); return { k: q, x: o.w / 2 - 550 * q + kX, y: o.b / 2 - (o.b / 2 - y0) * kz + kY }; }

  /* ---------- chizma ---------- */
  function chiz(): void {
    if (!o.w || !tirik) return; const c = kanvas(cv, o.w, o.b), kr = rang(el, '--kz'), L = E(); c.fillStyle = rang(el, '--surface'); c.fillRect(0, 0, o.w, o.b);
    if (kor) { const J = kadr(); chizV(c, K.hisob({ view: kor }), { ...J, qat: l => !/LEGEND|DIMROW/.test(l) }); return; }
    let x = 0; for (const e of L) { if (e.id === tan) { c.fillStyle = kr; c.globalAlpha = 0.1; c.fillRect(X(x), 0, e.w * M, o.s1); c.globalAlpha = 1; } x += e.w; }
    c.save(); c.beginPath(); c.rect(0, 0, o.w, o.s1); c.clip(); chizV(c, V0, { k, x: OX, y: o.yer - V0.kg * k, qat: toza(V0.kg, U()), yozuv: U() ? t => !/LEGEND|DIMROW/.test(t.ly ?? '') && +t.y > V0.kg && +t.y < V0.kg + 110 : null, kam: 11.5 }); c.restore();
    const ry = o.s2 - 92 * k + rejY; c.save(); c.beginPath(); c.rect(0, o.s2, o.w, Math.max(0, Math.min(o.r2, ry + 600 * k) - o.s2)); c.clip(); chizV(c, V1, { k, x: OX, y: ry, reja: true, qat: (l, q) => !/LEGEND|DIM|TEXT|RED/.test(l) && q.s !== '#4c5bd4' });
    x = 0; for (const e of L) { if (e.id === tan) { c.strokeStyle = kr; c.lineWidth = 2; c.strokeRect(X(x), o.s2 - 4, e.w * M, o.r2 - o.s2 + 8); } x += e.w; } c.restore();
    c.fillStyle = tus('#c0392b'); c.globalAlpha = 0.75; for (const z of [0, rl()]) for (let y = o.s2; y < o.r2; y += 11) c.fillRect(X(z) - 0.6, y, 1.2, 6); c.globalAlpha = 1;
    if (iz) { c.strokeStyle = kr; c.lineWidth = 2.6; c.lineCap = c.lineJoin = 'round'; c.beginPath(); iz.forEach((p, i) => { if (i) c.lineTo(p[0], p[1]); else c.moveTo(p[0], p[1]); }); c.stroke(); }
  }
  function jonli(): void { hisobla(); korsat(false); }
  function korsat(joy = true): void { if (joy) joyla(); chiz(); if (!kor) qatorQur(); vinChiz(); mini(); }

  /* ---------- zonalar qatori ---------- */
  type Tugma = HTMLButtonElement & { son_: HTMLElement; kot_?: boolean; t_?: number }; const ZB = new Map<number, Tugma>();
  function qatorQur(): void {
    const L = E(), bor = new Set(L.map(e => e.id)); let x = 0;
    for (const e of L) {
      let q = ZB.get(e.id); if (!q) { const s = h('b'); q = Object.assign(h('button', { type: 'button', class: 'kz', 'data-z': e.t, onclick: (p: Event) => bosildi(q!, e.id, p) }, h('span', {}, zonaIk(e.t)), s), { son_: s }) as Tugma; qat.append(q); ZB.set(e.id, q); if (e.id > 0) kotUla(q, e.id); }
      const W = e.w * M, x0 = X(x), m = K.meyor(e.t); q.style.transform = `translateX(${x0.toFixed(1)}px)`; q.style.width = `${W}px`; q.style.background = tus(TUR[e.t].c);
      q.style.setProperty('--sl', `${(W > 48 ? chek((Math.max(0, x0) + Math.min(o.w, x0 + W)) / 2 - x0 - W / 2, 24 - W / 2, W / 2 - 24) : 0).toFixed(1)}px`);   // yaqinlashganda yozuv koʻrinib turgan qismning oʻrtasida
      q.classList.toggle('ens', W < 36); q.classList.toggle('tik', W < 25); q.classList.toggle('joy', e.id < 0 && !!KT); q.setAttribute('aria-pressed', String(e.id === tan)); q.setAttribute('aria-label', `${tr(TUR[e.t].n)}, ${son(e.w)} m`); q.son_.textContent = son(e.w); q.classList.toggle('yom', !!m && (e.w < m[0] - 0.001 || e.w > m[1] + 0.001)); x += e.w;
    }
    for (const [i, q] of ZB) if (!bor.has(i)) { q.remove(); ZB.delete(i); } dastaQur();
  }
  const zonasi = (id: number): Zona | undefined => K.els().find(e => e.id === id);
  function bosildi(b: Tugma, id: number, p: Event): void {
    if (b.kot_) { b.kot_ = false; return; } const e = zonasi(id); if (!e) return; const ikki = p.timeStamp - (b.t_ ?? -999) < 320; b.t_ = ikki ? -999 : p.timeStamp;
    if (!ikki) och(tan === id ? 0 : id); else if (zm > 1.05) yaqin(1, 0); else zonaga(e);
  }

  /* zonani uzoq bosib koʻchirish: eski oʻrni yopiladi, yangi oʻrni shuncha ochiladi */
  let KT: { b: Tugma; e: Zona; W: number; i: number; i0: number; x: number; asos: Zona[]; tox(): void } | null = null;
  function kotUla(b: Tugma, zid: number): void {
    let t = 0, id = -1, x0 = 0, y0 = 0, bx = 0;
    b.addEventListener('pointerdown', p => { if (p.button > 0 || EK || KT) return; id = p.pointerId; x0 = p.clientX; y0 = p.clientY; clearTimeout(t); t = window.setTimeout(() => { const z = zonasi(zid); if (EK || KT || !z) return; try { b.setPointerCapture(id); } catch { /* */ } b.kot_ = true; bx = kotOl(b, z); tebran(12); }, 380); });
    b.addEventListener('pointermove', p => { if (p.pointerId !== id) return; if (!KT) { if (Math.hypot(p.clientX - x0, p.clientY - y0) > 8) clearTimeout(t); return; } if (KT.b === b) { kotSur(bx + p.clientX - x0); chetda(p.clientX - sah.getBoundingClientRect().left, () => { if (KT) kotSur(KT.x); }); } });
    const tug = (): void => { clearTimeout(t); id = -1; if (KT?.b === b) kotQoy(); }; b.addEventListener('pointerup', tug); b.addEventListener('pointercancel', tug); b.addEventListener('contextmenu', p => p.preventDefault());
  }
  function kotOl(b: Tugma, e: Zona): number { const L = K.els(), i = L.indexOf(e), x = X(L.slice(0, i).reduce((a, q) => a + q.w, 0)); tan = 0; binoOch(''); KT = { b, e, W: e.w, i, i0: i, x, asos: L.filter(q => q !== e), tox: () => undefined }; ZB.delete(e.id); b.classList.add('kot'); kotRoy(i, -1, 0); panel(); kotSur(x); return x; }
  function kotRoy(i: number, j: number, eski: number): void { if (!KT) return; const L: Zona[] = [], q = (id: number, w: number): Zona => ({ id, t: KT!.e.t, w, o: KT!.e.o }); for (let n = 0; n <= KT.asos.length; n++) { if (n === j) L.push(q(-8, eski)); if (n === i) L.push(q(-7, KT.W - (j < 0 ? 0 : eski))); if (KT.asos[n]) L.push(KT.asos[n]); } EK = L; jonli(); }
  function kotSur(x: number): void {
    if (!KT) return; KT.x = chek(x, X(0) - 12, X(K.jam() - KT.W) + 12); KT.b.style.transform = `translate(${KT.x.toFixed(1)}px,-9px)`; const z = (KT.x - X(0)) / M; let s = 0, eng = 1e9, i = 0; for (let n = 0; n <= KT.asos.length; n++) { const f = Math.abs(s - z); if (f < eng) { eng = f; i = n; } if (KT.asos[n]) s += KT.asos[n].w; }
    if (i === KT.i) return; const j = KT.i; KT.i = i; tebran(3); KT.tox(); KT.tox = yur(190, t => kotRoy(i, j, (KT?.W ?? 0) * (1 - t)), () => kotRoy(i, -1, 0));
  }
  function kotQoy(): void { chetda(null); const T = KT!, a = T.x, s = T.asos.slice(0, T.i).reduce((q, e) => q + e.w, 0); T.tox(); kotRoy(T.i, -1, 0); yur(150, t => { T.b.style.transform = `translate(${(a + (X(s) - a) * t).toFixed(1)}px,${(-9 * (1 - t)).toFixed(1)}px)`; }, () => { KT = null; EK = null; T.b.remove(); if (T.i !== T.i0) K.kochir(T.i0, T.i); else jonli(); }); }

  /* zona chegaralari */
  const DS: HTMLElement[] = [];
  function dastaQur(): void { const L = K.els(), n = EK ? 0 : L.length + 1; let x = 0; while (DS.length < n) DS.push(dasta(DS.length)); while (DS.length > n) DS.pop()!.remove(); for (let i = 0; i < n; i++) { DS[i].style.transform = `translateX(${X(x).toFixed(1)}px)`; DS[i].classList.toggle('chet', i === 0 || i === n - 1); if (L[i]) x += L[i].w; } }
  function dasta(i: number): HTMLElement {
    const d = h('div', { class: 'kds', 'data-ch': i }, h('i')); let W0: number[] = [], s = 0, bor = false, q0 = 0; qat.append(d);
    imo(d, {
      bos: () => { W0 = K.els().map(e => e.w); s = 0; q0 = 0; bor = false; d.classList.add('tut'); },
      sur: dx => { if (!bor) { bor = true; K.saqla(); } s += dx / M; q0 = Math.round(s / 0.05) * 0.05; K.chegaraSur(i, W0, q0, false); },
      qoy: (_vx, _vy, surildi) => { d.classList.remove('tut'); if (surildi && bor) K.chegaraSur(i, W0, q0, true); },
      // chegara bosilsa shu yerdagi zona ochiladi; ingichka zona (texnik tasma, ariq) barmoqqa yaqinroq turadi
      teg: p => { const l = K.els()[i - 1], r = K.els()[i], ox = p.clientX - d.getBoundingClientRect().left - 15, il = !!l && l.w * M < 40, ir = !!r && r.w * M < 40, e = !l ? r : !r ? l : il !== ir ? (il ? (ox < 11 ? l : r) : ox > -11 ? r : l) : ox < 0 ? l : r; if (e) och(tan === e.id ? 0 : e.id); },
    }); return d;
  }

  /* ---------- pastdagi qator: zonani tortib qoʻyish, koʻz balandligi ---------- */
  function palQur(): void {
    pal.replaceChildren(); pal.hidden = kor === 2; el.classList.toggle('palsiz', kor === 2);
    if (kor > 2) { pal.append(h('div', { class: 'kkz' }, ...KORINISH.filter(([v]) => v > 2).map(([v, n]) => h('button', { type: 'button', class: 'chcp', 'data-koz': v, 'aria-pressed': String(v === kor), onclick: () => { kor = v; kX = kY = 0; kz = 1; palQur(); kir(); } }, tr(n))))); return; } if (kor) return;
    for (const t of Object.keys(TUR)) {
      const b = h('button', { type: 'button', 'data-tur': t, 'aria-label': tf('${n}: qoʻshish', { n: tr(TUR[t].n) }), onclick: (e: Event) => { if (!(e as MouseEvent).detail) yakun(oxiri()); } }, h('i', { style: `background:${tus(TUR[t].c)}` }, zonaIk(t)), h('span', {}, tr(TUR[t].s))); pal.append(b);
      let gh: HTMLElement | null = null, idx = -1, vaq: Zona | null = null, tox = (): void => undefined, x0 = 0, y0 = 0, sur = false;
      const oxiri = (): number => (tan ? K.els().findIndex(q => q.id === tan) + 1 : Math.floor(K.els().length / 2)), yakun = (i: number): void => och(K.qosh(t, i).id);
      const joy = (cx: number): number => { const z = (cx - X(0)) / M, L = K.els(); let x = 0; for (let i = 0; i < L.length; i++) { if (z < x + L[i].w / 2) return i; x += L[i].w; } return L.length; };
      const ochil = (i: number, W: number): void => { tox(); if (i < 0) { if (!vaq) return; const v = vaq, a = v.w; tox = yur(180, q => { v.w = a * (1 - q); jonli(); }, () => { EK = null; vaq = null; jonli(); }); return; } const v: Zona = vaq = { id: -7, t, w: 0.05, o: {} }; EK = K.els().slice(); EK.splice(i, 0, v); tox = yur(220, q => { v.w = 0.05 + (W - 0.05) * q; jonli(); }); };
      const surg = (e: { clientX: number; clientY: number }): void => { if (!gh) return; const R = el.getBoundingClientRect(), S = sah.getBoundingClientRect(), ich = e.clientY < S.bottom && e.clientY > S.top && e.clientX > S.left && e.clientX < S.right, i = ich ? joy(e.clientX - S.left) : -1; gh.style.transform = `translate(${e.clientX - R.left - 30}px,${e.clientY - R.top - 64}px)`; if (i !== idx) { idx = i; if (i >= 0) tebran(3); ochil(i, TUR[t].w); } gh.classList.toggle('ich', ich); chetda(ich ? e.clientX - S.left : null, () => surg(e)); };
      b.addEventListener('pointerdown', e => { if (e.button > 0 || gh || KT) return; try { b.setPointerCapture(e.pointerId); } catch { /* */ } x0 = e.clientX; y0 = e.clientY; sur = false; gh = h('div', { class: 'kgh', style: `background:${tus(TUR[t].c)}` }, zonaIk(t)); tebran(4); });
      b.addEventListener('pointermove', e => { if (!gh) return; if (!sur) { if (Math.hypot(e.clientX - x0, e.clientY - y0) < 8) return; sur = true; el.append(gh); } surg(e); });
      const tug = (e: PointerEvent): void => { if (!gh) return; gh.remove(); gh = null; chetda(null); tox(); EK = null; vaq = null; const i = idx; idx = -1; if (e.type === 'pointerup' && !sur) yakun(oxiri()); else if (e.type === 'pointerup' && i >= 0) yakun(i); else jonli(); }; b.addEventListener('pointerup', tug); b.addEventListener('pointercancel', tug); b.addEventListener('contextmenu', e => e.preventDefault());
    }
  }

  /* ---------- yaqinlashtirish ---------- */
  /** a nuqtadagi joy b nuqtaga oʻtadi: barmoq ostidagi metr barmoqdan qochmaydi, yer chizigʻi joyida qoladi */
  function zum(z: number, ax: number, ay: number, bx: number, by: number): void {
    const m = (ax - X(0)) / M, k1 = k / zm, r = ay > o.s2 ? ay : (o.s2 + o.r2) / 2, u = (r - o.s2 - rejY) / k + 92; zm = chek(z, 1, zmax); k = k1 * zm; M = k * V0.kpx;
    zc = m - (en - CHET) / 2 - (bx - o.w / 2) / M; rejY = r + (ay > o.s2 ? by - ay : 0) - o.s2 - (u - 92) * k; korsat();
  }
  function yaqin(z: number, c: number, ms = 420): void {
    zt(); const a = Math.log(zm), b = Math.log(chek(z, 1, zmax)), c0 = zc, y0 = kesY, r = (o.r2 - o.s2) / 2, u = (r - rejY) / k;
    zt = yur(ms, t => { const l = a + (b - a) * t, q = Math.abs(b - a) < 0.01 ? t : (1 - Math.exp(a - l)) / (1 - Math.exp(a - b)), k1 = k / zm; zm = Math.exp(l); zc = c0 + (c - c0) * q; kesY = y0 * (1 - t); rejY = r - u * k1 * zm; korsat(); });
  }
  const orni = (e: Zona): number => { const L = K.els(); return L.slice(0, L.indexOf(e)).reduce((a, q) => a + q.w, 0); }, ortasi = (e: Zona): number => orni(e) + e.w / 2 - (en - CHET) / 2;
  const zonaga = (e: Zona): void => yaqin(chek(0.42 * en / e.w, 1.8, zmax), ortasi(e));
  /** roʻyxatdan tanlangan zona ekrandan chetda qolgan boʻlsa, oʻrtaga keladi */
  function kelt(id: number): void { const e = zonasi(id); if (!e || zm < 1.02 || kor) return; const a = X(orni(e)), W = e.w * M; if (Math.min(o.w, a + W) - Math.max(0, a) < Math.min(W, o.w * 0.4) - 1) yaqin(zm, ortasi(e)); }
  /* butun koʻcha kichik tasmada: ramka — ekrandagi qismi */
  let mk = '', msur = false; mn.addEventListener('click', () => { if (msur) { msur = false; return; } yaqin(1, 0); });
  imo(mn, { bos: () => { msur = false; zt(); }, sur: dx => { zc += dx / (mn.clientWidth - 16) * en; korsat(); }, qoy: (_a, _b, s) => { msur = s; } });
  function mini(): void {
    const bor = !kor && zm > 1.02; mn.classList.toggle('bor', bor); mn.inert = !bor; if (!bor) return; const L = E(), f = (x: number): string => `${(x / en * 100).toFixed(2)}%`, t = L.map(e => tus(TUR[e.t].c) + f(e.w)).join();
    if (t !== mk) { mk = t; mp.replaceChildren(h('u', { style: `width:${f(CHET / 2)}` }), ...L.map(e => h('u', { style: `width:${f(e.w)};background:${tus(TUR[e.t].c)}` }))); }
    mi.style.left = `calc(8px + (100% - 16px) * ${((CHET / 2 - X(0) / M) / en).toFixed(4)})`; mi.style.width = `calc((100% - 16px) * ${(o.w / M / en).toFixed(4)})`;
  }
  /* yaqin turganda zona chetga olib borilsa, koʻcha oʻsha tomonga oʻzi suriladi */
  let chX: number | null = null, chR = 0, chF = (): void => undefined;
  function chetda(x: number | null, f?: () => void): void { chX = x; if (f) chF = f; if (x === null || zm < 1.02) { cancelAnimationFrame(chR); chR = 0; } else if (!chR) chR = requestAnimationFrame(chetYur); }
  function chetYur(): void { chR = 0; if (chX === null || !tirik) return; const t = chek(chX < 52 ? (chX - 52) / 52 : chX > o.w - 52 ? (chX - o.w + 52) / 52 : 0, -1, 1), z0 = zc; if (t) { zc += t * 11 / M; joyla(); if (Math.abs(zc - z0) > 1e-4) { korsat(); chF(); } } if (chX !== null) chR = requestAnimationFrame(chetYur); }

  /* ---------- barmoq va qalam ---------- */
  function qayer(x: number): { i: number; e: Zona; x: number } | null { const z = (x - X(0)) / M, L = K.els(); let a = 0; for (let i = 0; i < L.length; i++) { if (z >= a && z < a + L[i].w) return { i, e: L[i], x: z - a }; a += L[i].w; } return null; }
  let oq = '', rejada = false, boshi: Nq = { x: 0, y: 0 }, yangiS = false;
  const sil = (dx: number, dy: number): void => { if (oq !== 'x') { if (rejada) rejY += dy; else kesY += dy; } if (oq !== 'y') zc -= dx / M; korsat(); };
  const qBos = (p: Nq): void => { iz = kor ? null : [[p.x, p.y]]; }, qSur = (p: Nq): void => { if (iz) { iz.push([p.x, p.y]); chiz(); } };
  function qQoy(): void {
    const P = iz; iz = null; if (!P || P.length < 3) { chiz(); return; } let U_ = 0, ag = 0, od = 0; const xs = P.map(p => p[0]), ys = P.map(p => p[1]), W = Math.max(...xs) - Math.min(...xs), B = Math.max(...ys) - Math.min(...ys);
    for (let i = 1; i < P.length; i++) { U_ += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); const d = Math.sign(Math.round((P[i][0] - P[i - 1][0]) / 2)); if (d && d !== od) { if (od) ag++; od = d; } }
    const q = qayer((Math.max(...xs) + Math.min(...xs)) / 2), z = P[P.length - 1], yop = Math.hypot(P[0][0] - z[0], P[0][1] - z[1]); if (!q) { chiz(); return; } const n = tr(TUR[q.e.t].n);
    if (ag >= 3) { K.ochir(q.i); tebran(12); toast(tf('${n} olib tashlandi', { n })); } else if (B > 40 && W < B * 0.45) { K.bol(q.i, q.x); tebran(12); toast(tf('${n} ikkiga boʻlindi', { n })); } else if (yop < 34 && U_ > 70 && (q.e.t === 'yash' || q.e.t === 'med')) { K.belgi(q.i, 'daraxt', !q.e.o.daraxt); tebran(8); } else chiz();
  }
  barmoq(sah, {
    bos: p => { zt(); boshi = p; yangiS = true; if (qalamda) qBos(p); },
    teg: p => { if (qalamda) { iz = null; chiz(); return; } if (kor) return; const t = p.x < X(-1.2) ? 'bL' : p.x > X(rl() + 1.2) ? 'bR' : ''; if (p.y < o.s1 && t) { binoOch(t); return; } const q = qayer(p.x); och(q && q.e.id !== tan ? q.e.id : 0); },
    sur: (dx, dy, p) => { if (iz) { qSur(p); return; } if (kor) { kX += dx; kY += dy; chiz(); return; } if (yangiS) { yangiS = false; const a = Math.abs(dx), b = Math.abs(dy); rejada = boshi.y > o.s1; oq = zm < 1.02 ? 'y' : a > 1.6 * b ? 'x' : b > 1.6 * a ? 'y' : ''; } sil(dx, dy); },
    qoy: (vx, vy, s) => { if (iz) { if (s) qQoy(); return; } if (!s || Math.hypot(vx, vy) < 0.12 || (!kor && !rejada && zm < 1.02)) return; let a = 0; zt = yur(480, t => { const q = 180 * (t - a); a = t; if (kor) { kX += vx * q; kY += vy * q; chiz(); } else sil(vx * q, vy * q); }); },
    chim: g => {
      iz = null; if (!kor) { if (!KT && !EK) zum(zm * g.k, g.x - g.dx, g.y - g.dy, g.x, g.y); rejada = g.y > o.s1; oq = zm < 1.02 ? 'y' : ''; yangiS = false; return; }
      let J = kadr(); const a = (g.x - g.dx - J.x) / J.k, b = (g.y - g.dy - J.y) / J.k, z = chek(kz * g.k, 1, 4), q = J.k / kz * z; kz = z; kX = kY = 0; J = kadr(); const y0 = J.y; kX = g.x - a * q - (o.w / 2 - 550 * q); kY = g.y - b * q - y0; chiz();
    },
    chimT: () => { if (!kor && zm > 1 && zm < 1.12) yaqin(1, 0, 220); },
    ikki: p => {
      if (EK || KT || qalamda) return; if (kor) { const z0 = kz, x0 = kX, y0 = kY, z1 = kz > 1.05 ? 1 : 2.2, x1 = z1 > 1 ? (o.w / 2 - p.x) * (z1 - 1) : 0, y1 = z1 > 1 ? (o.b / 2 - p.y) * (z1 - 1) : 0; zt = yur(420, t => { kz = z0 + (z1 - z0) * t; kX = x0 + (x1 - x0) * t; kY = y0 + (y1 - y0) * t; chiz(); }); return; }
      const q = qayer(p.x); if (zm > 1.05) yaqin(1, 0); else if (q) zonaga(q.e); else yaqin(2.2, (p.x - X(0)) / M - (en - CHET) / 2);
    },
    qalam: { bos: qBos, sur: qSur, qoy: qQoy },
  });
  /* ikkinchi barmoq zona qatoriga tushsa ham yaqinlashadi: qatordagi barmoqlar sahnaga oʻtkaziladi */
  const QB = new Map<number, PointerEvent>(), SB = new Set<number>();
  function otkaz(): void { for (const [n, e] of [...QB]) { const q = { pointerId: n, pointerType: e.pointerType, clientX: e.clientX, clientY: e.clientY, button: 0 }; QB.delete(n); (e.target as Element).closest('.kz,.kds')?.dispatchEvent(new PointerEvent('pointercancel', q)); SB.add(n); sah.dispatchEvent(new PointerEvent('pointerdown', q)); } }
  const qoldi = (e: PointerEvent): void => { QB.delete(e.pointerId); SB.delete(e.pointerId); };
  qat.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' || KT || EK) return; QB.set(e.pointerId, e); if (QB.size + SB.size > 1) { e.stopPropagation(); otkaz(); } }, true);
  qat.addEventListener('pointermove', e => { if (QB.has(e.pointerId)) QB.set(e.pointerId, e); }, true); sah.addEventListener('pointerdown', e => { if (e.isTrusted) { SB.add(e.pointerId); if (QB.size && !KT) otkaz(); } });
  for (const x of [qat, sah]) { x.addEventListener('pointerup', qoldi, true); x.addEventListener('pointercancel', e => { if (e.isTrusted) qoldi(e); }, true); }
  function binoOch(t: '' | 'bL' | 'bR'): void { bino = t; qv.hidden = !t; if (!t) return; qv.replaceChildren(chizgich({ min: 1, max: 16, v: K.S()[t], tik: true, kat: 24, id: t, nom: tr(t === 'bL' ? 'Chap bino qavati' : 'Oʻng bino qavati'), birlik: tr('qavat'), ozgar: v => K.sozla({ [t]: v }) })); qv.style.transform = `translate(${sah.offsetLeft + (t === 'bL' ? 14 : o.w - 90)}px,${UST + 20}px)`; }

  /* ---------- yon panel ---------- */
  function vinChiz(): void {
    const e = tan && !kor && !EK && !tik() ? zonasi(tan) : undefined, a = e ? Math.max(0, X(orni(e))) : 0, b = e ? Math.min(o.w, X(orni(e) + e.w)) : 0, bor = b - a > 6; vin.style.display = bor ? '' : 'none'; if (!bor) return;
    const p = [sah.offsetLeft + (a + b) / 2, UST + Math.min(o.yer, o.s1 - 8) + 3], q = [chap ? YON : (el.clientWidth - YON), UST + 34]; vl.setAttribute('d', `M${p[0]} ${p[1]}L${p[0]} ${q[1]}L${q[0]} ${q[1]}`); vd.setAttribute('cx', String(p[0])); vd.setAttribute('cy', String(p[1]));
  }
  function och(id: number): void { tan = id; binoOch(''); panel(); jonli(); kelt(id); }
  const qoyP = (...b: (Node | null)[]): void => { const t = tn.scrollTop, q = panelZ?.id === tan; tn.replaceChildren(...b.filter((x): x is Node => !!x)); tn.scrollTop = q ? t : 0; }, tg = (t: string, fn: () => void, id: string): HTMLElement => h('button', { type: 'button', class: 'tel-tg', id, onclick: fn }, t);
  function panel(): void {
    const e = zonasi(tan), i = (): number => K.els().indexOf(e!); if (!e) { asosiy(); return; }
    const jf = h('button', { type: 'button', class: 'tel-qt', role: 'switch', 'data-juft': '', 'aria-checked': String(K.juft()), onclick: () => { K.juftQoy(!K.juft()); jf.setAttribute('aria-checked', String(K.juft())); } }, h('span', { class: 'm' }, h('b', {}, tr('Ikki tomon birga'))), h('i', { class: 'klt' })), nr = K.narsalar(i());
    qoyP(h('div', { class: 'tel-sr' }, h('h2', {}, tr(TUR[e.t].n)), ib(IK.yop, tr('Yopish'), () => och(0), { id: 'ksYop' })), enChizgich(K, e), nr.length ? h('div', { class: 'tips' }, ...nr.map(n => h('button', { type: 'button', class: 'chcp', 'data-n': n.k, 'aria-pressed': String(n.on), onclick: () => K.belgi(i(), n.k, !n.on) }, tr(n.n)))) : null,
      ...K.bandlar().filter(c => c.st !== 'ok' && K.bandTuri(c.n) === e.t).map(c => bandQator(K, c, null)), jf, h('div', { class: 'tel-amal' }, tg(tr('Ikkiga boʻlish'), () => K.bol(i(), r2(e.w / 2)), 'ksBol'), tg(tr('Olib tashlash'), () => K.ochir(i()), 'ksOchir'))); panelZ = e;
  }
  function asosiy(): void {
    const j = K.jam(), f = r2(j - rl()), mos = Math.abs(f) < 0.005, L = ulush(K.els());
    const bosh = [h('div', { class: 'tel-sr' }, h('h2', { class: mos ? '' : f > 0 ? 'fail' : 'review' }, mos ? `${son(j)} m` : `${son(j)} / ${son(rl())} m`)), mos ? null : h('div', { class: 'tel-amal ksf' }, tg(tr(f > 0 ? 'Sigʻdirish' : 'Toʻldirish'), () => K.sigdir(), 'ksSigdir'), tg(tf('Koʻcha ${n} m', { n: son(j) }), () => K.chegara(), 'ksChegara')),
      h('div', { class: 'ksu' }, h('p', {}, ...L.map(q => h('i', { style: `flex:${q.u};background:${tus(q.c)}` }))), h('p', {}, ...L.map(q => h('span', { style: `flex:${q.u} 0 auto` }, h('b', {}, `${Math.round(q.u * 100)} %`), h('small', {}, q.n)))))];
    const sg = h('div', { class: 'tel-seg ksg', role: 'group', 'aria-label': tr('Boʻlimlar') }, ...([['meyor', 'Meʼyorlar'], ['andoza', 'Andozalar'], ['tarmoq', 'Yer osti']] as [Bolim, string][]).map(([b, t]) => h('button', { type: 'button', 'data-b': b, 'aria-pressed': String(b === bolim), onclick: () => { bolim = b; tn.scrollTop = 0; asosiy(); } }, tr(t)))), en_ = tn.clientWidth - 36;
    let pas: (Node | null)[]; if (bolim === 'meyor') pas = [...toifaTanlov(K), ...bandRoyxat(K, id => och(id))]; else if (bolim === 'andoza') pas = kesimlar(K, tik() ? (en_ - 28) / 2 : en_, guruh, g => { guruh = g; asosiy(); }, () => undefined);
    else { const s = h('button', { type: 'button', class: 'tel-qt', role: 'switch', id: 'ksTarmoq', 'aria-checked': String(U()), onclick: () => K.tarmoq(!U()) }, h('span', { class: 'm' }, h('b', {}, tr('Yer osti tarmoqlari'))), h('i', { class: 'klt' })); pas = [s, quvurRoy(K)]; }
    qoyP(...bosh, sg, ...pas); panelZ = null;
  }
  function kochalar(): void { const g = K.guruhlar().find(q => q.id === 'pj'); if (!g) { och(0); bolim = 'andoza'; asosiy(); return; } O.och([h('div', { class: 'tel-sr' }, h('h2', {}, tr('Loyiha koʻchalari'))), kesimRoyxat(K, g, 420, () => O.yop())]); }
  function menyu(): void {
    const q = (ik: string, t: string, s: string, fn: () => void, id: string): HTMLElement => h('button', { type: 'button', class: 'tel-qt', id, onclick: () => { O.yop(); fn(); } }, svgIcon(ik), h('span', { class: 'm' }, h('b', {}, t), s ? h('small', {}, s) : null));
    O.och([h('div', { class: 'tel-sr' }, h('h2', {}, K.nomi())), q(IK.ulash, tr('Ulashish'), 'PNG', () => void kesimUlash(K, kor), 'ksRasm'), q(isDark() ? IK.quyosh : IK.oy, tr(isDark() ? 'Yorugʻ rejim' : 'Tungi rejim'), '', () => { toggleTheme(); }, 'ksMavzu'), q(IK.ekran, tr('Toʻliq koʻrinish'), tr('Kompyuterdagi ekran, hamma asboblar bilan'), H.toliqKor, 'ksToliq')]);
  }
  function belgilar(): void { orqa.disabled = !K.tarix(); qoll.hidden = !K.qollasaBoladi(); usl.setAttribute('aria-pressed', String(!!K.S().gfx)); nm.textContent = K.nomi(); nk.textContent = [loy, `${son(rl())} m`].filter(Boolean).join(', '); }
  function kir(): void { zt(); zt = yur(620, t => { kX = 60 * (1 - t); chiz(); }); }
  function korinish(v: number): void { if (v === kor || (v > 2 && kor > 2)) return; zt(); kor = v; kX = kY = 0; kz = 1; seg.querySelectorAll<HTMLElement>('[data-v]').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.v! === v))); qat.hidden = !!v; if (v) { tan = 0; binoOch(''); if (qalamda) ql.click(); } palQur(); jonli(); if (v) { kir(); panel(); } }

  /** boshqa kesim olinganda eski zonalar yigʻilib, yangilari ochiladi */
  let oldin: Zona[] = K.els().slice();
  function almashuv(): void {
    morf(); zt(); const a = oldin.map(e => ({ ...e, id: -e.id - 100, W: e.w })), y = K.els().map(e => ({ ...e, W: e.w })), z0 = zm, c0 = zc;
    morf = yur(760, t => { zm = 1 + (z0 - 1) * (1 - t); zc = c0 * (1 - t); EK = []; for (let i = 0; i < Math.max(a.length, y.length); i++) { if (a[i]) EK.push({ ...a[i], w: a[i].W * (1 - t) }); if (y[i]) EK.push({ ...y[i], w: y[i].W * t }); } EK = EK.filter(e => e.w > 0.02); jonli(); }, () => { EK = null; jonli(); });
  }
  const uz = K.tingla((n, oxirgi) => {
    if (n !== 'eni' || oxirgi) belgilar();
    if (n === 'eni') { if (kor) chiz(); else jonli(); if (!tan) { if (oxirgi) asosiy(); } else if (oxirgi && !tn.querySelector('[data-cz=eni]')?.matches(':focus,:active')) panel(); if (oxirgi) oldin = K.els().slice(); return; }
    if (n === 'korinish') { if (!(tan && zonasi(tan))) asosiy(); jonli(); return; }
    if (tan && !zonasi(tan)) tan = 0; if (n === 'kesim') tan = 0; panel(); if (n === 'kesim' && !kor) almashuv(); else { morf(); EK = null; jonli(); } oldin = K.els().slice();
  });
  let burch = tik(); const ro = new ResizeObserver(() => { const b = tik(); el.classList.toggle('tik', b); if (!sah.clientWidth) return; jonli(); if (bino) binoOch(bino); if (b !== burch) { burch = b; panel(); } }); el.classList.toggle('tik', burch); ro.observe(sah);
  const uzT = onTheme(() => window.setTimeout(() => { mk = ''; palQur(); panel(); jonli(); }, 0));
  hisobla(); palQur(); panel(); belgilar(); chiz(); qatorQur(); void document.fonts?.ready.then(() => { if (tirik) chiz(); });
  { const W = K.els(); morf = yur(900, t => { EK = W.map(e => ({ ...e, w: Math.max(0.05, e.w * (0.25 + 0.75 * t)) })); jonli(); }, () => { EK = null; jonli(); }); }   // kirish: koʻcha yoyiladi
  return { dispose: () => { tirik = false; uz(); uzT?.(); ro.disconnect(); zt(); morf(); chetda(null); K.dispose(); el.remove(); } };
}
