/** «Devor»: hamma varaq bir qarashda, mavzulari bilan. Bosilsa — ochiladi, pastga tortilsa — albomdan olinadi, olingani pastdan qaytariladi. */
import { h, svgIcon } from '../../ui/dom';
import { tr } from '../../i18n';
import { imo } from '../../ui/telefon/qism';
import { tebran } from '../../ui/telefon/barmoq';
import { IK, bobi, type ChzHost, type Suratlar } from './umumiy';

type J2 = [number, number];
const PAST = 74;
/** kartalar joyi: eng katta oʻlchamda ham hammasi bir ekranga sigʻsin */
export function devorJoyi(V: { k: string; bob: string; n: number }[], W: number, B: number): { en: number; J: J2[]; G: { x: number; y: number; t: string }[]; boy: number } {
  const qisqa = (t: string, m: number): string => { let o = ''; for (const s of t.split(' ')) { if (o && (o + ' ' + s).length > m) break; o += (o ? ' ' : '') + s; } return o.replace(/( va|,)+$/, ''); };
  const joyla = (cw: number): { J: J2[]; G: { x: number; y: number; t: string }[]; boy: number } => {
    const J: J2[] = [], G: { x: number; y: number; t: string }[] = []; let x = 20, y = 30, bob = '', qb = 0;
    for (const v of V) { const yangi = v.bob !== bob, ch = cw / v.n; if (yangi && bob) x += 18; if (x + cw > W - 19) { x = 20; y += qb + 46; qb = 0; } if (yangi) G.push({ x, y: y - 21, t: v.bob }); bob = v.bob; J.push([x, y]); qb = Math.max(qb, ch); x += cw + 12; }
    G.forEach((g, i) => { const z = G[i + 1], o = z && z.y === g.y ? z.x - 8 : W - 12; if (g.x + g.t.length * 7 > o) g.t = qisqa(g.t, (o - g.x) / 7); }); return { J, G, boy: y + qb + 24 };
  };
  let en = 260, q = joyla(en); while (en > 96 && q.boy > B) { en -= 4; q = joyla(en); } return { en, ...q };
}
export interface Devor { el: HTMLElement; chiz(birdan?: boolean): void; surat(i: number): void; ol(ochiq: boolean): void }
export function devor(H: ChzHost, S: Suratlar, o: { eni(): number; boyi(): number; och(i: number, e: HTMLElement): void }): Devor {
  interface K { e: HTMLElement; cv: HTMLCanvasElement; j: J2; i: number; ushl: boolean; sur: unknown }
  const mayd = h('div', { class: 'dv-m' }), seg = h('div', { class: 'tel-seg', role: 'group', 'aria-label': tr('Albom darajasi') }), yq = h('div', { class: 'dvy' }), el = h('div', { class: 'dev', hidden: true }, mayd, h('div', { class: 'dvt' }, seg, yq)), M = new Map<string, K>(), eski = new Map<string, HTMLCanvasElement>(); let bor = false, en = 200;
  const surat1 = (i: number, k: K): void => { const s = S.ol(i); if (!s || k.sur === s) return; k.sur = s; k.cv.width = s.cv.width; k.cv.height = s.cv.height; k.cv.getContext('2d')!.drawImage(s.cv, 0, 0); eski.set(H.varaq(i).kalit, k.cv); };
  function karta(kalit: string): K {
    const cv = h('canvas') as HTMLCanvasElement, e = h('div', { class: 'dvk', role: 'button', tabindex: 0 }, cv, h('b', { class: 'dvn' }), h('i', { class: 'dvo' }, svgIcon(IK.ok))), k: K = { e, cv, j: [0, 0], i: 0, ushl: false, sur: null }; let x = 0, y = 0;
    const tash = (): boolean => y > el.clientHeight - PAST - (en / 1.414) * 0.7;
    imo(e, {
      sur: (dx, dy) => { if (!k.ushl) { k.ushl = true; [x, y] = [k.j[0], k.j[1] - mayd.scrollTop]; e.classList.add('ushl'); } x += dx; y += dy; e.style.transform = `translate(${x}px,${y + mayd.scrollTop}px) scale(1.05)`; const t = tash(); if (t !== el.classList.contains('tashla')) { el.classList.toggle('tashla', t); tebran(6); } },
      qoy: () => { if (!k.ushl) return; const t = tash(); k.ushl = false; e.classList.remove('ushl'); el.classList.remove('tashla'); if (t) { tebran(12); H.ochir(k.i); } chiz(); }, teg: () => o.och(k.i, e),
    });
    e.addEventListener('keydown', q => { if (q.key === 'Enter' || q.key === ' ') { q.preventDefault(); o.och(k.i, e); } if (q.key === 'Delete') { H.ochir(k.i); chiz(); } }); M.set(kalit, k); return k;
  }
  function chiz(birdan = false): void {
    if (!bor) return; const n = H.soni(), V = Array.from({ length: n }, (_, i) => H.varaq(i)), q = devorJoyi(V.map(v => ({ k: v.kalit, bob: tr(bobi(v)), n: v.w / v.h })), o.eni(), o.boyi() - PAST), shu = new Set<string>(), d = H.daraja(); en = q.en;
    V.forEach((v, i) => {
      if (shu.has(v.kalit)) return; shu.add(v.kalit); const yangi = !M.has(v.kalit), k = M.get(v.kalit) ?? karta(v.kalit), e = k.e; k.i = i; k.j = q.J[i]; surat1(i, k); e.setAttribute('aria-label', v.nom); e.dataset.kalit = v.kalit;
      if (yangi) { mayd.append(e); e.style.transition = 'none'; e.style.transform = `translate(${k.j[0]}px,${k.j[1] + (birdan ? 26 : 120)}px) scale(.94)`; e.style.opacity = '0'; void e.offsetWidth; e.style.transition = ''; e.style.transitionDelay = birdan ? `${i * 12}ms` : ''; window.setTimeout(() => { e.style.transitionDelay = ''; }, 700); }
      e.style.width = `${en}px`; k.cv.style.aspectRatio = `${v.w}/${v.h}`; if (!k.ushl) e.style.transform = `translate(${k.j[0]}px,${k.j[1]}px)`; e.style.opacity = '1'; e.querySelector('.dvn')!.textContent = String(i + 1); e.classList.toggle('kor', H.korilgan(v.kalit));
    });
    for (const [k, c] of [...M]) if (!shu.has(k)) { M.delete(k); c.e.style.transform = `translate(${c.j[0]}px,${o.boyi() - 60}px) scale(.3)`; c.e.style.opacity = '0'; window.setTimeout(() => c.e.remove(), 420); }
    mayd.querySelectorAll('.dvg,.dvs').forEach(x => x.remove()); mayd.append(...q.G.map(g => h('span', { class: 'dvg', style: `left:${g.x}px;top:${g.y}px` }, g.t)), h('i', { class: 'dvs', style: `top:${q.boy}px` }));
    mayd.classList.toggle('skr', q.boy > o.boyi() - PAST + 10);
    seg.replaceChildren(...H.darajalar().map(z => h('button', { type: 'button', 'data-daraja': z.id, 'aria-pressed': String(z.id === d), onclick: () => { if (z.id === H.daraja()) return; seg.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.daraja === z.id))); window.setTimeout(() => { H.darajaQoy(z.id); chiz(); }, 40); } }, z.nom, z.id === d ? h('small', {}, ` ${n}`) : null)));
    yq.replaceChildren(...H.ochirilgan().map(z => { const c = eski.get(z.id), r = h('canvas') as HTMLCanvasElement; if (c) { r.width = 120; r.height = Math.round(120 * c.height / c.width); r.getContext('2d')!.drawImage(c, 0, 0, r.width, r.height); } return h('button', { type: 'button', 'data-qaytar': z.id, 'aria-label': `${z.nom}: ${tr('Qaytarish')}`, onclick: () => { tebran(8); H.qaytar(z.id); chiz(); } }, c ? r : null, h('span', {}, z.nom)); }));
  }
  return { el, chiz, surat: i => { if (!bor) return; const k = M.get(H.varaq(i).kalit); if (k) surat1(i, k); }, ol: b => { bor = b; if (b) { el.hidden = false; chiz(true); requestAnimationFrame(() => el.classList.add('bor')); } else { el.classList.remove('bor'); window.setTimeout(() => { if (!bor) el.hidden = true; }, 260); } } };
}
