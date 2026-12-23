/** Bitta kamera: fasad, hajm va reja orasida yoy boʻylab. Bino Binokorning oʻz 3D sahnasida, ochiq qavat rejasi oʻz chizmasida. */
import { h } from '../../ui/dom';
import { yur } from '../../ui/telefon/qism';
import { barmoq, type Nq } from '../../ui/telefon/barmoq';
import type { Chet, Dv, FasInfo, Holat, Joy, Kam, Model, Tegish, Uch, Xona } from './model';

const RAD = Math.PI / 180, chek = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v)), sil = (t: number): number => { const x = chek(t, 0, 1); return x * x * (3 - 2 * x); };
export type Kor = 'bino' | 'reja';
export interface SahnaO { chet(): Chet; /** 3D binoda bosildi */ teg(t: Tegish | null, p: Nq): void; xona(r: Xona | null): void; uzun(t: Tegish, p: Nq): void; /** kamera har siljiganda */ kadr(): void; dastak?: { bos(p: Nq): boolean; sur(mm: [number, number]): void; qoy(): void }; /** fasad oʻrnidan qoʻzgʻalmaydi: aylanmaydi va yaqinlashmaydi */ qulf?: boolean; /** qalam (yoki qalam rejimidagi barmoq) chizigʻi, sahna koordinatasida */ qalam?: { bor(): boolean; bos(p: Nq): void; sur(p: Nq): void; qoy(): void } }
export interface Sahna {
  el: HTMLElement; U: Uch; cam: { a: number; f: 'K' | 'H'; q: number };
  yangila(): void; burchak(a: number, ms?: number, qolda?: boolean): void; tomon(f: 'K' | 'H', ms?: number): void; qavat(q: number, ms?: number): void; katakka(j: Joy, ms?: number): void; butun(ms?: number): void; joyla(ms?: number): void;
  belgi(K: Joy[]): void; korsat(S: Holat | null): void; quyuq(v: number): void; reja(b: boolean, uy?: number): void; rejaBelgi(xona: number | null, devor: string | null): void; dastakJoy(): [number, number] | null;
  ekranda(j: Joy): [number, number] | null; sathY(q: number): number; burchagi(): number; ortomi(): boolean; dispose(): void;
}
export function sahna(ota: HTMLElement, m: Model, o: SahnaO): Sahna {
  const E: Dv = m.E, { BP, QB, US } = E, cv = h('canvas', { class: 'bk3d' }), ust = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), tek = h('div', { id: 'tekis' }), rj = h('div', { class: 'bkrj' }), el = h('div', { class: 'bksah' }, cv, tek, ust, rj); ust.setAttribute('class', 'bkust'); ota.prepend(el);
  let U: Uch; try { U = E.UCH.yarat(cv, { kam: matchMedia('(prefers-reduced-motion: reduce)').matches }); } catch { U = E.TS.yarat(cv); }
  const cam = { a: 34, f: 'K' as 'K' | 'H', q: 0 }; let W = 0, B = 0, K: Holat | null = null, belgilar: Joy[] = [], ort = false, ochiq = 0, tox = (): void => undefined, fsT = 0, chz = 0, rejada = false, uy = -1, xona: number | null = null, devor: string | null = null, tirik = true, zum = false;
  const S = (): Holat => K ?? m.S;
  /* ---------- kamera ---------- */
  const yon = (a: number): number => (cam.f === 'H' ? Math.PI : 0) - 30 * RAD * sil(a / 22) * (1 - sil((a - 58) / 28)), chet = (): Chet => o.chet();
  const yaqinBurchak = (a: number): number => { const b = U.K().a, d = a - b; return b + d - Math.round(d / (2 * Math.PI)) * 2 * Math.PI; };
  const holat = (a: number): Kam => ({ a: yaqinBurchak(yon(a)), b: chek(a * RAD, .02, 1.5), m: 1, x: 0, y: 0, z: 0 });
  const ortga = (): void => { if (ort || !tirik) return; ort = true; U.rejim({ f: cam.f, ...fasChet() }); }, ortdan = (): void => { clearTimeout(fsT); if (!ort) return; ort = false; if (!U.tekis) { U.rejim(null); U.kamera(holat(0), 0); } };
  const fasChet = (): Chet => { const c = chet(); return { ...c, ong: c.ong + 40, chap: c.chap + 6 }; };
  /** ochiq qavat: qiya qaraganda ham ichi koʻrinadi */
  const kesim = (): void => { const q = cam.q && cam.a > 8 ? cam.q : 0; if (q !== ochiq) { ochiq = q; U.kesim(S(), q ? { qavat: q } : null); } };
  function burchak(a: number, ms = 560, qolda = false): void {
    cam.a = chek(a, 0, 90); zum = false; if (U.tekis) { ortga(); return; }
    kesim(); if (cam.a < 3 && !qolda) { if (ort) { U.rejim({ f: cam.f, ...fasChet() }); return; } U.kamera(holat(0), ms); clearTimeout(fsT); if (ms) fsT = window.setTimeout(ortga, ms + 30); else ortga(); return; }
    ortdan(); U.kamera(holat(cam.a), ms);
  }
  const kontur = (): void => { if (chz) return; chz = requestAnimationFrame(() => { chz = 0; if (!tirik) return; konturChiz(); o.kadr(); }); };
  U.tinglash(kontur);

  /* ---------- tanlangan kataklar chegarasi (kompyuterdagi Binokor bilan bitta usul) ---------- */
  const no = (b: { o: number; oa?: number }): number => b.oa ?? b.o;
  function qaraydi(I: FasInfo, p: number[]): boolean { const N = US.yonal(I, [0, 0, 1]), v = U.nur(W / 2, B / 2); return ort ? N[0] * v.D[0] + N[2] * v.D[2] < -.2 : N[0] * (v.O[0] - p[0]) + N[1] * (v.O[1] - p[1]) + N[2] * (v.O[2] - p[2]) > 0; }
  function konturChiz(): void {
    if (!belgilar.length || rejada || ochiq) { ust.replaceChildren(); return; } const T = S(), bor = new Set(belgilar.map(c => `${c.f}${c.q}.${c.o}`)), Q: [number[], number[]][] = [];
    for (const { f, q, o: n } of belgilar) {
      const c = US.katak(T, f, q, n); if (!c) continue; const hj = BP.hajmlar(c.I.S, c.I, q), i0 = c.b.o - 1, yonda = (j: number): boolean => { const b = c.I.bays[j]; return !!b && bor.has(`${f}${q}.${no(b)}`) && hj[j].h === hj[i0].h && !hj[i0].h; }, tikda = (q2: number): boolean => bor.has(`${f}${q2}.${n}`) && (q2 > 1) === (q > 1) && BP.chekD(T, q2)[f] === BP.chekD(T, q)[f];
      const Y = c.Y.filter(y => !y.g.yon), J = (g: unknown, s: number, z: number): number[] => { const p = QB.nuq(g, s, BP.QT + 14); return QB.dunyoga(c.I, [p[0], c.z0 + z, p[1]]); }; if (!Y.length || !qaraydi(c.I, J(Y[0].g, 0, c.h / 2))) continue;
      Y.forEach(({ g }, i) => { const a = J(g, g.a0, 0), b = J(g, g.a1, 0), d = J(g, g.a1, c.h), e = J(g, g.a0, c.h); if (!tikda(q - 1)) Q.push([a, b]); if (!tikda(q + 1)) Q.push([e, d]); if (!i && !yonda(i0 - 1)) Q.push([a, e]); if (i === Y.length - 1 && !yonda(i0 + 1)) Q.push([b, d]); });
    }
    const p = document.createElementNS(ust.namespaceURI, 'path'); p.setAttribute('d', Q.map(([a, b]) => { const u = U.ekranda(a), v = U.ekranda(b); return u.old && v.old ? `M${u.x.toFixed(1)} ${u.y.toFixed(1)}L${v.x.toFixed(1)} ${v.y.toFixed(1)}` : ''; }).join('')); ust.replaceChildren(p);
  }
  function ekranda(j: Joy): [number, number] | null { if (rejada || ochiq) return null; const c = US.katak(S(), j.f, j.q, j.o); if (!c?.Y.length) return null; const g = (c.Y.find(y => !y.g.yon) ?? c.Y[0]).g, p = QB.nuq(g, (g.a0 + g.a1) / 2, BP.QT + 14), P = QB.dunyoga(c.I, [p[0], c.z0 + c.h * .5, p[1]]); if (!qaraydi(c.I, P)) return null; const e = U.ekranda(P); return e.old ? [e.x, e.y] : null; }
  const sathY = (q: number): number => { const b = BP.bino(S()), y = cam.f === 'K' ? b.yl : b.yh, T = S(), z = q > BP.nQ(T) ? QB.tepaZ(T) : QB.sath(T, q); return U.ekranda([(b.xl + b.xr) / 2, z, cam.f === 'K' ? -y : -y]).y; };

  /* ---------- tekis reja: xonalar ---------- */
  const R = { s: .02, ox: 0, oy: 0 }; let rjN = '';
  function rejaSig(): { s: number; ox: number; oy: number } {
    const b = BP.bino(S()), c = chet(), L = uy >= 0 ? m.reja(Math.max(2, cam.q), S()).uy[uy]?.x.flatMap(r => r.p) : null, z = b.yh - b.yl; void z;
    const X = L?.length ? [Math.min(...L.map(p => p.x)) - 500, Math.max(...L.map(p => p.x)) + 500] : [b.xl - 1500, b.xr + 1500], Y = L?.length ? [Math.min(...L.map(p => p.y)) - 700, Math.max(...L.map(p => p.y)) + 700] : [b.yl - 1800, b.yh + 1800];
    const w = W - c.chap - c.ong - 16, v = B - c.tepa - c.past - 16, s = Math.min(w / (X[1] - X[0]), v / (Y[1] - Y[0])); return { s, ox: c.chap + 8 + w / 2 - s * (X[0] + X[1]) / 2, oy: c.tepa + 8 + v / 2 - s * (Y[0] + Y[1]) / 2 };
  }
  function rejaChiz(): void { if (!rejada) return; const q = Math.max(1, cam.q || 2), r = E.CH.reja(S(), q, R, { sel: q > 1 ? devor : null, xona, jihozsiz: [] }).svg; if (r !== rjN) { rjN = r; rj.innerHTML = `<svg width="${W}" height="${B}" viewBox="0 0 ${W} ${B}" role="img">${r}</svg>`; } o.kadr(); }
  let rz = 0; const rejaNav = (): void => { if (!rz) rz = requestAnimationFrame(() => { rz = 0; if (tirik) rejaChiz(); }); };
  function rejaBor(ms = 420): void { tox(); const a = { ...R }, z = rejaSig(); if (!ms || !rj.firstChild) { Object.assign(R, z); rejaChiz(); return; } /* uchish paytida chizma qayta hisoblanmaydi, faqat siljiydi */ Object.assign(R, z); rejaChiz(); const s = rj.firstElementChild as SVGElement; tox = yur(ms, t => { const k = (a.s + (z.s - a.s) * t) / z.s, x = a.ox + (z.ox - a.ox) * t - z.ox * k, y = a.oy + (z.oy - a.oy) * t - z.oy * k; s.style.transform = t < 1 ? `translate(${x}px,${y}px) scale(${k})` : ''; }); }
  const rejaXona = (p: Nq): Xona | null => { const x = (p.x - R.ox) / R.s, y = (p.y - R.oy) / R.s; return m.reja(Math.max(1, cam.q || 2), S()).xona.find(r => { let i = false; for (let a = 0, b = r.p.length - 1; a < r.p.length; b = a++) { const u = r.p[a], v = r.p[b]; if (u.y > y !== v.y > y && x < (v.x - u.x) * (y - u.y) / (v.y - u.y) + u.x) i = !i; } return i; }) ?? null; };
  /** tanlangan devor oʻrtasi, ekran nuqtasi */
  function dastakJoy(): [number, number] | null { if (!rejada || !devor || cam.q === 1) return null; const z = rj.querySelector<SVGLineElement>('[stroke-opacity="1"]'); if (!z) return null; return [(+z.getAttribute('x1')! + +z.getAttribute('x2')!) / 2, (+z.getAttribute('y1')! + +z.getAttribute('y2')!) / 2]; }
  function rejaChek(): void { const b = BP.bino(S()), c = chet(), x = [R.ox + b.xl * R.s, R.ox + b.xr * R.s], y = [R.oy + b.yl * R.s, R.oy + b.yh * R.s], mx = (c.chap + W - c.ong) / 2, my = (c.tepa + B - c.past) / 2; if (x[0] > mx) R.ox += mx - x[0]; if (x[1] < mx) R.ox += mx - x[1]; if (y[0] > my) R.oy += my - y[0]; if (y[1] < my) R.oy += my - y[1]; }

  /* ---------- barmoqlar ---------- */
  const tegish = (p: Nq): Tegish | null => { const v = U.nur(p.x, p.y); try { return QB.tegish(S(), v.O, v.D); } catch { return null; } }; let ush = false, yoz = false;
  const qoyildi = (): void => { if (rejada || ort || U.tekis) return; const k = U.K(); cam.a = chek(k.b / RAD, 0, 90); const old = Math.cos(k.a) >= 0 ? 'K' : 'H'; if (old !== cam.f) cam.f = old; if (cam.a < 4 && k.m <= 1.02 && Math.abs(Math.sin(k.a)) < .2) burchak(0, 260); else kesim(); o.kadr(); };
  barmoq(el, {
    ...(o.qalam ? { qalam: { bos: (p: Nq) => o.qalam!.bos(p), sur: (p: Nq) => o.qalam!.sur(p), qoy: () => o.qalam!.qoy() } } : {}),
    bos: p => { yoz = !!o.qalam?.bor(); if (yoz) { o.qalam!.bos(p); return; } tox(); ush = !!(rejada && o.dastak?.bos(p)); },
    sur: (dx, dy, p) => { if (yoz) { o.qalam!.sur(p); return; } if (o.qulf) return; if (ush) { o.dastak!.sur([dx / R.s, dy / R.s]); return; } if (rejada) { R.ox += dx; R.oy += dy; rejaChek(); rejaNav(); return; } if (U.tekis || ort && zum) { U.surgi(0, 0, dx, dy); return; } if (ort) { ortdan(); } clearTimeout(fsT); U.aylan(-dx * .0075, dy * .006); cam.a = chek(U.K().b / RAD, 0, 90); },
    qoy: () => { if (yoz) { yoz = false; o.qalam!.qoy(); return; } if (o.qulf) return; if (ush) { ush = false; o.dastak!.qoy(); return; } qoyildi(); },
    chim: g => { if (o.qulf) return; if (rejada) { const k = chek(R.s * g.k, .008, .12) / R.s; R.s *= k; R.ox = g.x - (g.x - R.ox) * k + g.dx; R.oy = g.y - (g.y - R.oy) * k + g.dy; rejaChek(); rejaNav(); return; } zum = true; clearTimeout(fsT); U.zumla(g.x, g.y, g.k); if (g.dx || g.dy) U.surgi(g.x - g.dx, g.y - g.dy, g.x, g.y); }, chimT: () => { if (ort && (U.ort()?.m ?? 1) <= 1.02) zum = false; },
    teg: p => { if (rejada) { o.xona(rejaXona(p)); return; } const t = tegish(p); if (ochiq && t) { o.teg({ t: 'qavat' }, p); return; } o.teg(t, p); }, ikki: () => { if (!o.qulf) butun(); }, uzun: p => { if (rejada || ochiq) return; const t = tegish(p); if (t) o.uzun(t, p); },
  });
  function butun(ms = 460): void { zum = false; if (rejada) rejaBor(ms); else burchak(cam.a, ms); }
  function joyla(ms = 420): void { if (!W) return; if (rejada) { U.chetla(chet(), 0); rejaBor(ms); } else if (ort) U.rejim({ f: cam.f, ...fasChet() }); else U.chetla(chet(), ms); }
  const olcha = (): void => { const w = el.clientWidth, b = el.clientHeight; if (!w || !b || w === W && b === B) return; W = w; B = b; ust.setAttribute('viewBox', `0 0 ${w} ${b}`); U.olcham(w, b, Math.min(2, devicePixelRatio || 1), chet()); joyla(0); o.kadr(); };
  const ro = new ResizeObserver(olcha); ro.observe(el);
  return {
    el, U, cam, burchak, butun, joyla, ekranda, sathY, dastakJoy, burchagi: () => (rejada ? 90 : ort ? 0 : chek(U.K().b / RAD, 0, 90)), ortomi: () => ort,
    yangila: () => { if (!W) olcha(); U.chiz(S()); if (cam.q > BP.nQ(S())) cam.q = BP.nQ(S()); if (ochiq) { ochiq = 0; kesim(); } if (rejada) rejaNav(); kontur(); },
    tomon: (f, ms = 760) => { cam.f = f; if (cam.a < 3) { ortdan(); } burchak(cam.a, ms); }, qavat: (q, ms = 520) => { cam.q = q; if (rejada) rejaBor(0); else burchak(cam.a, ms); },
    katakka: (j, ms = 620) => { cam.q = 0; kesim(); ortdan(); cam.f = j.f === 'H' ? 'H' : 'K'; const c = BP.joy(S(), j.f, j.q, j.o); if (!c.b || U.tekis) { ortga(); return; } const T = S(), L = BP.fasInfo(T, j.f, 'L2').L, z = (QB.sath(T, j.q) + QB.sath(T, j.q) + T.M.levels[j.q - 1].h) / 2; U.yaqin(j.f, ((c.b.x0 + c.b.x1) / 2 + (c.I.dt ?? 0) - L / 2) / 1000, z / 1000, Math.max(5.2, (c.b.x1 - c.b.x0) * 1.5 / 1000), 5.2, ms, .3, .06); cam.a = 4; },
    belgi: L => { belgilar = L; kontur(); }, korsat: T => { K = T; U.chiz(S()); if (cam.q > BP.nQ(S())) cam.q = 0; ochiq = -1; kesim(); kontur(); },
    quyuq: v => { el.toggleAttribute('data-mat', v > .3); const u = U.us; if (!u) return; const a = u.quyuq; if (a === v) return; yur(380, t => { u.quyuq = a + (v - a) * t; U.sor(); }); },
    reja: (b, i = -1) => { const bor = rejada; uy = i; if (b === rejada) { if (b) rejaBor(); return; } rejada = b; if (b) { ortdan(); cam.a = 90; kesim(); U.kamera(holat(90), bor ? 0 : 480); rjN = ''; Object.assign(R, rejaSig()); rejaChiz(); } el.classList.toggle('reja', b); if (!b) rj.addEventListener('transitionend', () => { if (!rejada) { rj.replaceChildren(); rjN = ''; } }, { once: true }); kontur(); },
    rejaBelgi: (x, d) => { xona = x; devor = d; rejaNav(); }, dispose: () => { tirik = false; tox(); clearTimeout(fsT); cancelAnimationFrame(chz); ro.disconnect(); try { U.tugat(); } catch { /* */ } el.remove(); },
  };
}
