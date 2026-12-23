/**
 * «Qatlamlarga ajratish» oynasi: loyiha qatlamlari ustma-ust yoki yonma-yon (egasi 22.12 da tanlagan ikki shakl).
 * Oʻz tuvali va kamerasi bor — Master reja sahnasiga tegmaydi, yopilganda hech narsa qolmaydi.
 * Sinov uchun ichkaridan faqat `window.__qat.holat()` oʻqiladi, boshqaruv — foydalanuvchi kabi.
 */
import * as T from 'three';
import { Chizuvchi, binoGeo, chiziqGeo, daraxtGeo, halqa, rgb, soyaGeo, tekisGeo, uchGeo, yangiQatlam, yonGeo, type Kesma, type QU, type XY } from './chizuvchi';
import { KUN, TUN, type RangNom } from './rang';
import { ora, oraJoy, oraKam, rad, tartib, type Joy, type Kam, type Shakl } from './tartib';
import type { QModel } from './model';
import { h, IC, svgIcon } from '../ui/dom';
import { tr } from '../i18n';
import './qatlam.css';

export interface OynaOpts {
  model: QModel;
  /** oxirgi tanlangan shakl; yoʻq — oyna nisbatiga qarab */ shakl?: Shakl | null;
  tungi: () => boolean;
  onShakl: (s: Shakl) => void; onSaqla: (rasm: Blob) => void; onYop: () => void;
}
export interface Oyna { el: HTMLElement; /** yorugʻ ↔ tungi almashganda */ mavzu: () => void; yop: () => void }
type P3 = [number, number, number];
/** ekrandagi hisob holati: joylashuv + kamera + masshtab */
interface Kadr { N: Joy[]; kam: Kam; bog: number; ho: [number, number, number, number]; z: number; sx: number; sy: number; S: number; px: number; py: number }

const TH = 2.4, QUYOSH: XY = [-.93, -.37], ORALIQ = [.35, 1.65], NS = 'http://www.w3.org/2000/svg';
const d3 = (a: P3, b: P3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const oqlar = (k: Kam): { r: P3; u: P3; c: P3 } => { const a = rad(k.az), e = rad(k.el), se = Math.sin(e), ce = Math.cos(e), sa = Math.sin(a), ca = Math.cos(a); return { r: [-ca, sa, 0], u: [-se * sa, -se * ca, ce], c: [ce * sa, ce * ca, se] }; };
/** Nuqtalarning qavariq qobigʻi */
const qobiq = (n: XY[]): XY[] => { const s = [...n].sort((a, b) => a[0] - b[0] || a[1] - b[1]), yarim = (l: XY[]) => { const o: XY[] = []; for (const p of l) { while (o.length > 1) { const a = o[o.length - 2], b = o[o.length - 1]; if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) > 0) break; o.pop(); } o.push(p); } return o.slice(0, -1); }; return [...yarim(s), ...yarim(s.reverse())]; };
const svgEl = <K extends keyof SVGElementTagNameMap>(t: K, a: Record<string, string>): SVGElementTagNameMap[K] => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); return e; };
const belgi = (d: string) => svgIcon(`<path d="${d}"/>`);
const YIG = 'M7 4l5 5 5-5M7 20l5-5 5 5', YOY = 'M7 9l5-5 5 5M7 15l5 5 5-5', SAQLA = 'M12 4v11M7 10.5l5 5 5-5M5 20h14';

export function qatlamOyna(o: OynaOpts): Oyna {
  const { model: M } = o, Q = M.qatlamlar, n = Q.length, halqa0 = M.site[0];
  const xs = halqa0.map(p => p[0]), ys = halqa0.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const kam = matchMedia('(prefers-reduced-motion:reduce)');

  /* ---------- oyna ---------- */
  const tugma = (t: string, nom: string, fn: () => void, ...ich: (Node | string)[]) => h('button', { type: 'button', 'data-t': t, 'aria-label': nom, onclick: fn }, ...(ich.length ? ich : [nom]));
  const shaklB = { ustma: tugma('ustma', tr('Ustma-ust'), () => tanla('ustma')), yonma: tugma('yonma', tr('Yonma-yon'), () => tanla('yonma')) };
  const yigB = tugma('yigish', tr('Yigʻish'), () => { H.yigiq = !H.yigiq; asl(); panel(); yur(1200); }, belgi(YIG), h('span'));
  const sur = h('input', { type: 'range', min: 0, max: 1, step: .001, value: .5, 'data-t': 'oraliq', 'aria-label': tr('Qatlamlar oraligʻi') });
  const saqB = tugma('saqla', tr('Rasmni saqlash'), () => { saqB.disabled = true; void rasm().then(o.onSaqla).finally(() => { saqB.disabled = false; }); }, belgi(SAQLA), h('span', {}, tr('Rasmni saqlash')));
  const yopB = tugma('yop', tr('Yopish'), () => yop(), svgIcon(IC.x), h('span', {}, tr('Yopish')));
  const tuval = h('canvas', { 'data-t': 'tuval', 'aria-label': tr('Loyiha qatlamlari. Surib aylantiriladi.') }), svg = svgEl('svg', { 'aria-hidden': 'true' }), yozuv = h('div', { class: 'qt-yozuv' });
  const sahna = h('main', { class: 'qt-sahna', 'data-t': 'sahna' }, tuval, svg, yozuv);
  const surQ = h('label', { class: 'qt-sur' }, h('span', {}, tr('Oraliq')), sur);
  const el = h('div', { class: 'gx qt', role: 'dialog', 'aria-modal': 'true', 'aria-label': tr('Qatlamlarga ajratish'), 'data-t': 'oyna', 'data-notr': true },
    h('header', { class: 'qt-bosh' }, h('div', { class: 'qt-shakl', role: 'group', 'aria-label': tr('Qatlamlar joylashuvi') }, shaklB.ustma, shaklB.yonma), h('div', { class: 'qt-ora' }, yigB, surQ), h('div', { class: 'qt-ong' }, saqB, yopB)), sahna);

  /* ---------- ranglar ---------- */
  const R = Object.fromEntries(Object.keys(KUN).map(k => [k, { value: rgb(KUN[k as RangNom]) }])) as Record<RangNom, { value: T.Vector3 }>;
  const soyalar: [{ value: number }, number][] = []; let oqFon = false;
  function mavzu(): void {
    const tun = o.tungi(), P = tun ? TUN : KUN; for (const [u, op] of soyalar) u.value = tun ? op * 4 : op;
    for (const k in P) R[k as RangNom].value.copy(rgb(P[k as RangNom])); if (oqFon && !tun) R.qogoz.value.set(1, 1, 1);
    C.umumiy.uQogoz.value.copy(R.qogoz.value); const c = R.qogoz.value; ren.setClearColor(new T.Color().setRGB(c.x, c.y, c.z, T.LinearSRGBColorSpace), 1); kerak();
  }

  /* ---------- sahna ---------- */
  const C = new Chizuvchi(), sc = new T.Scene(), cam = new T.OrthographicCamera(-1, 1, 1, -1, 1, 6000); cam.up.set(0, 0, 1);
  const yoyU: { value: number }[] = [];   // faqat yoyilganda koʻrinadigan chiziqlar
  const yon = [true, false].map(yorug => yonGeo(M.site.flatMap(r => r.map((a, i): [XY, XY] => [a, r[(i + 1) % r.length]])).filter(([a, b]) => ((b[1] - a[1]) * QUYOSH[0] - (b[0] - a[0]) * QUYOSH[1]) / (Math.hypot(b[0] - a[0], b[1] - a[1]) || 1) > .5 === yorug), TH));
  const varaqG = tekisGeo([M.site]), konturG = chiziqGeo(halqa([M.site], .3)), konturP = chiziqGeo([...halqa([M.site], -TH), ...halqa0.map((p): Kesma => [p[0], p[1], .3, p[0], p[1], -TH])]);
  const qatlam = Q.map((q, i) => {
    const u: QU = yangiQatlam(), g = new T.Group(), ich = { tr: ['ich', i + 1] as ['ich', number] }; let ro = i * 100;
    const qosh = (geo: T.BufferGeometry, m: T.Material, r = ro++) => { const x = new T.Mesh(geo, m); x.renderOrder = r; x.frustumCulled = false; g.add(x); return x; };
    const jism = { varaq: true, jism: true }; qosh(yon[1], C.tekis(u, R.yonS, jism)); qosh(yon[0], C.tekis(u, R.yonY, jism)); qosh(varaqG, C.tekis(u, R.varaq, jism)); qosh(varaqG, C.niqob(u, i + 1));
    const yer = (y: (typeof q.yuza)[number]) => qosh(y.uch ? uchGeo(y.uch, y.z) : tekisGeo(y.p ?? [], y.z), C.tekis(u, R[y.rang], ich));
    q.yuza.filter(y => !y.ust).forEach(yer);
    if (q.bino.length || q.daraxt.length) { const op = q.bino.length ? .085 : .07, m = C.tekis(u, R.soya, { op, tr: ['soya', i + 1] }); soyalar.push([m.uniforms.uO, op]); qosh(soyaGeo(q.bino, q.daraxt, .14), m); }
    q.yuza.filter(y => y.ust).forEach(yer);
    for (const c of q.chiziq) { const m = C.chiziq(u, R[c.rang], { w: c.w, op: c.op, uzuq: c.uzuq, ...ich }); if (c.yoyilgan) yoyU.push(m.uniforms.uO); qosh(chiziqGeo(c.s), m); }
    if (q.daraxt.length) qosh(chiziqGeo(q.daraxt.map(([x, y]): Kesma => [x, y, .1, x, y, 2.4])), C.chiziq(u, R.tana, { w: .9 }));
    for (const [ts, mayda] of [[q.mayda ?? [], true], [q.daraxt, false]] as const) if (ts.length) qosh(daraxtGeo(ts, mayda), C.daraxt(u, { uBarg: R.barg, uBargS: R.bargS }));
    if (q.bino.length) {
      const kontur: Kesma[] = [], chok: Kesma[] = [], qavat: Kesma[] = [];
      for (const b of q.bino) b.r.forEach((a, j) => {
        const N = b.r.length, c = b.r[(j + 1) % N], oldin = b.chok[(j + N - 1) % N];
        (b.chok[j] ? chok : kontur).push([a[0], a[1], b.h, c[0], c[1], b.h]); (b.chok[j] || oldin ? chok : kontur).push([a[0], a[1], b.z0, a[0], a[1], b.h]);
        if (!b.chok[j]) { kontur.push([a[0], a[1], b.z0, c[0], c[1], b.z0]); for (const z of b.qavat) qavat.push([a[0], a[1], z, c[0], c[1], z]); }
      });
      qosh(binoGeo(q.bino, QUYOSH), C.bino(u, { uTom: R.tom, uYorug: R.devorY, uSoya: R.devorS, uAk: R.ak, uAkY: R.akY, uAkS: R.akS }));
      qosh(chiziqGeo(qavat), C.chiziq(u, R.chet, { w: .6, op: .16, bino: true })); qosh(chiziqGeo(chok), C.chiziq(u, R.chet, { w: .7, op: .32, bino: true })); qosh(chiziqGeo(kontur), C.chiziq(u, R.chet, { w: .8, op: .82, bino: true }));
    }
    // varaq cheti hammasidan keyin: mazmun uning ustini yopmasin
    qosh(konturP, C.chiziq(u, R.xira, { w: .7, varaq: true }), 5000 + i * 2); qosh(konturG, C.chiziq(u, R.siyoh, { w: .9, varaq: true }), 5001 + i * 2);
    // chizmaning chekka nuqtalari: har balandlikdagi bino burchaklarining qavariq qobigʻi (shu yetarli: qolgan nuqtalar doim ichida)
    const nuqta = [...new Set(q.bino.map(b => b.h))].flatMap(b => qobiq(q.bino.filter(x => x.h === b).flatMap(x => x.r)).map((p): P3 => [p[0], p[1], b]));
    sc.add(g); return { u, g, bal: Math.max(0, ...q.bino.map(b => b.h)), nuqta };
  });
  const asl0 = yoyU.map(v => v.value);
  // varaqlarni bogʻlovchi ingichka uzuq chiziqlar: uchastkaning toʻrt chekka nuqtasidan
  const chekka = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => halqa0.reduce((q, p) => a * p[0] + b * p[1] > a * q[0] + b * q[1] ? p : q));
  const bogU = yangiQatlam(), bog = new T.Mesh(chiziqGeo(Array.from({ length: Math.max(1, 4 * (n - 1)) }, (): Kesma => [0, 0, 0, 0, 0, 0])), C.chiziq(bogU, R.xira, { w: .8, uzuq: [3, 4] })); bog.frustumCulled = false; bog.renderOrder = -1; sc.add(bog);

  /* ---------- holat ---------- */
  const H = { shakl: 'yonma' as Shakl, yigiq: true, oraliq: 1, az: 0, el: 0, zum: 1, sx: 0, sy: 0, fokus: -1 };
  let past0 = 0, W = 1, HH = 1, cur: Kadr | null = null, dan: Kadr | null = null, ga: Kadr, t0 = -1, muddat = 1100, bur = { kalit: '', az: 226 }, rAF = 0, oldin = 0, ulushK = 1, yopildi = false, tayyor = false;
  let ergash: { kam: Kam; S: number; px: number; py: number } | null = null;
  const kichik = () => W < 600, past = () => HH < 460, soyalik = Q.map(() => 0);
  const ulush = (q: number) => 1 - (1 - q) ** ulushK;   // ulushK — oʻtgan vaqt, 60 Hz kadrlarda: sekin kompyuterda ham harakat bir xil vaqt oladi
  const kerak = (): void => { if (!rAF && !yopildi) rAF = requestAnimationFrame(kadr); };

  /** Koʻrinib turgan qatlamlarning ekrandagi chegarasi, metr [chap, past, oʻng, tepa]. Yoʻqolayotgan varaq ogʻirligi bilan qoʻshiladi: kadr oʻtish paytida sakramaydi */
  type Quti = [number, number, number, number];
  function qatlamQuti(i: number, k: Joy, a: { r: P3; u: P3 }): Quti {
    const q: Quti = [1e9, 1e9, -1e9, -1e9], qosh = (x: number, y: number, z: number) => { const p: P3 = [x + k.dx, y + k.dy, z + k.dz], X = d3(p, a.r), Y = d3(p, a.u); if (X < q[0]) q[0] = X; if (Y < q[1]) q[1] = Y; if (X > q[2]) q[2] = X; if (Y > q[3]) q[3] = Y; };
    for (const [x, y] of halqa0) { qosh(x, y, 0); qosh(x, y, -TH); } for (const [x, y, z] of qatlam[i].nuqta) qosh(x, y, z * k.a);
    return q;
  }
  function chegara(N: Joy[], a: { r: P3; u: P3 }): Quti {
    const toliq: Quti[] = [], yarim: [number, Quti][] = [], birga = (p: Quti, q: Quti): Quti => [Math.min(p[0], q[0]), Math.min(p[1], q[1]), Math.max(p[2], q[2]), Math.max(p[3], q[3])];
    N.forEach((k, i) => { const w = Math.max(k.v, k.a); if (w > .996) toliq.push(qatlamQuti(i, k, a)); else if (w > .004) yarim.push([w, qatlamQuti(i, k, a)]); });
    const jw = yarim.reduce((s, [w]) => s + w, 0), asos = toliq.length ? toliq.reduce(birga) : [0, 1, 2, 3].map(i => yarim.reduce((s, [w, q]) => s + w * q[i], 0) / jw) as Quti;
    return yarim.reduce((s, [w, q]) => birga(s, asos.map((v, i) => v + (q[i] - v) * w) as Quti), asos);
  }
  /** Masshtab va markaz: chizma hoshiya ichiga toʻliq sigʻadi */
  function kadrla(L: Omit<Kadr, 'S' | 'px' | 'py'>): Kadr {
    const [a, b, c, d] = chegara(L.N, oqlar(L.kam)), [l, t, r, p] = L.ho, S = Math.min((W - l - r) / (c - a), (HH - t - p) / (d - b), 8) * L.z;
    return { ...L, S, px: (a + c) / 2 - ((l - r) / 2 + L.sx) / S, py: (b + d) / 2 - ((p - t) / 2 - L.sy) / S };
  }
  /** chapdan, tepadan, oʻngdan, pastdan joy: yozuvlar shu yerda turadi */
  function hoshiya(k: typeof H): Kadr['ho'] {
    const t = past() ? 14 : 34, eni = Math.max(...Y.map(y => y.w[0]), 60);
    if (k.yigiq) return kichik() ? [16, 24, 16, 24] : [40, t, 40, t];
    if (k.shakl === 'ustma') return kichik() ? [16, 24, 16, 24] : [60, t, 48 + eni + 48, t];
    return kichik() ? [16, 44, 16, 24] : [44, t, 26 + Y[n - 1].w[0] + 54, t];
  }
  function joyla(k: typeof H, burilish: number): Kadr {
    const L = tartib({ shakl: k.shakl, yigiq: k.yigiq, oraliq: k.oraliq, burilish, tor: kichik(), W: x1 - x0, D: y1 - y0, nis: W / HH, q: Q.map((q, i) => ({ mavjud: q.id === 'mavjud', bal: qatlam[i].bal })) });
    const asos = { ...L, kam: { az: L.kam.az + k.az, el: Math.max(12, Math.min(80, L.kam.el + k.el)) }, ho: hoshiya(k), z: 1, sx: 0, sy: 0 };
    // yozuv sahnadan chiqsa, oʻsha tomonda joy kengayadi: chizma biroz kichrayadi
    if (!k.yigiq) for (let i = 0; i < 5; i++) {
      const J = yozuvJoyi(kadrla(asos), k.shakl), m = J.mayda ? 1 : 0, ort = [0, 0, 0, 0];
      J.j.forEach((q, n) => { const y = Y[n]; [10 - q.x, 8 - q.y, q.x + y.w[m] + 14 - W, q.y + y.h[m] + 8 - HH].forEach((v, t) => { ort[t] = Math.max(ort[t], v); }); });
      if (Math.max(...ort) < .5) break; asos.ho = asos.ho.map((v, t) => v + ort[t]) as Kadr['ho'];
    }
    return kadrla({ ...asos, z: k.zum, sx: k.sx, sy: k.sy });
  }
  function nishon(): Kadr {
    if (H.shakl === 'yonma' && !H.yigiq) {   // varaqlar eng yirik chiqadigan burilish
      const kalit = [W, HH, H.oraliq, Y[n - 1].w[0]].join();
      if (bur.kalit !== kalit) { let eng = 0; for (let az = 188; az <= 240; az += 4) { const s = joyla({ ...H, az: 0, el: 0, zum: 1 }, az).S * (1 + (az - 188) * .003); if (s > eng) { eng = s; bur = { kalit, az }; } } }
    }
    return joyla(H, bur.az);
  }
  function yur(ms = 1100): void {
    ergash = null; ga = nishon();
    if (!cur || kam.matches || ms <= 0) { cur = ga; t0 = -1; } else { dan = cur; t0 = performance.now(); muddat = ms; }
    kerak();
  }
  /** Surgich yurganda qatlamlar darhol, masshtab va burilish esa yumshoq ergashadi */
  function ergashtir(): void { if (!cur || kam.matches || t0 >= 0) return yur(0); ergash = { kam: cur.kam, S: cur.S, px: cur.px, py: cur.py }; ga = nishon(); kerak(); }
  function ergashQadam(e: NonNullable<typeof ergash>): void {
    const y = (a: number, b: number, q = .2) => a + (b - a) * ulush(q), k = { az: y(e.kam.az, ga.kam.az), el: y(e.kam.el, ga.kam.el) }, c = kadrla({ ...ga, kam: k }), q = c.S < e.S ? .45 : .2;   // kichrayish tezroq: chizma chetdan chiqmasin
    if (Math.abs(ga.kam.az - k.az) < .02 && Math.abs(ga.S / e.S - 1) < .0008 && Math.hypot(ga.px - e.px, ga.py - e.py) * ga.S < .4) { ergash = null; cur = ga; return; }
    ergash = { kam: k, S: y(e.S, c.S, q), px: y(e.px, c.px, q), py: y(e.py, c.py, q) }; cur = { ...c, S: ergash.S, px: ergash.px, py: ergash.py };
  }

  /* ---------- chizish ---------- */
  const ek = (p: P3, k = cur!, a = oqlar(k.kam)): XY => [W / 2 + (d3(p, a.r) - k.px) * k.S, HH / 2 - (d3(p, a.u) - k.py) * k.S];
  function kadr(now: number): void {
    rAF = 0; ulushK = Math.max(.2, Math.min(8, (now - oldin) / 16.7)); oldin = now;
    if (t0 >= 0 && dan) { const t = Math.max(0, Math.min(1, (now - t0) / muddat)), e = t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2, A = dan, B = ga;
      cur = t >= 1 ? ga : kadrla({ N: A.N.map((q, i) => oraJoy(q, B.N[i], e)), kam: oraKam(A.kam, B.kam, e), bog: ora(A.bog, B.bog, e), ho: A.ho.map((q, i) => ora(q, B.ho[i], e)) as Kadr['ho'], z: ora(A.z, B.z, e), sx: ora(A.sx, B.sx, e), sy: ora(A.sy, B.sy, e) }); if (t >= 1) t0 = -1; else kerak(); }
    else if (ergash) { ergashQadam(ergash); kerak(); }
    chiz(); yozuvlar(now);
  }
  function chiz(): void {
    const k = cur!, a = oqlar(k.kam); cam.left = -W / 2 / k.S; cam.right = -cam.left; cam.top = HH / 2 / k.S; cam.bottom = -cam.top; cam.updateProjectionMatrix();
    const m = [0, 1, 2].map(i => a.r[i] * k.px + a.u[i] * k.py); cam.position.set(m[0] + a.c[0] * 3000, m[1] + a.c[1] * 3000, m[2] + a.c[2] * 3000); cam.lookAt(m[0], m[1], m[2]);
    k.N.forEach((j, i) => {
      const x = qatlam[i], hd = H.fokus < 0 || H.fokus === i ? 0 : 1; x.g.visible = j.a > .004 || j.v > .004; x.g.position.set(j.dx, j.dy, j.dz);
      if (Math.abs(hd - soyalik[i]) > .004) { soyalik[i] = kam.matches ? hd : soyalik[i] + (hd - soyalik[i]) * ulush(.2); kerak(); } else soyalik[i] = hd;
      x.u.uA.value = j.a; x.u.uV.value = j.v; x.u.uD.value = soyalik[i];
    });
    yoyU.forEach((v, i) => { v.value = asl0[i] * k.bog; });
    const g = bog.geometry, S = g.getAttribute('aS'), E = g.getAttribute('aE'); bogU.uA.value = k.bog; bog.visible = n > 1 && k.bog > .01; let c = 0;
    for (let j = 0; j + 1 < n; j++) for (const p of chekka) { const q = k.N[j], w = k.N[j + 1]; S.setXYZ(c, p[0] + q.dx, p[1] + q.dy, q.dz); E.setXYZ(c, p[0] + w.dx, p[1] + w.dy, w.dz); c++; }
    S.needsUpdate = E.needsUpdate = true; C.umumiy.uQal.value = Math.max(.62, Math.min(1, .46 + k.S * .24)); ren.render(sc, cam);
  }

  /* ---------- yozuvlar ---------- */
  /** w, h — oʻlchami: [toʻliq, faqat nomi]; j — ekrandagi joyi */
  const Y = Q.map((q, i) => {
    const e = h('div', { class: 'qt-yz', 'data-t': 'yozuv' }, h('b', {}, q.nom), h('span', {}, ...q.sonlar.flatMap((s, k) => [k ? h('br') : null, s]))), p = svgEl('path', {}); yozuv.append(e); svg.append(p);
    e.addEventListener('pointerenter', () => fokus(i)); e.addEventListener('pointerleave', () => fokus(-1));
    return { e, p, w: [0, 0], h: [0, 0], x: 0, y: 0, d: [] as (string | number)[], a: 0, mayda: false };
  });
  function olcha(): void { for (const y of Y) [0, 1].forEach(k => { y.e.classList.toggle('mayda', !!k); y.w[k] = y.e.offsetWidth; y.h[k] = y.e.offsetHeight; }); for (const y of Y) y.e.classList.toggle('mayda', y.mayda); bur.kalit = ''; }
  const burchak = (k: Kadr, i: number, ong: boolean, a = oqlar(k.kam)): XY => { const j = k.N[i]; return halqa0.map(p => ek([p[0] + j.dx, p[1] + j.dy, j.dz], k, a)).reduce((b, q) => (ong ? q[0] > b[0] : q[0] < b[0]) ? q : b); };
  /** Qatlam chizmasining (varaq va binolar) ekrandagi qobigʻi */
  const soya = (k: Kadr, i: number, a = oqlar(k.kam)): XY[] => { const j = k.N[i], px = (x: number, y: number, z: number) => ek([x + j.dx, y + j.dy, z + j.dz], k, a); return qobiq([...halqa0.flatMap(p => [px(p[0], p[1], 0), px(p[0], p[1], -TH)]), ...qatlam[i].nuqta.map(p => px(p[0], p[1], p[2] * j.a))]); };
  /** Qobiqning x0…x1 oraligʻidagi eng tepa (b = −1 da eng past) nuqtasi; u yerda boʻlmasa — cheksiz */
  const tepa = (r0: XY[], x0: number, x1: number, b = 1): number => b < 0 ? -tepa(r0.map(p => [p[0], -p[1]]), x0, x1) : chet(r0, x0, x1);
  const chet = (r: XY[], x0: number, x1: number): number => { let y = Infinity; r.forEach((a, i) => { let b = r[(i + 1) % r.length]; if (a[0] > b[0]) [a, b] = [b, a]; if (b[0] < x0 || a[0] > x1) return; for (const x of [Math.max(a[0], x0), Math.min(b[0], x1)]) y = Math.min(y, b[0] - a[0] < 1e-6 ? Math.min(a[1], b[1]) : a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0])); }); return y; };
  /** Yozuvlar va chiqarma chiziqlar joyi. osti — yozuv burchakning ostida (yonma-yon burilib, varaqlar yuqoriga ketganda) */
  function yozuvJoyi(k: Kadr, shakl: Shakl, ostida?: boolean): { mayda: boolean; osti: boolean; j: { x: number; y: number; d: (string | number)[] }[] } {
    const a = oqlar(k.kam), tor = kichik(), A = Q.map((_, i) => burchak(k, i, !tor, a)), ora = (o: 0 | 1) => n > 1 ? Math.min(...A.slice(1).map((q, i) => Math.abs(q[o] - A[i][o]))) : 1e3;
    const osti = ostida ?? (shakl === 'yonma' && !tor && n > 1 && (A[1][0] - A[0][0]) * (A[1][1] - A[0][1]) < 0), mayda = tor || (shakl === 'ustma' ? ora(1) < 64 : ora(1) < 68 && ora(0) < 190), m = mayda ? 1 : 0;   // joy kam boʻlsa faqat nomi qoladi
    return { mayda, osti, j: Y.map((y, i) => {
      const [x, q] = A[i];
      if (shakl === 'ustma') { if (tor) { const o = tepa(soya(k, i, a), x, x + 10 + y.w[1], -1), t = i ? tepa(soya(k, i - 1, a), x, x + 10 + y.w[1]) : o + y.h[1] + 14; return { x: x + 6, y: (o + t - y.h[1]) / 2, d: [] }; } const X = Math.max(...A.map(p => p[0])) + 48; return { x: X, y: q - 10, d: ['M', x + 7, q, 'H', X - 10] }; }
      if (tor) return { x, y: Math.min(q, tepa(soya(k, i, a), x, x + y.w[1])) - y.h[1] - 5, d: [] };   // telefonda yozuv varaqlar orasidagi boʻshliqda
      const s = osti ? 1 : -1, c = Math.max(18, osti || i + 1 >= n ? 0 : Math.min(120, q - tepa(soya(k, i + 1, a), x + 5, x + 38 + y.w[m]) + 9));   // tirsakli chiqarma chiziq: qoʻshni varaq va binolariga tegmaydi
      return { x: x + c + 6, y: osti ? q + c + 5 : q - c - y.h[m] - 5, d: ['M', x + 5, q + 5 * s, 'L', x + c, q + c * s, 'H', x + c + 6 + y.w[m]] };
    }) };
  }
  function yozuvlar(now: number): void {
    const t = t0 < 0 ? 1 : Math.min(1, (now - t0) / muddat), koz = H.yigiq ? (t0 < 0 ? 0 : Math.max(0, 1 - t * 3)) : t0 < 0 ? 1 : Math.max(0, (t - .55) / .45), quyi = yozuvJoyi(cur!, H.shakl).osti ? 1 : 0;
    // yozuv ostidan ustiga (yoki teskari) oʻtganda eskisi soʻnadi, yangisi chiqadi
    if (t0 >= 0 || kam.matches) past0 = quyi; else if (past0 !== quyi) { past0 = quyi ? Math.min(1, past0 + .12 * ulushK) : Math.max(0, past0 - .12 * ulushK); kerak(); }
    const J = yozuvJoyi(cur!, H.shakl, past0 > .5), almash = Math.abs(past0 * 2 - 1);
    Y.forEach((y, i) => {
      if (y.mayda !== J.mayda) { y.mayda = J.mayda; y.e.classList.toggle('mayda', J.mayda); }
      Object.assign(y, J.j[i]); y.a = koz * almash * (H.fokus < 0 || H.fokus === i ? 1 : .25);
      y.e.style.transform = `translate(${y.x.toFixed(1)}px,${y.y.toFixed(1)}px)`; y.p.setAttribute('d', y.d.map(v => typeof v === 'number' ? v.toFixed(1) : v).join(' '));
      for (const [e, op] of [[y.e, y.a], [y.p, y.a * .7]] as const) { e.style.opacity = String(op); e.style.visibility = op > .01 ? '' : 'hidden'; }
    });
  }

  /* ---------- boshqaruv ---------- */
  const asl = (): void => { H.az = H.el = H.sx = H.sy = 0; H.zum = 1; };
  const fokus = (i: number): void => { if (H.yigiq || t0 >= 0) i = -1; if (i !== H.fokus) { H.fokus = i; kerak(); } };
  function panel(): void {
    for (const k of ['ustma', 'yonma'] as const) shaklB[k].setAttribute('aria-pressed', String(!H.yigiq && H.shakl === k));
    const nom = tr(H.yigiq ? 'Yoyish' : 'Yigʻish'); yigB.setAttribute('aria-label', nom); yigB.querySelector('span')!.textContent = nom; yigB.querySelector('path')!.setAttribute('d', H.yigiq ? YOY : YIG);
    sur.disabled = H.yigiq; sur.value = String((H.oraliq - ORALIQ[0]) / (ORALIQ[1] - ORALIQ[0]));
  }
  function tanla(s: Shakl, ms = 1100): void { if (s !== H.shakl || H.yigiq) asl(); H.shakl = s; H.yigiq = false; H.fokus = -1; panel(); yur(ms); if (tayyor) o.onShakl(s); }
  sur.addEventListener('input', () => { H.oraliq = ORALIQ[0] + (ORALIQ[1] - ORALIQ[0]) * +sur.value; ergashtir(); });
  const bar = new Map<number, XY>(); let siljidi = 0;
  const katta = (f: number, x: number, y: number): void => { const z = Math.max(.5, Math.min(8, H.zum * f)), q = z / H.zum; H.sx = (x - W / 2) * (1 - q) + H.sx * q; H.sy = (y - HH / 2) * (1 - q) + H.sy * q; H.zum = z; yur(0); };
  tuval.addEventListener('pointerdown', e => { tuval.setPointerCapture(e.pointerId); bar.set(e.pointerId, [e.offsetX, e.offsetY]); siljidi = 0; });
  tuval.addEventListener('pointermove', e => {
    const p = bar.get(e.pointerId), q: XY = [e.offsetX, e.offsetY]; if (!p) { if (e.pointerType === 'mouse') fokus(nazar(...q)); return; }
    siljidi += Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (bar.size === 2) { const b = [...bar].find(([i]) => i !== e.pointerId)![1], f = Math.hypot(q[0] - b[0], q[1] - b[1]) / Math.max(1, Math.hypot(p[0] - b[0], p[1] - b[1])); H.sx += (q[0] - p[0]) / 2; H.sy += (q[1] - p[1]) / 2; katta(f, (q[0] + b[0]) / 2, (q[1] + b[1]) / 2); }
    else if (e.shiftKey || e.buttons === 4 || e.buttons === 2) { H.sx += q[0] - p[0]; H.sy += q[1] - p[1]; yur(0); }
    else { H.az += (q[0] - p[0]) * .3; H.el = Math.max(-18, Math.min(46, H.el + (q[1] - p[1]) * .2)); yur(0); }
    bar.set(e.pointerId, q);
  });
  for (const t of ['pointerup', 'pointercancel'] as const) tuval.addEventListener(t, e => { bar.delete(e.pointerId); if (t === 'pointerup' && e.pointerType !== 'mouse' && siljidi < 6 && !bar.size) { const i = nazar(e.offsetX, e.offsetY); fokus(i === H.fokus ? -1 : i); } });
  tuval.addEventListener('contextmenu', e => e.preventDefault()); tuval.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') fokus(-1); });
  tuval.addEventListener('wheel', e => { e.preventDefault(); katta(Math.exp(-e.deltaY * .0012), e.offsetX, e.offsetY); }, { passive: false });
  tuval.addEventListener('dblclick', () => { asl(); yur(700); });
  /** Shu nuqtadagi qatlam: eng ustkisi; varaq tashqarisida −1 */
  function nazar(x: number, y: number): number {
    const k = cur!, a = oqlar(k.kam), p = (x - W / 2) / k.S + k.px, q = -(y - HH / 2) / k.S + k.py; let f = -1;
    k.N.forEach((j, i) => { if (j.v < .5) return; const s = (j.dz - (a.r[2] * p + a.u[2] * q)) / a.c[2], X = a.r[0] * p + a.u[0] * q + a.c[0] * s - j.dx, V = a.r[1] * p + a.u[1] * q + a.c[1] * s - j.dy; let ich = false;
      for (let b = 0, c = halqa0.length - 1; b < halqa0.length; c = b++) { const P = halqa0[b], S = halqa0[c]; if ((P[1] > V) !== (S[1] > V) && X < (S[0] - P[0]) * (V - P[1]) / (S[1] - P[1]) + P[0]) ich = !ich; } if (ich) f = i; });
    return f;
  }
  const kalit = (e: KeyboardEvent): void => { if (e.key === 'Escape' && !document.querySelector('.kd')) {   // ustidagi toʻlov oynasi avval oʻzi yopiladi
    e.preventDefault(); e.stopPropagation(); yop(); } };

  /* ---------- rasm ---------- */
  /** Ekrandagi kadr yozuvlari bilan, uzun tomoni 3840 px. Kunduzgi rasm oq fonda: slayd va varaqqa choksiz tushadi */
  async function rasm(): Promise<Blob> {
    if (t0 >= 0 || ergash) { t0 = -1; ergash = null; cur = ga; } H.fokus = -1; soyalik.fill(0);
    const K = Math.min(3840, ren.capabilities.maxTextureSize) / Math.max(W, HH), d = ren.getPixelRatio(); oqFon = true; mavzu(); olchamQoy(K); chiz();
    const c = document.createElement('canvas'), g = c.getContext('2d')!; c.width = tuval.width; c.height = tuval.height; g.drawImage(tuval, 0, 0); oqFon = false; mavzu(); olchamQoy(d); chiz(); yozuvlar(performance.now());
    g.scale(K, K); const st = getComputedStyle(el), siyoh = st.getPropertyValue('--qt-siyoh').trim(), xira = st.getPropertyValue('--qt-xira').trim(), shrift = getComputedStyle(Y[0].e).fontFamily, fon = o.tungi() ? st.getPropertyValue('--qt-qogoz').trim() : '#fff';
    const yoz = (t: string, rang: string, x: number, y: number) => { g.lineJoin = 'round'; g.lineWidth = 4; g.strokeStyle = fon; g.strokeText(t, x, y); g.fillStyle = rang; g.fillText(t, x, y); };
    for (const y of Y) {
      if (y.a < .01) continue; g.globalAlpha = .7; g.strokeStyle = siyoh; g.lineWidth = .8; g.stroke(new Path2D(y.p.getAttribute('d') ?? '')); g.globalAlpha = 1; g.textBaseline = 'alphabetic';
      const s = getComputedStyle(y.e.querySelector('b')!), bal = parseFloat(s.lineHeight), px = parseFloat(s.fontSize); g.font = `600 ${px}px ${shrift}`; yoz(y.e.querySelector('b')!.textContent ?? '', siyoh, y.x, y.y + bal / 2 + px * .35);
      if (!y.mayda) { g.font = `400 13px ${shrift}`; Q[Y.indexOf(y)].sonlar.forEach((t, i) => yoz(t, xira, y.x, y.y + bal + 18 * i + 9 + 13 * .35)); }
    }
    return new Promise((ok, yoq) => c.toBlob(b => b ? ok(b) : yoq(new Error('PNG')), 'image/png'));
  }

  /* ---------- ishga tushirish ---------- */
  const ren = new T.WebGLRenderer({ canvas: tuval, antialias: true, stencil: true, powerPreference: 'high-performance' }); ren.outputColorSpace = T.LinearSRGBColorSpace; ren.toneMapping = T.NoToneMapping;
  function olchamQoy(d: number): void { ren.setPixelRatio(d); ren.setSize(W, HH, false); C.umumiy.uDpr.value = d; C.umumiy.uRes.value.set(tuval.width, tuval.height); }
  function olcham(): void {
    const w = sahna.clientWidth, b = sahna.clientHeight; if (!w || !b) return; const birinchi = W === 1; W = w; HH = b; olchamQoy(Math.min(3, Math.max(2, devicePixelRatio || 1)));
    if (birinchi) { H.shakl = o.shakl ?? (W / HH >= 1.15 ? 'yonma' : 'ustma'); olcha(); mavzu(); panel(); shaklB[H.shakl].focus({ preventScroll: true }); }
    yur(0);
  }
  const kuzat = new ResizeObserver(olcham), oldingi = document.activeElement as HTMLElement | null, klaviatura = !!oldingi?.matches(':focus-visible');
  function yop(): void {
    if (yopildi) return; yopildi = true; cancelAnimationFrame(rAF); kuzat.disconnect(); document.removeEventListener('keydown', kalit, true); el.remove(); delete (window as unknown as { __qat?: unknown }).__qat;
    sc.traverse(x => { const m = x as T.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as T.Material).dispose(); } }); ren.dispose(); ren.forceContextLoss();
    oldingi?.focus?.({ preventScroll: true, focusVisible: klaviatura } as FocusOptions); o.onYop();   // sichqoncha bilan ochilgan boʻlsa — hoshiyasiz: aks holda Esc dan keyin tugmaning qora izohi sahna ustida ochilib qoladi
  }
  document.addEventListener('keydown', kalit, true); kuzat.observe(sahna);
  // ochilganda bir marta: yigʻilgan loyiha qatlamlarga ajraladi
  void document.fonts.ready.then(() => setTimeout(() => { if (yopildi) return; olcha(); if (H.yigiq) tanla(H.shakl, 1300); tayyor = true; panel(); }, kam.matches ? 0 : 350));
  (window as unknown as { __qat: unknown }).__qat = { holat: () => ({
    shakl: H.shakl, yoyilgan: !H.yigiq, band: !tayyor || t0 >= 0 || !!ergash || !!rAF, az: cur?.kam.az ?? 0, el: cur?.kam.el ?? 0, kattalik: H.zum,
    qatlamlar: !cur ? [] : Q.map((q, i) => {
      const r = sahna.getBoundingClientRect(), j = cur!.N[i], sahifada = ([x, y]: XY): XY => [r.left + x, r.top + y];
      return { id: q.id, nom: q.nom, sonlar: q.sonlar, varaq: halqa0.map(p => sahifada(ek([p[0] + j.dx, p[1] + j.dy, j.dz]))), chizma: soya(cur!, i).map(sahifada), koz: Math.max(j.a, j.v) };
    }),
  }) };
  return { el, mavzu, yop };
}
