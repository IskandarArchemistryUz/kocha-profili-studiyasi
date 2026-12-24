/** Binokor telefon va planshet ekranlarining umumiy qismlari: lift, koʻz yoyi, katak, xonadon, qoplama, tekshiruv, buyruq */
import { h, svgIcon } from '../../ui/dom';
import { tr, tf } from '../../i18n';
import { chizgich, imo, IK as IK0, ib } from '../../ui/telefon/qism';
import { tebran } from '../../ui/telefon/barmoq';
import { rasmcha } from './dvijok';
import { BUY, kamMatn, kamMi, KNOM, son, xonaNom, type Joy, type Model, type Op, type Taklif, type Tek, type Xona } from './model';

export const IK = {
  ...IK0, orqaga: '<path d="M9 7 4.5 11.5 9 16M4.5 11.5H15a4.5 4.5 0 0 1 0 9h-3"/>', diqqat: '<path d="M12 4l9 16H3zM12 10v4M12 17v.5"/>', bino: '<path d="M6 21V4h12v17M3 21h18M10 8h1M13 8h1M10 12h1M13 12h1M10.5 21v-4h3v4"/>', xona: '<path d="M4 4h16v16h-6M4 4v16h6M4 12h7M14 4v7M14 14v6"/>', tek: '<circle cx="12" cy="12" r="8.5"/><path d="M8.3 12.3l2.6 2.6 4.8-5.2"/>',
  buyruq: '<path d="M5 7l4.5 5L5 17M12 17h7"/>', fasad: '<path d="M4 20V5h16v15M2.5 20h19M8 9h2.5v3H8zM13.5 9H16v3h-2.5zM8 15h2.5v5M13.5 15H16v5"/>', qop: '<path d="M4 4h16v16H4zM4 9.3h16M4 14.6h16M10 4v5.3M15 9.3v5.3M9 14.6V20"/>', epyur: '<path d="M4 3h8v8H4zM4 14h8v7H4zM15 21V9l5-3v15z"/>', varaq: '<path d="M4 4h16v16H4zM12.5 20v-5H20M7 7.5h6M7 11h4"/>',
  nusxa: '<path d="M9 9h11v11H9zM5.5 15H4V4h11v1.5"/>', qoyish: '<path d="M8 5H5v16h14V5h-3M8 3h8v4H8zM12 11v6M9 14h6"/>', takror: '<path d="M4 6h6v12H4zM14 6h6v12h-6"/>', qalam: '<path d="M4 20l4-1L19 8l-3-3L5 16zM14 7l3 3"/>', kocha: '<path d="M8 21 10.5 3M16 21 13.5 3M12 6v2M12 11v3M12 17v3"/>', ulash: '<path d="M12 15V4M8 7.5 12 3.5l4 4M6 11.5v7.5h12v-7.5"/>',
};
export const mm = (v: number): string => son(v / 1000, 2).replace(/0$/, '');
export const seg = (L: [string, string][], v: string, nom: string, fn: (k: string) => void): HTMLElement => { const el = h('div', { class: 'tel-seg', role: 'group', 'aria-label': nom }, ...L.map(([k, t]) => h('button', { type: 'button', 'data-s': k, 'aria-pressed': String(k === v), onclick: () => { segQoy(el, k); fn(k); } }, t))); return el; };
export const segQoy = (el: HTMLElement, v: string): void => { for (const b of el.querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.s === v)); };
export const tugma = (t: string, fn: () => void, o: { ik?: string; q?: boolean; id?: string } = {}): HTMLButtonElement => h('button', { type: 'button', class: `tel-tg${o.q ? ' q' : ''}`, ...(o.id ? { id: o.id } : {}), onclick: fn }, o.ik ? svgIcon(o.ik) : null, t);
export const qatorT = (t: string, ik: string, id: string, fn: () => void, kichik = ''): HTMLElement => h('button', { type: 'button', class: 'tel-qt', id, onclick: fn }, svgIcon(ik), h('span', { class: 'm' }, h('b', {}, t), kichik ? h('small', {}, kichik) : null));
export const sarl = (t: string, kichik: string, o: (HTMLElement | null)[] = []): HTMLElement => h('div', { class: 'tel-sr bksr' }, h('div', {}, h('h2', {}, t), kichik ? h('small', {}, kichik) : null), ...o);

/** katak turining chizmasi: devordagi haqiqiy nisbatda */
const TUR: Record<string, string> = { deraza: '<path d="M18 14h24v24H18zM30 14v24M16 38h28"/>', balkon: '<path d="M18 9h24v36M18 45V9M30 9v36M11 45h38M11 30h38M11 30v15M49 30v15M17 30v15M23 30v15M37 30v15M43 30v15"/>', vitrina: '<path d="M8 12h44v32H8zM22.7 12v32M37.3 12v32M8 19h44"/>', kirish: '<path d="M18 14h24v30H18zM30 14v30M27 29v4M33 29v4M12 14h36l-3-5H15z"/>', devor: '<path d="M8 12h44v32H8zM8 20h44M8 28h44M8 36h44M22 12v8M38 20v8M22 28v8M38 36v8" opacity=".45"/>' };
export const turBelgi = (k: string): SVGSVGElement => { const s = svgIcon(TUR[k] ?? TUR.deraza); s.setAttribute('viewBox', '0 0 60 52'); s.classList.add('bktb'); return s; };

/* ---------- lift: qaysi qavat ---------- */
export interface Lift { el: HTMLElement; yasa(n: number, sath: (q: number) => string): void; joyla(y: (q: number) => number): void; qoy(v: number): void }
export function lift(ozgar: (v: number) => void): Lift {
  const kb = h('i', { class: 'lkb' }), el = h('div', { class: 'bklift', role: 'slider', tabindex: 0, 'aria-label': tr('Qavat'), 'aria-orientation': 'vertical', 'aria-valuemin': 0 }, kb); let v = 0, n = 0, Q: HTMLElement[] = [], Y: number[] = [], y0 = 0, os = 0;
  const kabina = (): void => { kb.style.opacity = v ? '1' : '0'; if (v && Y[v - 1] !== undefined) kb.style.transform = `translateY(${Y[v - 1].toFixed(1)}px)`; Q.forEach((e, i) => e.classList.toggle('shu', i + 1 === v)); el.setAttribute('aria-valuenow', String(v)); el.setAttribute('aria-valuetext', v ? tf('${n}-qavat', { n: v }) : tr('Butun bino')); };
  const qoy = (x: number, jim = true): void => { const z = Math.max(0, Math.min(n, x)); if (z === v && !jim) return; v = z; kabina(); if (!jim) { tebran(5); ozgar(v); } }, dan = (y: number): number => { let b = 0, k = 1e9; Y.forEach((q, i) => { if (Math.abs(q - y) < k) { k = Math.abs(q - y); b = i + 1; } }); return b; };
  el.addEventListener('pointerdown', e => { y0 = e.clientY - el.getBoundingClientRect().top; os = v; });
  imo(el, { sur: (_, dy) => { y0 += dy; qoy(dan(y0), false); }, teg: () => { const q = dan(y0); qoy(q === os ? 0 : q, false); } });
  el.addEventListener('keydown', e => { const d = ({ ArrowUp: 1, ArrowDown: -1 } as Record<string, number>)[e.key]; if (d) { e.preventDefault(); qoy(v + d, false); } });
  return { el, qoy, yasa: (k, sath) => { n = k; for (const e of Q) e.remove(); Q = Array.from({ length: n }, (_, i) => h('span', {}, String(i + 1), h('small', {}, sath(i + 1)))); el.append(...Q); el.setAttribute('aria-valuemax', String(n)); v = Math.min(v, n); kabina(); }, joyla: y => { Y = Q.map((e, i) => { const k = y(i + 1); e.style.transform = `translateY(${k.toFixed(1)}px)`; return k; }); if (Y.length) { el.style.setProperty('--la', `${Y[Y.length - 1].toFixed(1)}px`); el.style.setProperty('--lb', `${(Y[0] - Y[Y.length - 1]).toFixed(1)}px`); } kabina(); } };
}

/* ---------- koʻz yoyi: binoga qayerdan qaraymiz ---------- */
export interface Yoy { el: HTMLElement; qoy(a: number): void }
export function yoy(ozgar: (a: number, oxirgi: boolean) => void, bor: (a: number) => void): Yoy {
  const R = 52, En = R + 66, By = R + 40, nx = 14, ny = By - 14, RAD = Math.PI / 180, NM: [number, string, number, number][] = [[0, 'Fasad', 15, 4], [34, 'Hajm', 14, 1], [90, 'Reja', -4, -15]], p = (a: number, r: number): [number, number] => [nx + Math.cos(a * RAD) * r, ny - Math.sin(a * RAD) * r], d = (q: [number, number]): string => q.map(x => x.toFixed(1)).join(' ');
  const sv = svgIcon(`<path class="yy" d="M${d(p(0, R))}A${R} ${R} 0 0 0 ${d(p(90, R))}"/>${NM.map(n => `<path class="yt" d="M${d(p(n[0], R - 4))}L${d(p(n[0], R + 4))}"/><text class="yz" x="${(p(n[0], R)[0] + n[2]).toFixed(1)}" y="${(p(n[0], R)[1] + n[3]).toFixed(1)}">${tr(n[1])}</text>`).join('')}<path class="yn"/><path class="yu" d="M${nx - 5} ${ny}v-16h11v16z"/><circle class="yk" r="9"/><circle class="yq" r="3.2"/>`); sv.setAttribute('viewBox', `0 0 ${En} ${By}`); sv.setAttribute('width', String(En)); sv.setAttribute('height', String(By));
  const el = h('div', { class: 'bkyoy', role: 'slider', tabindex: 0, 'aria-label': tr('Qarash burchagi'), 'aria-valuemin': 0, 'aria-valuemax': 90 }, sv), nur = sv.querySelector('.yn')!, K = sv.querySelectorAll('circle'), T = [...sv.querySelectorAll('text')]; let v = 34, x = 0, y = 0;
  const yaq = (a: number): number => (a < 9 ? 0 : a > 74 ? 2 : 1), chiz = (a: number): void => { v = Math.max(0, Math.min(90, a)); const q = p(v, R); K.forEach(c => { c.setAttribute('cx', q[0].toFixed(1)); c.setAttribute('cy', q[1].toFixed(1)); }); nur.setAttribute('d', `M${d(p(v, 20))}L${d(p(v, R - 9))}`); T.forEach((e, i) => e.classList.toggle('shu', i === yaq(v))); el.setAttribute('aria-valuenow', String(Math.round(v))); el.setAttribute('aria-valuetext', `${tr(NM[yaq(v)][1])}, ${Math.round(v)}°`); };
  const dan = (): number => Math.max(0, Math.min(90, Math.atan2(ny - y, x - nx) / RAD)); el.addEventListener('pointerdown', e => { const r = sv.getBoundingClientRect(); x = e.clientX - r.left; y = e.clientY - r.top; });
  imo(el, { bos: () => el.classList.add('ushl'), sur: (dx, dy) => { x += dx; y += dy; const a = dan(); chiz(a); ozgar(a, false); }, qoy: (_x, _y, s) => { el.classList.remove('ushl'); if (s) ozgar(v, true); }, teg: () => { const a = dan(); bor(a < 14 ? 0 : a > 62 ? 90 : 34); } });
  el.addEventListener('keydown', e => { const k = ({ ArrowUp: 1, ArrowRight: -1, ArrowDown: -1, ArrowLeft: 1 } as Record<string, number>)[e.key]; if (k) { e.preventDefault(); bor([0, 34, 90][Math.max(0, Math.min(2, yaq(v) + k))]); } });
  chiz(v); return { el, qoy: chiz };
}

/* ---------- katak: turi va oʻlchami ---------- */
export type Qamrov = 'katak' | 'qavat' | 'ustun';
const QOY: [Qamrov, string][] = [['katak', 'Katak'], ['qavat', 'Qavat'], ['ustun', 'Ustun']], OLC: Record<string, [string, number]> = { w: ['Eni', 100], h: ['Derazaning boʻyi', 100], sill: ['Tokcha', 50] };
export function qamrov(m: Model, j: Joy, k: Qamrov): { q: [number, number | null]; o: [number, number]; L: Joy[] } {
  const O = m.oraliqlar(j.f, j.q), n = m.sonlar().n, q: [number, number | null] = k === 'ustun' && j.q > 1 ? m.rejasi(j.q) : [j.q, j.q], o: [number, number] = k === 'qavat' ? [Math.min(...O), Math.max(...O)] : [j.o, j.o], L: Joy[] = []; for (let a = q[0]; a <= (q[1] ?? n); a++) for (const i of m.oraliqlar(j.f, a)) if (i >= o[0] && i <= o[1]) L.push({ f: j.f, q: a, o: i }); return { q, o, L };
}
export const tomonNom = (f: string): string => tr(({ K: 'Koʻcha tomoni', H: 'Hovli tomoni', O: 'Oʻng tomoni', C: 'Chap tomoni' } as Record<string, string>)[f] ?? f);
export function katakP(m: Model, j: Joy, o: { keng: boolean; belgi(L: Joy[]): void; xabar(t: string): void; yop?: () => void }): HTMLElement[] {
  let kam: Qamrov = 'katak', olc = 'w'; const G = h('div', { class: 'bktr' }), O = h('div', { class: 'bko' }), Y = h('div', { class: 'bky', hidden: true }), bosh = h('div'), nm = (k: string): string => tr(KNOM[k] ?? 'Deraza');
  const kg = seg(QOY.map(([k, t]) => [k, tr(t)]), kam, tr('Qayerga'), k => { kam = k as Qamrov; o.belgi(qamrov(m, j, kam).L); });
  const sarlavha = (): void => { const c = m.katak(j.f, j.q, j.o); bosh.replaceChildren(sarl(nm(c?.k ?? 'devor'), `${tf('${n}-qavat', { n: j.q })}${o.keng ? `, ${tomonNom(j.f).toLowerCase()}` : ''}`, o.keng ? [o.yop ? ib(IK.yop, tr('Yopish'), o.yop, { id: 'binYop' }) : null] : [kg])); };
  const yor = (): void => { const y = m.yorug(j); Y.hidden = !y; if (y) Y.replaceChildren(svgIcon(IK.quyosh), h('span', { class: 'm' }, xonaNom(y.nom.replace('Kvartira', 'Xonadon'))), h('b', { class: y.nisbat >= .1 - 1e-9 ? '' : 'fail', id: 'binYorug' }, `1:${son(1 / y.nisbat, 1)}`), h('small', {}, tf('kamida ${n}', { n: '1:10' }))); };
  function turlar(): void { const k0 = m.katak(j.f, j.q, j.o)?.k; G.replaceChildren(...(j.q === 1 ? ['vitrina', 'deraza', 'kirish', 'devor'] : ['deraza', 'balkon', 'vitrina', 'devor']).map(k => h('button', { type: 'button', 'data-k': k, 'aria-pressed': String(k === k0), onclick: () => { const s = qamrov(m, j, kam), x = m.amal([{ a: 'katak', f: j.f, q: s.q, o: s.o, k }]); if (x) { o.xabar(x); return; } tebran(8); hammasi(); } }, turBelgi(k), h('span', {}, nm(k))))); }
  function cz(k: string): HTMLElement {
    const c = m.katak(j.f, j.q, j.o)!, d = c.d!, qd = OLC[k][1], E = d.eng[k], v = (d as unknown as Record<string, number>)[k], y = m.yorug(j); let J: ReturnType<Model['jonli']> | null = null, me: [number, number] | undefined;
    if (y && k !== 'sill' && d.w && d.h) { const qol = y.oyna - d.w * d.h / 1e6; me = [Math.max(0, y.pol * .1 - qol) * 1e6 / (k === 'w' ? d.h : d.w) / qd, 1e5]; }
    return chizgich({ min: Math.ceil(E[0] / qd), max: Math.floor(E[1] / qd), v: v / qd, kat: 13, har: qd === 50 ? 4 : 5, birlik: tr('m'), nom: tr(OLC[k][0]), id: k, me, yoz: x => mm(x * qd), ozgar: (x, oxirgi) => { J ??= m.jonli(z => { const s = qamrov(m, j, kam), op: Op = { a: 'olcham', f: j.f, q: s.q, o: s.o, [k]: z }; if (c.k === 'kirish') op.k = 'kirish'; return op; }); J.qoy(x * qd); yor(); if (oxirgi) { J.tugadi(); J = null; } } });
  }
  function olchamlar(): void {
    const d = m.katak(j.f, j.q, j.o)?.d; if (!d) { O.replaceChildren(h('p', { class: 'tel-nt' }, tr('Yaxlit devor, tuynuk yoʻq'))); return; } const bor = Object.keys(OLC).filter(k => d.eng[k] && (d as unknown as Record<string, unknown>)[k] != null); if (!bor.includes(olc)) olc = bor[0];
    if (o.keng) { O.replaceChildren(...bor.map(k => h('div', { class: 'bkol' }, h('span', {}, tr(OLC[k][0])), cz(k)))); return; }
    O.replaceChildren(seg(bor.map(k => [k, tr(OLC[k][0])]), olc, tr('Oʻlcham'), k => { olc = k; olchamlar(); }), cz(olc));
  }
  function hammasi(): void { sarlavha(); turlar(); olchamlar(); yor(); o.belgi(qamrov(m, j, kam).L); }
  hammasi(); return [bosh, ...(o.keng ? [kg] : []), G, O, Y];
}

/* ---------- xonadon: xonalar tasmasi va ikki xona orasidagi devor ---------- */
/** q — tanlangan reja boshlanadigan qavat: har qismning oʻz rejasi boʻlishi mumkin */
export interface XonaH { q: number; uy: number; xona: number | null; dev: string | null }
export function xonaTan(m: Model, H: XonaH, q: number): void { H.q = m.rejasi(q)[0]; if (q === 1) { H.dev = null; return; } const R = m.reja(H.q); H.uy = Math.max(0, Math.min(H.uy, R.uy.length - 1)); const u = R.uy[H.uy]; if (!u) { H.xona = H.dev = null; return; } if (!u.x.some(r => r.n === H.xona)) H.xona = (u.x.find(r => r.tur === 'yotoq' && m.devori(r.n, H.q)) ?? u.x.find(r => m.devori(r.n, H.q)) ?? u.x[0]).n; H.dev = m.devori(H.xona!, H.q); }
/** devorni surish: xona maydoni m² da, qadam 0,5 */
export const xonaOp = (m: Model, H: XonaH, v: number): Op => m.E.QM.belgila(m.S, H.q, { a: 'xona', id: H.dev, xona: H.xona, m2: v });
export function xonaP(m: Model, H: XonaH, q: number, o: { keng: boolean; tanla(): void; xabar(t: string): void }): { el: HTMLElement[]; yoz(): void } {
  const R = m.reja(H.q), nm = (r: Xona): string => xonaNom(r.nom), tarix: { yoz(): void } = { yoz: () => undefined };
  const tanla = (n: number): void => { H.xona = n; tebran(5); o.tanla(); }, xs = q === 1 ? [...R.xona].sort((a, b) => b.net - a.net) : R.uy[H.uy]?.x ?? [], T = new Map<number, HTMLElement>();
  const tasma = h('div', { class: 'bkts' }, ...[...xs].sort((a, b) => a.x - b.x || b.y - a.y).map(r => { const b = h('b', {}, son(r.net, 1)), e = h('button', { type: 'button', 'data-n': r.n, 'aria-pressed': String(r.n === H.xona), 'aria-label': `${nm(r)} ${son(r.net, 1)} m²`, style: `flex-grow:${r.net.toFixed(1)}`, onclick: () => tanla(r.n) }, b); T.set(r.n, b); return e; }));
  const royxat = h('div', { class: 'bkxr' }, ...[...xs].sort((a, b) => b.net - a.net).map(r => { const v = h('span', { class: 'o' }, `${son(r.net, 1)} m²`); T.set(r.n, v); return h('button', { type: 'button', class: 'tel-qt', 'data-n': r.n, 'aria-pressed': String(r.n === H.xona), onclick: () => tanla(r.n) }, h('i'), h('span', { class: 'm' }, h('b', {}, nm(r)), q > 1 && r.kam ? h('small', {}, tf('kamida ${n}', { n: kamMatn(r.kam) })) : null), v); }));
  const tanl = xs.find(r => r.n === H.xona); if (q === 1) return { el: [sarl(tf('${n}-qavat', { n: 1 }), tanl && !o.keng ? `${nm(tanl)}, ${son(tanl.net, 1)} m²` : `${son(R.m, 0)} m²`), o.keng ? royxat : tasma], ...tarix };
  const u = R.uy[H.uy], sg = seg(R.uy.map((_, i) => [String(i), o.keng ? String(i + 1) : tf('${n}-xonadon', { n: i + 1 })]), String(H.uy), tr('Xonadon'), k => { H.uy = +k; H.xona = null; o.tanla(); }); if (!u || !tanl) return { el: [h('p', { class: 'tel-nt' }, tr('Bu qavatda xonadon topilmadi'))], ...tarix };
  const qn = H.dev ? m.boshqa(tanl.n, H.dev, H.q) : null, z = R.xona.find(r => r.n === qn), jo = h('div', { class: 'bkxc' }), qb = h('b'), yb = h('b'), ym = h('small');
  const yoz = (): void => { const R2 = m.reja(H.q); for (const r of R2.xona) { const e = T.get(r.n); if (e) { e.textContent = o.keng ? `${son(r.net, 1)} m²` : son(r.net, 1); e.classList.toggle('fail', kamMi(r)); if (!o.keng) e.parentElement!.style.flexGrow = r.net.toFixed(1); } } const b = R2.xona.find(r => r.n === qn); if (b) { qb.textContent = `${son(b.net, 1)} m²`; qb.className = kamMi(b) ? 'fail' : ''; } const y = m.yorIkki(tanl.n, qn, H.q); ym.textContent = y ? tr('Tabiiy yorugʻlik') : ''; yb.textContent = y ? y.v : ''; yb.className = y && !y.ok ? 'fail' : ''; };
  if (z && H.dev) { let J: ReturnType<Model['jonli']> | null = null; const me = m.oraliq(tanl.n, H.dev, H.q); jo.append(h('div', { class: 'bkxn' }, nm(tanl)), chizgich({ min: 8, max: Math.max(12, Math.floor((tanl.net + z.net - 4) * 2)), v: tanl.net * 2, kat: 9, har: 4, birlik: 'm²', nom: nm(tanl), id: 'xona', me: me ? [me[0] * 2, me[1] * 2] : undefined, yoz: v => son(v / 2, 1).replace(',0', ''), ozgar: (v, oxirgi) => { J ??= m.jonli(k => xonaOp(m, H, k)); J.qoy(v / 2); yoz(); if (oxirgi) { J.tugadi(); J = null; } } }), h('div', { class: 'bkxq' }, h('span', {}, h('small', {}, nm(z)), qb), h('span', {}, ym, yb))); yoz(); } else jo.append(h('div', { class: 'bkxn' }, `${nm(tanl)}, ${son(tanl.net, 1)} m²`));
  return { yoz, el: o.keng ? [sarl(tf('${n}-xonadon', { n: H.uy + 1 }), `${son(u.m, 1)} m², ${tf('${n} xonali', { n: u.n })}`, [sg]), jo, royxat] : [h('div', { class: 'bkx' }, sg, h('span', { class: 'o' }, h('b', {}, `${son(u.m, 1)} m²`), h('small', {}, tf('${n} xonali', { n: u.n })))), tasma, jo] };
}

/* ---------- fasad va qoplama ---------- */
export function qoplamaP(m: Model, o: { keng: boolean; xabar(t: string): void }): HTMLElement[] {
  let bol = 'tayyor'; const E = m.E, G = h('div', { class: 'bkqr' }), F = Object.keys(m.S.fas), sg = seg([['tayyor', tr('Tayyor fasad')], ['qop', tr('Fasad qoplamasi')]], bol, tr('Fasad'), k => { bol = k; chiz(); }), bosh = h('div', { class: 'tel-sr' }, h('h2', {}, tr('Fasad')), o.keng ? null : sg);
  const mat = (): string => { try { const c = m.katak('K', 2, m.oraliqlar('K', 2)[0]); return c ? E.BP.qiyofa(m.S, c.I, 2, c.b).mat : ''; } catch { return ''; } };
  function qoy(ops: Op[], matn: string): void { const x = m.amal(ops, matn); if (x) { o.xabar(x); return; } tebran(8); belgila(); }
  function belgila(): void { const f = E.BP.fasadId(m.S), t = mat(); for (const b of G.querySelectorAll<HTMLElement>('button')) b.setAttribute('aria-pressed', String(b.dataset.f ? b.dataset.f === f : !f && b.dataset.m === t)); }
  function chiz(): void {
    G.replaceChildren(...(bol === 'tayyor' ? E.KTL.FASAD.map((f, i, A) => h('button', { type: 'button', 'data-f': f.id, 'aria-pressed': 'false', onclick: () => qoy([{ a: 'fasad', id: f.id }], tr(f.nom)) }, h('i', { style: rasmcha('fasad', i, A.length) }), h('span', {}, tr(f.nom))))
      : Object.values(E.MT.M).map(t => h('button', { type: 'button', 'data-m': t.id, 'aria-pressed': 'false', onclick: () => qoy(F.map(f => ({ a: 'xos', f, q: [1, null], o: null, p: { mat: t.id, ter: t.std[0], rang: t.std[1] } })), tr(t.nom)) }, h('i', { class: 'mt' }, E.MT.namuna({ mat: t.id, ter: t.std[0], rang: t.std[1] }, 96, 72)), h('span', {}, tr(t.nom))))));
    belgila(); if (!o.keng) requestAnimationFrame(() => { const s = G.querySelector<HTMLElement>('[aria-pressed=true]'); G.scrollLeft = s ? s.offsetLeft - 120 : 0; });
  }
  chiz(); return o.keng ? [bosh, sg, G] : [bosh, G];
}

/* ---------- tekshiruv ---------- */
export const tekQator = (t: Tek, fn: () => void): HTMLElement => h('button', { type: 'button', class: 'tel-qt', 'data-t': t.id, onclick: fn }, h('i', { class: `bkh${t.ok === false ? ' yoq' : t.ok === null ? ' bil' : ''}` }, svgIcon(t.ok === false ? IK.diqqat : t.ok === null ? IK.kocha : IK.ok)), h('span', { class: 'm' }, h('b', {}, t.nom), (t.ok === false && t.me ? t.me : t.kichik) ? h('small', {}, t.ok === false && t.me ? t.me : t.kichik) : null), h('span', { class: `o${t.ok === false ? ' fail' : ''}` }, t.v));
export function tekP(t: Tek, o: { tuzat(): void; yop?: () => void }): HTMLElement[] { return [h('div', { class: 'tel-sr' }, h('h2', {}, t.nom), h('b', { class: `bkv${t.ok === false ? ' fail' : ''}` }, t.v), o.yop ? ib(IK.yop, tr('Yopish'), o.yop, { id: 'binYop' }) : null), t.kichik ? h('p', { class: 'tel-nt' }, t.kichik) : null, t.me ? h('div', { class: 'bkmy' }, svgIcon(IK.meyor), h('span', {}, h('b', {}, t.me), h('small', {}, t.band))) : null, t.tuz ? h('div', { class: 'tel-amal' }, tugma(tr('Derazani kengaytirish'), o.tuzat, { q: true, id: 'binTuzat' })) : null].filter(x => !!x) as HTMLElement[]; }

/* ---------- buyruq ---------- */
export function buyruqP(m: Model, o: { taklif(t: Taklif, matn: string): void; xabar(t: string): void }): HTMLElement[] {
  const kr = h('textarea', { class: 'tel-kirit', id: 'binBuyruq', rows: '1', maxlength: '1000', enterkeyhint: 'send', autocomplete: 'off', placeholder: 'Binoni 9 qavat qil', 'aria-label': tr('Buyruq') }), yub = (x: string): void => { if (!x.trim()) return; const t = m.tushun(x); if (!t) { o.xabar(tr('Bu buyruq tushunilmadi. Pastdagi namunalardan birini oling.')); return; } if (t.xato) { o.xabar(t.xato); return; } kr.blur(); o.taklif(t, x.trim()); };
  kr.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); yub(kr.value); } };
  kr.oninput = () => { kr.style.height = 'auto'; kr.style.height = `${Math.min(kr.scrollHeight, 148)}px`; };
  return [h('div', { class: 'tel-yoz' }, kr, ib(IK.yubor, tr('Bajarish'), () => yub(kr.value), { class: 'tel-ib q', id: 'binYub' })), h('div', { class: 'tel-guruh' }, tr('Namuna buyruqlar')), ...BUY.map(b => h('button', { type: 'button', class: 'tel-qt', 'data-buy': '', onclick: () => yub(b) }, h('span', { class: 'm' }, h('b', {}, b)), svgIcon(IK.ong)))];
}
/** taklif: «Oldin» bosib turilganda avvalgi bino koʻrinadi */
export function taklifP(t: Taklif, matn: string, o: { oldin(b: boolean): void; tugadi(qabul: boolean): void }): HTMLElement[] {
  const es = h('button', { type: 'button', class: 'tel-tg', id: 'binOldin', 'aria-pressed': 'false' }, tr('Oldin')), kor = (b: boolean): void => { if ((es.getAttribute('aria-pressed') === 'true') === b) return; es.setAttribute('aria-pressed', String(b)); o.oldin(b); };
  es.addEventListener('pointerdown', () => kor(true)); for (const n of ['pointerup', 'pointercancel', 'pointerleave', 'blur']) es.addEventListener(n, () => kor(false)); es.addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); kor(true); } }); es.addEventListener('keyup', () => kor(false)); es.addEventListener('contextmenu', e => e.preventDefault());
  return [h('p', { class: 'bkbq', 'data-notr': '' }, matn), h('p', { class: 'tel-nt', id: 'binTaklif' }, t.matn), h('div', { class: 'tel-amal' }, es, tugma(tr('Rad etish'), () => o.tugadi(false), { id: 'binRad' }), tugma(tr('Qabul qilish'), () => o.tugadi(true), { q: true, id: 'binQabul' }))];
}
export const juft = (S: Set<string>): Joy[] => [...S].map(k => { const [f, q, o] = k.split('.'); return { f, q: +q, o: +o }; });
/** natija roʻyxatidagi joylar: «andoza» 2-qavat yozuvi hamma yuqori qavatlarga tegishli */
export const tekJoy = (t: Tek, n: number): Joy[] => t.keys.flatMap(k => { const [f, q, o] = k.split('.'); return t.id === 'zina' ? [{ f, q: Math.min(+q, n), o: +o }] : [{ f, q: +q, o: +o }]; });
