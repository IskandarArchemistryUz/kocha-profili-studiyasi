/**
 * Koʻchasoz B · Aksonometriya (25.12.2026, egasi: alohida «3D» kerak emas — bitta aksonometriya). Kesim kartasining ustiga kanvas qoʻyiladi; eski SVG chizma — «Chizma» uslubi (axoCh).
 * Ortografik kamera; sudrab aylantiriladi, gʻildirak yoki tugma bilan yaqinlashtiriladi, Shift yoki oʻng tugma bilan suriladi. Sahna faqat kesim oʻzgarganda qayta quriladi.
 * gfx 0 — rangli, 1 — oq maket; q — yer osti qatlami ajratilgan. WebGL boʻlmasa, ostidagi SVG aksonometriya koʻrinib qoladi.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { buildAxo, axoLG, AXO_GAP, type AxoSection, type AxoStyle } from './axo3d';
import { konturQur, konturChiz, konturYop, type Kontur } from './uch/kontur';
import { daraxtBur } from './uch/daraxt';
import { KOZ, UZOQ, kozBosh, kozJoy, kozKadr, kozQur, type Koz, type KozSahna } from './uch/koz';
import { tr, getLang } from '../i18n';

export interface AxoInput extends AxoSection { gfx: number; q: boolean; names: string[]; onQ?: () => void; /** koʻz balandligidan koʻrinish: 3 piyoda, 4 bola, 5 velosipedchi, 6 haydovchi */ koz?: Koz; onKoz?: (k: Koz) => void }
interface Sahna { scene: THREE.Scene; target: THREE.Vector3; exp: number; LG: number; bb: THREE.Box3; muhit: boolean; kon: Kontur; uch: number; kz: KozSahna | null }

let ui: { wrap: HTMLDivElement; cv: HTMLCanvasElement; labels: HTMLDivElement; cap: HTMLDivElement; seg: HTMLDivElement; zm: HTMLDivElement; qb: HTMLButtonElement; pct: HTMLButtonElement; r: THREE.WebGLRenderer; ro: ResizeObserver } | null = null;
let last: AxoInput | null = null, key = '', sahna: Sahna | null = null, kutmoqda = 0, yiqildi = false;
const AZ0 = -30 * Math.PI / 180, EL0 = 36 * Math.PI / 180;
/** Koʻrish burchagi: az — aylanish, el — balandlik, z — yaqinlik, px/py — siljish (kadr ulushida) */
const kor = { az: AZ0, el: EL0, z: 1, px: 0, py: 0 };
/** Koʻz balandligidan: qaysi kuzatuvchi, oʻrni (x, y, z) va qarashi (yaw — yonga, pit — tepa-past) */
const kzk = { k: 0, joy: '', x: 0, y: 0, z: 0, yaw: 0, pit: 0 };
const css = `
.ks-axo3d{position:absolute;inset:0;z-index:1;border-radius:inherit;overflow:hidden;background:#f6f5f1}
.ks-axo3d canvas{position:absolute;inset:0;width:100%;height:100%;display:block;cursor:grab;touch-action:none}
.ks-axo3d canvas:active{cursor:grabbing}.ks-axo3d canvas:focus-visible{outline:2px solid #4c5bd4;outline-offset:-3px;border-radius:inherit}
.ks-axo3d .lb{position:absolute;inset:0;pointer-events:none;font-family:var(--sans,Archivo,sans-serif)}
.ks-axo3d .zl{position:absolute;transform:translate(-50%,0);display:flex;flex-direction:column;align-items:center;gap:1px;font-size:10px;line-height:1.15;color:#2f2e2b;white-space:nowrap}
.ks-axo3d .zl b{font-weight:600}.ks-axo3d .zl span{font-family:var(--mono,'IBM Plex Mono',monospace);font-size:9.5px;color:#6e6a63}
.ks-axo3d .zl i{width:1px;height:10px;background:#8f8a80;margin-bottom:2px}
.ks-axo3d .ul{position:absolute;transform:translate(-50%,-50%);font:700 8.5px var(--mono,'IBM Plex Mono',monospace);color:#fff;padding:1px 3px;border-radius:3px}
.ks-axo3d .qb{position:absolute;right:12px;bottom:56px;display:inline-flex;align-items:center;gap:8px;height:30px;padding:0 12px;border-radius:999px;border:.5px solid #d6d2ca;background:#fff;color:#2f2e2b;font:500 12px var(--sans,Archivo,sans-serif);cursor:pointer}
.ks-axo3d .qb::before{content:'';width:28px;height:16px;border-radius:999px;background:radial-gradient(circle at 8px 50%,#fff 5.5px,transparent 6px) #cfcac1;transition:background .16s}
.ks-axo3d .qb[aria-pressed=true]::before{background:radial-gradient(circle at 20px 50%,#fff 5.5px,transparent 6px) #4c5bd4}
.ks-axo3d .qb:focus-visible{outline:2px solid #4c5bd4;outline-offset:2px}
.ks-axo3d .cap{position:absolute;left:10px;bottom:10px;padding:4px 8px;border-radius:8px;background:rgba(246,245,241,.82);font-size:11px;color:#6e6a63;line-height:1.35;pointer-events:none}.ks-axo3d .cap b{display:block;font-size:13px;color:#141414}
.ks-axo3d .kz{position:absolute;left:12px;top:56px;display:flex;gap:2px;padding:3px;border-radius:10px;background:#fff;border:.5px solid #d6d2ca}.ks-axo3d .kz[hidden],.ks-axo3d .qb[hidden]{display:none}
.ks-axo3d .kz button{height:28px;padding:0 10px;border:0;border-radius:7px;background:none;color:#5d5a55;font:500 12px var(--sans,Archivo,sans-serif);cursor:pointer;white-space:nowrap}.ks-axo3d .kz button[aria-pressed=true]{background:#eceae5;color:#141414;font-weight:600}.ks-axo3d .kz button:focus-visible{outline:2px solid #4c5bd4;outline-offset:1px}
.ws-b .card:has(>.ks-axo3d)>.ks-zm{display:none}
`;
const IC = (d: string): string => `<svg class="ic sm" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"></path></svg>`;

function ensure(card: HTMLElement): NonNullable<typeof ui> {
  if (ui) { if (!card.contains(ui.wrap)) card.append(ui.wrap); return ui; }   // doska qayta chizilganda kanvas saqlanadi, joyiga qaytariladi
  dispose();
  if (!document.getElementById('ks-axo3d-css')) { const s = document.createElement('style'); s.id = 'ks-axo3d-css'; s.textContent = css; document.head.append(s); }
  const el = <K extends keyof HTMLElementTagNameMap>(t: K, c = ''): HTMLElementTagNameMap[K] => { const e = document.createElement(t); if (c) e.className = c; return e; };
  const cv = el('canvas'), r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, preserveDrawingBuffer: true });   // WebGL yoʻq boʻlsa — shu yerda xato, axoSync ushlaydi
  r.debug.checkShaderErrors = false;   // 22.11: sheyder xatolari tekshiruvi oʻchiq — har dastur uchun sinxron getProgramInfoLog kutilmaydi (birinchi kadr tezroq; chizish oʻzgarmaydi)
  sozla(r);
  const wrap = el('div', 'ks-axo3d'), labels = el('div', 'lb'), cap = el('div', 'cap'), qb = el('button', 'qb'); wrap.dataset.axo3d = '1';
  qb.type = 'button'; qb.dataset.axoq = '1'; qb.addEventListener('click', () => last?.onQ?.());
  const zm = el('div', 'ks-zm'), tg = (html: string, nom: string, id: string, f: () => void): HTMLButtonElement => { const b = el('button'); b.type = 'button'; b.innerHTML = html; b.title = nom; b.setAttribute('aria-label', nom); b.dataset.zm3 = id; b.addEventListener('click', f); zm.append(b); return b; };
  zm.setAttribute('role', 'group'); zm.setAttribute('aria-label', tr('Masshtab'));
  tg(IC('M6 12h12'), tr('Uzoqlashtirish'), 'out', () => yaqin(0.8)); const pct = tg('100%', tr('Sigʻdirish (100%)'), 'fit', () => { if (last?.koz) kzk.k = 0; else Object.assign(kor, { az: AZ0, el: EL0, z: 1, px: 0, py: 0 }); sora(); }); pct.className = 'pct num'; tg(IC('M6 12h12M12 6v12'), tr('Yaqinlashtirish'), 'in', () => yaqin(1.25));
  const seg = el('div', 'kz'); seg.setAttribute('role', 'group'); for (const k of [3, 4, 5, 6] as Koz[]) { const b = el('button'); b.type = 'button'; b.dataset.koz = String(k); b.addEventListener('click', () => last?.onKoz?.(k)); seg.append(b); }
  wrap.append(cv, labels, cap, seg, qb, zm); card.append(wrap);
  boshqaruv(wrap, cv);
  const ro = new ResizeObserver(() => sora()); ro.observe(wrap);
  ui = { wrap, cv, labels, cap, seg, zm, qb, pct, r, ro };
  return ui;
}
function sozla(r: THREE.WebGLRenderer): void { r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping; }
const chek = (v: number, a: number, b: number): number => Math.min(b, Math.max(a, v));
/** Koʻcha boʻylab yurish: d > 0 — qaragan tomonga. Koʻcha takrorlangani uchun oxiri yoʻq */
function yur(d: number): void { const L = sahna?.LG ?? 40; kzk.z = (((kzk.z + (Math.cos(kzk.yaw) >= 0 ? -d : d)) % L) + L) % L; sora(); }
function yaqin(k: number): void { if (last?.koz) { yur(Math.log(k) * 9); return; } kor.z = chek(kor.z * k, 0.6, 8); if (kor.z <= 1) kor.px = kor.py = 0; sora(); }
function boshqaruv(wrap: HTMLElement, cv: HTMLCanvasElement): void {
  const P = new Map<number, [number, number]>(); let oraliq = 0;
  // chizma ostidagi SVG ning surish va masshtab hodisalari ishlamasin
  for (const t of ['pointerdown', 'wheel', 'click', 'dblclick'] as const) wrap.addEventListener(t, e => e.stopPropagation());
  cv.tabIndex = 0; cv.setAttribute('role', 'img'); cv.addEventListener('contextmenu', e => e.preventDefault());
  cv.addEventListener('pointerdown', e => { P.set(e.pointerId, [e.clientX, e.clientY]); cv.setPointerCapture(e.pointerId); oraliq = 0; cv.focus({ preventScroll: true }); e.preventDefault(); });
  cv.addEventListener('pointermove', e => {
    const o = P.get(e.pointerId); if (!o) return; const dx = e.clientX - o[0], dy = e.clientY - o[1]; P.set(e.pointerId, [e.clientX, e.clientY]);
    if (P.size === 2) { const [a, b] = [...P.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (oraliq) yaqin(d / oraliq); oraliq = d; kor.px -= dx / 2 / cv.clientWidth; kor.py += dy / 2 / cv.clientHeight; }
    else if (last?.koz) { kzk.yaw += dx * 0.004; kzk.pit = chek(kzk.pit + dy * 0.004, -0.9, 0.9); }
    else if (e.shiftKey || e.buttons & 2) { kor.px -= dx / cv.clientWidth; kor.py += dy / cv.clientHeight; }
    else { kor.az += dx * 0.006; kor.el = chek(kor.el + dy * 0.005, 0.12, 1.5); }
    sora();
  });
  for (const t of ['pointerup', 'pointercancel'] as const) cv.addEventListener(t, e => { P.delete(e.pointerId); oraliq = 0; });
  cv.addEventListener('wheel', e => { e.preventDefault(); yaqin(Math.exp(-e.deltaY * 0.0015)); }, { passive: false });
  cv.addEventListener('keydown', e => {
    if (last?.koz) { const a = { ArrowLeft: 0.1, ArrowRight: -0.1 }[e.key], y = { ArrowUp: 1, ArrowDown: -1 }[e.key]; if (a) { kzk.yaw += a; sora(); } else if (y) yur(y); if (a || y) { e.preventDefault(); e.stopPropagation(); return; } }
    const q = { ArrowLeft: [-0.1, 0], ArrowRight: [0.1, 0], ArrowUp: [0, 0.06], ArrowDown: [0, -0.06] }[e.key]; if (q) { kor.az += q[0]; kor.el = chek(kor.el + q[1], 0.12, 1.5); sora(); } else if (e.key === '+' || e.key === '=') yaqin(1.25); else if (e.key === '-') yaqin(0.8); else return;
    e.preventDefault(); e.stopPropagation();
  });
}
/** Keyingi kadrda bir marta chizish */
function sora(): void { if (!kutmoqda) kutmoqda = requestAnimationFrame(() => { kutmoqda = 0; if (last) draw(last); }); }

export function dispose(): void {
  if (kutmoqda) { cancelAnimationFrame(kutmoqda); kutmoqda = 0; }
  if (sahna) { { konturYop(sahna.kon); disposeScene(sahna.scene); } sahna = null; } key = '';
  if (!ui) return;
  ui.ro.disconnect(); ui.r.dispose(); ui.r.forceContextLoss(); ui.wrap.remove(); ui = null;
}

const muhitlar = new WeakMap<THREE.WebGLRenderer, THREE.Texture>();
function muhit(r: THREE.WebGLRenderer): THREE.Texture { let t = muhitlar.get(r); if (!t) { const g = new THREE.PMREMGenerator(r); t = g.fromScene(new RoomEnvironment(), 0.03).texture; g.dispose(); muhitlar.set(r, t); } return t; }
function sahnaQur(inp: AxoInput): Sahna {
  const style: AxoStyle = inp.q ? 'qatlam' : inp.gfx === 1 ? 'maket' : 'rangli', { scene, target } = buildAxo(inp, style, inp.koz ? null : Math.sin(kor.az) > 0);
  scene.background = new THREE.Color(style === 'maket' ? '#eceae5' : '#f6f5f1');
  const bb = new THREE.Box3().setFromObject(scene.children[0]);
  const kz = inp.koz ? kozQur(scene, inp, scene.background) : null;
  scene.add(new THREE.HemisphereLight('#ffffff', '#c9c2b4', style === 'maket' ? 1.5 : 1.3));
  const sun = new THREE.DirectionalLight('#fff7ea', style === 'maket' ? 2.8 : 2.0); sun.position.set(target.x - 30, 45, target.z - 25); sun.target.position.copy(target); scene.add(sun, sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); Object.assign(sun.shadow.camera, { left: -60, right: 60, top: 60, bottom: -60, near: 1, far: 200 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
  return { scene, target, exp: style === 'maket' ? 1.15 : 1.05, LG: axoLG(inp.els), bb, muhit: style !== 'maket', kon: konturQur(scene), uch: 0, kz };
}
/** Kamera koʻcha ichida, koʻz balandligida; kuzatuvchi yoki kesim almashsa — boshlangʻich joyga qaytadi */
function kozKamera(S: Sahna, inp: AxoInput, W: number, H: number): THREE.PerspectiveCamera {
  const k = inp.koz!, j = kozJoy(inp, k), joy = JSON.stringify([j, S.LG]);
  if (kzk.k !== k || kzk.joy !== joy) Object.assign(kzk, { k, joy, x: j.x, y: j.y, z: kozBosh(S.kz!, j.x), yaw: 0, pit: k === 4 ? 0.06 : 0 });
  const a = W / H, cam = new THREE.PerspectiveCamera(Math.min(68, 2 * Math.atan(Math.tan(39 * Math.PI / 180) / a) * 180 / Math.PI), a, 0.15, UZOQ + 25);
  cam.position.set(kzk.x, kzk.y + KOZ[k].m, kzk.z); cam.rotation.set(kzk.pit, kzk.yaw, 0, 'YXZ'); cam.updateMatrixWorld(); return cam;
}
/** Kamera: masshtab boshlangʻich burchakda kadrga sigʻdirilib olinadi — aylantirganda sahna kattalashib-kichraymaydi */
function kamera(S: Sahna, W: number, H: number): THREE.OrthographicCamera {
  const D = 160, qoy = (az: number, el: number): { cam: THREE.OrthographicCamera; q: [number, number, number, number] } => {
    const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 600), t = S.target, inv = cam.matrixWorldInverse, v = new THREE.Vector3(), q: [number, number, number, number] = [1e9, -1e9, 1e9, -1e9];
    cam.position.set(t.x + Math.sin(az) * Math.cos(el) * D, t.y + Math.sin(el) * D, t.z - Math.cos(az) * Math.cos(el) * D); cam.lookAt(t); cam.updateMatrixWorld();
    for (const x of [S.bb.min.x, S.bb.max.x]) for (const y of [S.bb.min.y, S.bb.max.y]) for (const z of [S.bb.min.z, S.bb.max.z]) { v.set(x, y, z).applyMatrix4(inv); q[0] = Math.min(q[0], v.x); q[1] = Math.max(q[1], v.x); q[2] = Math.min(q[2], v.y); q[3] = Math.max(q[3], v.y); }
    return { cam, q };
  };
  const b = qoy(AZ0, EL0).q, padT = 56 / H, padB = 96 / H, padX = 24 / W, a = W / H; let hw = (b[1] - b[0]) / 2 / (1 - 2 * padX), hh = (b[3] - b[2]) / 2 / (1 - padT - padB); if (hw / hh > a) hh = hw / a; else hw = hh * a;
  const { cam, q } = qoy(kor.az, kor.el), cx = (q[0] + q[1]) / 2 + kor.px * 2 * hw / kor.z, cy = (q[2] + q[3]) / 2 + (padB - padT) * hh / kor.z + kor.py * 2 * hh / kor.z;
  hw /= kor.z; hh /= kor.z; Object.assign(cam, { left: cx - hw, right: cx + hw, top: cy + hh, bottom: cy - hh }); cam.updateProjectionMatrix(); return cam;
}
function render(r: THREE.WebGLRenderer, S: Sahna, W: number, H: number, pr: number): THREE.Camera {
  const kc = S.kz && last?.koz ? kozKamera(S, last, W, H) : null, cam = kc ?? kamera(S, W, H); S.scene.environment = S.muhit ? muhit(r) : null; S.scene.environmentIntensity = 0.35;   // oyna va boʻyoqda aks
  r.toneMappingExposure = S.exp; if (r.getPixelRatio() !== pr) r.setPixelRatio(pr); const o = r.getSize(new THREE.Vector2()); if (o.x !== W || o.y !== H) r.setSize(W, H, false);
  if (kc) kozKadr(S.kz!, kc); else daraxtBur(S.scene, kor.az, kor.el); r.render(S.scene, cam); S.uch = r.info.render.triangles; konturChiz(r, S.kon, cam, S.muhit ? '#2f3943' : '#6f6b64', kc ? 1.3 : chek(H / ((cam as THREE.OrthographicCamera).top - (cam as THREE.OrthographicCamera).bottom) * 0.07, 0.9, 1.6), kc ? 40 : 0); return cam;   // uzoqda ingichka, yaqinda yoʻgʻonroq
}

function draw(inp: AxoInput): void {
  if (!ui) return;
  const rc = ui.wrap.getBoundingClientRect(); if (rc.width < 50 || rc.height < 50) return;
  const k = JSON.stringify([{ ...inp, koz: !!inp.koz }, getLang(), !inp.koz && Math.sin(kor.az) > 0])   /* kuzatuvchi tomondagi bino har doim pastda kesilgan */;
  if (k !== key || !sahna) { if (sahna) { konturYop(sahna.kon); disposeScene(sahna.scene); } sahna = sahnaQur(inp); key = k; ui.r.shadowMap.autoUpdate = false; ui.r.shadowMap.needsUpdate = true; }
  const S = sahna, cam = render(ui.r, S, Math.round(rc.width), Math.round(rc.height), Math.min(2, devicePixelRatio));
  // yorliqlar: zona nomi va eni — kuzatuvchiga yaqin qirrada; tarmoqlar — kesim yuzida (faqat old tomondan)
  const P = (x: number, y: number, z: number) => { const p = new THREE.Vector3(x, y, z).project(cam); return [(p.x + 1) / 2 * rc.width, (1 - p.y) / 2 * rc.height]; };
  const fm = (n: number) => { const t = String(Math.round(n * 100) / 100); return getLang() === 'en' ? t : t.replace('.', ','); };
  const L: string[] = [], old = Math.cos(kor.az) >= 0, yon = Math.abs(Math.cos(kor.az)) < 0.35 || kor.el > 1.25; let acc = 0, prevX = -1e9, nL = 0;
  if (!yon && !inp.koz) inp.els.forEach((e, i) => {
    const xm = acc + e[1] / 2; acc += e[1];
    const [sx, sy] = P(xm, inp.q ? -AXO_GAP - 4.2 : -4.2, old ? 0 : S.LG);
    if (Math.abs(sx - prevX) < 20) return; prevX = sx; const st = (nL++ % 3) * 30;
    L.push(`<div class="zl" style="left:${sx.toFixed(1)}px;top:${(sy + 4).toFixed(1)}px"><i style="height:${10 + st}px"></i><b>${esc(inp.names[i] ?? '')}</b><span>${fm(e[1])}</span></div>`);
  });
  if (!yon && old && !inp.koz) (inp.U ?? []).forEach(u => { const [sx, sy] = P(u.x, (inp.q ? -AXO_GAP : 0) - u.d, -0.05); L.push(`<div class="ul" style="left:${sx.toFixed(1)}px;top:${(sy - 12).toFixed(1)}px;background:${u.c ?? '#555'}">${esc(u.lbl ?? u.k)}</div>`); });
  ui.labels.innerHTML = L.join('');
  ui.cap.innerHTML = `<b>${esc(tr('Aksonometriya'))} · ${fm(S.LG)} ${esc(tr('m uchastka'))}</b>${esc(tr('Sudrab aylantiring, gʻildirak bilan yaqinlashtiring'))}`;
  ui.cv.setAttribute('aria-label', tr('Aksonometriya')); ui.pct.textContent = `${Math.round(kor.z * 100)}%`;
  ui.qb.textContent = tr('Yer osti qatlamini ajratish'); ui.qb.setAttribute('aria-pressed', String(inp.q));
  ui.qb.hidden = !!inp.koz; ui.seg.hidden = !inp.koz; const [zo, , zi] = [...ui.zm.children] as HTMLButtonElement[], nom = (b: HTMLButtonElement, t: string): void => { b.title = t; b.setAttribute('aria-label', t); };
  nom(zo, tr(inp.koz ? 'Orqaga' : 'Uzoqlashtirish')); nom(zi, tr(inp.koz ? 'Oldinga' : 'Yaqinlashtirish')); nom(ui.pct, tr(inp.koz ? 'Boshlangʻich joyga' : 'Sigʻdirish (100%)'));
  if (inp.koz) {
    const K = KOZ[inp.koz], m = `${fm(K.m)} m`; ui.pct.textContent = m; ui.cv.setAttribute('aria-label', `${tr(K.nom)}, ${m}`); ui.wrap.dataset.kozz = kzk.z.toFixed(1);
    ui.cap.innerHTML = `<b>${esc(tr(K.nom))} · ${m}</b>${esc(tr('Sudrab atrofga qarang, gʻildirak bilan koʻcha boʻylab yuring'))}`; ui.seg.setAttribute('aria-label', tr('Koʻz balandligi'));
    ui.seg.querySelectorAll<HTMLButtonElement>('[data-koz]').forEach(b => { const k = Number(b.dataset.koz) as Koz; b.textContent = tr(KOZ[k].qisqa); b.setAttribute('aria-pressed', String(k === inp.koz)); });
  }
  ui.wrap.dataset.tayyor = '1'; ui.wrap.dataset.uchburchak = String(S.uch);
}
function disposeScene(s: THREE.Scene): void { s.traverse(o => { const m = o as THREE.Mesh; if (m.geometry) m.geometry.dispose(); }); }
function esc(s: string): string { return s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!)); }

/** B doskasi chaqiradi: aksonometriyada kartaga oʻrnatib chizadi, boshqa koʻrinishda (null) olib tashlaydi */
export function axoSync(inp: AxoInput | null): void {
  last = inp;
  const card = document.querySelector<HTMLElement>('.ws-b main > .card');
  if (!inp || !card || yiqildi) { dispose(); return; }
  try { ensure(card); draw(inp); } catch (e) { yiqildi = true; dispose(); console.warn('3D:', e); }   // WebGL yoʻq — ostidagi SVG aksonometriya qoladi
}

/** Eksport: joriy aksonometriyani belgilangan oʻlchamda PNG (dataURL) — yorliqlar bilan */
export async function axoPng(scale = 2): Promise<{ url: string; w: number; h: number } | null> {
  if (!ui || !last || !sahna) return null;
  const rc = ui.wrap.getBoundingClientRect(), W = Math.round(rc.width), H = Math.round(rc.height);
  const off = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); off.debug.checkShaderErrors = false; sozla(off);
  render(off, sahna, W, H, scale);
  const c = document.createElement('canvas'); c.width = W * scale; c.height = H * scale;
  const g = c.getContext('2d')!; g.drawImage(off.domElement, 0, 0);
  off.dispose(); off.forceContextLoss();
  // HTML yorliqlarni kanvasga chizish
  g.scale(scale, scale); g.textAlign = 'center';
  ui.labels.querySelectorAll<HTMLElement>('.zl').forEach(el => { const x = parseFloat(el.style.left), y = parseFloat(el.style.top); const lh = parseFloat(el.querySelector('i')!.style.height) || 10; g.fillStyle = '#8f8a80'; g.fillRect(x - 0.5, y, 1, lh); g.fillStyle = '#2f2e2b'; g.font = '600 10px Archivo, sans-serif'; g.fillText(el.querySelector('b')!.textContent ?? '', x, y + lh + 12); g.fillStyle = '#6e6a63'; g.font = '9.5px "IBM Plex Mono", monospace'; g.fillText(el.querySelector('span')!.textContent ?? '', x, y + lh + 23); });
  ui.labels.querySelectorAll<HTMLElement>('.ul').forEach(el => { const x = parseFloat(el.style.left), y = parseFloat(el.style.top), t = el.textContent ?? ''; g.font = '700 8.5px "IBM Plex Mono", monospace'; const w = g.measureText(t).width + 6; g.fillStyle = el.style.background; g.fillRect(x - w / 2, y - 6.5, w, 13); g.fillStyle = '#fff'; g.fillText(t, x, y + 3); });
  g.textAlign = 'left'; const cb = ui.cap.querySelector('b')?.textContent ?? '', cs = ui.cap.childNodes[1]?.textContent ?? '';
  g.fillStyle = '#141414'; g.font = '700 13px Archivo, sans-serif'; g.fillText(cb, 16, H - 28); g.fillStyle = '#6e6a63'; g.font = '11px Archivo, sans-serif'; g.fillText(cs, 16, H - 13);
  return { url: c.toDataURL('image/png'), w: W * scale, h: H * scale };
}
