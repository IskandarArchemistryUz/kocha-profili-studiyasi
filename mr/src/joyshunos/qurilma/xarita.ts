/** Joyshunos xaritasi barmoq bilan: surish, yaqinlashtirish (barmoq ostidagi nuqtaga nisbatan), nishonlar. Xarita maʼlumot tugagan joydan chiqib ketmaydi. */
import { h } from '../../ui/dom';
import { isDark, onTheme } from '../../ui/theme';
import { yur } from '../../ui/telefon/qism';
import { barmoq, type Nq } from '../../ui/telefon/barmoq';
import { chek } from './hisob';
import { yadro, type Holat, type Yadro } from './chizma';
import { RY, type Joy } from './manba';

export interface Nishon { x: number; y: number; el: HTMLElement }
export interface Xarita { Y: Yadro; H: Holat; cv: HTMLCanvasElement; chiz(): void; uch(q: Partial<Holat>, ms?: number, bitdi?: () => void): void; /** toʻrtburchak (m) ochiq qismga sigʻadi; chet: [tepa, oʻng, past, chap] px */ sig(q: number[], chet?: number[]): Pick<Holat, 'cx' | 'cy' | 'k' | 'dx' | 'dy'>; ol(): [number, number]; tox(): void; nishon(n: Nishon): () => void; joyla(): void; shahar: boolean; dispose(): void }
export interface XarO {
  D(): Joy; boshla(x: Xarita): void; /** panel yopgan chetlar */ chet(): number[]; teg(g: [number, number], p: Nq): void; uzun?(g: [number, number], p: Nq): void; ikki?(): void; chizildi?(): void; harakat?(): void;
  /** true qaytarsa surish shu ekranniki, xarita joyida qoladi */ sur0?(p: Nq): boolean; sur?(dx: number, dy: number, p: Nq): void; sur1?(): void; qalam?: { bos(p: Nq): void; sur(p: Nq): void; qoy(): void };
}
export function xarita(ota: HTMLElement, o: XarO): Xarita {
  const cv = h('canvas', { class: 'joyx', 'aria-hidden': 'true' }) as HTMLCanvasElement, lay = h('div', { class: 'tel-nishonlar' }), Y = yadro(cv, o.D), H = Y.H; let W = 0, B = 0, kerak = 0, bir = true, tox: (() => void) | null = null, N: Nishon[] = [], p0: Nq = { x: 0, y: 0 }, ozi: boolean | null = null, tirik = true;
  ota.append(cv, lay); H.tun = isDark() ? 1 : 0;
  const joyla = (): void => { for (const n of N) { const x = Y.X(n.x), y = Y.Y(n.y); n.el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; n.el.style.visibility = x < -40 || x > W + 40 || y < -40 || y > B + 40 ? 'hidden' : ''; } };
  const hoz = (): void => { cancelAnimationFrame(kerak); kerak = 0; if (!tirik || !W) return; Y.draw(); joyla(); o.chizildi?.(); }, chiz = (): void => { if (!kerak) kerak = requestAnimationFrame(hoz); };
  const kmin = (): number => (api.shahar ? .013 : Math.min(W, B) * .5 / (RY * 1.1)), kmax = 3.2;
  /** ochiq joy maʼlumot doirasidan chiqmaydi; shahar koʻlamida erkinroq */
  const chek_ = (): void => { const c = o.chet(), k = H.k, C = k >= .09 || !api.shahar ? RY : 22000, x0 = (W / 2 + H.dx - c[3]) / k, x1 = (W / 2 - H.dx - c[1]) / k, y1 = (B / 2 + H.dy - c[0]) / k, y0 = (B / 2 - H.dy - c[2]) / k; H.cx = x0 + x1 < 2 * C ? chek(H.cx, x0 - C, C - x1) : (x0 - x1) / 2; H.cy = y0 + y1 < 2 * C ? chek(H.cy, y0 - C, C - y1) : (y0 - y1) / 2; };
  const sil = (dx: number, dy: number): void => { H.cx -= dx / H.k; H.cy += dy / H.k; chek_(); chiz(); }, toxta = (): void => { tox?.(); tox = null; };
  const uch = (q: Partial<Holat>, ms = 620, bitdi?: () => void): void => { toxta(); const Z = H as unknown as Record<string, unknown>, a: Record<string, [number, number]> = {}; for (const [z, v] of Object.entries(q)) if (typeof v === 'number' && typeof Z[z] === 'number') a[z] = [Z[z] as number, v]; else Z[z] = v; tox = yur(ms, e => { for (const z in a) { const [b, d] = a[z]; Z[z] = z === 'k' ? Math.exp(Math.log(b) + (Math.log(d) - Math.log(b)) * e) : b + (d - b) * e; } hoz(); }, bitdi); };
  const masshtab = (x: number, y: number, k: number): void => { const a = Y.yerda(x, y); H.k = chek(k, Math.min(H.k, kmin()), kmax); const b = Y.yerda(x, y); H.cx += a[0] - b[0]; H.cy += a[1] - b[1]; chek_(); };
  barmoq(ota, {
    bos: p => { toxta(); p0 = p; ozi = null; },
    sur: (dx, dy, p) => { if (ozi === null) { ozi = o.sur0?.(p0) ?? false; if (!ozi) o.harakat?.(); } if (ozi) o.sur?.(dx, dy, p); else sil(dx, dy); },
    qoy: (vx, vy, s) => { if (ozi) { ozi = null; o.sur1?.(); return; } if (s && Math.hypot(vx, vy) > .12) { let a = 0; tox = yur(520, t => { sil(vx * 200 * (t - a), vy * 200 * (t - a)); a = t; }); } },
    chim: q => { toxta(); if (ozi) { ozi = null; o.sur1?.(); } sil(q.dx, q.dy); masshtab(q.x, q.y, H.k * q.k); chiz(); o.harakat?.(); },
    teg: p => o.teg(Y.yerda(p.x, p.y), p), uzun: o.uzun && (p => o.uzun!(Y.yerda(p.x, p.y), p)), qalam: o.qalam,
    ikki: p => { if (H.k > 1.5) { o.ikki?.(); return; } const s = { cx: H.cx, cy: H.cy, k: H.k }; masshtab(p.x, p.y, H.k * 2.1); const q = { cx: H.cx, cy: H.cy, k: H.k }; Object.assign(H, s); uch(q, 420); },
  });
  const api: Xarita = {
    Y, H, cv, chiz, uch, joyla, shahar: false, ol: () => [W, B], tox: toxta, dispose: () => { tirik = false; toxta(); ro.disconnect(); mav(); },
    sig: (q, c = o.chet()) => ({ cx: (q[0] + q[2]) / 2, cy: (q[1] + q[3]) / 2, k: chek(Math.min((W - c[1] - c[3]) / (q[2] - q[0]), (B - c[0] - c[2]) / (q[3] - q[1])), .013, kmax), dx: (c[3] - c[1]) / 2, dy: (c[0] - c[2]) / 2 }),
    nishon: n => { N.push(n); lay.append(n.el); joyla(); return () => { N = N.filter(x => x !== n); n.el.remove(); }; },
  };
  const ro = new ResizeObserver(() => { const w = ota.clientWidth, b = ota.clientHeight; if (!w || !b || w === W && b === B) return; W = w; B = b; Y.olcham(w, b, Math.min(2.5, (devicePixelRatio || 1) * 1.25)); if (bir) { bir = false; o.boshla(api); } hoz(); }); ro.observe(ota);
  const mav = onTheme(() => { H.tun = isDark() ? 1 : 0; chiz(); }); void document.fonts?.ready.then(chiz); return api;
}
