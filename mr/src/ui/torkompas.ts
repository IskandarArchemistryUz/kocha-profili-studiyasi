/**
 * Toʻr burilishi va insolyatsiya — bitta aylana (22.12.2026, egasi: «baʼzilari 2–3 marta takrorlanar»). Avval kompas faqat koʻrsatardi,
 * burchak esa alohida surgichda edi. Endi kompasning oʻzi buriladi: sudrash — 5°, Shift bilan — 1°, klaviaturada strelkalar.
 * Halqa — har yoʻnalishga qaragan fasad 22 martda necha soat uzluksiz quyosh oladi (core/kompas); toʻrt koʻrsatkich — toʻrdagi bino fasadlari.
 */
import './torkompas.css';
import { h } from './dom';
import { tr, tf } from '../i18n';
import { toAz, type Compass, type CompassRow } from '../core/kompas';

export interface TorKompasUy {
  c: Compass;
  /** meʼyoriy uzluksiz quyosh, soat: SanQvaN — 2, ДСП 173-96 — 2,5 */
  need: number;
  /** Ukraina: gʻarb taqiqi (15-band) yoʻq */
  ua: boolean;
  /** avtomatik burchak (uchastkaning uzun tomoni boʻyicha), ° matematik */
  avto: number;
  /** avtomatikdan burilish, ° */
  v: number;
  /** sudralmoqda */
  sur: (v: number) => void;
  /** qoʻyib yuborildi: hisob yangilanadi */
  qoy: () => void;
  /** insolyatsiya boʻyicha eng mos burchak, ° matematik */
  mos: (deg: number) => void;
}
const soat = (v: number): string => (Math.round(v * 10) / 10).toString().replace('.', ',');
const rang = (v: number, need: number): string => v >= need ? '#3fa66b' : v >= need - .5 ? '#e0a43a' : v > .3 ? '#d9534f' : 'var(--sd-l2,#c9c6bf)';
/** Toʻr 180° dan keyin oʻzini takrorlaydi: −90…90 */
export const burama = (v: number): number => { const q = ((v + 90) % 180 + 180) % 180 - 90; return q === -90 ? 90 : q; };
const C = 74, R = 56, P = (az: number, r: number): [number, number] => [C + r * Math.sin(az * Math.PI / 180), C - r * Math.cos(az * Math.PI / 180)];
const son = (v: number): string => v.toFixed(1);
function yoy(a0: number, a1: number, r0: number, r1: number): string {
  const a = P(a0, r1), b = P(a1, r1), c = P(a1, r0), d = P(a0, r0);
  return `M${a.map(son)}A${r1},${r1} 0 0 1 ${b.map(son)}L${c.map(son)}A${r0},${r0} 0 0 0 ${d.map(son)}Z`;
}

export function torKompas(u: TorKompasUy): HTMLElement {
  let v = u.v;
  const burchak = (): number => ((u.avto + v) % 90 + 90) % 90;
  const qator = (): CompassRow => { const b = burchak(), d = (x: number): number => Math.min(Math.abs(x - b), 90 - Math.abs(x - b)); return u.c.rows.reduce((p, q) => d(q.deg) < d(p.deg) ? q : p); };
  const halqa = u.c.ring.map(s => `<path d="${yoy(s.az - 2.2, s.az + 2.2, R - 11, R)}" fill="${rang(s.run, u.need)}"><title>${s.az}°: ${soat(s.run)} h</title></path>`).join('');
  const gar0 = P(200, R + 5), gar1 = P(290, R + 5);   // 15-band: gʻarb 200–290°
  const ang = h('b', { class: 'num', id: 'gridAngV' }), avto = h('span', {}, tr('avto')), yon = h('div', { class: 'tk-y' });
  const el = h('div', { class: 'tk', id: 'gridAng', role: 'slider', tabindex: 0, 'aria-label': tr('Burilish'), 'aria-valuemin': -90, 'aria-valuemax': 90, title: tr('Sudrab buring · Shift — 1° aniqlikda') },
    h('span', { class: 'tk-r', html: `<svg viewBox="0 0 148 148" aria-hidden="true">${halqa}${u.ua ? '' : `<path class="tk-g" d="M${gar0.map(son)}A${R + 5},${R + 5} 0 0 1 ${gar1.map(son)}"/>`}<text x="${C}" y="11">N</text><g></g></svg>` }), h('span', { class: 'tk-m' }, ang, avto));
  const mil = el.querySelector('svg g')!;
  const chiz = (): void => {
    const b = burchak(), q = qator();
    mil.innerHTML = q.facades.map((f, k) => { const az = toAz(b + 90 * k), a = P(az, R - 15), z = P(az, R + 2), t = P(az, R - 25); return `<path d="M${a.map(son)}L${z.map(son)}"/><text x="${son(t[0])}" y="${son(t[1] + 3.6)}">${soat(f.run)}</text>`; }).join('');
    ang.textContent = `${v < 0 ? '−' : ''}${Math.abs(v)}°`; avto.hidden = v !== 0; el.setAttribute('aria-valuenow', String(v)); el.setAttribute('aria-valuetext', `${v}°`);
    const kam = q.facades.filter(f => f.run < u.need), gar = u.ua ? [] : q.facades.map((f, k) => ({ ...f, az: Math.round(toAz(b + 90 * k)) })).filter(f => f.west), eng = u.c.best[0], mos = u.c.rows.find(r => r.deg === eng)!, farq = Math.min(Math.abs(q.deg - eng), 90 - Math.abs(q.deg - eng));
    yon.replaceChildren(
      ((t, o) => h('span', { class: q.ok === 4 ? 'tk-n' : 'tk-n kam', title: kam.length ? `${tr('Kam')}: ${kam.map(f => `${f.az}° — ${soat(f.run)} h`).join(', ')}` : null }, h('b', { class: 'num' }, o ? t.slice(0, o) : t), o ? h('span', {}, t.slice(o)) : ''))(tf(u.ua ? '${n} / 4 fasad ≥ 2,5 soat' : '${n} / 4 fasad ≥ 2 soat', { n: q.ok }), `${q.ok} / 4`.length),
      ...(farq > 2 ? [(t => h('button', { type: 'button', class: 'btn btn-sm', id: 'gridBest', title: t, onclick: () => u.mos(eng) }, t.split(' (')[0]))(tf('Mos burchak: ${a}° (${n} / 4, eng kami ${m} h)', { a: eng, n: mos.ok, m: soat(mos.min) }))] : [h('span', { class: 't-small' }, tr('Insolyatsiya boʻyicha eng maqbul burchak'))]),
      ...(gar.length ? [h('span', { class: 't-small' }, tf('Gʻarbga (200–290°) qaragan fasad: ${a}° — bu tomondagi kvartiralar ikki tomonlama boʻlsin (15-band)', { a: gar.map(f => f.az).join(', ') }))] : []));
  };
  const qoy = (n: number): void => { const w = burama(n); if (w === v) return; v = w; chiz(); u.sur(v); };
  // markaz bosilgan paytda olinadi: yonidagi matn uzayib, kompas siljisa ham burchak sakramaydi
  let s: { v: number; a: number; d: number; bor: boolean; x: number; y: number } | null = null;
  const az = (e: PointerEvent, x: number, y: number): number => Math.atan2(e.clientX - x, y - e.clientY) * 180 / Math.PI;
  el.addEventListener('pointerdown', e => { if (e.button) return; const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2; s = { v, a: az(e, x, y), d: 0, bor: false, x, y }; el.setPointerCapture(e.pointerId); el.classList.add('on'); });
  el.addEventListener('pointermove', e => { if (!s) return; const a = az(e, s.x, s.y); s.d += ((a - s.a + 540) % 360) - 180; s.a = a; const k = e.shiftKey ? 1 : 5; if (Math.abs(s.d) >= 2.5) s.bor = true; if (s.bor) qoy(Math.round((s.v - s.d) / k) * k); });
  const tugat = (): void => { if (!s) return; const o = s.v !== v; s = null; el.classList.remove('on'); if (o) u.qoy(); };
  el.addEventListener('pointerup', tugat); el.addEventListener('pointercancel', tugat);
  el.addEventListener('keydown', e => {
    const k = e.shiftKey ? 1 : 5, d = ({ ArrowRight: k, ArrowUp: k, ArrowLeft: -k, ArrowDown: -k } as Record<string, number>)[e.key];
    if (d == null && e.key !== 'Home') return; e.preventDefault(); e.stopPropagation(); qoy(d == null ? 0 : v + d); u.qoy();
    if (!el.isConnected) document.getElementById('gridAng')?.focus({ preventScroll: true });   // panel qayta chizildi — kursor kompasda qoladi
  });
  chiz();
  return h('div', { class: 'group', id: 'insolCompass' },
    h('div', { class: 'li' }, h('span', { class: 'k' }, tr('Burilish'), h('span', { class: 'sub' }, tr('Insolyatsiya kompasi') + ' · ' + tf('22 mart, 2-qavat derazasi, qarshida 2·H = ${d} m masofada ${h} m qator', { d: Math.round(u.c.D), h: u.c.H }) + (u.ua ? ' · ДСП 173-96, п. 4.6' : ' · SanQvaN 0102-25, 94–95, 15-band')))),
    h('div', { class: 'tk-q' }, el, yon));
}
