/**
 * Render telefonda (23.12.2026, egasi: «Barcha servizlarga … kerak app»). Asos — tasdiqlangan prototip.
 * Rasm tepada, ustida tugma yoʻq; pastdagi har tanlov unga sim bilan ulanadi. Toʻrt boʻlim: Kadr, Uslub, Tuzatish, Natijalar.
 * Holat va ishlar (render, kattalashtirish, tarix, tanga) — main.ts niki, bu yerda faqat koʻrinish. Taxta, video yaratish va film — «Toʻliq koʻrinish»da.
 */
import '../ui/telefon/telefon.css';
import './telefon.css';
import { h, svgIcon } from '../ui/dom';
import { tr, tf } from '../i18n';
import { ib, yur } from '../ui/telefon/qism';
import { barmoq, tebran } from '../ui/telefon/barmoq';
import { oyna, simlar, rasm, type Belgi, type Ip } from './oyna';
import { Burchak, ulushi } from './kutish';
import { STY } from './providers';
import { MAX_TEXT, QUICK } from './belgilab';
import type { RenderSrc, RenderOut } from './inbox';
import { IK, chek, hammaUslub, karta, nishon, ochirQ, oynalar, qoshK, qoyib, sozlash, tangaS, tavsif, tutqich, tuzatYur, ulashish, uzoq, type RenEkran, type RenHost } from './umumiy';

type Bolim = 'kadr' | 'uslub' | 'tuzat' | 'natija';
const BOSH = 7;   // birinchi qatorda koʻrinadigan uslublar, qolgani «Yana» varagʻida

export function telefon(H: RenHost): RenEkran {
  const el = h('div', { class: 'tel rt' }), T0 = (): number => tepa.offsetHeight || 52, W = (): number => el.clientWidth, B = (): number => el.clientHeight, P0 = (): number => past.offsetHeight || 64;
  let bol: Bolim = 'kadr', sb = 0, eni = 0, tx = 0, kalit = '', imzo = '', nis = 16 / 9, kir = true, tirik = true, toxB = (): void => undefined, qt: HTMLElement | null = null, bur: Burchak | null = null, nurlar: (() => void)[] = [];
  const oy = oyna(x => tutJoy(x + (W() - eni) / 2)), sah = h('div', { class: 'rt-sah' }, oy.el), zn = h('div', { class: 'rt-zn' }), tut = tutqich(oy, () => eni);
  const bosh = h('button', { type: 'button', class: 'rt-bosh', hidden: true, onclick: () => H.rasmOl('base') }, svgIcon(IK.qosh), h('b', {}, tr('Rasm yuklash'))), gal = h('div', { class: 'rt-gal', hidden: true });
  const nom = h('b', {}), kichik = h('small', {}), ulB = ib(IK.ulash, tr('Yuborish'), () => ulash(), { id: 'rtUlash' });
  const tepa = h('header', { class: 'tel-ust' }, ib(IK.chap, tr('Loyihalar'), H.chiqish), h('div', { class: 'tel-nom' }, nom, kichik), ulB);
  const past = h('nav', { class: 'tel-past', 'aria-label': tr('Boʻlimlar') }, ...([['kadr', 'Kadr', IK.kadr], ['uslub', 'Uslub', IK.uslub], ['tuzat', 'Tuzatish', IK.tuzat], ['natija', 'Natijalar', IK.galereya]] as [Bolim, string, string][]).map(([k, t, i]) => h('button', { type: 'button', 'data-b': k, 'aria-current': k === 'kadr' ? 'page' : 'false', onclick: () => tanla(k) }, h('span', { class: 'ik' }, svgIcon(i), k === 'natija' ? h('span', { class: 'tel-son', hidden: true }) : null), h('span', {}, tr(t)))));
  sah.append(bosh); el.append(sah, zn, tut, tepa, past, gal); H.root.append(el); const sim = simlar(el);

  /* ---------- joriy kadr va natija ---------- */
  const rasmlar = (): RenderOut[] => { const b = H.base(); return b ? H.outs().filter(o => o.srcId === b.id && !o.vid) : []; };
  const joriy = (): RenderOut | null => { const l = rasmlar(); return l.find(o => o.id === H.tanlangan()) ?? l.find(o => o.sty === H.A.sty) ?? null; };
  const natijaTanla = (o: RenderOut): void => { if (o.sty && STY.some(s => s[0] === o.sty)) H.A.sty = o.sty; H.tanla(o.id); };

  /* ---------- chegara tutqichi: hamma sim shu yerdan boshlanadi ---------- */
  function tutJoy(x: number): void { tx = chek(x, 24, W() - 24); tut.style.transform = `translate(${tx}px,${T0() + sb}px)`; tut.classList.toggle('xira', !oy.bormi() || H.band()); tut.setAttribute('aria-valuenow', String(Math.round(oy.ulush() * 100))); sim.uygot(); }
  const suriladi = (): boolean => oy.bormi() && oy.zum() < 1.02;
  barmoq(oy.el, {
    bos: p => { if (bol === 'tuzat' && !tuzB && tz) chizg = { p: [oy.teskari(p.x, p.y)], m: null }; },
    sur: (dx, dy, p) => {
      if (bol === 'tuzat') { if (!chizg) return; if (!chizg.m) { chizg.m = { p: chizg.p, t: 0, yop: false }; belgi = chizg.m; oy.belgi([belgi]); simQur(); } chizg.p.push(oy.teskari(p.x, p.y)); oy.chiz(); return; }
      if (suriladi()) oy.parda(oy.xb() + dx); else oy.suril(dx, dy);
    },
    qoy: (vx, _, s) => { if (bol === 'tuzat') { if (chizg?.m) { if (chizg.p.length > 6) { chizg.m.yop = true; tebran(); } else belgi = null; oy.belgi(belgi ? [belgi] : []); tuzHolat(); } chizg = null; return; } if (s && suriladi()) qoyib(oy, eni, vx); },
    teg: () => { if (bol !== 'tuzat' && !H.band()) oy.almash(); }, ikki: () => { if (oy.zum() > 1.02) oy.tikla(); },
    chim: g => { if (chizg) { if (chizg.m) { belgi = null; oy.belgi([]); tuzHolat(); } chizg = null; } oy.yaqin(g.k, g.x, g.y, g.dx, g.dy); }, chimT: () => { if (oy.zum() < 1.04) oy.tikla(); },
  });

  /* ---------- balandliklar: rasm oʻz nisbatida, kesilmaydi ---------- */
  function maqsad(): [number, number] { if (bol === 'natija') return [W(), 0]; const bor = Math.max(120, B() - T0() - P0() - (bol === 'tuzat' ? 186 : 196)); let w = W(), b = w / nis; if (b > bor) { b = bor; w = bor * nis; } return [w > W() * .93 ? W() : Math.round(w), Math.round(b)]; }
  function ol(ms: number, fn?: () => void): void {
    const m = maqsad(), a = [eni || m[0], sb || m[1]]; toxB();
    toxB = yur(sb ? ms : 0, t => { eni = a[0] + (m[0] - a[0]) * t; sb = a[1] + (m[1] - a[1]) * t; el.style.setProperty('--rb', `${sb}px`); oy.el.style.width = `${eni}px`; oy.chiz(); }, () => { simQur(); fn?.(); });
  }

  const O = oynalar(el);

  /* ---------- pastki zona ---------- */
  const asB = h('button', { type: 'button', class: 'tel-tg q rt-bt', id: 'rtGo', onclick: () => { if (H.band() || !H.base()) return; tebran(12); H.yarat(); } }, h('span', {}), h('small', {}));
  const tavB = ib(IK.soz, tr('Tavsif'), () => { O.och(() => tavsif(H, () => { O.yop(); yangila(); }), 380); }, { id: 'rtTavsif' }); tavB.append(h('i', { class: 'rt-bb' }));
  const amalQ = h('div', { class: 'rt-qa' }, tavB, ib(IK.sozla, tr('Render sozlamasi'), () => sozlash(H, O, yangila), { id: 'rtSozla' }), asB);
  function zona(): void {
    const joy = qt ? [qt.scrollLeft, qt.scrollTop] : null; zn.replaceChildren(); qt = null; if (bol === 'natija') { simQur(); return; } if (bol === 'tuzat') { tuzZona(); return; }
    const zb = B() - T0() - P0() - maqsad()[1], keng = zb > 330, b = H.base(), A = H.A, X = H.xato(); el.style.setProperty('--zb', `${zb}px`);
    const l = bol === 'uslub' ? uslubL().map(k => karta(k, H.uslubRasm(k), H.uslubNom(k), k === A.sty, () => uslubga(k))) : H.src().slice(0, 24).map(s => karta(s.id, H.outs().find(o => o.srcId === s.id && !o.vid)?.src ?? s.img, s.name, s.id === b?.id, () => kadrga(s.id), () => kadrMenyu(s)));
    l.push(bol === 'uslub' ? qoshK('yana', tf('Yana ${n} ta', { n: STY.length - l.length }), () => hammaUslub(H, O, uslubga)) : qoshK('qosh', tr('Rasm qoʻshish'), () => H.rasmOl('base')));
    qt = h('div', { class: `rt-qt${keng ? ' shox' : ''}` }, ...l); qt.addEventListener('scroll', sim.uygot, { passive: true });
    zn.append(qt, X.matn ? h('div', { class: 'rt-xato', role: 'alert' }, h('span', {}, X.matn), X.tanga ? h('button', { type: 'button', class: 'tel-tg', onclick: H.tangaOl }, tr('Tanga sotib olish')) : null) : '', amalQ);
    if (joy) { qt.scrollLeft = joy[0]; qt.scrollTop = joy[1]; } else { const t = qt.querySelector<HTMLElement>('[aria-pressed=true]'); if (t && !keng) qt.scrollLeft = t.offsetLeft - W() / 2 + t.offsetWidth / 2; }
    simQur();
  }
  const uslubL = (): string[] => { const l = STY.slice(0, BOSH).map(s => s[0]); if (H.A.sty && !l.includes(H.A.sty)) l[BOSH - 1] = H.A.sty; return l; };
  function simQur(): void {
    const l: Ip[] = [];
    if (bol === 'tuzat') { const m = belgi, k = zn.querySelector<HTMLElement>('.tel-kirit'); if (m && m.t < 1 && k) l.push({ id: 'belgi', tur: 'tik', tan: true, a: () => { const q = m.p.reduce((a, x) => (x[1] > a[1] ? x : a), [0, 0]), n = oy.nuqta(q[0], q[1]); return n && [chek(n[0] + (W() - eni) / 2, 8, W() - 8), Math.min(T0() + n[1], T0() + sb)]; }, b: () => [40, T0() + sb + k.offsetTop] }); }
    else if (qt) { const Q = qt, keng = Q.classList.contains('shox');
      ([...Q.children] as HTMLElement[]).forEach((e, i) => { const rk = e.firstElementChild as HTMLElement; l.push({ id: e.dataset.id + bol, kech: i * 28, tur: keng ? 'shox' : 'tik', ustun: () => W() / 2, tan: e.getAttribute('aria-pressed') === 'true', a: () => [tx, T0() + sb], b: () => { if (!e.isConnected) return null; const zy = T0() + sb;
        if (keng) { const y = zy + e.offsetTop - Q.scrollTop + rk.offsetHeight / 2; return y > zy + Q.offsetTop + Q.clientHeight - 8 || y < zy + 24 ? null : [e.offsetLeft < W() / 2 - 40 ? e.offsetLeft + e.offsetWidth : e.offsetLeft, y]; }
        const x = e.offsetLeft - Q.scrollLeft + rk.offsetWidth / 2; return x < -30 || x > W() + 30 ? null : [x, zy + e.offsetTop]; } }); }); }
    sim.qoy(l);
  }
  const eshit = (id: string): void => { requestAnimationFrame(() => sim.nur(id + bol)); tebran(4); };
  function kadrga(id: string): void { if (H.band()) return; if (id === H.base()?.id) { oy.almash(); return; } H.tanla(''); H.kadr(id); const l = rasmlar(); if (!joriy() && l[0]) natijaTanla(l[0]); yangila(); eshit(id); }
  function uslubga(k: string): void { if (H.band()) return; if (k === H.A.sty && joriy()?.sty === k) { oy.almash(); return; } H.A.sty = k; H.tanla(''); H.saqla(); yangila(); eshit(k); }
  function kadrMenyu(s: RenderSrc): void { if (H.band()) return; O.och(() => [h('div', { class: 'tel-sr' }, h('h2', {}, s.name)), ochirQ(O, tr('Kadrni oʻchirish'), () => H.kadrOchir(s.id))], 170); }

  /* ---------- tuzatish: joy barmoq bilan belgilanadi, faqat shu joy oʻzgaradi ---------- */
  let belgi: Belgi | null = null, chizg: { p: [number, number][]; m: Belgi | null } | null = null, tz: RenderOut | null = null, tuzB = false, amal = '';
  const tzB = h('button', { type: 'button', class: 'tel-tg q rt-bt', id: 'rtTuzat', onclick: () => void tuzatQil() }, h('span', {}, tr('Tuzatish')), h('small', {}));
  function tuzZona(): void {
    if (!H.base()) { zn.append(h('p', { class: 'rt-izoh' }, tr('Avval rasm yuklang')), amalQ); return; }
    const k = h('input', { class: 'tel-kirit', type: 'text', maxlength: MAX_TEXT, value: amal, placeholder: tr('Nimani oʻzgartiramiz?'), 'aria-label': tr('Nimani oʻzgartiramiz?') }) as HTMLInputElement; k.value = amal;
    const cp = h('div', { class: 'rt-gp yon' }, ...QUICK.map(([n]) => h('button', { type: 'button', class: 'rt-cp', 'data-yon': '', 'aria-pressed': amal === tr(n), onclick: () => { amal = k.value = tr(n); belgilaC(); tuzHolat(); } }, tr(n)))), belgilaC = (): void => cp.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.textContent === amal)));
    k.oninput = () => { amal = k.value; belgilaC(); tuzHolat(); };
    zn.append(k, cp, h('div', { class: 'rt-qa' }, ib(IK.orqaga, tr('Belgini olib tashlash'), () => { if (tuzB) return; belgi = null; oy.belgi([]); tuzHolat(); }), tzB)); tuzHolat();
  }
  function tuzHolat(): void { if (bol !== 'tuzat') return; if (!tuzB) { tzB.toggleAttribute('disabled', !belgi || belgi.t > 0 || !amal.trim() || !H.tuzatBor()); tzB.querySelector('small')!.textContent = H.tuzatBor() ? tangaS(H.tuzatNarx()) : tr('tez orada'); } simQur(); }
  async function tuzatOch(): Promise<void> { belgi = null; tz = nishon(H, joriy()); if (!tz) return; const o = tz; oy.belgi([]); const u = await H.toliq(o); if (bol === 'tuzat' && tz === o) await oy.qoy(u, null); }
  async function tuzatQil(): Promise<void> {
    const m = belgi, o = tz; if (!m || !o || tuzB || !amal.trim()) return; tuzB = true; tebran(12); const st = sim.nur('belgi', true), ok = await tuzatYur(H, oy, o, [m], amal, sah, tzB, () => bol === 'tuzat' && tz === o);
    if (ok) { if (bol === 'tuzat' && tz === o) tz = joriy(); if (belgi === m) belgi = null; } st(); tuzB = false; tuzHolat(); yangila();
  }

  /* ---------- natijalar ---------- */
  const tanl = new Set<string>(); let tq: HTMLElement | null = null;
  function natijalar(): void {
    const outs = H.outs(), G = H.src().map(s => [s.name, outs.filter(o => o.srcId === s.id)] as [string, RenderOut[]]), qolgan = outs.filter(o => !H.src().some(s => s.id === o.srcId)); if (qolgan.length) G.push([tr('Boshqa'), qolgan]); for (const id of tanl) if (!outs.some(o => o.id === id)) tanl.delete(id);
    gal.replaceChildren(...(outs.length ? G.filter(g => g[1].length).flatMap(([n, l]) => [h('div', { class: 'tel-guruh' }, n), h('div', { class: 'rt-gr' }, ...l.map((o, i) => { const q = (l.length - 1) % 3, e = h('button', { type: 'button', class: i && i === l.length - 1 && q ? (q === 1 ? 'k3' : 'k2') : '', 'data-out': o.id, 'aria-label': o.name, 'aria-pressed': tanl.has(o.id) }, h('img', { src: o.src, alt: '', draggable: 'false', loading: 'lazy' }), o.vid ? h('span', { class: 'rt-vb' }, svgIcon(IK.yur)) : null, h('i', {}, svgIcon(IK.ok)));
      uzoq(e, () => tanlash(o.id, e), () => { if (tanl.size) { tanlash(o.id, e); return; } if (o.vid) { videoOch(o); return; } if (o.srcId && H.src().some(s => s.id === o.srcId)) { if (H.base()?.id !== o.srcId) H.kadr(o.srcId); natijaTanla(o); tanla('kadr'); } else ulash([o]); }); return e; }))])
      : [h('div', { class: 'rt-yoq' }, h('p', {}, tr('Hali natija yoʻq')), h('button', { type: 'button', class: 'tel-tg q', onclick: () => tanla('kadr') }, tr('Render qilish')))])); tanlQ();
  }
  const tanlash = (id: string, e: HTMLElement): void => { if (!tanl.delete(id)) tanl.add(id); e.setAttribute('aria-pressed', String(tanl.has(id))); tanlQ(); };
  function tanlQ(): void { tq?.remove(); tq = null; gal.classList.toggle('tanlov', !!tanl.size); if (!tanl.size || bol !== 'natija') return; tq = h('div', { class: 'rt-tq' }, ib(IK.yop, tr('Tanlovni bekor qilish'), () => { tanl.clear(); natijalar(); }), h('b', {}, tf('${n} ta rasm', { n: tanl.size })), h('button', { type: 'button', class: 'tel-tg q', onclick: () => ulash(H.outs().filter(o => tanl.has(o.id))) }, tr('Yuborish'))); el.append(tq); }
  function videoOch(o: RenderOut): void { const v = h('div', { class: 'rt-vid', role: 'dialog', 'aria-label': o.name }, H.video(o), ib(IK.yop, tr('Yopish'), () => { v.querySelector('video')?.pause(); v.remove(); }), ib(IK.ulash, tr('Yuborish'), () => ulash([o]))); el.append(v); }
  function ulash(l0?: RenderOut[]): void {
    ulashish(H, O, l0 ?? (bol === 'natija' && tanl.size ? H.outs().filter(o => tanl.has(o.id)) : [joriy()].filter((o): o is RenderOut => !!o)), { boldi: () => { tanl.clear(); if (bol === 'natija') natijalar(); }, sahna: () => tanla('kadr'), yangila: () => { tanl.clear(); yangila(); } });
  }

  /* ---------- boʻlimlar va yangilash ---------- */
  function tanla(b: Bolim): void {
    if (tuzB) return; O.yop(); if (b === bol) return; const eski = bol; bol = b; past.querySelectorAll('button').forEach(e => e.setAttribute('aria-current', e.dataset.b === b ? 'page' : 'false'));
    gal.hidden = b !== 'natija'; tq?.remove(); tq = null; tanl.clear(); belgi = null; tut.hidden = b === 'natija' || b === 'tuzat' || !H.base(); if (eski === 'tuzat') { oy.belgi(null); kalit = ''; } if (b === 'tuzat') void tuzatOch(); qt = null; imzo = ''; ol(380, zona); yangila();
  }
  function sarlavha(): void { const b = H.base(), o = joriy(); if (bol === 'natija') { nom.textContent = tr('Natijalar'); kichik.textContent = tf('${n} ta rasm', { n: H.outs().length }); } else { nom.textContent = bol === 'tuzat' ? tr('Belgilab tuzatish') : b?.name ?? tr('Render'); kichik.textContent = bol === 'tuzat' ? b?.name ?? '' : o ? H.uslubNom(o.sty) : ''; } ulB.toggleAttribute('disabled', bol !== 'natija' ? !o : !H.outs().length); }
  function foizlar(): void { const i = H.ish(); if (!i || !H.band()) return; const p = ulushi(performance.now() - i.t, i.sek, i.n, i.bitdi); asB.style.setProperty('--p', String(p)); asB.querySelector('span')!.textContent = `${Math.floor(p * 100)} %`; }
  let tik = 0, bandEdi = false;
  function yangila(): void {
    if (!tirik) return; const b = H.base(), o = joriy(), band = H.band(), i = H.ish(), sp = asB.querySelector('span')!, sm = asB.querySelector('small')!;
    bosh.hidden = !!b; tut.hidden = !b || bol === 'natija' || bol === 'tuzat'; const s = past.querySelector<HTMLElement>('.tel-son')!; s.textContent = String(H.outs().length); s.hidden = !H.outs().length; sarlavha(); tavB.classList.toggle('bor', !!H.A.extra.trim());
    asB.classList.toggle('yur', band); asB.toggleAttribute('disabled', !b || H.cfg()?.enabled === false);
    if (band) { sm.textContent = H.modellar().find(m => m.id === H.A.engine)?.nom ?? ''; foizlar(); if (!tik) tik = window.setInterval(foizlar, 300); } else { clearInterval(tik); tik = 0; sp.textContent = o && o.sty === H.A.sty ? tr('Qayta render') : tr('Render qilish'); sm.textContent = tangaS(H.narx()); }
    const n = [bol, b?.id, H.A.sty, H.src().map(x => x.id).join(), H.outs().map(x => x.id).join(), H.xato().matn, H.xato().tanga, H.tuzatBor()].join('|'); if (n !== imzo) { imzo = n; if (bol === 'natija') natijalar(); if (!(bol === 'tuzat' && tuzB)) zona(); }
    if (band !== bandEdi) { bandEdi = band; if (bol !== 'tuzat') oy.yarat(band); nurlar.forEach(f => f()); nurlar = []; if (band && b) nurlar.push(sim.nur((bol === 'uslub' ? H.A.sty : b.id) + bol, true)); else tebran(18); }
    if (i) { if (!bur || bur.yopilyapti || bur.ish.key !== i.key) { bur?.tozala(); bur = new Burchak(i, { olcham: 60 }); } else bur.yangila(i); if (!bur.el.isConnected) { sah.append(bur.el); bur.davom(); } } else if (bur) { const q = bur; bur = null; void q.tugat(true); }
    if (b && bol !== 'tuzat') void rasmQoy(b, o);
  }
  let koz: { b: string; o: string } = { b: '', o: '' };
  async function rasmQoy(b: RenderSrc, o: RenderOut | null): Promise<void> {
    const k = `${b.id}|${o?.id ?? ''}`; if (k === kalit) return; kalit = k; const oldin = koz; koz = { b: b.id, o: o?.id ?? '' };
    const im = await rasm(b.img); if (kalit !== k || !tirik) return; if (im) { const n = im.naturalWidth / im.naturalHeight; if (Math.abs(n - nis) > .002) { nis = n; ol(320, zona); } }
    const birinchi = kir && !!o, yangi = !!o && !kir && oldin.b === b.id && oldin.o !== o.id && !tanlandi(o); kir = false;
    await oy.qoy(b.img, o?.src ?? null, { birdan: birinchi || yangi, xb: birinchi || yangi ? 0 : 1 }); if (kalit !== k || !o) return;
    if (birinchi) oy.sur(eni * .72, 1300); else if (yangi) oy.sur(eni, 1100); const u = await H.toliq(o); if (kalit === k && u !== o.src) oy.tiniq(u);
  }
  /** natija hozirgina yaratildimi yoki roʻyxatdan tanlandimi: birinchisi modeldan ochiladi */
  const KORGAN = new Set<string>(); const tanlandi = (o: RenderOut): boolean => { const b = KORGAN.has(o.id); H.outs().forEach(x => KORGAN.add(x.id)); return b; };

  const ro = new ResizeObserver(() => { if (B() < 200 || klav) return; sb = 0; eni = 0; ol(0); zona(); }); ro.observe(el);
  /* klaviatura ochilganda yozilayotgan maydon uning ustida qoladi */
  const vv = window.visualViewport; let klav = false, klS = 0; const kl = (): void => { if (!vv) return; const f = document.activeElement as HTMLElement | null, q = innerHeight - vv.height > 90 && !!f && el.contains(f); klav = q; const d = q ? Math.max(0, f!.getBoundingClientRect().bottom + klS + 14 - vv.offsetTop - vv.height) : 0; klS = d; el.style.transform = d ? `translateY(${-d}px)` : ''; };
  vv?.addEventListener('resize', kl); vv?.addEventListener('scroll', kl);
  ol(0); zona();
  return { yangila: () => { if (kir) H.outs().forEach(x => KORGAN.add(x.id)); const l = rasmlar(); if (kir && !joriy() && l[0]) H.tanla(l[0].id); yangila(); }, dispose() { tirik = false; clearInterval(tik); ro.disconnect(); vv?.removeEventListener('resize', kl); vv?.removeEventListener('scroll', kl); sim.dispose(); oy.dispose(); bur?.tozala(); el.remove(); } };
}
