/**
 * Render telefon va planshetda: rasm oynasi va simlar (23.12.2026, tasdiqlangan prototipdan).
 * Oyna — bitta kanvas: model (a) ustida render (b) logotip qiyaligidagi chegaragacha ochiq. xb — chegaraning pastki chetdagi joyi:
 * toʻliq render xb = eni, toʻliq model xb = −boʻyi / 1,638. Rasm oynani toʻldiradi, yaqinlashtirish barmoq ostidagi nuqtaga nisbatan.
 * Kanvas faqat oʻzgarganda chiziladi; uzluksiz harakat — faqat render yaratilayotganda.
 */
import { h } from '../ui/dom';
import { tr } from '../i18n';
import { sokin } from '../ui/kolba';
import { yur } from '../ui/telefon/qism';
import type { Pt } from './belgilab';

const K = 1.638, chek = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
export const silliq = (t: number): number => (t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
type Surat = HTMLImageElement | HTMLCanvasElement;
const RS = new Map<string, Promise<HTMLImageElement | null>>();
/** rasm bir marta ochiladi; ochilmasa — null (chizmada boʻsh qoladi, xato chiqarmaydi). Kesh kichik: toʻliq rasmlar ogʻir */
export function rasm(u: string): Promise<HTMLImageElement | null> {
  let p = RS.get(u); if (p) return p;
  p = (async () => { const i = new Image(); i.src = u; try { await i.decode(); return i; } catch { RS.delete(u); return null; } })();
  RS.set(u, p); if (RS.size > 14) RS.delete(RS.keys().next().value!); return p;
}
/** Belgilangan joy: p — rasmdagi ulush nuqtalari; t: 0 — chizilgan, 0…1 — oʻzgaryapti, 1 — tayyor */
export interface Belgi { p: Pt[]; t: number; yop: boolean }
export interface Oyna {
  el: HTMLElement; chiz(): void; xb(): number; ulush(): number; X0(): number; bormi(): boolean;
  qoy(a: string, b: string | null, o?: { birdan?: boolean; xb?: number; /** yaqinlashtirilgan joy saqlanadi (oʻsha rasmning toʻliq nusxasi) */ joy?: boolean }): Promise<void>;
  /** toʻliq rasm yuklandi: koʻrinish oʻzgarmaydi, faqat tiniqlashadi */ tiniq(b: string): void;
  /** «Tuzatish» natijasi: belgilangan joy ichida ochiladi (Belgi.t) */ ustiga(b: string): Promise<void>;
  /** yaratilmoqda: qogʻoz oqaradi, qiya chiziqlar yurib oʻtadi */ yarat(b: boolean): void;
  sur(x: number, ms: number, tugadi?: () => void): void; parda(x: number): void; almash(): void;
  belgi(l: Belgi[] | null): void; teskari(x: number, y: number): Pt; nuqta(u: number, v: number): [number, number] | null;
  yaqin(k: number, x: number, y: number, dx?: number, dy?: number): void; suril(dx: number, dy: number): void; zum(): number; tikla(): void; dispose(): void;
}
export function oyna(chizildi: (xb: number, eni: number) => void): Oyna {
  const cv = h('canvas'), el = h('div', { class: 'rt-oyna', role: 'img', 'aria-label': tr('Render va model'), 'data-z': '1' }, cv), c = cv.getContext('2d')!;
  let W = 0, B = 0, a: Surat | null = null, b: Surat | null = null, xb = 0, z = 1, px = .5, py = .5, nav = 0, tox = (): void => undefined, toxE = (): void => undefined, eski: Surat | null = null, es = 1, B2: Belgi[] | null = null, yar = 0, yarT = 0, yarR = 0;
  const X0 = (): number => -B / K, ulush = (): number => (W ? (xb - X0()) / (W - X0()) : 1), rang = (n: string): string => getComputedStyle(el).getPropertyValue(n).trim() || '#888';
  const eni = (i: Surat): number => (i instanceof HTMLImageElement ? i.naturalWidth : i.width), boyi = (i: Surat): number => (i instanceof HTMLImageElement ? i.naturalHeight : i.height);
  function olcha(): boolean {
    const w = el.clientWidth, g = el.clientHeight, d = Math.min(3, devicePixelRatio || 1); if (!w || !g) return false; const u = ulush();
    if (w !== W || g !== B || cv.width !== Math.round(w * d)) { W = w; B = g; cv.width = Math.round(w * d); cv.height = Math.round(g * d); xb = X0() + u * (W - X0()); }
    c.setTransform(cv.width / w, 0, 0, cv.height / g, 0, 0); return true;
  }
  function joy(i: Surat): { x: number; y: number; w: number; h: number } { const s = Math.max(W / eni(i), B / boyi(i)) * z, w = eni(i) * s, g = boyi(i) * s; return { x: (W - w) * px, y: (B - g) * py, w, h: g }; }
  const qoyR = (i: Surat): void => { const j = joy(i); c.drawImage(i, j.x, j.y, j.w, j.h); };
  const diag = (x: number): void => { c.beginPath(); c.moveTo(-2, -2); c.lineTo(x + B / K, -2); c.lineTo(x, B + 2); c.lineTo(-2, B + 2); c.closePath(); };
  function chet(x: number): void { c.save(); c.strokeStyle = 'rgba(0,0,0,.28)'; c.lineWidth = 1; c.beginPath(); c.moveTo(x + 1.3, B); c.lineTo(x + 1.3 + B / K, 0); c.stroke(); c.strokeStyle = '#fff'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(x, B); c.lineTo(x + B / K, 0); c.stroke(); c.restore(); }
  function chiz(): void {
    if (!olcha()) return; c.clearRect(0, 0, W, B); c.imageSmoothingQuality = 'high'; const ot = eski && es < 1; if (ot) c.drawImage(eski!, 0, 0, W, B);
    if (a) {
      if (ot) { c.save(); diag(X0() + (W - X0()) * es); c.clip(); }
      qoyR(a);
      if (b && !B2 && xb > X0() + .5) { c.save(); diag(xb); c.clip(); qoyR(b); c.restore(); if (xb < W - .5) chet(xb); }
      if (B2) belgilar(B2); if (yar) yaratish();
      if (ot) { c.restore(); chet(X0() + (W - X0()) * es); }
    }
    el.dataset.z = z.toFixed(2); chizildi(b ? xb : X0(), W);
  }
  function yaratish(): void {
    const t = (performance.now() - yarT) / 1000, A = Math.min(1, t / .5); c.save(); c.fillStyle = rang('--surface'); c.globalAlpha = .42 * A; c.fillRect(0, 0, W, B);
    const bosh = X0() + (W - X0() + 160) * ((t / 1.6) % 1); c.strokeStyle = rang('--svc-ren'); c.lineWidth = 1;
    for (let i = X0() - 6; i < W; i += 8) { const d = (bosh - i) / 150; if (d < 0 && !sokin()) continue; c.globalAlpha = (sokin() ? .3 : Math.max(.08, 1 - d)) * A * .85; c.beginPath(); c.moveTo(i, B); c.lineTo(i + B / K, 0); c.stroke(); }
    c.restore();
  }
  function belgilar(l: Belgi[]): void {
    const r = rang('--svc-ren'), j = joy(a!), yol = (p: Pt[]): void => { c.beginPath(); p.forEach((q, i) => { const x = j.x + q[0] * j.w, y = j.y + q[1] * j.h; if (i) c.lineTo(x, y); else c.moveTo(x, y); }); };
    for (const m of l) {
      if (m.t > 0 && b) { const xs = m.p.map(q => j.x + q[0] * j.w), x0 = Math.min(...xs), x1 = Math.max(...xs); c.save(); if (m.t < 1) { diag(x0 - B / K + (x1 - x0 + B / K) * m.t); c.clip(); } qoyR(b); c.restore(); }
      if (m.t < 1) { c.save(); yol(m.p); if (m.yop) c.closePath(); c.globalAlpha = 1 - m.t; if (m.yop) { c.fillStyle = r; c.save(); c.globalAlpha *= .2; c.fill(); c.restore(); } c.lineJoin = c.lineCap = 'round'; c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 4; c.stroke(); c.strokeStyle = '#fff'; c.lineWidth = 2; c.stroke(); c.restore(); }
    }
  }
  const suril = (dx: number, dy: number): void => { if (!a) return; const j = joy(a), ex = W - j.w, ey = B - j.h; px = Math.abs(ex) < 1 ? .5 : chek((j.x + dx) / ex, 0, 1); py = Math.abs(ey) < 1 ? .5 : chek((j.y + dy) / ey, 0, 1); chiz(); };
  const sur = (x: number, ms: number, tugadi?: () => void): void => { tox(); const x0 = xb; tox = yur(ms, t => { xb = x0 + (x - x0) * t; chiz(); }, tugadi); };
  const ro = new ResizeObserver(chiz); ro.observe(el);
  return {
    el, chiz, xb: () => xb, ulush, X0, bormi: () => !!b, sur, suril, zum: () => z,
    async qoy(u0, u1, o = {}) {
      const n = ++nav, [r0, r1] = await Promise.all([rasm(u0), u1 ? rasm(u1) : null]); if (n !== nav) return; olcha(); tox();
      if (a && !o.birdan && a !== r0 && cv.width && !sokin()) { const k = document.createElement('canvas'); k.width = cv.width; k.height = cv.height; k.getContext('2d')!.drawImage(cv, 0, 0); eski = k; es = 0; toxE(); toxE = yur(520, t => { es = t; chiz(); }, () => { eski = null; es = 1; chiz(); }); }
      a = r0; b = r1; if (!o.joy) { z = 1; px = py = .5; } xb = b ? X0() + (W - X0()) * (o.xb ?? 1) : X0(); chiz();
    },
    tiniq(u) { const n = nav; void rasm(u).then(r => { if (r && n === nav && b) { b = r; chiz(); } }); },
    async ustiga(u) { b = await rasm(u); },
    yarat(q) { cancelAnimationFrame(yarR); if (!!yar !== q) yarT = performance.now(); yar = q ? 1 : 0; const y = (): void => { chiz(); if (yar && el.isConnected && !sokin()) yarR = requestAnimationFrame(y); }; y(); },
    parda(x) { tox(); xb = chek(x, X0(), W); chiz(); },
    almash() { if (b) sur(xb > W * .55 ? X0() : W, 760); },
    belgi(l) { B2 = l; chiz(); },
    teskari: (x, y) => { if (!a) return [0, 0]; const j = joy(a); return [chek((x - j.x) / j.w, 0, 1), chek((y - j.y) / j.h, 0, 1)]; },
    nuqta: (u, v) => { if (!a) return null; const j = joy(a); return [j.x + u * j.w, j.y + v * j.h]; },
    yaqin(k, x, y, dx = 0, dy = 0) { if (!a) return; const j = joy(a), u = (x - j.x) / j.w, v = (y - j.y) / j.h; z = chek(z * k, 1, 5); const q = joy(a); suril(x + dx - (q.x + u * q.w), y + dy - (q.y + v * q.h)); },
    tikla() { const z0 = z, p0 = px, q0 = py; yur(320, t => { z = z0 + (1 - z0) * t; px = p0 + (.5 - p0) * t; py = q0 + (.5 - q0) * t; chiz(); }); },
    dispose() { ro.disconnect(); cancelAnimationFrame(yarR); tox(); toxE(); },
  };
}

/* ---------- simlar: tanlov rasmga ingichka chiziq bilan ulanadi, tanlanganda boʻylab yorugʻlik yuradi ---------- */
export interface Ip { id: string; tur: 'tik' | 'yon' | 'shox'; a(): [number, number] | null; b(): [number, number] | null; tan?: boolean; kech?: number; /** shox: umumiy tana qayerda (x) */ ustun?(): number }
export interface Simlar { uygot(): void; qoy(l: Ip[]): void; nur(id: string, davom?: boolean): () => void; dispose(): void }
export function simlar(ota: HTMLElement): Simlar {
  const NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg'); s.setAttribute('class', 'rt-sim'); s.setAttribute('aria-hidden', 'true'); ota.append(s);
  const M = new Map<string, { o: Ip; p: SVGPathElement; q: number[] | null; v: number[]; d: string }>(), NR = new Set<{ id: string; p: SVGPathElement }>(); let id = 0;
  const f = (x: number, y: number): string => `${x.toFixed(1)} ${y.toFixed(1)}`;
  function yol(o: Ip, q: number[], a: [number, number], b: [number, number]): string {
    if (o.tur === 'tik') { const d = (b[1] - a[1]) * .58; return `M${f(...a)}C${f(q[0], a[1] + d)} ${f(q[1], b[1] - d)} ${f(...b)}`; }
    if (o.tur === 'yon') { const e = (b[0] - a[0]) * .55; return `M${f(...a)}C${f(a[0] + e, q[2])} ${f(b[0] - e, q[3])} ${f(...b)}`; }
    const tx = o.ustun!(), y1 = a[1] + 30, r = Math.min(16, Math.abs(b[0] - tx)), g = b[0] < tx ? -1 : 1;
    if (b[1] < y1 + r) return `M${f(...a)}C${f(q[0], a[1] + 14)} ${f(tx, b[1])} ${f(...b)}`;
    return `M${f(...a)}C${f(q[0], a[1] + 18)} ${f(tx, a[1] + 10)} ${f(tx, y1)}L${f(tx, b[1] - r)}Q${f(tx, b[1])} ${f(tx + g * r, b[1])}L${f(...b)}`;
  }
  function qadam(): void {
    id = 0; let davom = NR.size > 0;
    for (const m of M.values()) {
      const a = m.o.a(), b = m.o.b(); m.p.style.display = a && b ? '' : 'none'; if (!a || !b) continue; const g = [a[0], b[0], a[1], b[1]]; m.q ??= g.slice();
      for (let i = 0; i < 4; i++) { const d = g[i] - m.q[i]; if (sokin()) { m.q[i] = g[i]; continue; } m.v[i] = (m.v[i] + d * .16) * .74; m.q[i] += m.v[i]; if (Math.abs(d) > .4 || Math.abs(m.v[i]) > .3) davom = true; }
      m.d = yol(m.o, m.q, a, b); m.p.setAttribute('d', m.d); m.p.setAttribute('class', m.o.tan ? 'tan' : '');
    }
    for (const n of NR) n.p.setAttribute('d', M.get(n.id)?.d ?? ''); if (davom) uygot();
  }
  const uygot = (): void => { if (!id) id = requestAnimationFrame(qadam); };
  const yangiYol = (): SVGPathElement => { const p = document.createElementNS(NS, 'path'); p.setAttribute('pathLength', '1'); return p; };
  return {
    uygot,
    qoy(l) {
      const bor = new Set(l.map(x => x.id)); for (const [k, m] of M) if (!bor.has(k)) { m.p.remove(); M.delete(k); }
      for (const x of l) { const m = M.get(x.id); if (m) { m.o = x; continue; } const p = yangiYol(); s.prepend(p); M.set(x.id, { o: x, p, q: null, v: [0, 0, 0, 0], d: '' }); if (!sokin()) p.animate([{ strokeDasharray: '1 1', strokeDashoffset: 1 }, { strokeDasharray: '1 1', strokeDashoffset: 0 }], { duration: 500, delay: x.kech ?? 0, fill: 'backwards', easing: 'cubic-bezier(.2,.8,.2,1)' }); }
      uygot();
    },
    /** yorugʻlik tanlovdan rasmga yuradi */
    nur(k, davom = false) {
      if (sokin() || !M.has(k)) return () => undefined; const p = yangiYol(); p.setAttribute('class', 'nur'); const n = { id: k, p }; s.append(p); NR.add(n); uygot();
      const och = (): void => { NR.delete(n); p.remove(); }, A = p.animate([{ strokeDashoffset: -1 }, { strokeDashoffset: .24 }], { duration: davom ? 900 : 460, iterations: davom ? Infinity : 1, easing: 'ease-in-out' }); A.onfinish = och; return () => { A.cancel(); och(); };
    },
    dispose() { cancelAnimationFrame(id); s.remove(); },
  };
}
