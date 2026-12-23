/**
 * Render planshetda (23.12.2026, egasi: «Barcha servizlarga … kerak app»). Asos — tasdiqlangan prototip.
 * Rasm katta, asboblar unga simlar bilan ulangan: yotiqda oʻng ustun, tikda rasm ostida bitta qator. Barmoq kamerani va chegarani suradi, qalam darhol belgilaydi.
 * «Erkin kamera» — loyihaning 3D modeli (jonli.ts). «Taxta» — kompyuterdagi taxtaning oʻzi (doska.ts), barmoqqa moslangan.
 */
import '../ui/telefon/telefon.css';
import './telefon.css';
import './planshet.css';
import { h, svgIcon, toast } from '../ui/dom';
import { logoSvg } from '../ui/logo';
import { tr } from '../i18n';
import { kolba } from '../ui/kolba';
import { chizgich, ib, yur } from '../ui/telefon/qism';
import { barmoq, tebran } from '../ui/telefon/barmoq';
import { oyna, simlar, rasm, type Belgi, type Ip } from './oyna';
import { Burchak, ulushi } from './kutish';
import { STY } from './providers';
import { MAX_TEXT, QUICK } from './belgilab';
import type { RenderSrc, RenderOut } from './inbox';
import type { Project } from '../core/doc';
import type { Jonli } from './jonli';
import { IK, chek, karta, modellar, nishon, ochirQ, oynalar, qoshK, qoyib, seg, sozlash, tangaS, tavsif, tutqich, tuzatYur, ulashish, type Bolalar, type RenEkran, type RenHost } from './umumiy';

type Asbob = 'uslub' | 'tavsif' | 'model' | 'soni';
const PI = {
  model: '<path d="M4 8h13M13.5 4.5 17 8l-3.5 3.5M20 16H7M10.5 12.5 7 16l3.5 3.5"/>', soni: '<path d="M12 4 3.5 8.5 12 13l8.5-4.5zM3.5 12.5 12 17l8.5-4.5M3.5 16.5 12 21l8.5-4.5"/>',
  shox: '<circle cx="6" cy="12" r="2.4"/><circle cx="18" cy="6" r="2.4"/><circle cx="18" cy="18" r="2.4"/><path d="M8.2 11 15.8 7M8.2 13l7.6 4"/>', kub: '<path d="M12 3.5 20 8v8l-8 4.5L4 16V8zM4 8l8 4.5L20 8M12 12.5v8"/>', rakurs: '<path d="M4 7h3l1.5-2h7L17 7h3v12H4z"/><circle cx="12" cy="13" r="3.6"/>',
};
const UST = 52, ONG = 328, PAST = 262;

export function planshet(H: RenHost): RenEkran {
  const el = h('div', { class: 'tel rt rp' }), O = oynalar(el), W = (): number => el.clientWidth, B = (): number => el.clientHeight - UST, yotiq = (): boolean => W() > el.clientHeight;
  let F = { x: 20, y: 20, w: 0, h: 0 }, nis = 16 / 9, tx = 0, ochiq: Asbob | '' = '', kalit = '', imzo = '', kir = true, tirik = true, bur: Burchak | null = null, nurlar: (() => void)[] = [], bandEdi = false;
  let doc: Project | null = null, J: Jonli | null = null, jon = false, jonOl = false, mm = 35, soat = 14;
  const oy = oyna(() => tutJoy()), g3 = h('div', { class: 'rp-3d', hidden: true }), ram = h('div', { class: 'rp-ram' }, g3, oy.el), tut = tutqich(oy, () => F.w), ul = h('i', { class: 'rp-ul' }), tas = h('div', { class: 'rt-qt rp-tas' }), chq = h('div', { class: 'rp-chq', hidden: true }), as = h('div', { class: 'rp-as' });
  const bosh = h('button', { type: 'button', class: 'rt-bosh', hidden: true, onclick: () => H.rasmOl('base') }, svgIcon(IK.qosh), h('b', {}, tr('Rasm yuklash')));
  const kb = h('div', { class: 'rp-kb' }, ram, tas, chq, as, tut, ul); ram.append(bosh);
  const nom = h('b', {}), kichik = h('small', {}), sg = h('div', { class: 'tel-seg rp-sg', role: 'group', 'aria-label': tr('Koʻrinish') }, ...([['kadr', 'Kadr'], ['taxta', 'Taxta']] as const).map(([k, n]) => h('button', { type: 'button', 'data-rej': k, onclick: () => { if ((k === 'taxta') !== H.taxtami()) { tuzYop(); H.taxta(k === 'taxta'); } } }, tr(n))));
  const ulB = h('button', { type: 'button', class: 'tel-tg', id: 'rtUlash', onclick: () => { const o = joriy(); ulashish(H, O, o ? [o] : [], { boldi: () => undefined, sahna: () => { if (H.taxtami()) H.taxta(false); }, yangila }); } }, svgIcon(IK.ulash), h('span', {}, tr('Yuborish')));
  const tepa = h('header', { class: 'tel-ust' }, h('button', { type: 'button', class: 'rp-logo', 'aria-label': tr('Loyihalar'), title: tr('Loyihalar'), onclick: H.chiqish }, logoSvg(24)), h('div', { class: 'tel-nom' }, nom, kichik), sg, ulB);
  el.append(kb, tepa); H.root.append(el); const sim = simlar(kb);

  /* ---------- joriy kadr va natija ---------- */
  const rasmlar = (): RenderOut[] => { const b = H.base(); return b && !jon ? H.outs().filter(o => o.srcId === b.id && !o.vid) : []; };
  const joriy = (): RenderOut | null => { const l = rasmlar(); return l.find(o => o.id === H.tanlangan()) ?? l.find(o => o.sty === H.A.sty) ?? null; };
  const natijaTanla = (o: RenderOut): void => { if (o.sty && STY.some(s => s[0] === o.sty)) H.A.sty = o.sty; H.tanla(o.id); };

  /* ---------- joylashuv ---------- */
  function olch(): void {
    const w = W(), b = B(), y = yotiq(), n = jon ? 16 / 9 : nis, past = chq.hidden ? PAST - 104 : PAST, mw = y ? w - ONG - 20 : w - 40, mb = y ? b - past : Math.min(b * .46, mw / (16 / 9)), fw = Math.min(mw, mb * n), fb = fw / n;
    F = { x: Math.round(20 + (mw - fw) / 2), y: 20 + Math.round(y ? (mb - fb) / 2 : 0), w: Math.round(fw), h: Math.round(fb) }; const pas = y ? 20 + mb : F.y + F.h;
    kb.classList.toggle('tik', !y); ram.style.cssText = `left:${F.x}px;top:${F.y}px;width:${F.w}px;height:${F.h}px`;
    if (y) { tas.style.cssText = `left:0;width:${w - ONG}px;top:${pas + 4}px`; chq.style.cssText = `left:20px;width:${w - ONG - 20}px;bottom:12px`; as.style.cssText = `right:0;width:${ONG - 12}px;top:0;bottom:0`; }
    else { as.style.cssText = `left:0;right:0;top:${pas + 2}px;bottom:${chq.hidden ? 140 : 246}px`; tas.style.cssText = `left:0;right:0;bottom:${chq.hidden ? 8 : 112}px`; chq.style.cssText = 'left:20px;right:20px;bottom:12px'; }
    ul.style.transform = `translate(${F.x + F.w}px,${F.y + F.h / 2}px)`; ul.hidden = !y; oy.chiz(); tutJoy(); sim.uygot();
  }
  function tutJoy(): void { tx = F.x + chek(jon ? 0 : oy.xb(), 0, F.w); tut.style.transform = `translate(${tx}px,${F.y + F.h}px)`; tut.classList.toggle('xira', jon || !oy.bormi() || H.band()); tut.setAttribute('aria-valuenow', String(Math.round(oy.ulush() * 100))); sim.uygot(); }

  /* ---------- rasm ustida barmoq va qalam ---------- */
  let tuz = false, bl: Belgi[] = [], chz: Belgi | null = null, tz: RenderOut | null = null, tuzB = false, amal = tr(QUICK[0][0]);
  const belgiBos = (p: { x: number; y: number }): void => { if (tuzB || !tz) return; chz = { p: [oy.teskari(p.x, p.y)], t: 0, yop: false }; bl = [...bl, chz]; oy.belgi(bl); };
  const belgiSur = (p: { x: number; y: number }): void => { if (chz) { chz.p.push(oy.teskari(p.x, p.y)); oy.chiz(); } };
  const belgiQoy = (): void => { if (!chz) return; if (chz.p.length > 6) { chz.yop = true; tebran(); } else bl = bl.filter(m => m !== chz); chz = null; oy.belgi(bl); tuzHolat(); };
  barmoq(oy.el, {
    qalam: { bos: p => { if (H.band() || !H.base()) return; if (!tuz) tuzOch(); belgiBos(p); }, sur: belgiSur, qoy: belgiQoy },
    bos: p => { if (tuz) belgiBos(p); }, sur: (dx, dy, p) => { if (tuz) { belgiSur(p); return; } if (oy.bormi() && oy.zum() < 1.02) oy.parda(oy.xb() + dx); else oy.suril(dx, dy); },
    qoy: (vx, _, s) => { if (tuz) belgiQoy(); else if (s && oy.bormi() && oy.zum() < 1.02) qoyib(oy, F.w, vx); }, teg: () => { if (!tuz && !H.band()) oy.almash(); }, ikki: () => { if (oy.zum() > 1.02) oy.tikla(); },
    chim: g => { if (chz) { bl = bl.filter(m => m !== chz); chz = null; oy.belgi(bl); } oy.yaqin(g.k, g.x, g.y, g.dx, g.dy); }, chimT: () => { if (oy.zum() < 1.04) oy.tikla(); },
  });

  /* ---------- jonli kamera ---------- */
  async function jonliOch(): Promise<void> {
    if (H.band() || jon || jonOl || !doc) return; jonOl = true; tuzYop(); const kut = h('div', { class: 'rp-kut' }, kolba('192,138,30', 54)); ram.append(kut);
    try {
      jon = true; g3.hidden = false; olch(); belgilash(); yangila(); await new Promise(r => setTimeout(r, 60));   // kolba chizilib ulgursin: model qurilishi asosiy oqimni band qiladi
      if (!J) { const m = await import('./jonli'); J = await m.jonli(g3, doc); mm = Math.round(chek(J.hozirgiLinza(), 20, 85)); J.linza(mm); J.soat(soat); chizgichlar(); J.surildi(() => undefined); }
      if (!tirik) { J.dispose(); return; } oy.el.style.display = 'none';
    } catch (e) { console.error(e); jon = false; g3.hidden = true; toast(tr('3D model ochilmadi')); olch(); yangila(); }
    kut.remove(); jonOl = false; yangila();
  }
  function jonliYop(): void { if (!jon) return; jon = false; g3.hidden = true; oy.el.style.display = ''; kalit = ''; olch(); }
  function chizgichlar(): void {
    chq.replaceChildren(h('div', {}, h('small', {}, tr('Linza')), chizgich({ min: 20, max: 85, v: mm, kat: 9, har: 5, nom: tr('Linza'), birlik: 'mm', id: 'linza', ozgar: v => { mm = v; J?.linza(v); } })),
      h('div', {}, h('small', {}, tr('Quyosh, 21-iyun')), chizgich({ min: 20, max: 84, v: Math.round(soat * 4), kat: 12, har: 4, nom: tr('Quyosh vaqti'), birlik: '', id: 'quyosh', yoz: v => `${Math.floor(v / 4)}:${String(v % 4 * 15).padStart(2, '0')}`, ozgar: v => { soat = v / 4; J?.soat(soat); } })));
  }
  async function rakurslar(): Promise<void> {
    if (H.band() || jonOl) return; if (!jon) await jonliOch(); if (!J) return; const e = tas.querySelector('[data-id=rakurs]'); e?.classList.add('yur'); await new Promise(r => setTimeout(r, 60));
    const l = J.rakurslar(); e?.classList.remove('yur'); if (!l.length) { toast(tr('Rakurslar olinmadi')); return; } jonliYop(); await H.manba(l);
  }

  /* ---------- kadrlar tasmasi ---------- */
  const ikonK = (id: string, ik: string, n: string, tan: boolean, fn: () => void): HTMLElement => { const e = qoshK(id, n, fn); e.setAttribute('aria-pressed', String(tan)); e.querySelector('.rt-kr')!.replaceChildren(svgIcon(ik)); return e; };
  function tasma(): void {
    const x = tas.scrollLeft, b = H.base(), eski = tas.childElementCount;
    tas.replaceChildren(...(doc ? [ikonK('jonli', PI.kub, tr('Erkin kamera'), jon, () => void jonliOch())] : []), ...H.src().slice(0, 24).map(s => karta(s.id, H.outs().find(o => o.srcId === s.id && !o.vid)?.src ?? s.img, s.name, !jon && s.id === b?.id, () => kadrga(s.id), () => kadrMenyu(s))),
      ...(doc ? [ikonK('rakurs', PI.rakurs, tr('Rakurslar toʻplami'), false, () => void rakurslar())] : []), qoshK('qosh', tr('Rasm qoʻshish'), () => H.rasmOl('base')));
    tas.scrollLeft = x; if (!eski) belgilash();
  }
  const belgilash = (): void => { tas.querySelectorAll<HTMLElement>('.rt-k').forEach(e => { if (e.dataset.id !== 'qosh' && e.dataset.id !== 'rakurs') e.setAttribute('aria-pressed', String(jon ? e.dataset.id === 'jonli' : e.dataset.id === H.base()?.id)); }); const t = tas.querySelector<HTMLElement>('[aria-pressed=true]'); if (t) tas.scrollTo({ left: t.offsetLeft - tas.clientWidth / 2 + t.offsetWidth / 2, behavior: 'smooth' }); };
  tas.addEventListener('scroll', () => sim.uygot(), { passive: true }); as.addEventListener('scroll', () => sim.uygot(), { passive: true });
  function kadrga(id: string): void { if (H.band()) return; tuzYop(); if (!jon && id === H.base()?.id) { oy.almash(); return; } jonliYop(); H.tanla(''); H.kadr(id); const l = rasmlar(); if (!joriy() && l[0]) natijaTanla(l[0]); yangila(); belgilash(); eshit(`t${id}`); }
  function uslubga(k: string): void { if (H.band()) return; if (k === H.A.sty && joriy()?.sty === k) { oy.almash(); return; } H.A.sty = k; H.tanla(''); H.saqla(); yangila(); eshit('auslub'); }
  function kadrMenyu(s: RenderSrc): void { if (H.band()) return; O.och(() => [h('div', { class: 'tel-sr' }, h('h2', {}, s.name)), ochirQ(O, tr('Kadrni oʻchirish'), () => H.kadrOchir(s.id))], 170); }
  const eshit = (id: string): void => { requestAnimationFrame(() => sim.nur(id)); tebran(4); };

  /* ---------- asboblar: har biri rasmga ulangan ---------- */
  let QT: [string, HTMLElement][] = [], tik: (() => Bolalar) | null = null;
  const asB = h('button', { type: 'button', class: 'tel-tg rt-bt', id: 'rtGo', onclick: () => void yarat() }, h('span', {}), h('small', {}));
  async function yarat(): Promise<void> { if (H.band() || jonOl || (!jon && !H.base())) return; tebran(12); if (jon) { const k = J!.kadr(tr('Erkin kamera')); jonliYop(); await H.manba([k]); belgilash(); } H.yarat(); }
  function qator(k: string, ik: string, n: string, qiy: string, ich: (() => Bolalar) | null, fn?: () => void, xira = false): HTMLElement {
    const y = yotiq(), on = !!ich && ochiq === k, e = h('div', { class: `rp-q${on ? ' och' : ''}`, 'data-k': k }, h('button', { type: 'button', class: 'rp-qb', 'aria-expanded': ich ? on : undefined, disabled: xira || undefined, onclick: () => { eshit(`a${k}`); if (!ich) { fn!(); return; } ochiq = on && y ? '' : k as Asbob; asbob(true); } }, h('i', {}, svgIcon(ik)), h('b', {}, n), h('span', {}, qiy)), on && y ? h('div', { class: 'rp-ich' }, ...ich!()) : null);
    if (on && !y) tik = ich; QT.push([k, e]); return e;
  }
  function asbob(harakat = false): void {
    const y0 = new Map(harakat ? QT.map(q => [q[0], q[1].offsetTop] as const) : []), sk = as.scrollTop, y = yotiq(), A = H.A, X = H.xato(); QT = []; tik = null; if (tuz) { tuzPanel(); simQur(); return; } if (!y && !ochiq) ochiq = 'uslub';
    const o = joriy(), q = (): void => yangila(true), qat = y ? as : h('div', { class: 'rp-n' }), sl = STY.map(s => s[0]);
    const l = [qator('uslub', IK.uslub, tr('Uslub'), A.sty ? H.uslubNom(A.sty) : '', () => [h('div', { class: 'rp-usl' }, ...sl.map(k => karta(k, H.uslubRasm(k), H.uslubNom(k), k === A.sty, () => uslubga(k))))]),
      qator('tavsif', IK.soz, tr('Tavsif'), A.extra.trim() || tr('yoʻq'), () => tavsif(H, () => { ochiq = ''; asbob(true); }).slice(1)), qator('model', PI.model, tr('Model'), H.modellar().find(m => m.id === A.engine)?.nom ?? '', () => [modellar(H, q)]),
      qator('soni', PI.soni, tr('Variantlar'), String(A.n), () => [seg(tr('Variantlar'), [['1', '1'], ['2', '2'], ['4', '4']], String(A.n), 'n', v => { A.n = +v; H.saqla(); q(); })]), qator('sozla', IK.sozla, tr('Sozlamalar'), '', null, () => sozlash(H, O, q, false)), h('div', { class: 'rp-j' }),
      qator('tuzat', IK.tuzat, tr('Tuzatish'), H.tuzatBor() ? tangaS(H.tuzatNarx()) : tr('tez orada'), null, tuzOch, jon || !H.base()), qator('katta', IK.katta, tr('Kattalashtirish'), tangaS(H.tangasi('up2')), null, () => { const x = joriy(); if (x) H.kattalashtir(x); }, !o || !H.mumkin(o) || H.band()),
      qator('taxta', PI.shox, tr('Taxtada davom etish'), '', null, () => { const x = joriy(); H.taxta(true, x?.id ?? H.base()?.id); }, jon || !H.base())];
    qat.replaceChildren(...l); if (!y) as.replaceChildren(qat, ...(tik ? [h('div', { class: 'rp-ich keng', 'data-k': ochiq }, ...(tik as () => Bolalar)())] : []));
    as.append(h('div', { class: 'rp-r' }, X.matn ? h('div', { class: 'rt-xato', role: 'alert' }, h('span', {}, X.matn), X.tanga ? h('button', { type: 'button', class: 'tel-tg', onclick: H.tangaOl }, tr('Tanga sotib olish')) : null) : null, asB)); as.scrollTop = sk;
    if (harakat && y) for (const [k, e] of QT) { const d = (y0.get(k) ?? e.offsetTop) - e.offsetTop; if (d) yur(320, t => { e.style.transform = t < 1 ? `translateY(${d * (1 - t)}px)` : ''; e.dataset.d = String(d * (1 - t)); sim.uygot(); }); }
    simQur();
  }

  /* ---------- simlar ---------- */
  function simQur(): void {
    const y = yotiq(), l: Ip[] = [], o: [number, number] = [0, 0];
    if (y) ([...tas.children] as HTMLElement[]).forEach((e, i) => l.push({ id: `t${e.dataset.id}`, kech: i * 24, tur: 'tik', tan: e.getAttribute('aria-pressed') === 'true', a: () => [tx, F.y + F.h], b: () => { if (!e.isConnected) return null; const x = tas.offsetLeft + e.offsetLeft - tas.scrollLeft + e.offsetWidth / 2; return x < -20 || x > tas.offsetWidth + 10 ? null : [x, tas.offsetTop + e.offsetTop]; } }));
    for (const [i, [k, e]] of [...QT, ...(y ? [['r', tuz ? tzB : asB] as [string, HTMLElement]] : [])].entries()) { const t = e.querySelector<HTMLElement>('.rp-qb i') ?? e, tug = k === 'r';
      l.push({ id: `a${k}`, kech: 120 + i * 30, tur: y ? 'yon' : 'tik', tan: k === ochiq || tug || k === 'belgi', a: () => (y ? [F.x + F.w, F.y + F.h / 2] : [tx, F.y + F.h]), b: () => { if (!e.isConnected) return null; const r = t.getBoundingClientRect(), k0 = kb.getBoundingClientRect(); if (!y) return k === 'belgi' ? null : [r.left - k0.left + r.width / 2, r.top - k0.top]; const z = r.top - k0.top + (k === 'belgi' ? 22 : r.height / 2); return !tug && (z > B() - 78 || z < 4) ? null : [r.left - k0.left - (k === 'belgi' ? 8 : 0), z]; } }); }
    void o; sim.qoy(l);
  }

  /* ---------- tuzatish: qalam yoki barmoq bilan bir nechta joy belgilanadi ---------- */
  const tzB = h('button', { type: 'button', class: 'tel-tg q rt-bt', id: 'rtTuzat', onclick: () => void tuzatQil() }, h('span', {}, tr('Tuzatish')), h('small', {}));
  function tuzOch(): void { if (tuz || H.band() || jon || !H.base()) return; tuz = true; bl = []; const o = tz = nishon(H, joriy()); if (!o) { tuz = false; return; } oy.belgi(bl); void oy.qoy(o.src, null, { birdan: true, joy: true }).then(async () => { const u = await H.toliq(o); if (tuz && tz === o && u !== o.src) await oy.qoy(u, null, { birdan: true, joy: true }); }); tut.hidden = true; asbob(); sarlavha(); }
  function tuzYop(): void { if (!tuz || tuzB) return; tuz = false; bl = []; chz = tz = null; oy.belgi(null); tut.hidden = false; kalit = ''; asbob(); yangila(); }
  function tuzPanel(): void {
    const t = h('textarea', { class: 'tel-kirit', rows: 2, maxlength: MAX_TEXT, 'aria-label': tr('Nimani oʻzgartiramiz?') }) as HTMLTextAreaElement; t.value = amal;
    const cp = h('div', { class: 'rt-gp' }, ...QUICK.map(([n]) => h('button', { type: 'button', class: 'rt-cp', 'aria-pressed': amal === tr(n), onclick: () => { amal = t.value = tr(n); bel(); } }, tr(n)))), bel = (): void => { cp.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.textContent === amal))); tuzHolat(); }; t.oninput = () => { amal = t.value; bel(); };
    const b = h('div', { class: 'rp-tz' }, h('div', { class: 'tel-sr' }, h('h2', {}, tr('Nimani oʻzgartiramiz?')), ib(IK.orqaga, tr('Belgini olib tashlash'), () => { if (tuzB) return; bl = bl.slice(0, -1); oy.belgi(bl); tuzHolat(); })), t, cp); QT = [['belgi', b]];
    as.replaceChildren(b, h('div', { class: 'rp-r' }, h('button', { type: 'button', class: 'tel-tg', id: 'rtTayyor', onclick: tuzYop }, tr('Tayyor')), tzB)); tuzHolat();
  }
  function tuzHolat(): void { if (!tuz || tuzB) return; tzB.toggleAttribute('disabled', !bl.some(m => m.yop) || !amal.trim() || !H.tuzatBor()); tzB.querySelector('small')!.textContent = H.tuzatBor() ? tangaS(H.tuzatNarx()) : tr('tez orada'); }
  async function tuzatQil(): Promise<void> {
    const o = tz, l = bl.filter(m => m.yop); if (!o || !l.length || tuzB || !amal.trim()) return; tuzB = true; tebran(12); const st = sim.nur('ar', true), ok = await tuzatYur(H, oy, o, l, amal, ram, tzB, () => tuz && tz === o);
    st(); tuzB = false; if (ok) { bl = []; tz = joriy(); } tuzHolat(); yangila();
  }

  /* ---------- yangilash ---------- */
  function sarlavha(): void {
    const b = H.base(), o = joriy(), t = H.taxtami(); sg.querySelectorAll('button').forEach(e => e.setAttribute('aria-pressed', String((e.dataset.rej === 'taxta') === t))); el.classList.toggle('taxtada', t);
    nom.textContent = t ? tr('Taxta') : tuz ? tr('Belgilab tuzatish') : jon ? tr('Erkin kamera') : b?.name ?? tr('Render'); kichik.textContent = tuz ? b?.name ?? '' : t || jon ? doc?.name ?? '' : o ? H.uslubNom(o.sty) : ''; ulB.toggleAttribute('disabled', !o);
  }
  function foizlar(): void { const i = H.ish(); if (!i || !H.band()) return; const p = ulushi(performance.now() - i.t, i.sek, i.n, i.bitdi); asB.style.setProperty('--p', String(p)); asB.querySelector('span')!.textContent = `${Math.floor(p * 100)} %`; }
  let soatT = 0, kadrlar = '';
  function yangila(majbur = false): void {
    if (!tirik) return; const b = H.base(), o = joriy(), band = H.band(), i = H.ish(), sp = asB.querySelector('span')!, sm = asB.querySelector('small')!; sarlavha(); if (H.taxtami()) return;
    bosh.hidden = !!b || jon || jonOl; tut.hidden = tuz || (!b && !jon); ram.classList.toggle('jon', jon); chq.classList.toggle('xira', !jon);
    asB.classList.toggle('yur', band); asB.classList.toggle('q', !o); asB.toggleAttribute('disabled', (!b && !jon) || H.cfg()?.enabled === false);
    if (band) { sm.textContent = H.modellar().find(m => m.id === H.A.engine)?.nom ?? ''; foizlar(); if (!soatT) soatT = window.setInterval(foizlar, 300); } else { clearInterval(soatT); soatT = 0; sp.textContent = o && o.sty === H.A.sty ? tr('Qayta render') : tr('Render qilish'); sm.textContent = tangaS(H.narx()); }
    const k = [jon, b?.id, H.src().map(x => x.id).join(), H.outs().map(x => x.id).join(), !!doc].join('|'); if (k !== kadrlar) { kadrlar = k; tasma(); }
    const n = [k, tuz, o?.id, H.A.sty, H.A.engine, H.A.n, band, H.xato().matn, H.xato().tanga, H.tuzatBor(), H.modellar().length].join('|'); if ((n !== imzo || majbur) && !tuzB && !(tuz && !majbur && imzo.split('|')[5] === 'true')) asbob(); imzo = n;
    if (band !== bandEdi) { bandEdi = band; if (!tuz) oy.yarat(band); nurlar.forEach(f => f()); nurlar = []; if (band && b) nurlar.push(sim.nur('ar', true), sim.nur(`t${b.id}`, true)); else tebran(18); tutJoy(); }
    if (i) { if (!bur || bur.yopilyapti || bur.ish.key !== i.key) { bur?.tozala(); bur = new Burchak(i, { olcham: 72 }); } else bur.yangila(i); if (!bur.el.isConnected) { ram.append(bur.el); bur.davom(); } } else if (bur) { const q = bur; bur = null; void q.tugat(true); }
    if (b && !tuz && !jon) void rasmQoy(b, o);
  }
  let koz = { b: '', o: '' }; const KORGAN = new Set<string>(), korgan = (o: RenderOut): boolean => { const b = KORGAN.has(o.id); H.outs().forEach(x => KORGAN.add(x.id)); return b; };
  /** yangi yaratilgan natija modeldan ochiladi, tanlangani darhol */
  async function rasmQoy(b: RenderSrc, o: RenderOut | null): Promise<void> {
    const k = `${b.id}|${o?.id ?? ''}`; if (k === kalit) return; kalit = k; const oldin = koz; koz = { b: b.id, o: o?.id ?? '' };
    const im = await rasm(b.img); if (kalit !== k || !tirik) return; if (im) { const n = chek(im.naturalWidth / im.naturalHeight, .5, 2.6); if (Math.abs(n - nis) > .002) { nis = n; olch(); } }
    const birinchi = kir && !!o, yangi = !!o && !kir && oldin.b === b.id && oldin.o !== o.id && !korgan(o); kir = false;
    await oy.qoy(b.img, o?.src ?? null, { birdan: birinchi || yangi, xb: birinchi || yangi ? 0 : 1 }); if (kalit !== k || !o) return;
    if (birinchi) oy.sur(F.w * .74, 1500); else if (yangi) oy.sur(F.w, 1100); const u = await H.toliq(o); if (kalit === k && u !== o.src) oy.tiniq(u);
  }

  const ro = new ResizeObserver(() => { if (el.clientHeight < 200 || document.activeElement?.matches('.rp textarea')) return; olch(); asbob(); }); ro.observe(el);
  olch(); void import('./jonli').then(m => m.jonliLoyiha()).then(d => { if (!d || !tirik) return; doc = d; chizgichlar(); chq.hidden = false; olch(); yangila(); if (!H.base()) void jonliOch(); });
  return { yangila: () => { if (kir) H.outs().forEach(x => KORGAN.add(x.id)); const l = rasmlar(); if (kir && !joriy() && l[0]) H.tanla(l[0].id); yangila(); }, dispose() { tirik = false; clearInterval(soatT); ro.disconnect(); sim.dispose(); oy.dispose(); J?.dispose(); bur?.tozala(); O.yop(); el.remove(); } };
}
