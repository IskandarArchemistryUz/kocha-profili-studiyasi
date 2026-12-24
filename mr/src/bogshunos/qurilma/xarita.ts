/** Hovli xaritasi: canvas, barmoq harakatlari va nishonlar. Chizma ekrandan yoʻqolmaydi — ochiq joy markazi doim hovli ustida; yaqinlashtirish barmoq ostidagi nuqtaga nisbatan. */
import { h } from '../../ui/dom';
import { isDark, onTheme } from '../../ui/theme';
import { yur } from '../../ui/telefon/qism';
import { barmoq, type Nq } from '../../ui/telefon/barmoq';
import { RAD, chek, chetga, ichida, type Dar, type Mdl } from './model';
import { hovli, type Holat, type Tegildi, type Yadro } from './chizma';

export type Kor = Pick<Holat, 'cx' | 'cy' | 'k' | 'dx' | 'dy'> & Partial<Pick<Holat, 'el' | 'th'>>;
export interface Nishon { x: number; y: number; z?: number; el: HTMLElement }
export interface Xarita {
  s: Yadro; S: Holat; chiz(): void; uch(q: Partial<Holat>, ms?: number, bitdi?: () => void): void; /** toʻrtburchak (m) koʻrinadigan qismga sigʻadi; chet: [tepa, oʻng, past, chap] px */ sig(q: number[], chet: [number, number, number, number], el?: number, th?: number): Kor;
  ol(): [number, number]; tox(): void; nishon(n: Nishon): () => void; dispose(): void;
}
export interface XarO {
  model(): Mdl | null; ekilgan(t: Dar): boolean; boshla(x: Xarita): void; teg(q: Tegildi, p: Nq): void; uzun?(g: [number, number], p: Nq, q: Tegildi): void; ikki?(): void; chizildi(): void;
  /** true qaytarsa surish shu ekranniki (daraxt, zona, chizish), xarita surilmaydi */ sur0?(p: Nq): boolean; sur?(dx: number, dy: number, p: Nq): void; sur1?(p: Nq): void; harakat?(): void; qalam?: { bos(p: Nq): void; sur(p: Nq): void; qoy(): void };
}
export function xarita(ota: HTMLElement, o: XarO): Xarita {
  const cv = h('canvas', { class: 'bgx', 'aria-hidden': 'true' }) as HTMLCanvasElement, lay = h('div', { class: 'tel-nishonlar' }), s = hovli(cv, o.model, o.ekilgan), S = s.S; let W = 0, H = 0, kerak = 0, bir = true, tox: (() => void) | null = null, N: Nishon[] = [], p0: Nq = { x: 0, y: 0 }, ozi: boolean | null = null, tirik = true;
  ota.append(cv, lay); S.tun = isDark() ? 1 : 0;
  const joyla = (): void => { for (const n of N) { const x = s.X(n.x, n.y), y = s.Y(n.x, n.y, n.z ?? 0); n.el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; n.el.style.visibility = x < -40 || x > W + 40 || y < -40 || y > H + 40 ? 'hidden' : ''; } };
  const hoz = (): void => { cancelAnimationFrame(kerak); kerak = 0; if (!tirik) return; s.draw(); joyla(); o.chizildi(); }, chiz = (): void => { if (!kerak) kerak = requestAnimationFrame(hoz); };
  const kmax = (): number => 34, kmin = (): number => { const M = o.model(); return M ? Math.min(W, H) * .5 / Math.max(M.bb[2] - M.bb[0], M.bb[3] - M.bb[1]) : 1; };
  const chek_ = (): void => { const M = o.model(); if (M && !ichida(M.site, S.cx, S.cy)) [S.cx, S.cy] = chetga(M.site, S.cx, S.cy); };
  const sil = (dx: number, dy: number): void => { const a = S.th * RAD, u = -dx / S.k, v = dy / (S.k * Math.sin(S.el * RAD)); S.cx += u * Math.cos(a) - v * Math.sin(a); S.cy += u * Math.sin(a) + v * Math.cos(a); chek_(); chiz(); };
  const toxta = (): void => { tox?.(); tox = null; };
  const uch = (q: Partial<Holat>, ms = 620, bitdi?: () => void): void => {
    toxta(); const Z = S as unknown as Record<string, unknown>, a: Record<string, [number, number]> = {}; for (const [z, v] of Object.entries(q)) if (typeof v === 'number' && typeof Z[z] === 'number') a[z] = [Z[z] as number, v]; else Z[z] = v;
    tox = yur(ms, e => { for (const z in a) { const [b, d] = a[z]; Z[z] = z === 'k' ? Math.exp(Math.log(b) + (Math.log(d) - Math.log(b)) * e) : b + (d - b) * e; } hoz(); }, bitdi);
  };
  barmoq(ota, {
    bos: p => { toxta(); p0 = p; ozi = null; },
    sur: (dx, dy, p) => { if (ozi === null) { ozi = o.sur0?.(p0) ?? false; if (!ozi) o.harakat?.(); } if (ozi) o.sur?.(dx, dy, p); else sil(dx, dy); },
    qoy: (vx, vy, su) => { if (ozi) { ozi = null; o.sur1?.(p0); return; } if (su && Math.hypot(vx, vy) > .12) { let a = 0; tox = yur(520, t => { sil(vx * 200 * (t - a), vy * 200 * (t - a)); a = t; }); } },
    chim: q => { toxta(); if (ozi) { ozi = null; o.sur1?.(p0); } sil(q.dx, q.dy); s.tayyor(); const a = s.yerda(q.x, q.y); S.k = chek(S.k * q.k, Math.min(S.k, kmin()), kmax()); s.tayyor(); const b = s.yerda(q.x, q.y); S.cx += a[0] - b[0]; S.cy += a[1] - b[1]; chek_(); chiz(); o.harakat?.(); },
    teg: p => o.teg(s.hit(p.x, p.y), p),
    ikki: p => { s.tayyor(); if (S.k > kmin() * 7) { o.ikki?.(); return; } const g = s.yerda(p.x, p.y); uch({ cx: S.cx + (g[0] - S.cx) * .52, cy: S.cy + (g[1] - S.cy) * .52, k: Math.min(kmax(), S.k * 2.1) }, 420); },
    uzun: o.uzun && (p => { s.tayyor(); o.uzun!(s.yerda(p.x, p.y), p, s.hit(p.x, p.y)); }), qalam: o.qalam,
  });
  const api: Xarita = { s, S, chiz, uch, ol: () => [W, H], tox: toxta, dispose: () => { tirik = false; toxta(); ro.disconnect(); mav(); },
    sig: (q, chet, el = S.el, th = S.th) => {
      const a = th * RAD, sp = Math.sin(el * RAD), cp = el > 89.5 ? 0 : Math.cos(el * RAD), U: number[] = [], V: number[] = []; for (const [x, y] of [[q[0], q[1]], [q[2], q[1]], [q[2], q[3]], [q[0], q[3]]]) { U.push(x * Math.cos(a) + y * Math.sin(a)); const v = (-x * Math.sin(a) + y * Math.cos(a)) * sp; V.push(v, v + (q[4] ?? 0) * cp); }
      const u0 = Math.min(...U), u1 = Math.max(...U), v0 = Math.min(...V), v1 = Math.max(...V), k = Math.max(.05, Math.min((W - chet[1] - chet[3]) / (u1 - u0), (H - chet[0] - chet[2]) / (v1 - v0), kmax())), u = (u0 + u1) / 2, v = (v0 + v1) / 2 / sp;
      return { cx: u * Math.cos(a) - v * Math.sin(a), cy: u * Math.sin(a) + v * Math.cos(a), k, dx: (chet[3] - chet[1]) / 2, dy: (chet[0] - chet[2]) / 2, el, th };
    },
    nishon: n => { N.push(n); lay.append(n.el); joyla(); return () => { N = N.filter(x => x !== n); n.el.remove(); }; },
  };
  const ro = new ResizeObserver(() => { const w = ota.clientWidth, b = ota.clientHeight; if (!w || !b || w === W && b === H) return; W = w; H = b; s.olcham(w, b, Math.min(2.5, (devicePixelRatio || 1) * 1.25)); if (bir) { bir = false; o.boshla(api); } hoz(); }); ro.observe(ota);
  const mav = onTheme(() => { S.tun = isDark() ? 1 : 0; chiz(); }); void document.fonts?.ready.then(chiz);
  return api;
}
