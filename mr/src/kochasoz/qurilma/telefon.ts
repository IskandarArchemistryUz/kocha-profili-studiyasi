/**
 * Koʻchasoz telefonda (23.12.2026): tepada kesim, pastida koʻcha 90° burilgan — har zona butun enli qator. Bosilgan qator oʻsha joyda ochiladi:
 * eni chizgʻichda, elementlari va «ikki tomon» yonida. Chapga surish olib tashlaydi, uzoq bosish joyini almashtiradi.
 */
import '../../ui/telefon/telefon.css';
import './qurilma.css';
import { h, svgIcon, toast } from '../../ui/dom';
import { tr, tf } from '../../i18n';
import { isDark, onTheme, toggleTheme } from '../../ui/theme';
import { ib, imo, chizgich, yur } from '../../ui/telefon/qism';
import { tebran } from '../../ui/telefon/barmoq';
import { oyna } from '../../ui/telefon/oyna';
import { TUR, chek, chiz, kanvas, olchov, r2, rang, son, tasma, toza, tus, yol, type Zona } from './chizma';
import { yadro, type Band, type KsHost } from './yadro';
import { IK, bandRoyxat, kesimlar, kesimRoyxat, toifaTanlov, turlar, ulush } from './roy';
import { kattaKesim } from './kesim';
import { kesimUlash } from './ulash';

type Bolim = 'zona' | 'kesim' | 'meyor' | 'andoza';
interface Qator { e: Zona; el: HTMLElement; nom: HTMLElement; iz: HTMLElement; en: HTMLElement; /** hozirgi joyi va boʻyi */ y: number; b: number; /** borishi kerak boʻlgan joyi va boʻyi */ Y: number; B: number; sur: number; kot: boolean; ketdi: boolean; bk: HTMLElement | null }
/** px/m (qatorda), ochiq qatorning boshqaruvi balandligi */
const S = 14;
export interface KsEkran { dispose(): void }

export function ksTelefon(H: KsHost): KsEkran {
  const K = yadro(H), el = h('div', { class: 'tel kst' }); let bolim: Bolim = 'zona', tan = 0, kir = 0, guruh: string | null = null, EK: Zona[] | null = null, X: ((z: number) => number) | null = null, yomon: Record<string, Band> = {}, tox = (): void => undefined, morf = (): void => undefined;
  const kes = h('canvas'), kesQ = h('div', { class: 'kesq', role: 'img', 'aria-label': tr('Koʻcha kesimi') }, kes), jami = h('div', { class: 'jami' }), rcv = h('canvas'), ich = h('div', { class: 'zich' }, rcv), roy = h('div', { class: 'zroy' }, ich), sahna = h('div', { class: 'kss' }, kesQ, jami, roy), bet = h('div', { class: 'bbet', hidden: true });
  const nm = h('b'), nk = h('small'), orqa = ib(IK.orqaga, tr('Qaytarish'), () => { K.qayt(); }, { id: 'ksOrqaga' }), qoll = h('button', { type: 'button', class: 'tel-tg q kich', id: 'ksQolla', hidden: true, onclick: () => { K.qolla(); tebran(18); toast(tr('Master rejaga qoʻllandi')); tugmalar(); } }, tr('Qoʻllash'));
  const ust = h('header', { class: 'tel-ust' }, ib(IK.chap, tr('Orqaga'), () => H.chiqish(), { id: 'ksOrqa' }), h('button', { type: 'button', class: 'tel-nom', onclick: () => kochalar() }, nm, nk), orqa, qoll, ib(IK.nuqta, tr('Yana'), () => menyu(), { id: 'ksMenyu' }));
  const past = h('nav', { class: 'tel-past', 'aria-label': tr('Boʻlimlar') }, ...([['zona', 'Zonalar', IK.qatlam], ['kesim', 'Kesim', IK.kesim], ['meyor', 'Meʼyorlar', IK.meyor], ['andoza', 'Andozalar', IK.andoza]] as [Bolim, string, string][]).map(([k, t, ik]) => h('button', { type: 'button', 'data-b': k, 'aria-current': 'false', onclick: () => tanla(k) }, h('span', { class: 'ik' }, svgIcon(ik), h('span', { class: 'tel-son', hidden: true })), h('span', {}, tr(t)))));
  el.append(sahna, bet, ust, past); H.root.append(el);
  const O = oyna(el), KK = kattaKesim(K, () => tan, v => void kesimUlash(K, v)), W = (): number => el.clientWidth || innerWidth; let loy = ''; void H.loyihaNomi().then(n => { loy = n; jamiQur(); });

  /* ---------- kesim ---------- */
  function kesim(): void {
    const w = kesQ.clientWidth, b = kesQ.clientHeight; if (!w || !b) return; const E = EK ?? K.els(), V = K.hisob({ U: [] }, E), rl = Math.max(K.S().rl, K.jam(E)), px = V.kpx, x0 = V.kx0, g = b - 30, c = kanvas(kes, w, b); let k = w / ((rl + 5.2) * px); if ((V.kg - 34) * k > g - 6) k = (g - 6) / (V.kg - 34);
    const M = k * px, ox = w / 2 - (x0 + rl * px / 2) * k, F = (z: number): number => ox + (x0 + z * px) * k; X = F; let x = 0;
    for (const e of E) { if (e.id === tan) { c.fillStyle = rang(el, '--kz'); c.globalAlpha = 0.13; c.fillRect(F(x), 0, e.w * M, g); c.globalAlpha = 1; } x += e.w; }
    chiz(c, V, { k, x: ox, y: g - V.kg * k, qat: toza(V.kg, false) }); c.fillStyle = rang(el, '--surface'); c.fillRect(0, g + 6, w, 40); olchov(c, el, E, F, M, g + 6, tan);
  }
  imo(kesQ, { teg: ev => { if (!X) return; const p = ev.clientX - kesQ.getBoundingClientRect().left; let x = 0; for (const e of K.els()) { if (p >= X(x) && p < X(x + e.w)) { och(e.id, true); return; } x += e.w; } } });

  /* ---------- qatorlar ---------- */
  const Q = new Map<number, Qator>(), qb = (e: Zona): number => Math.round(chek(e.w * S, 46, 116));
  function qatorYig(e: Zona): Qator {
    const nom = h('b'), iz = h('small'), en = h('span', { class: 'en' }), r = h('div', { class: 'zq', role: 'button', tabindex: 0 }, h('span', { class: 'znm' }, nom, iz), en, h('span', { class: 'zoch' }, svgIcon(IK.ochir)));
    const q: Qator = { e, el: r, nom, iz, en, y: 0, b: 0, Y: 0, B: 0, sur: 0, kot: false, ketdi: false, bk: null }; ich.append(r);
    r.addEventListener('keydown', k => { if (k.target !== r) return; if (k.key === 'Enter' || k.key === ' ') { k.preventDefault(); och(tan === q.e.id ? 0 : q.e.id); } else if (k.key === 'Delete') K.ochir(K.els().indexOf(q.e)); }); harakat(q); return q;
  }
  /** bosish — ochish, chapga surish — olib tashlash, uzoq bosish — joyini almashtirish */
  function harakat(q: Qator): void {
    const r = q.el; let t = 0, x0 = 0, y0 = 0, hol: '' | 'bos' | 'sur' | 'kot' = '', ey = 0, id = -1, boshi = 0;
    const ushla = (): void => { try { r.setPointerCapture(id); } catch { /* */ } };
    const tugat = (e: PointerEvent): void => {
      if (e.pointerId !== id) return; clearTimeout(t); const eski = hol; hol = ''; id = -1;
      if (eski === 'bos' && e.type === 'pointerup') { och(tan === q.e.id ? 0 : q.e.id); return; }
      if (eski === 'sur') { if (q.sur < -96 && e.type === 'pointerup' && K.els().length > 1) { tebran(8); const n = tr(TUR[q.e.t].n); K.ochir(K.els().indexOf(q.e)); toast(tf('${n} olib tashlandi', { n })); } const a = q.sur; r.classList.remove('uch'); yur(220, z => { q.sur = a * (1 - z); joyla(); }); }
      if (eski === 'kot') { r.classList.remove('kot'); q.kot = false; const hoz = KT.indexOf(q.e); KT = []; if (hoz !== boshi) K.kochir(boshi, hoz); else { hisobY(); oqim(260); } }
    };
    // belgi bosilganda jonlanib almashadi, shuning uchun `closest` emas, bosilgan paytdagi yoʻl tekshiriladi
    r.addEventListener('pointerdown', e => { if (q.bk && e.composedPath().includes(q.bk) || e.button > 0 || id >= 0 || KT.length) return; id = e.pointerId; x0 = e.clientX; y0 = e.clientY; hol = 'bos'; clearTimeout(t); t = window.setTimeout(() => { if (hol !== 'bos') return; hol = 'kot'; tebran(12); if (tan) { tan = 0; yangila(200); kesim(); } KT = K.els().slice(); boshi = KT.indexOf(q.e); q.kot = true; ey = q.y; r.classList.add('kot'); ushla(); joyla(); }, 380); });
    r.addEventListener('pointermove', e => {
      if (e.pointerId !== id) return; const dx = e.clientX - x0, dy = e.clientY - y0;
      if (hol === 'bos' && Math.hypot(dx, dy) > 8) { clearTimeout(t); if (Math.abs(dx) > Math.abs(dy) * 1.2 && dx < 0) { hol = 'sur'; ushla(); } else hol = ''; }
      if (hol === 'sur') { q.sur = Math.min(0, dx); r.classList.toggle('uch', q.sur < -96); joyla(); }
      if (hol === 'kot') { q.y = ey + dy; const i = KT.indexOf(q.e), m = q.y + q.b / 2, yu = KT[i - 1] && Q.get(KT[i - 1].id), ps = KT[i + 1] && Q.get(KT[i + 1].id), j = yu && m < yu.Y + yu.B / 2 ? i - 1 : ps && m > ps.Y + ps.B / 2 ? i + 1 : i; if (j !== i) { KT.splice(j, 0, KT.splice(i, 1)[0]); tebran(3); hisobY(); oqim(200); EK = KT; kesim(); EK = null; } else joyla(); }
    });
    r.addEventListener('pointerup', tugat); r.addEventListener('pointercancel', tugat); r.addEventListener('contextmenu', e => e.preventDefault());
    r.addEventListener('touchmove', e => { if ((hol === 'kot' || hol === 'sur') && e.cancelable) e.preventDefault(); }, { passive: false });
  }
  /** koʻchirilayotgan paytdagi tartib: holat faqat barmoq koʻtarilganda yoziladi */
  let KT: Zona[] = [], ichB = 0; const tartib = (): Zona[] => (KT.length ? KT : K.els());
  const och0 = (e: Zona): number => (K.narsalar(K.els().indexOf(e)).length ? 172 : 122);
  function hisobY(): void { let y = 0; for (const e of tartib()) { const q = Q.get(e.id); if (!q) continue; q.Y = y; q.B = qb(e) + (e.id === tan ? och0(e) : 0); y += q.B; } ichB = y + 12; }
  function joyla(): void { for (const q of Q.values()) { q.el.style.transform = `translate(${q.sur}px,${q.y.toFixed(1)}px)`; q.el.style.height = `${Math.max(0, q.b)}px`; q.el.style.opacity = q.b < 20 ? String(q.b / 20) : ''; } reja(); }
  function oqim(ms: number): void {
    tox(); const a = new Map([...Q].map(([k, q]) => [k, [q.y, q.b]])); ich.style.height = `${ichB}px`;
    tox = yur(ms, t => { for (const [k, q] of Q) { const s = a.get(k) ?? [q.Y, 0]; q.b = s[1] + (q.B - s[1]) * t; if (!q.kot) q.y = s[0] + (q.Y - s[0]) * t; } joyla(); }, () => { for (const [k, q] of Q) if (q.ketdi) { q.el.remove(); Q.delete(k); } });
  }
  function reja(): void {
    const w = ich.clientWidth; if (!w) return; const c = kanvas(rcv, w, Math.max(ichB, roy.clientHeight)), E = tartib(), o = E.length / 2, L: { e: Zona; q: Qator; b: number; i: number }[] = []; let kt: typeof L[number] | null = null;
    E.forEach((e, i) => { const q = Q.get(e.id); if (!q) return; const x = { e, q, b: Math.min(q.b, e.id === tan ? qb(e) : q.b), i }; if (q.kot) kt = x; else L.push(x); }); for (const q of Q.values()) if (q.ketdi) L.push({ e: q.e, q, b: q.b, i: 0 });
    const qat = (x: typeof L[number], t: number, usti: boolean, ch: number): void => { c.save(); c.beginPath(); c.rect(0, x.q.y - ch, w, x.b + ch * 2); c.clip(); tasma(c, x.e, w, x.q.y, x.b, 172, w - 66, t, usti, usti ? '' : E[x.i + 1]?.t ?? '', x.i >= o); c.restore(); };
    L.forEach(x => qat(x, kir, false, 0)); L.forEach(x => { if (!x.q.ketdi) qat(x, kir, true, 14); });
    c.fillStyle = tus('#2f2e2b'); L.forEach(x => { const n = E[x.i + 1]; if (n && !x.q.ketdi && yol(n.t) !== yol(x.e.t)) c.fillRect(0, x.q.y + x.q.b - 0.8, w, 1.6); });
    if (kt) { const x = kt as typeof L[number]; qat(x, 1, false, 0); qat(x, 1, true, 0); c.strokeStyle = rang(el, '--kz'); c.lineWidth = 2.5; c.strokeRect(1.2, x.q.y + 1, w - 2.4, x.b - 2); }
  }
  function holatYoz(q: Qator): void { const e = q.e, n = yomon[e.t], nn = tr(TUR[e.t].n); q.nom.textContent = nn; q.en.textContent = son(e.w); q.el.setAttribute('aria-label', `${nn}, ${son(e.w)} m`); q.el.setAttribute('aria-expanded', String(e.id === tan)); q.el.style.setProperty('--qh', `${qb(e)}px`); q.el.classList.toggle('yom', !K.mosmi(e)); q.el.classList.toggle('dqt', !!n); q.iz.textContent = n && e.id === tan ? tf('${n}, hozir ${v}', { n: tr(n.n), v: tr(n.v) }) : ''; q.iz.style.setProperty('--zr', tus(TUR[e.t].c)); }
  function yangila(ms = 340): void {
    const E = K.els(), bor = new Set(E.map(e => e.id)); if (tan && !bor.has(tan)) tan = 0;
    E.forEach((e, i) => { let q = Q.get(e.id); if (!q) { Q.set(e.id, q = qatorYig(e)); q.y = E.slice(0, i).reduce((a, z) => a + (Q.get(z.id)?.B ?? qb(z)), 0); } q.e = e; q.ketdi = false; holatYoz(q); });
    for (const [k, q] of Q) { if (!bor.has(k)) { q.ketdi = true; q.B = 0; q.el.classList.remove('ochiq'); q.el.inert = true; } const oc = k === tan; q.el.classList.toggle('ochiq', oc); if (q.bk) { q.bk.remove(); q.bk = null; } if (oc) q.el.append(q.bk = boshqaruv(q.e)); }
    hisobY(); oqim(ms); jamiQur(); tugmalar();
  }
  const tugmalar = (): void => { orqa.disabled = !K.tarix(); qoll.hidden = !K.qollasaBoladi(); };
  function och(id: number, kor = false): void {
    if (bolim !== 'zona') tanla('zona'); tan = id; yangila(); kesim(); const q = Q.get(id); if (!q) return; const y = Math.max(0, Math.min(q.Y - 40, q.Y + q.B - roy.clientHeight + 24 > q.Y - 40 ? q.Y : q.Y - 40));
    if (kor || q.Y + q.B > roy.scrollTop + roy.clientHeight || q.Y < roy.scrollTop) { const a = roy.scrollTop; yur(300, t => { roy.scrollTop = a + (y - a) * t; }); }
  }
  function boshqaruv(e: Zona): HTMLElement {
    const i0 = (): number => K.els().indexOf(e), juft = ib(IK.juft, tr('Ikki tomon birga'), () => { K.juftQoy(!K.juft()); juft.setAttribute('aria-pressed', String(K.juft())); }, { 'data-juft': '', 'aria-pressed': String(K.juft()) });
    return h('div', { class: 'zbk' }, enChizgich(K, e), juft, ib(IK.ochir, tr('Olib tashlash'), () => K.ochir(i0()), { 'data-ochir': '' }), h('div', { class: 'chtp' }, ...K.narsalar(i0()).map(n => h('button', { type: 'button', class: 'chcp', 'data-n': n.k, 'aria-pressed': String(n.on), onclick: () => K.belgi(i0(), n.k, !n.on) }, tr(n.n)))),
      plus('t', 'ust', tr('Yuqorisiga zona qoʻshish'), () => qoshish(i0())), plus('p', 'past', tr('Pastiga zona qoʻshish'), () => qoshish(i0() + 1)));
  }
  function plus(c: string, d: string, nom: string, fn: () => void): HTMLElement { return h('button', { type: 'button', class: `zqs ${c}`, 'data-qosh': d, 'aria-label': nom, onclick: fn }, svgIcon(IK.qosh)); }
  function qoshish(i: number): void { O.och([h('div', { class: 'tel-sr' }, h('h2', {}, tr('Nima qoʻshamiz?'))), turlar(t => { O.yop(); const e = K.qosh(t, i); window.setTimeout(() => och(e.id, true), 60); })]); }

  /* ---------- koʻcha eni ---------- */
  function jamiQur(): void {
    const j = K.jam(), rl = K.S().rl, f = r2(j - rl), mos = Math.abs(f) < 0.005; jami.classList.toggle('nom', !mos); nm.textContent = K.nomi(); nk.textContent = [loy, `${son(rl)} m`].filter(Boolean).join(', ');
    jami.replaceChildren(...(mos ? [h('b', {}, `${son(rl)} m`), ...ulush(K.els()).map(q => h('span', {}, `${q.n} ${Math.round(q.u * 100)} %`))] : [h('b', { class: f > 0 ? 'fail' : 'review' }, `${son(j)} / ${son(rl)} m`), h('span', { class: 'bosh' }), h('button', { type: 'button', class: 'chcp', id: 'ksSigdir', onclick: () => K.sigdir() }, tr(f > 0 ? 'Sigʻdirish' : 'Toʻldirish')), h('button', { type: 'button', class: 'chcp', id: 'ksChegara', onclick: () => K.chegara() }, tf('Koʻcha ${n} m', { n: son(j) }))]));
  }

  /* ---------- meʼyorlar, tayyor kesimlar ---------- */
  function meyorHisob(): void { const T = K.bandlar(), Y = T.filter(c => c.st === 'bad'); yomon = {}; for (const c of Y) { const t = K.bandTuri(c.n); if (t) yomon[t] = c; } const s = past.querySelector<HTMLElement>('[data-b=meyor] .tel-son')!; s.hidden = !Y.length; s.textContent = String(Y.length); }
  function qoy(...b: HTMLElement[]): void { const t = bet.scrollTop; bet.replaceChildren(...b); bet.scrollTop = t; }
  const meyorlar = (): void => qoy(h('h2', {}, tr('Meʼyorlar')), ...toifaTanlov(K), ...bandRoyxat(K, id => och(id, true)));
  const andozalar = (): void => qoy(h('h2', {}, tr('Andozalar')), ...kesimlar(K, W() - 32, guruh, g => { guruh = g; bet.scrollTop = 0; andozalar(); }, () => tanla('zona')));
  function kochalar(): void { const G = K.guruhlar(), g = G.find(q => q.id === 'pj'); if (!g) { tanla('andoza'); return; } O.och([h('div', { class: 'tel-sr' }, h('h2', {}, tr('Loyiha koʻchalari'))), kesimRoyxat(K, g, W() - 32, () => { O.yop(); tanla('zona'); })]); }
  function menyu(): void {
    const q = (ik: string, t: string, s: string, fn: () => void, id: string): HTMLElement => h('button', { type: 'button', class: 'tel-qt', id, onclick: () => { O.yop(); fn(); } }, svgIcon(ik), h('span', { class: 'm' }, h('b', {}, t), s ? h('small', {}, s) : null));
    O.och([h('div', { class: 'tel-sr' }, h('h2', {}, K.nomi())), q(IK.ulash, tr('Ulashish'), 'PNG', () => void kesimUlash(K, 0), 'ksRasm'), q(isDark() ? IK.quyosh : IK.oy, tr(isDark() ? 'Yorugʻ rejim' : 'Tungi rejim'), '', () => { toggleTheme(); }, 'ksMavzu'), q(IK.ekran, tr('Toʻliq koʻrinish'), tr('Kompyuterdagi ekran, hamma asboblar bilan'), H.toliqKor, 'ksToliq')]);
  }

  function tanla(b: Bolim): void {
    bolim = b; past.querySelectorAll('button').forEach(q => q.setAttribute('aria-current', q.dataset.b === b ? 'page' : 'false')); bet.hidden = b === 'zona'; sahna.inert = b !== 'zona'; bet.className = `bbet b-${b}`; bet.scrollTop = 0;
    if (b === 'zona') { bet.replaceChildren(); yangila(0); kesim(); } else if (b === 'kesim') { bet.replaceChildren(KK.el); KK.qayta(); } else if (b === 'meyor') meyorlar(); else andozalar();
  }
  /** boshqa kesim olinganda eski zonalar yigʻilib, yangilari ochiladi */
  let oldin: Zona[] = K.els().slice();
  function almashuv(): void {
    morf(); const a = oldin.map(e => ({ ...e, id: -e.id, W: e.w })), y = K.els().map(e => ({ ...e, W: e.w, w: 0 })); tan = 0; kir = 0;
    morf = yur(760, t => { kir = t; EK = []; for (let i = 0; i < Math.max(a.length, y.length); i++) { if (a[i]) EK.push({ ...a[i], w: a[i].W * (1 - t) }); if (y[i]) EK.push({ ...y[i], w: y[i].W * t }); } EK = EK.filter(e => e.w > 0.02); kesim(); reja(); }, () => { EK = null; kir = 1; kesim(); reja(); });
  }
  const uz = K.tingla((n, oxirgi) => {
    meyorHisob();
    if (n === 'eni') { for (const e of K.els()) { const q = Q.get(e.id); if (q) holatYoz(q); } if (bolim === 'zona') { tox(); hisobY(); for (const q of Q.values()) { q.y = q.Y; q.b = q.B; } ich.style.height = `${ichB}px`; joyla(); kesim(); } jamiQur(); if (oxirgi) tugmalar(); oldin = K.els().slice(); return; }
    if (n === 'korinish') { jamiQur(); tugmalar(); for (const e of K.els()) { const q = Q.get(e.id); if (q) holatYoz(q); } if (bolim === 'zona') kesim(); else if (bolim === 'kesim') KK.chiz(); else if (bolim === 'meyor') meyorlar(); return; }
    if (n === 'kesim') almashuv(); yangila(); kesim(); if (bolim === 'meyor') meyorlar(); else if (bolim === 'kesim') { if (n === 'kesim') KK.qayta(); else KK.chiz(); } oldin = K.els().slice();
  });
  const ro = new ResizeObserver(() => { kesim(); reja(); if (bolim === 'kesim') KK.qayta(); }); ro.observe(sahna);
  const uzT = onTheme(() => window.setTimeout(() => { kesim(); yangila(0); if (bolim === 'kesim') KK.chiz(); else if (bolim === 'meyor') meyorlar(); else if (bolim === 'andoza') andozalar(); }, 0));
  meyorHisob(); tanla('zona'); void document.fonts?.ready.then(() => kesim()); yur(1000, t => { kir = t; reja(); });
  return { dispose: () => { uz(); uzT?.(); ro.disconnect(); tox(); morf(); KK.dispose(); K.dispose(); el.remove(); } };
}

/** zona eni chizgʻichi: qadami 5–25 sm emas, zona turiga mos (ingichka zonada 0,1 m, kengida 0,25 m); meʼyor oraligʻi tasmada yashil */
export function enChizgich(K: ReturnType<typeof yadro>, e: Zona, kat = 15): HTMLElement {
  const T = TUR[e.t], q = e.w < 1 || T.m[0] * 4 % 1 ? 0.1 : 0.25, mx = Math.max(T.m[1], Math.ceil(e.w * 1.2)), m = K.meyor(e.t); let bir = true;
  return chizgich({ min: Math.round(T.m[0] / q), max: Math.round(mx / q), v: e.w / q, kat, har: q === 0.1 ? 5 : 4, me: m ? [m[0] / q, m[1] / q] : undefined, id: 'eni', nom: tf('${n} eni', { n: tr(T.n) }), birlik: 'm', yoz: v => son(v * q), ozgar: (v, oxirgi) => { const w = r2(v * q); if (Math.abs(w - e.w) < 0.001 && !oxirgi) return; if (bir) { if (Math.abs(w - e.w) < 0.001) return; K.saqla(); bir = false; } K.eni(K.els().indexOf(e), w, oxirgi); if (oxirgi) bir = true; } });
}
