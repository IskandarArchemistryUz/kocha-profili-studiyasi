/**
 * Telefonda kesim butun ekranda: Kesim, Reja, Akso va koʻz balandligi (piyoda, bola, velosipedchi, haydovchi). Yer chizigʻi yaqinlashtirilganda
 * joyida qoladi, chizma ekrandan chiqib ketmaydi. Ikki chetdagi tik chizgʻich — binolar qavati.
 */
import { h } from '../../ui/dom';
import { tr } from '../../i18n';
import { ib, chizgich, yur } from '../../ui/telefon/qism';
import { barmoq } from '../../ui/telefon/barmoq';
import { chek, chiz, kanvas, olchov, rang, toza, type Chizma } from './chizma';
import { IK, quvurRoy } from './roy';
import type { Yadro } from './yadro';

export const KORINISH: [number, string][] = [[0, 'Kesim'], [1, 'Reja'], [2, 'Akso'], [3, 'Piyoda koʻzi'], [4, 'Bola koʻzi'], [5, 'Velosipedchi'], [6, 'Haydovchi']];
export function kattaKesim(K: Yadro, tan: () => number, ulash: (v: number) => void) {
  let v = 0, x = 0, y = 0, k = 0, k0 = 1, W = 0, B = 0, TH = 0, V: Chizma = K.hisob(), tox = (): void => undefined;
  const cv = h('canvas'), kat = h('div', { class: 'kat', role: 'img', 'aria-label': tr('Koʻcha kesimi') }, cv), U = (): boolean => K.S().showU && K.S().U.length > 0;
  const qv = (n: 'bL' | 'bR'): HTMLElement => h('div', { class: `qvt2 ${n}` }, chizgich({ min: 1, max: 16, v: K.S()[n], tik: true, kat: 20, id: n, nom: tr(n === 'bL' ? 'Chap bino qavati' : 'Oʻng bino qavati'), birlik: tr('qavat'), ozgar: q => { K.sozla({ [n]: q }); } })), kq = [qv('bL'), qv('bR')];
  const cp = h('div', { class: 'chtp', role: 'group', 'aria-label': tr('Koʻrinish') }, ...KORINISH.map(([q, n]) => h('button', { type: 'button', class: 'chcp', 'data-v': q, 'aria-pressed': String(q === v), onclick: () => { v = q; k = 0; cp.querySelectorAll<HTMLElement>('[data-v]').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.v! === v))); chizQ(true); } }, tr(n))));
  const sg = h('div', { class: 'tel-seg', role: 'group', 'aria-label': tr('Uslub') }, ...(['Rangli', 'Chizma'] as const).map((n, i) => h('button', { type: 'button', 'data-gfx': i, 'aria-pressed': String(K.S().gfx === i), onclick: () => { K.sozla({ gfx: i as 0 | 1 }); sg.querySelectorAll<HTMLElement>('[data-gfx]').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.gfx! === i))); } }, tr(n))));
  const tb = ib(IK.suv, tr('Yer osti tarmoqlari'), () => { K.tarmoq(!U()); tb.setAttribute('aria-pressed', String(U())); if (v) cp.querySelector<HTMLElement>('[data-v="0"]')!.click(); k = 0; chizQ(true); }, { id: 'ksTarmoq', 'aria-pressed': String(U()) });
  kat.append(...kq); const el = h('div', { class: 'ktb-k' }, kat, h('div', { class: 'kpas' }, cp, h('div', { class: 'kpq' }, sg, tb, ib(IK.ulash, tr('Ulashish'), () => ulash(v), { id: 'ksUlash' }))));

  /** yer chizigʻining oʻrni; yer osti ochilganda quvurlar va chuqurlik pastdagi roʻyxat ustiga sigʻadi */
  const yerY = (): number => (U() ? Math.min(B * 0.47, B - TH - 118 * k0 - 34) : B * 0.8), rl = (): number => Math.max(K.S().rl, K.jam()), ort = (): number => V.kx0 + rl() * V.kpx / 2;
  function chizQ(yangi = false): void {
    W = kat.clientWidth; B = kat.clientHeight; if (!W || !B) return; kq.forEach(q => { q.hidden = v !== 0 || U(); }); kat.querySelector('.trm')?.remove(); const r = v ? null : quvurRoy(K); if (r) kat.append(r); TH = r ? r.offsetHeight + 10 : 0; V = K.hisob({ view: v });
    if (!k) {
      if (v === 0) { k = k0 = W / ((rl() + 5.4) * V.kpx); y = yerY() - V.kg * k; x = W / 2 - ort() * k; } else if (v === 1) { k = W / ((rl() + 2) * V.kpx); x = W / 2 - ort() * k; y = B / 2 - 340 * k; } else if (v === 2) { k = W / 620; x = W / 2 - 550 * k; y = B / 2 - 340 * k; } else { k = B / 672; x = W / 2 - 560 * k; y = -2; }
      k0 = k; tox(); if (yangi && v) { const a = x; tox = yur(700, t => { x = a + 70 * (1 - t); boya(); }); return; }
    }
    yurit();
  }
  function qis(): void {
    const z = k / k0; let bx = W / 2 - 550 * k, by: number, qx: number, a = 0, o = 0;
    if (v === 0) { bx = W / 2 - ort() * k; by = yerY() - V.kg * k; qx = W * (z - 1) / 2; if (z > 1.01) { o = Math.max(0, 330 * k - yerY() + B * 0.25); a = U() ? Math.min(0, B - TH - 118 * k - yerY()) : -B * 0.25; } }
    else if (v === 1) { bx = W / 2 - ort() * k; by = B / 2 - 340 * k; qx = W * (z - 1) / 2; o = Math.max(0, 254 * k - B / 2); a = -o; }
    else if (v === 2) { by = B / 2 - 340 * k; qx = 310 * (k - k0); o = 260 * (k - k0); a = -o; }
    else { by = B / 2 - (B / 2 + 2) * z; qx = Math.max(0, 550 * k - W / 2); o = (z - 1) * B / 2; a = -o; }
    x = chek(x, bx - Math.max(0, qx), bx + Math.max(0, qx)); y = chek(y, by + a, by + o); kq.forEach(q => q.classList.toggle('och', z > 1.15)); kat.querySelector('.trm')?.classList.toggle('och', z > 1.15);
  }
  const yurit = (): void => { qis(); boya(); };
  function boya(): void {
    if (!cv.isConnected) return; const c = kanvas(cv, W, B), u = U() && v === 0;
    if (v === 1) { c.save(); c.beginPath(); c.rect(0, y + 56 * k, W, 544 * k); c.clip(); }
    chiz(c, V, { k, x, y, qat: v === 1 ? (l, q) => !/LEGEND|DIM|TEXT|RED/.test(l) && q.s !== '#4c5bd4' : v ? l => !/LEGEND|DIMROW/.test(l) : toza(V.kg, u), reja: v === 1, yozuv: u ? t => !/LEGEND|DIMROW/.test(t.ly ?? '') && +t.y > 372 && +t.y < 482 && /^[A-Z]/.test(t.t) : null, kam: 11 });
    if (v === 1) c.restore(); if (v) return; const M = k * V.kpx, yy = y + (V.kg + (u ? 118 : 20)) * k; if (!u) { c.fillStyle = rang(kat, '--surface'); c.fillRect(0, yy - 1, W, B); } olchov(c, kat, K.els(), z => x + (V.kx0 + z * V.kpx) * k, M, yy + 4, tan());
  }
  /** `q` masshtabga silliq borish; u, w — ekran oʻrtasiga keladigan nuqta (berilmasa butun koʻrinish) */
  function uch(q: number, u?: number, w?: number): void {
    tox(); const a = Math.log(k), b = Math.log(q), u0 = (W / 2 - x) / k, w0 = (B / 2 - y) / k, yer = y + V.kg * k, u1 = u ?? (v < 2 ? ort() : v === 2 ? 550 : 560), w1 = w ?? (v === 1 || v === 2 ? 340 : B / 2 / k0 + 3);
    tox = yur(420, t => { const l = a + (b - a) * t, f = Math.abs(b - a) < 0.01 ? t : (1 - Math.exp(a - l)) / (1 - Math.exp(a - b)); k = Math.exp(l); x = W / 2 - (u0 + (u1 - u0) * f) * k; y = v ? B / 2 - (w0 + (w1 - w0) * f) * k : yer + (yerY() - yer) * t - V.kg * k; yurit(); });
  }
  barmoq(kat, {
    bos: () => tox(), sur: (dx, dy) => { x += dx; y += dy; yurit(); }, qoy: (vx, vy, s) => { if (!s || Math.hypot(vx, vy) < 0.12) return; let a = 0; tox = yur(480, t => { x += vx * 180 * (t - a); y += vy * 180 * (t - a); a = t; yurit(); }); },
    chim: g => { const q = chek(k * g.k, k0, k0 * 6), r = q / k; x = g.x - (g.x - g.dx - x) * r; y = v ? g.y - (g.y - g.dy - y) * r : y + V.kg * (k - q); k = q; yurit(); }, chimT: () => { if (k > k0 && k < k0 * 1.12) uch(k0); },
    ikki: p => {
      if (k > k0 * 1.05) { uch(k0); return; } if (v) { uch(k0 * 2.2, (p.x - x) / k, (p.y - y) / k); return; }
      const z = (p.x - x) / k, m = (z - V.kx0) / V.kpx, E = K.els(); let s = 0, i = 0; while (i < E.length && m > s + E[i].w) s += E[i++].w; const e = m > 0 ? E[i] : undefined; uch(e ? chek(W * 0.5 / (e.w * V.kpx), k0 * 1.8, k0 * 6) : k0 * 2, e ? V.kx0 + (s + e.w / 2) * V.kpx : z);
    },
  });
  for (const q of kq) q.addEventListener('pointerdown', e => e.stopPropagation());
  return { el, chiz: () => chizQ(), qayta: () => { k = 0; chizQ(); }, korin: (q: number) => { v = q; k = 0; }, dispose: () => tox() };
}
