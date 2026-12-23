/**
 * Render: telefon va planshet ekranlariga umumiy qism (23.12.2026): xizmat bilan bogʻlanish (RenHost), belgilar, kartalar va oynalar
 * (sozlama, tavsif, uslublar, odamlar, yuborish), belgilab tuzatish yurishi. Joylashuv — telefon.ts va planshet.ts da.
 */
import { h, svgIcon, toast } from '../ui/dom';
import { tr, tf } from '../i18n';
import { IK as IK0, ib, varaq, yur } from '../ui/telefon/qism';
import { tebran } from '../ui/telefon/barmoq';
import { rasm, silliq, type Belgi, type Oyna } from './oyna';
import { Burchak, ulushi, type Ish } from './kutish';
import { STY, FIDELITY, SUBJECTS, ROLES, PERSONAS, personaSrc, faslFor, type RenState, type RefRole } from './providers';
import { QUICK, type Mark } from './belgilab';
import type { Engine, RenderCfg } from './api';
import type { RenderSrc, RenderOut } from './inbox';
import type { BgOpen } from './belgilab-ui';

export interface RenHost {
  root: HTMLElement; A: RenState; src(): RenderSrc[]; outs(): RenderOut[]; base(): RenderSrc | null; cfg(): RenderCfg | null; refs(): { id: string; img: string; name: string; role: RefRole }[];
  xato(): { matn: string; tanga: boolean }; band(): boolean; ish(): Ish | null;
  tanlangan(): string; tanla(id: string): void; kadr(id: string): void; saqla(): void;
  narx(): number; tangasi(e: Engine): number; plus(): boolean; modellar(): { id: Engine; nom: string; izoh: string }[]; uslubRasm(k: string): string; uslubNom(k: string): string;
  yarat(): void; rasmOl(f: 'base' | 'ref'): void; odam(ids: string[]): Promise<void>; refOl(id: string): void; refRol(id: string, r: RefRole): void; refBor(o: RenderOut): Promise<void>;
  toliq(o: RenderOut): Promise<string>; fayl(o: RenderOut): Promise<Blob>; saqlaFayl(o: RenderOut): void; video(o: RenderOut): HTMLElement;
  kattalashtir(o: RenderOut): void; mumkin(o: RenderOut): boolean; albom(o: RenderOut): void; asos(o: RenderOut): void; ochir(o: RenderOut): Promise<void>; kadrOchir(id: string): Promise<void>;
  tuzatBor(): boolean; tuzatNarx(): number; oqi(o: RenderOut): Promise<string>; bg(o: RenderOut, img: string): BgOpen;
  /** planshet: jonli kameradan yoki rakurslardan asos rasm qoʻshiladi, birinchisi tanlanadi */ manba(l: Omit<RenderSrc, 'id' | 't'>[]): Promise<void>;
  /** planshet: Labning oʻz taxtasi (doska.ts). id — shu rasmdan davom etish */ taxta(och: boolean, id?: string): void; taxtami(): boolean;
  tangaOl(): void; sozlama(): void; chiqish(): void; toliqKor(): void;
}
export interface RenEkran { yangila(): void; dispose(): void }
export type Bolalar = (Node | null | false)[];

export const IK = {
  ...IK0,
  kadr: '<path d="M4 8V5.5A1.5 1.5 0 0 1 5.5 4H8M16 4h2.5A1.5 1.5 0 0 1 20 5.5V8M20 16v2.5a1.5 1.5 0 0 1-1.5 1.5H16M8 20H5.5A1.5 1.5 0 0 1 4 18.5V16"/>',
  uslub: '<path d="M12 4a8 8 0 1 0 0 16c1.6 0 1.8-1.2 1.2-2.2-.7-1.3.2-2.6 1.7-2.6H17a3 3 0 0 0 3-3.2C20 7.5 16.4 4 12 4z"/><circle cx="8.3" cy="11" r=".6"/><circle cx="11.5" cy="7.8" r=".6"/><circle cx="15.5" cy="9.5" r=".6"/>',
  tuzat: '<path d="M14.5 4.5 19.5 9.5M4 20l9-9M16 3.5l1 2 2 1-2 1-1 2-1-2-2-1 2-1zM19 14l.6 1.4 1.4.6-1.4.6L19 18l-.6-1.4L17 16l1.4-.6z"/>', galereya: '<path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z"/>',
  soz: '<path d="M4 6h16v10H10l-4 3.5V16H4z"/>', sozla: '<path d="M4 8h9M17 8h3M4 16h3M11 16h9"/><circle cx="15" cy="8" r="2"/><circle cx="9" cy="16" r="2"/>', ulash: '<path d="M12 15V4M8 7.5 12 3.5l4 4M6 11.5v7.5h12v-7.5"/>',
  varaq: '<path d="M6 3.5h8.5L19 8v12.5H6zM14 3.5V8.5h5"/>', katta: '<path d="M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5"/>', orqaga: '<path d="M9 7 4.5 11.5 9 16M4.5 11.5H15a4.5 4.5 0 0 1 0 9h-3"/>', saqla: '<path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 20h14"/>', ochir: '<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/>', yur: '<path d="M8 5.5v13l10-6.5z"/>',
};
const GAP = ['Erta tong, uzun soyalar', 'Hovlida bolalar', 'Yomgʻirdan keyin', 'Bahor, gullagan daraxtlar'];
export const chek = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
/** uzoq bosish; true qaytgan bosishdan keyin click sezilmaydi */
export function uzoq(e: HTMLElement, fn: () => void, teg: () => void): void {
  let t = 0, uz = false, x = 0, y = 0;
  e.addEventListener('pointerdown', p => { uz = false; x = p.clientX; y = p.clientY; clearTimeout(t); t = window.setTimeout(() => { uz = true; tebran(12); fn(); }, 420); });
  for (const n of ['pointerup', 'pointercancel', 'pointermove'] as const) e.addEventListener(n, p => { if (n !== 'pointermove' || Math.hypot(p.clientX - x, p.clientY - y) > 8) clearTimeout(t); });
  e.addEventListener('contextmenu', p => p.preventDefault()); e.addEventListener('click', () => { if (!uz) teg(); });
}

/* ---------- ikkala ekranda bir xil mazmun: sozlash, tavsif, ulashish ---------- */
export const qator = (chap: Node | null, nom: string, kichik: string, ong: string | Node | null, fn: () => void, x: Record<string, unknown> = {}): HTMLElement => h('button', { type: 'button', class: 'tel-qt', onclick: fn, ...x }, chap, h('span', { class: 'm' }, h('b', {}, nom), kichik ? h('small', {}, kichik) : null), ong ? h('span', { class: 'o' }, ong) : null);
export const seg = (nom: string, l: [string, string][], v: string, k: string, fn: (v: string) => void): HTMLElement => h('div', { class: 'tel-seg', role: 'group', 'aria-label': nom }, ...l.map(([i, t]) => h('button', { type: 'button', [`data-${k}`]: i, 'aria-pressed': i === v, onclick: () => fn(i) }, t)));
export const tangaS = (n: number): string => tf('${c} tanga', { c: n });
export function modellar(H: RenHost, ozgar: () => void): HTMLElement {
  return h('div', { class: 'rt-ml' }, ...H.modellar().map(m => h('button', { type: 'button', class: 'tel-qt', 'data-eng': m.id, 'aria-pressed': H.A.engine === m.id, onclick: () => { H.A.engine = m.id; H.saqla(); ozgar(); } }, h('i', { class: 'rt-nq' }), h('span', { class: 'm' }, h('b', {}, m.nom), h('small', {}, m.izoh)), h('span', { class: 'o' }, tangaS(H.tangasi(m.id))))));
}
export function tavsif(H: RenHost, tayyor: () => void): Bolalar {
  const t = h('textarea', { class: 'tel-kirit', id: 'rtExtra', rows: 4, maxlength: 400, placeholder: tr('Rasmda nima boʻlsin?'), 'aria-label': tr('Tavsif') }) as HTMLTextAreaElement; t.value = H.A.extra; t.oninput = () => { H.A.extra = t.value; };
  return [h('div', { class: 'tel-sr' }, h('h2', {}, tr('Tavsif'))), t, h('div', { class: 'rt-gp' }, ...GAP.map(g => h('button', { type: 'button', class: 'rt-cp', onclick: () => { const q = tr(g); t.value = H.A.extra = (t.value.trim() ? `${t.value.trim()}, ${q.toLowerCase()}` : q).slice(0, 400); } }, tr(g)))),
    h('div', { class: 'tel-amal' }, h('button', { type: 'button', class: 'tel-tg q', id: 'rtTayyor', onclick: () => { H.saqla(); tayyor(); } }, tr('Tayyor')))];
}

export const karta = (id: string, src: string, n: string, tan: boolean, fn: () => void, uz?: () => void): HTMLElement => { const e = h('button', { type: 'button', class: 'rt-k', 'data-id': id, 'aria-pressed': tan }, h('span', { class: 'rt-kr' }, h('img', { src, alt: '', draggable: 'false' })), h('b', {}, n)); if (uz) uzoq(e, uz, fn); else e.addEventListener('click', fn); return e; };
export const qoshK = (id: string, n: string, fn: () => void): HTMLElement => h('button', { type: 'button', class: 'rt-k yana', 'data-id': id, onclick: fn }, h('span', { class: 'rt-kr' }, svgIcon(IK.qosh)), h('b', {}, n));

/* ---------- varaq (modal) ---------- */
export interface Oynalar { och(mazmun: () => Bolalar, b: number): () => void; yop(): void }
export function oynalar(el: HTMLElement): Oynalar {
  let yopM: (() => void) | null = null;
  return {
    yop: () => yopM?.(),
    och(mazmun, b) {
      yopM?.(); let ketdi = false; const pd = h('div', { class: 'rt-parda', onclick: () => yop() }), mo = h('div', { class: 'rt-modal', role: 'dialog', 'aria-modal': 'true' }, pd); el.append(mo);
      const v = varaq(mo, 0, (y, qolda) => { if (qolda && y <= 4) yop(); }); v.qoy(mazmun(), [2, Math.min(b, Math.round(el.clientHeight * .92))], 1); requestAnimationFrame(() => mo.classList.add('bor'));
      const yop = (): void => { if (ketdi) return; ketdi = true; yopM = null; v.dispose(); mo.remove(); }; yopM = yop; return () => { if (!ketdi) v.almash(mazmun()); };
    },
  };
}
/** oʻchirish ikki bosishda */
export const ochirQ = (O: Oynalar, nomi: string, fn: () => Promise<unknown>): HTMLElement => { let b = false; const e: HTMLElement = qator(svgIcon(IK.ochir), nomi, '', null, () => { if (!b) { b = true; e.querySelector('b')!.textContent = tr('Yana bir bosing, oʻchiriladi'); e.classList.add('fail'); return; } O.yop(); void fn(); }); return e; };
/** Render sozlamasi. toliq = false — model va variantlar ekranning oʻzida turadi (planshet) */
export function sozlash(H: RenHost, O: Oynalar, yangila: () => void, toliq = true): void {
    const A = H.A, q = (): void => { yangila(); y(); };
    const y = O.och(() => [h('div', { class: 'tel-sr' }, h('h2', {}, tr('Render sozlamasi'))), ...(toliq ? [modellar(H, q), h('div', { class: 'tel-guruh' }, tr('Variantlar')), seg(tr('Variantlar'), [['1', '1'], ['2', '2'], ['4', '4']], String(A.n), 'n', v => { A.n = +v; H.saqla(); q(); })] : []),
      h('div', { class: 'tel-guruh' }, tr('Asosga sodiqlik')), seg(tr('Asosga sodiqlik'), FIDELITY.map(([k, n]) => [k, tr(n)]), A.fid, 'fid', v => { A.fid = v as RenState['fid']; H.saqla(); q(); }),
      H.plus() ? h('button', { type: 'button', class: 'tel-qt', role: 'switch', 'aria-checked': !!A.plus, onclick: () => { A.plus = !A.plus; H.saqla(); q(); } }, h('span', { class: 'm' }, h('b', {}, 'Foto+'), h('small', {}, tr('Realizm qoʻshiladi, ikki marta kattalashadi'))), h('i', { class: 'rt-sw' })) : null,
      h('div', { class: 'tel-guruh' }, tr('Nima tasvirlangan')), h('div', { class: 'rt-gp', role: 'group' }, ...SUBJECTS.map(([k, n]) => h('button', { type: 'button', class: 'rt-cp', 'data-subj': k, 'aria-pressed': A.subj === k, onclick: () => { A.subj = k; H.saqla(); q(); } }, tr(n)))),
      h('div', { class: 'tel-guruh' }, tr('Referenslar')), ...H.refs().map(r => h('div', { class: 'rt-ref' }, h('img', { src: r.img, alt: '' }), h('button', { type: 'button', class: 'rt-rol', title: tr('Rolini almashtirish'), onclick: () => { const i = ROLES.findIndex(x => x[0] === r.role); H.refRol(r.id, ROLES[(i + 1) % ROLES.length][0]); y(); } }, h('b', {}, r.name), h('small', {}, tr(ROLES.find(x => x[0] === r.role)?.[1] ?? 'Uslub'))), ib(IK.yop, tr('Olib tashlash'), () => { H.refOl(r.id); y(); }))),
      H.refs().length < 4 ? h('div', { class: 'tel-amal' }, h('button', { type: 'button', class: 'tel-tg', onclick: () => { O.yop(); H.rasmOl('ref'); } }, tr('Rasm qoʻshish')), h('button', { type: 'button', class: 'tel-tg', onclick: () => odamlar(H, O) }, tr('Odamlar'))) : null,
      h('div', { class: 'tel-guruh' }, tr('Ilova')), qator(svgIcon(IK.ekran), tr('Toʻliq koʻrinish'), tr('Kompyuterdagi ekran, hamma asboblar bilan'), null, H.toliqKor, { id: 'rtToliq' }), qator(svgIcon(IK.odam), tr('Hisob va sozlamalar'), '', null, () => { O.yop(); H.sozlama(); })], toliq ? 620 : 560);
}
function odamlar(H: RenHost, O: Oynalar): void {
    const f = faslFor(H.A.sty), y = O.och(() => [h('div', { class: 'tel-sr' }, h('h2', {}, tr('Odamlar'))), h('div', { class: 'rt-hm odam' }, ...PERSONAS.map(([id, n]) => { const r = H.refs().find(x => x.id === `p-${id}-${f}`); return karta(id, personaSrc(id, f), tr(n), !!r, () => { if (r) { H.refOl(r.id); y(); } else void H.odam([id]).then(y); }); }))], 560);
}
export function hammaUslub(H: RenHost, O: Oynalar, tanla: (k: string) => void): void { O.och(() => [h('div', { class: 'tel-sr' }, h('h2', {}, tr('Hamma uslublar'))), h('div', { class: 'rt-hm' }, ...STY.map(([k]) => karta(k, H.uslubRasm(k), H.uslubNom(k), k === H.A.sty, () => { O.yop(); tanla(k); })))], 700); }
/** Natijani yuborish, saqlash, albom, asos qilish, oʻchirish. boldi — oyna yopilganda; sahna — kadrga qaytish; yangila — oʻchirilgach */
export function ulashish(H: RenHost, O: Oynalar, l: RenderOut[], F0: { boldi(): void; sahna(): void; yangila(): void }): void {
    if (!l.length) { toast(tr('Hali natija yoʻq')); return; }
    const o = l[0], bir = l.length === 1, yop = (): void => { O.yop(); F0.boldi(); };
    // fayl oldindan olinadi: brauzer yuborish oynasini faqat bosishning oʻzida ochadi
    let F: File[] | null = null; const kut = Promise.all(l.map(async (x, i) => { const b = await H.fayl(x), k = /jpeg/.test(b.type) ? 'jpg' : /webp/.test(b.type) ? 'webp' : /mp4/.test(b.type) ? 'mp4' : 'png'; return new File([b], `render-${i + 1}.${k}`, { type: b.type }); })).then(f => { F = f; }).catch(() => undefined);
    const yubor = async (): Promise<void> => { if (!F) await kut; if (F && navigator.canShare?.({ files: F })) { try { await navigator.share({ files: F, title: o.name }); yop(); } catch (e) { if ((e as Error).name !== 'AbortError') l.forEach(H.saqlaFayl); } } else { l.forEach(H.saqlaFayl); toast(tr('Bu brauzer yubora olmaydi, rasm saqlandi')); yop(); } };
    O.och(() => [h('div', { class: 'tel-sr' }, h('h2', {}, bir ? tr('Rasmni yuborish') : tf('${n} ta rasmni yuborish', { n: l.length }))), qator(svgIcon(IK.odam), tr('Mijozga yuborish'), tr('Telegram, pochta yoki boshqa ilova'), null, () => void yubor()),
      bir && !o.vid ? qator(svgIcon(IK.varaq), tr('Albomga qoʻyish'), tr('Chizmadon varagʻi boʻladi'), null, () => { yop(); H.albom(o); }) : null, bir && H.mumkin(o) ? qator(svgIcon(IK.katta), tr('Kattalashtirish ×2'), '', tangaS(H.tangasi('up2')), () => { yop(); F0.sahna(); if (o.srcId && H.base()?.id !== o.srcId) H.kadr(o.srcId); H.kattalashtir(o); }) : null,
      qator(svgIcon(IK.saqla), tr('Telefonga saqlash'), tr('Toʻliq oʻlchamda'), null, () => { yop(); l.forEach(H.saqlaFayl); }), bir && !o.vid ? qator(svgIcon(IK.kadr), tr('Asos rasm qilish'), tr('Keyingi render shundan boshlanadi'), null, () => { yop(); F0.sahna(); H.asos(o); }) : null,
      ochirQ(O, tr('Oʻchirish'), async () => { for (const x of l) await H.ochir(x); F0.yangila(); })], 90 + 58 * (bir ? 6 : 3));
}

/* ---------- belgilab tuzatish: faqat belgilangan joy oʻzgaradi, natija shu joy ichida ochiladi ---------- */
export async function tuzatYur(H: RenHost, oy: Oyna, o: RenderOut, bl: Belgi[], amal: string, burchak: HTMLElement, tugma: HTMLElement, hali: () => boolean): Promise<boolean> {
  const t0 = performance.now(), sp = tugma.querySelector('span')!; let ok = false;
  const ish: Ish = { key: 'tz', sek: 40, t0, t: t0, izoh: tr('Tahrirlanmoqda…') }, bk = new Burchak(ish, { olcham: 60 }); burchak.append(bk.el); tugma.classList.add('yur'); const tik = (): void => { const p = ulushi(performance.now() - t0, 40); tugma.style.setProperty('--p', String(p)); sp.textContent = `${Math.floor(p * 100)} %`; }; tik(); const tm = window.setInterval(tik, 300);
  try {
    const u = await H.oqi(o), im = await rasm(u); if (!im) throw new Error(tr('Rasmni oʻqib boʻlmadi'));
    const { tahrirla, toBlob } = await import('./belgilab-ui'), bg = H.bg(o, u), i = QUICK.find(q => tr(q[0]) === amal.trim()), matn = i ? i[1] : amal.trim(), belg: Mark = { id: 'm1', text: matn, strokes: bl.map(m => ({ tool: 'lasso' as const, pts: m.p })) };
    const r = await tahrirla(im, [belg], bg.submit, () => undefined), blob = await toBlob(r.comp); await bg.save(blob, { marks: [`1. ${matn}`], outside: r.outside });
    void bk.tugat(true); const uy = URL.createObjectURL(blob); if (hali()) { await oy.ustiga(uy); await new Promise<void>(tm2 => yur(900, t => { for (const m of bl) m.t = Math.max(.001, silliq(t)); oy.chiz(); }, tm2)); await oy.qoy(uy, null, { birdan: true }); oy.belgi([]); } setTimeout(() => URL.revokeObjectURL(uy), 60_000); tebran(18); ok = true;
  } catch (e) { bk.tozala(); toast(e instanceof Error && e.message ? e.message : tr('Tahrirlash bajarilmadi — tanga qaytarildi')); }
  clearInterval(tm); tugma.classList.remove('yur'); sp.textContent = tr('Tuzatish'); return ok;
}
/** Tuzatiladigan rasm: natija yoʻq boʻlsa, asos rasmning oʻzi */
export const nishon = (H: RenHost, o: RenderOut | null): RenderOut | null => { const b = H.base(); return o ?? (b ? { id: '', srcId: b.id, src: b.img, orig: b.img, name: b.name, prompt: '', model: '', t: '', sty: '', fid: H.A.fid, refs: 0 } : null); };

/* ---------- chegara tutqichi: hamma sim shu yerdan boshlanadi ---------- */
export const qoyib = (oy: Oyna, eni: number, vx: number): void => { const x = oy.xb(); if (x > eni * .86 || vx > .7) oy.sur(eni, 260); else if (x < eni * .06 || vx < -.7) oy.sur(oy.X0(), 320); };
/** Tutqich barmoq ostida oʻzi ham siljiydi, shuning uchun harakat ekran nuqtasidan olinadi */
export function tutqich(oy: Oyna, eni: () => number): HTMLElement {
  const tut = h('div', { class: 'rt-tut', role: 'slider', tabindex: 0, 'aria-label': tr('Model va render chegarasi'), 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': 0 }, h('i')); let x0 = 0, xb0 = 0, id = -1, s = false, v: [number, number][] = [];
  tut.addEventListener('pointerdown', e => { id = e.pointerId; x0 = e.clientX; xb0 = oy.xb(); s = false; v = [[e.timeStamp, x0]]; try { tut.setPointerCapture(id); } catch { /* */ } tut.classList.add('ushl'); });
  tut.addEventListener('pointermove', e => { if (e.pointerId !== id) return; const d = e.clientX - x0; if (!s && Math.abs(d) < 5) return; s = true; v.push([e.timeStamp, e.clientX]); if (v.length > 6) v.shift(); oy.parda(xb0 + d); });
  const t = (e: PointerEvent): void => { if (e.pointerId !== id) return; id = -1; tut.classList.remove('ushl'); if (!s) { if (e.type === 'pointerup') oy.almash(); return; } const a = v[0], z = v[v.length - 1]; qoyib(oy, eni(), e.timeStamp - z[0] > 70 ? 0 : (z[1] - a[1]) / Math.max(16, z[0] - a[0])); };
  tut.addEventListener('pointerup', t); tut.addEventListener('pointercancel', t);
  tut.addEventListener('keydown', e => { const k = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0; if (k) { e.preventDefault(); oy.parda(oy.xb() + k * eni() * .05); } else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); oy.almash(); } });
  return tut;
}
