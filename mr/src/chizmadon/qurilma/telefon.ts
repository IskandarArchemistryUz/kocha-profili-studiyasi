/**
 * Chizmadon telefonda (23.12.2026): albomni varaqlab oʻqish. Varaq tepada, boʻlaklari pastda; bosilgan boʻlak butun ekranga kattalashadi.
 * Maket shu yerdan oʻzgarmaydi: koʻrilgan varaq, izoh, imzo va albom darajasi. Toʻliq tahrir kompyuterda.
 */
import '../../ui/telefon/telefon.css';
import './qurilma.css';
import { h, svgIcon, toast } from '../../ui/dom';
import { tr, tf } from '../../i18n';
import { isDark, toggleTheme } from '../../ui/theme';
import { ib } from '../../ui/telefon/qism';
import { tebran, type Nq } from '../../ui/telefon/barmoq';
import { odamB, qisqa, vaqt } from '../../ui/telefon/odam';
import { IK, suratlar, bolaklar, bolakRasm, belgilarChiz, chek, type ChzEkran, type ChzHost, type Katak } from './umumiy';
import { kitob } from './kitob';
import { lenta } from './lenta';
import { izohlar, izohForma, izohOqim, type VIzoh } from './izoh';
import { imzoMaydon, imzoSvg } from './imzo';
import { oyna } from '../../ui/telefon/oyna';
import { tekshiruvchi, tekshirPan } from './tekshiruv';

type Bolim = 'varaq' | 'izoh' | 'tekshir' | 'yubor';
const PAST = 64, LENTA = 72;
export function chzTelefon(H: ChzHost): ChzEkran {
  const el = h('div', { class: 'tel cht' }), W = (): number => el.clientWidth || innerWidth, B = (): number => el.clientHeight || innerHeight; let bolim: Bolim = 'varaq', kul = false, bi = 0, oqiladi = false, darajaT = false;
  const nomlar = new Map<string, string[]>(), belgilangan = new Set<number>();
  const son = h('span', { class: 'chson', role: 'status' }), nom = h('h1', { class: 'chn' }), pan = h('div', { class: 'chp' }), pas = h('div', { class: 'cho', hidden: true }), kxi = h('i'), kxc = h('canvas'), kx = h('button', { type: 'button', class: 'chk', hidden: true, 'data-yon': '', 'aria-label': tr('Butun varaq'), onclick: () => chiq() }, kxc, kxi);
  const ust = h('header', { class: 'tel-ust' }, ib(IK.chap, tr('Orqaga'), () => H.chiqish(), { id: 'chzOrqa' }), h('div', { class: 'tel-nom' }, h('b', {}, H.nom()), h('small', {}, H.joy())), son, ib(IK.nuqta, tr('Yana'), () => menyu(), { id: 'chzMenyu' }));
  const past = h('nav', { class: 'tel-past', 'aria-label': tr('Boʻlimlar') }, ...([['varaq', 'Varaq', IK.varaq], ['izoh', 'Izohlar', IK.savol], ['tekshir', 'Tekshiruv', IK.meyor], ['yubor', 'Yuborish', IK.ulash]] as [Bolim, string, string][]).map(([k, t, ik]) => h('button', { type: 'button', 'data-b': k, 'aria-current': 'false', onclick: () => tanla(k) }, h('span', { class: 'ik' }, svgIcon(ik), h('span', { class: 'tel-son', hidden: true })), h('span', {}, tr(t)))));
  H.root.append(el);
  /** varaq balandligi: ekranning koʻpi bilan 37 % i */
  const vy = (): number => (B() < 700 ? 90 : 108), nisbat = (): number => { const v = H.varaq(H.joriy()); return v ? v.w / v.h : 1.414; }, vb = (): number => Math.min(W() / nisbat(), B() * 0.37);
  const S = suratlar(H, i => { K.suratKeldi(i); L.chiz(); T.keldi(i); if (i === K.joriy()) { if (bolim === 'varaq') varaqP(); if (oqiladi) kichikRasm(); } });
  const Bl = (): Katak[] => bolaklar(H, S, K.joriy(), K.chizma(), nomlar), V = () => H.varaq(K.joriy());
  const J = izohlar(H, () => { K.yangila(); L.chiz(); sonla(); if (bolim === 'izoh') izohP(); }), O = oyna(el);
  const T = tekshiruvchi(H, S, () => { L.chiz(); if (bolim === 'tekshir') tekshirP(); });
  const K = kitob(el, H, S, {
    joy: () => { const b = vb(); return [(W() - b * nisbat()) / 2, vy(), b * nisbat(), b]; }, oqJoy: () => [12, 64, W() - 24, B() - 64 - 76], bolaklar: () => Bl().map(b => b.r),
    ozgardi: i => { H.bor(i); sarlavha(); }, surildi: () => L.chiz(), kam: () => { if (oqiladi) kichik(); }, bezak: nishonla, chizildi: i => { if (i === K.joriy() && bolim === 'varaq') varaqP(); },
    teg: (i, u, p) => { if (oqiladi || p.y > vy() + vb() + 12) return; if (i >= 0 && u.x >= 0) oqi(i); }, ikki: i => { if (oqiladi) chiq(); else oqi(Math.max(0, i)); }, uzun: u => izohOch(u), yon, kirdi: () => oqish(true, -1), chiqdi: () => oqish(false),
  });
  const L = lenta(H, S, { p: K.p, qoy: K.qoy, bor: K.bor, izohli: k => J.ochiq().some(q => H.varaq(q.i).kalit === k), xato: i => belgilangan.has(i) });
  el.append(nom, pan, L.el, kx, pas, ust, past);

  function sarlavha(): void { const v = V(); if (!v) return; nom.textContent = v.nom; son.replaceChildren(h('b', {}, String(K.joriy() + 1)), ` / ${H.soni()}`); if (bolim === 'varaq') varaqP(); if (bolim === 'tekshir') rang(); }
  function sonla(): void { const n = J.ochiq().length, s = past.querySelector<HTMLElement>('[data-b=izoh] .tel-son')!; s.hidden = !n; s.textContent = String(n); }
  function tanla(b: Bolim): void { bolim = b; past.querySelectorAll('button').forEach(q => q.setAttribute('aria-current', q.dataset.b === b ? 'page' : 'false')); if (b !== 'tekshir') { belgilangan.clear(); if (kul) kulrang(false); } pan.className = `chp b-${b}`; pan.scrollTop = 0; ({ varaq: varaqP, izoh: izohP, tekshir: tekshirP, yubor: yuborP })[b](); L.chiz(); }
  const joyla = (): void => { pan.style.top = `${vy() + vb() + 12}px`; };
  const tg = (t: string, fn: () => void, id: string, asos = false, ik = ''): HTMLButtonElement => h('button', { type: 'button', class: `tel-tg${asos ? ' q' : ''}`, id, onclick: fn }, ik ? svgIcon(ik) : null, t);

  /* ---------- varaq: boʻlaklar va «Maʼqul» ---------- */
  const bNom = (b: Katak, i: number): string => b.nom || tf('${n}-boʻlak', { n: i + 1 });
  function varaqP(): void {
    const i = K.joriy(), v = V(); if (!v) return; const kb = chek(B() - PAST - LENTA - 12 - vy() - vb() - 12 - 94, 50, 132), kw = Math.max(118, kb * 1.41), k = H.korilgan(v.kalit), rl = h('div', { class: 'chtp' }, ...Bl().map((b, j) => h('button', { type: 'button', class: 'chbt', 'data-yon': '', style: `width:${kw}px`, onclick: () => oqi(j) }, bolakRasm(S, i, b.r, kw, kb), h('b', {}, bNom(b, j)))));
    const x = pan.querySelector('.chtp')?.scrollLeft ?? 0, shu = pan.dataset.v === v.kalit; pan.dataset.v = v.kalit;
    pan.replaceChildren(rl, h('div', { class: 'tel-amal' }, tg(tr('Izoh'), () => izohOch({ x: 0.5, y: 0.5 }), 'chzYangi', false, IK.savol), tg(tr(k ? 'Koʻrildi' : 'Maʼqul'), maqul, 'chzMaqul', !k, IK.ok))); if (shu) rl.scrollLeft = x;
  }
  function maqul(): void {
    const v = V(), i = K.joriy(), b = !H.korilgan(v.kalit); H.korildi(v.kalit, b); tebran(14); varaqP(); L.chiz(); if (!b) return;
    const n = H.soni(); for (let q = 1; q < n; q++) { const j = (i + q) % n; if (!H.korilgan(H.varaq(j).kalit)) { window.setTimeout(() => K.bor(j), 260); return; } }
    toast(tr('Hamma varaq koʻrildi')); tanla('yubor'); if (!H.imzolangan()) imzoOch();
  }

  /* ---------- oʻqish: boʻlakdan boʻlakka ---------- */
  function oqi(i: number): void { K.blokka(i, 520); oqish(true, i); }
  function oqish(on: boolean, i = -1): void {
    oqiladi = on; el.classList.toggle('oqish', on); kx.hidden = pas.hidden = !on; for (const q of [pan, past, L.el]) q.inert = on; if (!on) return; const b = Bl(); bi = i;
    pas.replaceChildren(ib(IK.chap, tr('Oldingi boʻlak'), () => yon(-1), { 'data-yon-b': '-1' }), h('div', {}, h('b', {}, i >= 0 && b[i] ? bNom(b[i], i) : V().nom), h('small', {}, i >= 0 ? tf('${n}-boʻlak, jami ${m}', { n: i + 1, m: b.length }) : tr('Erkin koʻrish'))), ib(IK.ong, tr('Keyingi boʻlak'), () => yon(1), { 'data-yon-b': '1' })); kichikRasm(); kichik();
  }
  function kichikRasm(): void { const s = S.ol(K.joriy())?.cv; if (s) { kxc.width = s.width; kxc.height = s.height; kxc.getContext('2d')!.drawImage(s, 0, 0); } kx.style.aspectRatio = String(nisbat()); }
  function kichik(): void { const a = K.ichida(0, 52), z = K.ichida(W(), B() - PAST), f = (v: number): number => chek(v, 0, 1) * 100; kxi.style.cssText = `left:${f(a[0])}%;top:${f(a[1])}%;width:${f(z[0]) - f(a[0])}%;height:${f(z[1]) - f(a[1])}%`; }
  function yon(d: 1 | -1): void {
    const i = bi + d, k = K.joriy() + d; if (i >= 0 && i < Bl().length) { tebran(4); oqi(i); return; } if (k < 0 || k >= H.soni()) return;
    K.uch(K.butun(), 280, () => K.bor(k, 420, () => window.setTimeout(() => { if (oqiladi) oqi(d > 0 ? 0 : Math.max(0, Bl().length - 1)); }, 160)));
  }
  function chiq(): void { K.chiq(440); oqish(false); }

  /* ---------- izohlar ---------- */
  function nishonla(e: HTMLElement, i: number): void {
    belgilarChiz(e, H, i, c => J.hammasi().some(q => q.c.cid === c && !!q.c.resolved)); e.querySelectorAll('.kpn:not(.yangi)').forEach(x => x.remove());
    for (const q of J.varaqda(i)) e.append(h('button', { type: 'button', class: `kpn${q.c.resolved ? ' hal' : ''}`, 'data-yon': '', 'data-cid': q.c.cid, style: `left:${q.j.u * 100}%;top:${q.j.v * 100}%`, 'aria-label': `${tr('Izoh')}: ${q.c.body.slice(0, 60)}`, onpointerdown: (x: Event) => x.stopPropagation(), onclick: () => izohKor(q) }, (qisqa(q.c.author)[0] ?? '').toUpperCase()));
  }
  function izohOch(u: Nq): void {
    if (J.sabab()) { if (oqiladi) chiq(); tanla('izoh'); return; }
    const pn = h('span', { class: 'kpn yangi', style: `left:${u.x * 100}%;top:${u.y * 100}%` }, svgIcon(IK.qosh)); K.varaq()?.append(pn);
    O.och([h('div', { class: 'tel-sr' }, h('h2', {}, tr('Izoh'))), ...izohForma(J, K.joriy(), u, () => O.yop())], () => pn.remove());
  }
  function izohKor(q: VIzoh): void {
    O.och(izohOqim(J, q, y => { if (y) O.yop(); else izohKor(q); }));
  }
  function izohP(): void {
    if (J.sabab()) { pan.replaceChildren(J.tosiq()); return; } const l = J.hammasi().filter(q => q.i >= 0);
    pan.replaceChildren(...(l.length ? l.map(q => h('button', { type: 'button', class: `tel-qt${q.c.resolved ? ' hal' : ''}`, onclick: () => izohga(q) }, odamB(q.c.author, ' y'), h('span', { class: 'm' }, h('b', {}, q.c.body), h('small', {}, `${q.i + 1}. ${H.varaq(q.i).nom}`)), h('span', { class: 'o' }, q.c.resolved ? svgIcon(IK.ok) : vaqt(q.c.created)))) : [h('p', { class: 'tel-nt' }, tr('Izoh yoʻq. Varaqni bosib turing.'))]));
  }
  function izohga(q: VIzoh): void { K.bor(q.i, 420, () => { const k = K.butun().k * 2.1; K.uch({ k, x: W() / 2 - q.j.u * 1000 * k, y: vy() + vb() / 2 - q.j.v * K.boy() * k }, 460, () => { K.varaq()?.querySelector(`[data-cid="${q.c.cid}"]`)?.classList.add('ur'); window.setTimeout(() => { if (!oqiladi) K.uch(K.butun(), 520); }, 1400); }); }); }

  /* ---------- tekshiruv: Labning 9 bandi ---------- */
  const TP = tekshirPan({ H, T, joriy: K.joriy, bor: i => K.bor(i), kul: v => { kul = v; K.el.classList.toggle('kul', v); }, belgi: x => { belgilangan.clear(); x.forEach(i => belgilangan.add(i)); L.chiz(); } }), kulrang = TP.kulrang, rang = TP.rang;
  function tekshirP(): void { TP.chiz(pan); }

  /* ---------- yuborish va imzo ---------- */
  function yuborP(): void {
    const d = H.daraja(), im = H.imzolangan();
    pan.replaceChildren(h('div', { class: 'tel-seg', role: 'group', 'aria-label': tr('Albom darajasi') }, ...H.darajalar().map(q => h('button', { type: 'button', 'data-daraja': q.id, 'aria-pressed': String(q.id === d), onclick: () => { if (darajaT || q.id === d) return; darajaT = true; pan.querySelectorAll('[data-daraja]').forEach(b => b.setAttribute('aria-pressed', String((b as HTMLElement).dataset.daraja === q.id))); window.setTimeout(() => { H.darajaQoy(q.id); darajaT = false; yuborP(); }, 40); } }, q.nom, q.id === d ? h('small', {}, ` ${H.soni()}`) : null))),
      h('button', { type: 'button', class: 'tel-qt', id: 'chzImzo', onclick: imzoOch }, h('i', { class: 'chh s' }, svgIcon(IK.imzo)), h('span', { class: 'm' }, h('b', {}, tr(im ? 'Imzolangan' : 'Imzo'))), h('span', { class: 'o' }, im ? h('span', { class: 'chim' }, imzoSvg(im)) : tr('Barmoq bilan'))),
      h('div', { class: 'tel-amal' }, tg(tr('Varaq rasmi'), () => void ulash(), 'chzRasm', false, IK.rasm), tg('PDF', () => { const b = pan.querySelector<HTMLButtonElement>('#chzPdf')!; b.disabled = true; void H.pdf().finally(() => { b.disabled = false; }); }, 'chzPdf', true, IK.ulash)));
  }
  async function ulash(): Promise<void> {
    const r = await H.rasm(K.joriy()).catch(() => null); if (!r) { toast(tr('PNG yaratilmadi')); return; } const f = new File([r.blob], r.nom, { type: 'image/png' });
    if (navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); return; } catch (e) { if ((e as Error).name === 'AbortError') return; } }
    const a = h('a', { href: URL.createObjectURL(r.blob), download: r.nom }); a.click(); window.setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  function imzoOch(): void {
    const b = tg(tr('Imzolash'), () => { const s = m.S.map(l => l.slice()); O.yop(); H.imzola(s); tebran(18); yuborP(); K.bor(0, Math.min(1100, 300 + 90 * K.joriy()), () => { const k = K.butun().k * 2.4; K.uch({ k, x: W() / 2 - 0.92 * 1000 * k, y: vy() + vb() / 2 - 0.93 * K.boy() * k }, 520, () => window.setTimeout(() => { if (!oqiladi) K.uch(K.butun(), 620); }, 1500)); }); }, 'chzImzola', true), m = imzoMaydon(S2 => { b.disabled = !S2.length; }); b.disabled = true;
    O.och([h('div', { class: 'tel-sr' }, h('h2', {}, tr('Imzo')), H.imzolangan() ? ib(IK.ochir, tr('Imzoni olib tashlash'), () => { H.imzola(null); O.yop(); yuborP(); }) : null, ib(IK.orqaga, tr('Tozalash'), () => m.tozala())), m.el, h('div', { class: 'tel-amal' }, b)]);
  }
  function menyu(): void {
    const q = (ik: string, t: string, s: string, fn: () => void, id: string): HTMLElement => h('button', { type: 'button', class: 'tel-qt', id, onclick: () => { O.yop(); fn(); } }, svgIcon(ik), h('span', { class: 'm' }, h('b', {}, t), s ? h('small', {}, s) : null));
    O.och([h('div', { class: 'tel-sr' }, h('h2', {}, H.nom())), H.jamoa() ? q(IK.odamlar, tr('Ulashish'), '', () => void H.jamoa()!.ulash().then(() => J.yukla()), 'chzJamoa') : null, q(isDark() ? IK.quyosh : IK.oy, tr(isDark() ? 'Yorugʻ rejim' : 'Tungi rejim'), '', () => { toggleTheme(); }, 'chzMavzu'), q(IK.ekran, tr('Toʻliq koʻrinish'), tr('Kompyuterdagi ekran, hamma asboblar bilan'), H.toliq, 'chzToliq')]);
  }

  const ro = new ResizeObserver(() => { joyla(); K.olcha(); L.chiz(); if (bolim === 'varaq') varaqP(); }); ro.observe(el);
  joyla(); K.olcha(); K.qoy(H.joriy()); tanla('varaq');
  return {
    yangila: () => { S.yangila(); T.yangila(); if (K.joriy() !== H.joriy()) K.qoy(H.joriy()); K.yangila(); joyla(); if (!oqiladi) K.olcha(); L.chiz(); sonla(); if (bolim === 'yubor' && !darajaT) yuborP(); },
    dispose: () => { ro.disconnect(); S.dispose(); T.dispose(); J.dispose(); K.dispose(); L.dispose(); O.yop(); el.remove(); },
  };
}
