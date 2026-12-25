/** Binokor telefonda (23.12.2026): binoni qoʻlda aylantirib koʻrish. Fasad, hajm va reja bitta kamera yoyida; qavat lift bilan ochiladi; katak bosilsa, turi va oʻlchami shu yerda oʻzgaradi. */
import '../../ui/telefon/telefon.css';
import './qurilma.css';
import { tr, tf } from '../../i18n';
import { h, svgIcon, toast } from '../../ui/dom';
import { isDark, toggleTheme } from '../../ui/theme';
import { kutYoz, sokin } from '../../ui/kolba';
import { parda } from '../../ui/parda';
import { ib, varaq } from '../../ui/telefon/qism';
import { tebran, type Nq } from '../../ui/telefon/barmoq';
import { oyna } from '../../ui/telefon/oyna';
import { toliqTanla } from '../../ui/telefon/qurilma';
import { izohForma, izohNishon, izohOqim } from '../../bogshunos/qurilma/izoh';
import { kartaRasmi, ombori, yukla, type Dvijok } from './dvijok';
import { model, son, type Chet, type Holat, type Joy, type Model, type Taklif, type Tegish, type Tek } from './model';
import { sahna, type Sahna } from './sahna';
import { binIzoh, IZOH_SOZ, mrLoyiha, projectHref } from './izoh';
import { buyruqP, IK, juft, katakP, lift, qatorT, qoplamaP, seg, segQoy, taklifP, tekJoy, tekP, tekQator, tugma, xonaOp, xonaP, xonaTan, yoy, type XonaH } from './qism';

type Bolim = 'bino' | 'xona' | 'tek' | 'buy';
const UST = 52, PAST = 64;
export async function binTelefon(root: HTMLElement): Promise<{ dispose(): void }> {
  const el = h('div', { class: 'tel bktl kutda' }), pan = h('div', { class: 'bkpan', id: 'binPan' }), kut = h('div', { class: 'bkkut' }, kutYoz(tr('Yuklanmoqda…'))), O = oyna(el); root.classList.add('bin-qur'); root.append(el);
  const nm = h('b', { 'data-notr': '' }), nk = h('small'), qb = ib(IK.orqaga, tr('Qaytarish'), () => { const t = m?.qaytar(); if (t) { tebran(8); toast(tf('Qaytarildi: ${n}', { n: t })); } }, { id: 'binQaytar', disabled: '' }), chiqish = (): void => { const p = mrLoyiha(); location.href = p ? projectHref(p) : './binokor.html'; };
  const ust = h('header', { class: 'tel-ust' }, ib(IK.chap, tr('Orqaga'), chiqish, { id: 'binOrqa' }), h('div', { class: 'tel-nom', id: 'binNom' }, nm, nk), qb, ib(IK.nuqta, tr('Yana'), () => menyu(), { id: 'binMenyu' }));
  const tson = h('span', { class: 'tel-son', hidden: true }), past = h('nav', { class: 'tel-past', 'aria-label': tr('Boʻlimlar') }, ...([['bino', 'Bino', IK.bino], ['xona', 'Xonalar', IK.xona], ['tek', 'Tekshiruv', IK.tek], ['buy', 'Buyruq', IK.buyruq]] as [Bolim, string, string][]).map(([k, t, ik]) => h('button', { type: 'button', 'data-b': k, 'aria-current': 'false', onclick: () => tanla(k) }, h('span', { class: 'ik' }, svgIcon(ik), k === 'tek' ? tson : null), h('span', {}, tr(t)))));
  const nish = h('div', { class: 'tel-nishonlar' }); el.append(nish, pan, ust, past, kut);
  let m: Model | null = null, s: Sahna | null = null, bol: Bolim = 'bino', karta: (() => void) | null = null, kNom = '', T: { S: Holat } | null = null, xp: { yoz(): void } | null = null, tk = 'me', ochildi = false, ts = 0; const X: XonaH = { q: 2, uy: 0, xona: null, dev: null };

  /* ---------- varaqlar: karta (ustki) va boʻlim varagʻi ---------- */
  const us = varaq(el, 0, (b, q) => { if (q && b <= 47 && karta) yopq(); }), vr = varaq(el, PAST, (b, q) => { if (q && b < 80 && (bol === 'tek' || bol === 'buy')) tanla('bino'); }); us.el.classList.add('usta'); us.el.hidden = vr.el.hidden = true;
  let pastB = 0; const chet = (): Chet => ({ tepa: UST + 10, past: pastB + 8, chap: 14, ong: 46 }), panB = (): number => PAST + (pan.offsetHeight || 120);
  function och(q: HTMLElement[], nom: string, yopildi: () => void): number { const e = karta; karta = null; e?.(); karta = yopildi; kNom = nom; const D = h('div', { class: 'tel-tn bkolch' }, ...q); el.append(D); const b = Math.min(D.scrollHeight + 22, Math.round(el.clientHeight * .7)); D.remove(); us.el.hidden = false; us.el.dataset.k = nom; el.classList.add('kartada'); us.qoy(q, [44, b], 1); pastB = b; s?.joyla(); return b; }
  function yopq(): void { const f = karta; if (!f) return; karta = null; kNom = ''; us.el.hidden = true; el.classList.remove('kartada'); s!.belgi([]); pastB = bol === 'tek' || bol === 'buy' ? vr.bal() + PAST : panB(); f(); s!.joyla(); }
  const esc = (e: KeyboardEvent): void => { if (e.key === 'Escape' && karta && !O.ochiq()) yopq(); }; addEventListener('keydown', esc);

  /* ---------- sahna ---------- */
  const lf = lift(v => { if (bol === 'xona' && !v) { lf.qoy(s!.cam.q); return; } const c = s!.cam; if (bol === 'xona') { s!.qavat(v); xonaKor(); return; } c.q = v; s!.burchak(v ? (c.a < 20 ? 46 : c.a) : c.a > 60 ? 34 : c.a, 520); matn(); }); lf.el.id = 'binLift'; el.append(lf.el);
  const yo = yoy((a, ox) => { if (a > 82 && ox) { tanla('xona'); return; } s!.burchak(a, ox ? 220 : 0, !ox); matn(); }, a => { if (a === 90) tanla('xona'); else { s!.burchak(a, 640); matn(); } });
  function kadr(): void {
    if (!s || !m) return; const B = el.clientHeight, n = m.E.BP.nQ(T?.S ?? m.S), a = UST + 26, b = B - panB() - 20, d = Math.min(38, (b - a) / n), o = (a + b) / 2, fs = s.ortomi(); let Y = (q: number): number => o + (n / 2 - q + .5) * d;
    if (fs) { const H = Array.from({ length: n + 1 }, (_, i) => s!.sathY(i + 1)); if (H.every((y, i) => !i || H[i - 1] - y > 21)) Y = q => (H[q - 1] + H[q]) / 2; } lf.joyla(Y); lf.el.classList.toggle('fs', fs); yo.qoy(s.burchagi());
    for (const z of N) { const p = karta || bol === 'xona' ? null : s.ekranda(z.j), k = !!p && p[1] > 62 && p[1] < B - pastB; z.el.hidden = !k; if (k) z.el.style.transform = `translate(${p![0].toFixed(1)}px,${p![1].toFixed(1)}px)`; }
  }
  function teg(t: Tegish | null, _p: Nq): void { if (T || bol === 'tek' || bol === 'buy') { if (karta && !T) yopq(); return; } if (t?.t === 'qavat') { tanla('xona'); return; } if (t && /katak|balkon|element/.test(t.t) && t.f && t.q && t.o) { if (t.f !== 'K' && t.f !== 'H') { yopq(); return; } katak({ f: t.f, q: t.q, o: t.o }); return; } if (karta) yopq(); }
  function uzun(t: Tegish): void {
    if (T || !/katak|balkon|element/.test(t.t) || !t.f || !t.q || !t.o || !m) return; const j: Joy = { f: t.f, q: t.q, o: t.o }, M = m; s!.belgi([j]); const bajar = (f: () => string, ok: string) => () => { O.yop(); const x = f(); toast(x || ok); if (!x) tebran(10); };
    O.och([h('div', { class: 'tel-sr' }, h('h2', {}, tf('${n}-qavat', { n: j.q }))), qatorT(tr('Nusxa olish'), IK.nusxa, 'binNusxa', bajar(() => M.nusxa(j), tr('Nusxa olindi'))), M.nusxaBor() ? qatorT(tr('Qoʻyish'), IK.qoyish, 'binQoyish', bajar(() => M.qoyish(j), tr('Qoʻyildi')), M.nusxaBor()) : null, qatorT(tr('Yoniga takrorlash'), IK.takror, 'binTakror', bajar(() => M.takror(j), tr('Takrorlandi'))), mrLoyiha() ? qatorT(tr('Izoh qoldirish'), IK.savol, 'binIzohYoz', () => { O.yop(); izohYoz(j); }) : null], () => { if (!karta) s!.belgi([]); });
  }

  /* ---------- Bino ---------- */
  const bT = h('b', { id: 'binQavat' }), bS = h('small', { id: 'binMaydon' }), tsg = seg([['K', tr('Koʻcha')], ['H', tr('Hovli')]], 'K', tr('Fasad tomoni'), f => s!.tomon(f as 'K' | 'H')), qpb = h('button', { type: 'button', class: 'tel-ib', id: 'binQop', 'aria-label': tr('Fasad'), onclick: () => qoplama() }, svgIcon(IK.qop));
  const binoP = (): void => { pan.replaceChildren(h('div', { class: 'bkb' }, yo.el, h('div', { class: 'bkm' }, h('div', { class: 'bks' }, bT, bS), h('div', { class: 'bkt' }, tsg, qpb)))); matn(); };
  function matn(): void { if (!m || !s) return; const n = m.sonlar(), q = s.cam.q; nm.textContent = m.E.VR.loyihasi(m.S) || tr('Bino'); nk.textContent = tf('${a} × ${b} m, boʻyi ${c} m', { a: son(n.w, 1), b: son(n.d, 1), c: son(n.b, 1) }); qb.disabled = !m.qaytarsa(); segQoy(tsg, s.cam.f); if (q) { bT.textContent = tf('${n}-qavat', { n: q }); const R = m.reja(q); bS.textContent = q === 1 ? `${son(R.m, 0)} m²` : `${tf('${n} xonadon', { n: R.uy.length })}, ${son(R.m, 0)} m²`; } else { bT.textContent = tf('${n} qavat', { n: n.n }); bS.textContent = `${son(n.um, 0)} m², ${tf('${n} xonadon', { n: n.uy })}`; } }
  const uyga = (): void => { s!.cam.q = 0; lf.qoy(0); s!.burchak(34, 560); };
  function qoplama(): void { s!.cam.q = 0; lf.qoy(0); och(qoplamaP(m!, { keng: false, xabar: toast }), 'qop', () => { s!.quyuq(.1); if (bol === 'bino') s!.burchak(34); }); s!.quyuq(.62); s!.burchak(Math.min(34, s!.cam.a), 480); }
  function katak(j: Joy): void { lf.qoy(0); tebran(6); och(katakP(m!, j, { keng: false, belgi: L => s!.belgi(L), xabar: toast }), 'katak', () => { uyga(); }); s!.katakka(j); }

  /* ---------- Xonalar ---------- */
  function xonaKor(): void { const q = s!.cam.q; xonaTan(m!, X, q); const p = xonaP(m!, X, q, { keng: false, xabar: toast, tanla: () => xonaKor() }); xp = p; pan.replaceChildren(...p.el); pastB = panB(); s!.rejaBelgi(X.xona, X.dev); s!.reja(true, q === 1 ? -1 : X.uy); }
  let DJ: ReturnType<Model['jonli']> | null = null, dv = 0, dy = false; const dst = h('i', { class: 'bkdst', hidden: true, html: '' }, svgIcon('<path d="M7 9.5h10M7 14.5h10M9 6l3-3 3 3M9 18l3 3 3-3"/>')); el.append(dst);
  function dastakQoy(): void { const p = bol === 'xona' ? s?.dastakJoy() : null; dst.hidden = !p || !!karta; if (p) dst.style.transform = `translate(${p[0].toFixed(1)}px,${p[1].toFixed(1)}px) rotate(${dy ? 90 : 0}deg)`; }
  const dastak = {
    bos: (p: Nq): boolean => { const d = s?.dastakJoy(); if (!d || !X.dev || Math.hypot(p.x - d[0], p.y - d[1]) > 30) return false; const r = m!.reja(X.q).xona.find(x => x.n === X.xona)!; dv = r.net; DJ = m!.jonli(v => xonaOp(m!, X, v)); return true; },
    sur: ([x, y]: [number, number]): void => { const r = m!.reja(X.q).xona, a = r.find(q => q.n === X.xona)!, z = r.find(q => q.n === m!.boshqa(a.n, X.dev!, X.q)); if (!z) return; const yot = Math.abs(a.y - z.y) > Math.abs(a.x - z.x), uz = yot ? Math.max(...a.p.map(p => p.x)) - Math.min(...a.p.map(p => p.x)) : Math.max(...a.p.map(p => p.y)) - Math.min(...a.p.map(p => p.y)); dv += (yot ? y * Math.sign(z.y - a.y) : x * Math.sign(z.x - a.x)) * uz / 1e6; DJ!.qoy(Math.round(dv * 2) / 2); xp?.yoz(); },
    qoy: (): void => { DJ?.tugadi(); DJ = null; xonaKor(); },
  };

  /* ---------- Tekshiruv ---------- */
  function varaqO(q: HTMLElement[], n: number[]): void { vr.el.hidden = false; vr.qoy(q, n, 0); pastB = PAST + Math.round((el.clientHeight - PAST) * n[0]); }
  function tekKor(): void {
    const L = m!.tekshiruv(), I = Z.ochiq(), sg = seg([['me', tr('Meʼyor')], ['iz', I.length ? tf('Izohlar: ${n}', { n: I.length }) : tr('Izohlar')]], tk, tr('Tekshiruv'), k => { tk = k; tekKor(); });
    varaqO([h('div', { class: 'tel-sr' }, h('h2', {}, tr('Tekshiruv')), mrLoyiha() ? sg : null), ...(tk === 'me' ? L.map(t => tekQator(t, () => tekOch(t))) : Z.I.sabab() ? [Z.I.tosiq()] : Z.hammasi().length ? Z.hammasi().map(z => h('button', { type: 'button', class: 'tel-qt', onclick: () => izohOch(z.q.c.cid) }, h('span', { class: 'm' }, h('b', {}, z.q.c.body), h('small', {}, tf('${n}-qavat', { n: z.j.q }))), z.q.c.resolved ? svgIcon(IK.ok) : null)) : [h('p', { class: 'tel-nt' }, tr('Hali izoh yoʻq. Fasaddagi katakni bosib turing.'))])], [.46, .86]); s!.cam.q = 0; lf.qoy(0); s!.burchak(34, 560); s!.joyla();
  }
  function tekOch(t: Tek): void {
    if (t.id === 'xona' && t.ok === false && t.xona != null) { X.xona = t.xona; s!.cam.q = t.q ?? 2; X.uy = Math.max(0, m!.reja(t.q ?? 2).xona.find(r => r.n === t.xona)?.u ?? 0); tanla('xona'); return; }
    const J = tekJoy(t, m!.sonlar().n); och(tekP(t, { tuzat: () => { const x = m!.amal([t.tuz!]); if (x) toast(x); else { yopq(); toast(tr('Deraza kengaydi')); } } }), 'tek', () => { if (bol === 'tek') tekKor(); }); s!.cam.f = J[0]?.f === 'H' ? 'H' : 'K'; s!.burchak(14, 600); s!.belgi(J); el.classList.toggle('mosemas', t.ok === false);
  }
  const Z = binIzoh(() => { if (ochildi) { pinlar(); if (bol === 'tek' && tk === 'iz' && !karta) tekKor(); } }); let N: { j: Joy; el: HTMLElement }[] = [];
  function pinlar(): void { nish.replaceChildren(); N = Z.ochiq().map(z => { const e = izohNishon(z.q, () => izohOch(z.q.c.cid)); nish.append(e); return { j: z.j, el: e }; }); kadr(); }
  function izohOch(cid: number): void { const z = Z.hammasi().find(x => x.q.c.cid === cid); if (!z) return; och(izohOqim(Z.I, z.q, yop => { if (yop) yopq(); else izohOch(cid); }), 'izoh', () => (bol === 'tek' ? tekKor() : uyga())); s!.belgi([z.j]); s!.katakka(z.j); }
  function izohYoz(j: Joy): void { Z.joyi(j); och(izohForma(Z.I, [0, 0], tf('${n}-qavat', { n: j.q }), () => { yopq(); toast(tr('Izoh qoldirildi')); }, IZOH_SOZ), 'izohYoz', uyga); s!.belgi([j]); s!.katakka(j); }

  /* ---------- Buyruq ---------- */
  const buyKor = (): void => { varaqO(buyruqP(m!, { taklif, xabar: toast }), [.52, .86]); s!.cam.q = 0; s!.cam.f = 'K'; lf.qoy(0); s!.burchak(34, 560); s!.joyla(); };
  function taklif(t: Taklif, matn_: string): void {
    const J = juft(t.farq); let qab = false; T = t; vr.el.hidden = true; och(taklifP(t, matn_, { oldin: b => { T = b ? null : t; s!.korsat(b ? null : t.S); s!.belgi(b ? [] : J); lf.yasa(m!.E.BP.nQ(b ? m!.S : t.S), sath); }, tugadi: q => { qab = q; yopq(); } }), 'taklif', () => { T = null; s!.korsat(null); vr.el.hidden = false; if (qab) { m!.qoy(t.S, t.matn); tanla('bino'); toast(tr('Qabul qilindi')); } else { yangila(); buyKor(); } });
    s!.cam.f = J.some(j => j.f === 'K') || !J.length ? 'K' : 'H'; s!.korsat(t.S); s!.belgi(J); lf.yasa(m!.E.BP.nQ(t.S), sath); s!.burchak(24, 700);
  }

  /* ---------- boʻlimlar ---------- */
  const sath = (q: number): string => `+${son(m!.E.QB.sath(T?.S ?? m!.S, q) / 1000, 1)}`;
  function tanla(x: Bolim): void {
    if (!m || !s) return; const es = bol; bol = x; if (karta) { const f = karta; karta = null; us.el.hidden = true; el.classList.remove('kartada'); s.belgi([]); s.quyuq(.1); if (kNom === 'taklif') f(); } bol = x; el.dataset.b = x; el.classList.remove('mosemas'); for (const b of past.children) (b as HTMLElement).setAttribute('aria-current', (b as HTMLElement).dataset.b === x ? 'page' : 'false');
    const varaqli = x === 'tek' || x === 'buy'; pan.hidden = varaqli; lf.el.hidden = varaqli; if (!varaqli) vr.el.hidden = true; if (x !== 'xona') s.reja(false);
    if (x === 'bino') { s.cam.q = 0; lf.qoy(0); binoP(); pastB = panB(); s.joyla(); s.burchak(es === 'bino' && s.cam.a > 60 ? 34 : es === 'bino' ? s.cam.a : 34, es === 'xona' ? 760 : 560); }
    if (x === 'xona') { if (!s.cam.q) s.cam.q = Math.min(2, m.sonlar().n); lf.qoy(s.cam.q); xonaKor(); } if (x === 'tek') tekKor(); if (x === 'buy') buyKor(); dastakQoy();
  }
  function menyu(): void { O.och([qatorT(tr('Rasm qilib ulashish'), IK.ulash, 'binRasm', () => { O.yop(); void ulash(); }), qatorT(tr(isDark() ? 'Kunduzgi koʻrinish' : 'Tungi koʻrinish'), isDark() ? IK.quyosh : IK.oy, 'binMavzu', () => { O.yop(); toggleTheme(); }), qatorT(tr('Toʻliq koʻrinish'), IK.ekran, 'binToliq', () => { toliqTanla(true); location.href = `./binokor.html${location.search}`; }, tr('Kompyuterdagi Binokor'))]); }
  const ulash = (): Promise<void> => rasmUlash(nm.textContent || 'binokor', s!);

  function yangila(): void { if (!m || !s) return; s.yangila(); const n = m.sonlar().n; lf.yasa(n, sath); matn(); kadr(); }
  function ozgardi(tez: boolean): void { if (!ochildi || !m || !s) return; s.yangila(); lf.yasa(m.E.BP.nQ(m.S), sath); qb.disabled = !m.qaytarsa(); if (tez) return; matn(); if (bol === 'xona' && !DJ && !pan.contains(document.activeElement?.closest('.tel-cz') ?? null)) xonaKor(); clearTimeout(ts); ts = window.setTimeout(sanoq, 250); }
  function sanoq(): void { if (!m) return; const k = m.tekshiruv().filter(t => t.ok === false).length + Z.ochiq().length; tson.textContent = String(k); tson.hidden = !k; if (bol === 'tek' && tk === 'me' && !karta) tekKor(); }

  async function boshla(): Promise<void> {
    let E: Dvijok; try { E = await yukla(); } catch { kut.replaceChildren(h('div', { class: 'tel-bosh' }, h('p', {}, tr('Internet yoʻq')), tugma(tr('Qayta urinish'), () => { kut.replaceChildren(kutYoz(tr('Yuklanmoqda…'))); void boshla(); }, { q: true, id: 'binQayta' }))); el.classList.remove('kutda'); return; }
    if (!el.isConnected) return; m = model(E, ombori(E), ozgardi, () => toast(tr('Brauzer xotirasi toʻldi, oxirgi oʻzgarishlar saqlanmadi'))); s = sahna(el, m, { chet, teg, xona: r => { if (!r) return; if (s!.cam.q > 1) { if (r.u < 0) return; X.uy = r.u; } X.xona = r.n; tebran(5); xonaKor(); }, uzun, kadr: () => { kadr(); dastakQoy(); }, dastak }); if (s.U.us) s.U.us.quyuq = .1;
    lf.yasa(m.sonlar().n, sath); binoP(); pastB = panB(); el.dataset.b = 'bino'; past.firstElementChild!.setAttribute('aria-current', 'page'); s.yangila(); s.joyla(0); ochildi = true; kartaRasmi(E, () => m!.S, s.U); const tinch = sokin(); s.burchak(tinch ? 34 : 88, 0); kut.remove(); el.classList.remove('kutda'); pinlar(); sanoq();
    if (tinch) return; const t0 = performance.now(), kir = (): void => { if (!s) return; if (parda() && performance.now() - t0 < 6000) { requestAnimationFrame(kir); return; } if (bol === 'bino' && !karta) s.burchak(34, 1500); }; kir();
  }
  await boshla();
  return { dispose: () => { removeEventListener('keydown', esc); s?.dispose(); us.dispose(); vr.dispose(); Z.I.dispose(); el.remove(); } };
}
/** chizma PNG boʻlib ulashiladi; ulashish oynasi boʻlmasa, fayl boʻlib saqlanadi */
async function yubor(c: HTMLCanvasElement, nom: string): Promise<void> {
  const bl = await new Promise<Blob | null>(r => c.toBlob(r, 'image/png')); if (!bl) { toast(tr('PNG yaratilmadi')); return; } const f = new File([bl], `${nom.replace(/[^\p{L}\p{N}-]+/gu, '-').replace(/^-+|-+$/g, '') || 'binokor'}.png`, { type: 'image/png' });
  if (navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); return; } catch (e) { if ((e as Error).name === 'AbortError') return; } } const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
const oqKanvas = (w: number, b: number, k: number): [HTMLCanvasElement, CanvasRenderingContext2D] => { const c = h('canvas', { width: String(Math.round(w * k)), height: String(Math.round(b * k)) }), g = c.getContext('2d')!; g.scale(k, k); g.fillStyle = '#fff'; g.fillRect(0, 0, w, b); return [c, g]; };
async function svgChiz(g: CanvasRenderingContext2D, svg: string, w: number, b: number): Promise<void> { const im = new Image(); im.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`; await im.decode().catch(() => undefined); g.drawImage(im, 0, 0, w, b); }
export async function svgRasm(svg: string, w: number, b: number, nom: string): Promise<void> { const [c, g] = oqKanvas(w, b, 2); try { await svgChiz(g, svg.replace('<svg ', `<svg width="${w}" height="${b}" `), w, b); } catch { toast(tr('PNG yaratilmadi')); return; } await yubor(c, nom); }
/** hozirgi koʻrinish: 3D sahna yoki reja */
export async function rasmUlash(nom: string, s: Sahna): Promise<void> {
  const w = s.el.clientWidth, b = s.el.clientHeight, [c, g] = oqKanvas(w, b, 2), rj = s.el.classList.contains('reja') ? s.el.querySelector('.bkrj svg') : null;
  if (rj) { const z = rj.cloneNode(true) as SVGElement; z.setAttribute('width', String(w)); z.setAttribute('height', String(b)); z.style.fontFamily = 'Archivo, system-ui, sans-serif'; /* outerHTML uzilmas boʻshliqni «&nbsp;» deb yozadi, SVG esa uni tanimaydi va rasm buziladi («1 814 m²») */ try { await svgChiz(g, new XMLSerializer().serializeToString(z), w, b); } catch { toast(tr('PNG yaratilmadi')); return; } } else { const cv = s.el.querySelector('canvas')!; s.U.sor(); /* 3D kanvas faqat chizilgan kadrning oʻzida oʻqiladi: keyingi kadrda brauzer uni tozalaydi va rasm oppoq chiqadi */ await new Promise<void>(r => requestAnimationFrame(() => { g.drawImage(cv, 0, 0, w, b); r(); })); }
  await yubor(c, nom);
}
