/**
 * 16.12 prototip (egasi: «hovli landshaftini detalli jihozlar bilan chiroyli koʻrsatish, 3D da ham; keyin renderga tashlash»;
 * 2-tur: «faqat tanlangan blok; binolar oq, ochroq va sal shaffof — asosiy urgʻu hovlida; albomdagi kabi oq, toza ranglar;
 * Bogʻshunos varianti ham 3D da; daraxtlar yildan yilga; yoʻlak soyasi mezoni»):
 * Master reja kvartali 3D koʻrinishi — kvartal ichidagi seksiyalar (qavat chiziqlari bilan, yarim shaffof), hovli landshafti
 * (qoplama, maysa, yoʻlaklar, yongʻin yoʻlagi, maydonchalar va ularning jihozlari — core/playkit, sport maydonlari, daraxtlar)
 * yoki Bogʻshunos varianti (yoʻllar, zonalar, jihozlar, yangi ekish). Faqat koʻrinish: geometriya hisobdan, bu yerda oʻzgartirilmaydi.
 * Uslub: illyustratsiya — yengil andoza modellar, soyalar quyosh holatidan (21-iyun, 15:00), protsedura daraxt/shamol yoʻq (ogʻirlashtiradi).
 * 3-tur (egasi, 16.12 11:07): atrofdagi yer koʻrsatilmaydi — faqat blok va unga ulangan yoʻlning qisqa kesimi; qolgani boʻm-boʻsh fon:
 * tungi rejimda toʻq, kunduzgida yorugʻ (ui/theme ga ergashadi).
 * 4-tur (egasi, 16.12 12:58: «hovlini, landshaftini koʻrsatish imkoniyatlarini oshir»): oy slayderi (gullash, kuz rangi, qish — assort.PHEN),
 * quyosh soati (soyalar harakati; tun — osmon xira, chiroqlar yonadi), oʻtloq/gulzor tarkiblari zichlik bilan (tarkib.ts — egasi yuborgan
 * videodagi «Compositions» kabi), aylanma koʻrish. Render tavsifi (hint) fasl va soatni ham aytadi.
 */
import * as THREE from 'three';
import { SafeOrbitControls as OrbitControls } from '../scene/orbit';
import { isDark, onTheme } from '../ui/theme';
import type { MrCtx } from './frommr';
import { frame, type XY } from '../core/geo';
import { sunAt, SUN_YOZ, pathShade, samplePoly, sampleLine, type Sun } from './soya';
import { PHEN } from './assort';
import { MIX_OF, mixById, mixLook } from './tarkib';
import { ZONE_EN } from './catalog';

type LL = [number, number];
type Feat = { properties: Record<string, unknown>; geometry: { type: string; coordinates: unknown } };
type FC = { features: Feat[] };
/** Bogʻshunos varianti (xarita GeoJSON lari, LngLat): yoʻllar, zonalar, jihozlar, yangi ekish, mavjud daraxtlar; ranglar — xaritadagi kabi */
export interface VarIn { name: string; paths: FC; prog: FC; pave?: FC; furn: FC; plant?: FC; exist?: FC; pcol: Record<string, string>; tcol: Record<string, string> }
export interface Mr3dFacts { shade: number; trees: number; years: number; month: number; hour: number; /** quyosh ufqdan baland (kun) */ day: boolean; /** shu oyda gullab turgan daraxt turlari */ bloom: string[]; /** tarkib tuplari soni */ clumps: number; /** tungi chiroqlar soni */ lamps: number }
export interface Mr3dOpts { variant?: VarIn; years?: number; /** oy 1..12 (sukut — iyun) */ month?: number; /** quyosh vaqti 5..22 (sukut — 15) */ hour?: number; /** tarkib id (boʻsh — zona turi boʻyicha) */ mix?: string; onFacts?: (f: Mr3dFacts) => void }

/** jihoz ranglari va balandligi (m) — playkit KitCol boʻyicha (andoza, meʼyor emas) */
const KIT: Record<string, { c: number; h: number }> = {
  qum: { c: 0xefe0b4, h: 0.06 }, jihoz: { c: 0xe2763c, h: 1.4 }, yogoch: { c: 0xb07e52, h: 0.45 }, oq: { c: 0xffffff, h: 0.12 },
  chiziq: { c: 0xffffff, h: 0.05 }, gul: { c: 0xe79ab9, h: 0.3 }, ekin: { c: 0x8ab467, h: 0.25 },
};
const PLAY: Record<string, number> = { bolalar: 0xf7c48c, kattalar: 0xe9dcc2, sport: 0xe3845a, xojalik: 0xd9d4ca, tajriba: 0xc6df9a };
const SPORT: Record<string, number> = { futbol: 0x7fb866, minifutbol: 0x7fb866, stadion: 0x7fb866, tennis: 0x5a97c6, basket: 0xe3845a, voley: 0xe8ad6c, workout: 0xa3a3a3, basseyn: 0x86c6e0, yopiq: 0xd9d4ca, yolka: 0xe3845a };
const hex = (s: string | undefined, d: number) => s && /^#[0-9a-f]{6}$/i.test(s) ? parseInt(s.slice(1), 16) : d;
/** daraxt oʻsishi: ekilgan yili toj 25 %, 20 yilda toʻliq (andoza — OpenLandscape3D «yillar boʻyicha oʻsish» gʻoyasi) */
export const grow = (years: number) => Math.min(1, 0.25 + 0.75 * Math.max(0, years) / 20);

export interface Mr3d { el: HTMLElement; view(k: 'umumiy' | 'ichki' | 'tepa' | 'qiya'): void; setYears(y: number): void; setMonth(m: number): void; setHour(h: number): void; setMix(id: string): void; rotate(on: boolean): void; png(maxSide?: number): Promise<{ url: string; w: number; h: number }>; hint: string; facts: Mr3dFacts; dispose(): void }

export function mr3d(ctx: MrCtx, host: HTMLElement, opt: Mr3dOpts = {}): Mr3d {
  const c = ctx.blockRing.reduce((a, p) => [a[0] + p[0] / ctx.blockRing.length, a[1] + p[1] / ctx.blockRing.length], [0, 0]) as LL;
  const F = frame(c), L = (p: LL): XY => F.toLocal(p) as XY;
  const W = host.clientWidth || 1200, H = host.clientHeight || 800;
  const ren = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  ren.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); ren.setSize(W, H); ren.shadowMap.enabled = true; ren.shadowMap.type = THREE.PCFShadowMap;
  ren.outputColorSpace = THREE.SRGBColorSpace; ren.toneMapping = THREE.NoToneMapping;
  // fon: boʻm-boʻsh — kunduzgi rejimda yorugʻ, tungida toʻq (3-tur); blok rangi oʻzgarmaydi (oq albom)
  const BG = { day: 0xf2f1ed, night: 0x171a1e }, bgCol = () => isDark() ? BG.night : BG.day;
  const scene = new THREE.Scene(); scene.background = new THREE.Color(bgCol()); scene.fog = new THREE.Fog(bgCol(), 380, 900);
  const cam = new THREE.PerspectiveCamera(35, W / H, 1, 3000);
  // xy (sharq, shimol) → three (x, -z), y — tepaga
  const V3 = (p: XY, y = 0) => new THREE.Vector3(p[0], y, -p[1]);
  const mat = (col: number, o: Partial<THREE.MeshStandardMaterialParameters> = {}) => new THREE.MeshStandardMaterial({ color: col, roughness: 0.95, metalness: 0, ...o });
  const shapeOf = (rings: XY[][]): THREE.Shape => {
    const s = new THREE.Shape(rings[0].map(p => new THREE.Vector2(p[0], p[1])));
    for (const hole of rings.slice(1)) s.holes.push(new THREE.Path(hole.map(p => new THREE.Vector2(p[0], p[1]))));
    return s;
  };
  /** tekis yoki qalinlikli poligon (XY tekislikda chiziladi, keyin yotqiziladi) */
  const slab = (rings: XY[][], y: number, h: number, m: THREE.Material, shadow = true, parent: THREE.Object3D = scene): THREE.Mesh | null => {
    if (!rings[0] || rings[0].length < 3) return null;
    const g = h > 0.001 ? new THREE.ExtrudeGeometry(shapeOf(rings), { depth: h, bevelEnabled: false }) : new THREE.ShapeGeometry(shapeOf(rings));
    g.rotateX(-Math.PI / 2); g.translate(0, y, 0);
    const me = new THREE.Mesh(g, m); me.receiveShadow = true; me.castShadow = shadow && h > 0.2; parent.add(me); return me;
  };
  const line = (pts: XY[], y: number, col: number, w = 0.12, parent: THREE.Object3D = scene) => {
    const m = mat(col);
    for (let i = 0; i + 1 < pts.length; i++) {
      const a = pts[i], b = pts[i + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]); if (len < 0.05) continue;
      const g = new THREE.BoxGeometry(len, 0.03, w); const me = new THREE.Mesh(g, m);
      me.position.copy(V3([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], y)); me.rotation.y = Math.atan2(b[1] - a[1], b[0] - a[0]); me.receiveShadow = true; parent.add(me);
      if (w > 0.5 && i + 2 < pts.length) { const j = new THREE.Mesh(new THREE.CylinderGeometry(w / 2, w / 2, 0.03, 12), m); j.position.copy(V3(b, y)); j.receiveShadow = true; parent.add(j); }
    }
  };
  const Lr = (r: LL[]) => r.map(L), Lm = (m: LL[][][]) => m.map(pg => pg.map(Lr));
  const ringsOf = (f: Feat): XY[][] => f.geometry.type === 'Polygon' ? (f.geometry.coordinates as LL[][]).map(r => Lr(r.slice(0, -1))) : [];
  const lineOf = (f: Feat): XY[] => f.geometry.type === 'LineString' ? Lr(f.geometry.coordinates as LL[]) : [];
  const ptOf = (f: Feat): XY => L(f.geometry.coordinates as LL);

  /* ---- jihozlar (playkit tekis belgilaridan 3D andoza: minora-tepalik, argʻimchoq, karusel, skameyka, pergola, stol, gulzor, pushta) ---- */
  const M = { post: mat(0x4a5663, { roughness: 0.5, metalness: 0.3 }), plat: mat(0xe3b24c), roofA: mat(0xe0604a), roofB: mat(0x4a9ad0), slide: mat(0xf5c03a, { roughness: 0.4 }),
    wood: mat(0xb07e52), woodD: mat(0x8a5f3f), seat: mat(0x3a3a3a), sand: mat(0xefe0b4), bed: mat(0x7fa35a), soil: mat(0x7a5f4a), net: new THREE.LineBasicMaterial({ color: 0x3a4651 }) };
  const box = (cx: number, cy: number, y: number, w: number, d: number, h: number, ang: number, m: THREE.Material) => {
    const me = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); me.position.copy(V3([cx, cy], y + h / 2)); me.rotation.y = ang; me.castShadow = true; me.receiveShadow = true; scene.add(me); return me; };
  const cyl = (cx: number, cy: number, y: number, r: number, h: number, m: THREE.Material, n = 10) => { const me = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, n), m); me.position.copy(V3([cx, cy], y + h / 2)); me.castShadow = true; scene.add(me); return me; };
  /** toʻrtburchak: markaz, uzun tomon yoʻnalishi, oʻlchamlar */
  const obb = (r: XY[]) => { const c0 = r.reduce((t, p) => [t[0] + p[0] / r.length, t[1] + p[1] / r.length], [0, 0]) as XY;
    let best = { len: 0, ang: 0 }; for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length], len = Math.hypot(b[0] - a[0], b[1] - a[1]); if (len > best.len) best = { len, ang: Math.atan2(b[1] - a[1], b[0] - a[0]) }; }
    const ux = Math.cos(best.ang), uy = Math.sin(best.ang); let w = 0, d = 0; for (const p of r) { w = Math.max(w, Math.abs((p[0] - c0[0]) * ux + (p[1] - c0[1]) * uy)); d = Math.max(d, Math.abs(-(p[0] - c0[0]) * uy + (p[1] - c0[1]) * ux)); }
    return { c: c0, ang: best.ang, w: 2 * w, d: 2 * d, ux, uy }; };
  const isCirc = (r: XY[]) => r.length >= 12;
  const at = (o: ReturnType<typeof obb>, u: number, v: number): XY => [o.c[0] + o.ux * u - o.uy * v, o.c[1] + o.uy * u + o.ux * v];
  let tw = 0;
  const EL = { tower: 0, swing: 0, carousel: 0, sand: 0, bench: 0, pergola: 0, table: 0, flower: 0, beds: 0 };
  const bench = (o: ReturnType<typeof obb>, y: number) => {
    EL.bench++;
    box(o.c[0], o.c[1], y + 0.42, o.w, 0.45, 0.06, o.ang, M.wood);
    const bk = at(o, 0, -0.2); box(bk[0], bk[1], y + 0.55, o.w, 0.05, 0.4, o.ang, M.wood);
    for (const s of [-1, 1]) { const q = at(o, s * (o.w / 2 - 0.15), 0); box(q[0], q[1], y, 0.06, 0.45, 0.42, o.ang, M.seat); }
  };
  const tower = (o: ReturnType<typeof obb>, y: number) => {
    EL.tower++;
    const hw = Math.min(o.w, 3.2) / 2, hd = Math.min(o.d, 2.4) / 2, roofM = (tw++ % 2) ? M.roofB : M.roofA;
    for (const [u, v] of [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]]) { const q = at(o, u - o.w / 4 + hw, v); cyl(q[0], q[1], y, 0.06, 2.7, M.post, 8); }
    const pc = at(o, -o.w / 4 + hw, 0); box(pc[0], pc[1], y + 1.2, hw * 2, hd * 2, 0.1, o.ang, M.plat);
    const rf = new THREE.Mesh(new THREE.ConeGeometry(Math.hypot(hw, hd) * 1.05, 1.1, 4), roofM); rf.position.copy(V3(pc, y + 2.7 + 0.55)); rf.rotation.y = o.ang + Math.PI / 4; rf.castShadow = true; scene.add(rf);
    const sl = at(o, -o.w / 4 + hw * 2 + 1.3, 0); const sm = box(sl[0], sl[1], y + 0.35, 2.8, 0.6, 0.06, o.ang, M.slide); sm.rotateOnAxis(new THREE.Vector3(0, 0, 1), -0.42);
    const nt = at(o, -o.w / 4 - 0.4, 0); for (let k = 0; k < 4; k++) box(nt[0], nt[1], y + 0.3 * k, 0.08, hd * 1.6, 0.04, o.ang, M.post);
  };
  const furnish = (k: { c: string; f?: XY[]; l?: XY[] }, y: number, all: { c: string; f?: XY[]; l?: XY[] }[]) => {
    const s = KIT[k.c] ?? KIT.oq;
    if (k.f && k.f.length > 2) {
      const o = obb(k.f), A = o.w * o.d;
      if (k.c === 'jihoz') {
        if (isCirc(k.f)) { EL.carousel++; cyl(o.c[0], o.c[1], y, o.w / 2, 0.25, M.roofB, 24); cyl(o.c[0], o.c[1], y, 0.07, 1.2, M.post); for (let i = 0; i < 4; i++) { const t = i * Math.PI / 2, q: XY = [o.c[0] + Math.cos(t) * o.w * 0.3, o.c[1] + Math.sin(t) * o.w * 0.3]; cyl(q[0], q[1], y + 0.25, 0.04, 0.7, M.roofA, 6); } }
        else if (A >= 4) tower(o, y);
        else if (o.d < 0.4 && o.w > 1.2) { for (const sg of [-1, 1]) { const q = at(o, sg * o.w / 2, 0); cyl(q[0], q[1], y, 0.05, 1.6, M.post, 8); } box(o.c[0], o.c[1], y + 1.5, o.w, 0.08, 0.08, o.ang, M.post); }
        else { cyl(o.c[0], o.c[1], y, 0.06, 2.4, M.post, 8); }   // argʻimchoq ustuni (toʻsin — chiziq)
      } else if (k.c === 'yogoch') {
        if (isCirc(k.f)) { EL.table++; cyl(o.c[0], o.c[1], y + 0.72, o.w / 2, 0.05, M.wood, 16); cyl(o.c[0], o.c[1], y, 0.06, 0.72, M.woodD); for (let i = 0; i < 4; i++) { const t = i * Math.PI / 2 + 0.4, q: XY = [o.c[0] + Math.cos(t) * (o.w / 2 + 0.45), o.c[1] + Math.sin(t) * (o.w / 2 + 0.45)]; cyl(q[0], q[1], y, 0.18, 0.45, M.woodD, 10); } }
        else bench(o, y);
      } else if (k.c === 'gul') {
        EL.flower++; slab([k.f], y, 0.3, M.soil);   // gullar — tarkibdan (buildMix, «gulzor»)
      } else if (k.c === 'ekin') { EL.beds++; slab([k.f], y, 0.35, M.woodD); slab([k.f], y + 0.35, 0.02, M.bed); }
      else if (k.c === 'qum') { EL.sand++; slab([k.f], y, 0.08, M.sand); }
      else slab([k.f], y, s.h, mat(s.c));
    }
    if (k.l && k.l.length > 1) {
      const L0 = k.l, len = L0.reduce((t, p, i) => i ? t + Math.hypot(p[0] - L0[i - 1][0], p[1] - L0[i - 1][1]) : 0, 0);
      const swing = k.c === 'chiziq' && L0.length === 2 && len > 3 && len < 4 && all.some(q => q.c === 'jihoz' && q.f && q.f.length === 4 && obb(q.f).w < 0.7 && Math.hypot(obb(q.f).c[0] - L0[0][0], obb(q.f).c[1] - L0[0][1]) < 3);
      if (swing) {   // argʻimchoq: toʻsin 2,4 m va ikki oʻrindiq
        EL.swing++;
        const a = L0[0], b = L0[1], o = { c: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] as XY, ang: Math.atan2(b[1] - a[1], b[0] - a[0]) };
        for (const e of [a, b]) cyl(e[0], e[1], y, 0.06, 2.4, M.post, 8);
        box(o.c[0], o.c[1], y + 2.35, len, 0.1, 0.1, o.ang, M.post);
        for (const t of [0.3, 0.7]) { const q: XY = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; box(q[0], q[1], y + 0.45, 0.45, 0.2, 0.05, o.ang, M.roofA);
          const g = new THREE.BufferGeometry().setFromPoints([V3(q, y + 0.5), V3(q, y + 2.35)]); scene.add(new THREE.Line(g, M.net)); }
      } else if (k.c === 'yogoch') {   // pergola: burchak ustunlari va tepa toʻsinlar (2,6 m); qum chetini — past bordyur
        const closed = L0.length > 4 && Math.hypot(L0[0][0] - L0[L0.length - 1][0], L0[0][1] - L0[L0.length - 1][1]) < 0.01;
        if (closed && L0.length > 12) { for (let i = 0; i + 1 < L0.length; i++) { const a = L0[i], b = L0[i + 1]; box((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, y, Math.hypot(b[0] - a[0], b[1] - a[1]) + 0.05, 0.12, 0.25, Math.atan2(b[1] - a[1], b[0] - a[0]), M.wood); } }
        else if (closed) { EL.pergola++; for (const p of L0.slice(0, -1)) cyl(p[0], p[1], y, 0.08, 2.6, M.woodD, 8); for (let i = 0; i + 1 < L0.length; i++) { const a = L0[i], b = L0[i + 1]; box((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, y + 2.5, Math.hypot(b[0] - a[0], b[1] - a[1]), 0.12, 0.18, Math.atan2(b[1] - a[1], b[0] - a[0]), M.woodD); } }
        else { const a = L0[0], b = L0[L0.length - 1]; box((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, y + 2.62, Math.hypot(b[0] - a[0], b[1] - a[1]), 0.06, 0.1, Math.atan2(b[1] - a[1], b[0] - a[0]), M.wood); }
      } else line(L0, y + 0.01, s.c, k.c === 'chiziq' || k.c === 'oq' ? 0.08 : 0.14);
    }
  };
  // yer: faqat hovli uchastkasi (ctx.blockRing — frommr.courtyard, koʻcha tomondagi chetlarsiz; bordyur 15 sm) va chegara chizigʻi; atrof yer yoʻq (3-tur) — faqat kirishlarga ulangan yoʻlning qisqa kesimi
  const br = Lr(ctx.blockRing), xs = br.map(p => p[0]), ys = br.map(p => p[1]);
  const R = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) / 2 + 90;
  // butun blok yeri (egasi 12:30: «koʻcha bilan bino orasidagi va binolar tagidagi qora joylarni yopaylik») — oq, bordyur 15 sm; hovli chegarasi chizigʻi
  const bo = ctx.blockOuter?.length ? Lr(ctx.blockOuter) : br;
  // koʻcha atrofi yeri (egasi 12:59: blok cheti bilan koʻcha orasida ochiq joy qolmasin) — blokdan 45 m, koʻchalar bilan bir chegarada
  for (const pg of Lm(ctx.ground ?? [])) slab(pg, -0.05, 0.02, mat(0xf0eee8), false);
  slab([bo], 0, 0.15, mat(0xfbfaf7));
  const edgeM = new THREE.LineBasicMaterial({ color: 0xc9c4ba });
  scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([...bo, bo[0]].map(p => V3(p, 0.16))), edgeM));
  scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([...br, br[0]].map(p => V3(p, 0.16))), edgeM));
  // blokka tutash koʻchalar (egasi 12:21: «plot atrofidagi koʻchani ham qoʻshaylik»): profil qismlari — qatnov past, trotuar/yashil 15 sm koʻtarilgan
  const STC: Record<string, [number, number]> = { qatnov: [0xcfccc6, 0], parkovka: [0xd9d6d0, 0], avtobus: [0xd6c6c2, 0], tramvay: [0xd0cbc0, 0], velo: [0xe4cdbd, 0], trotuar: [0xeae6dd, 0.15], yashil: [0xaedb8e, 0.15], ajratuvchi: [0xbfd9a8, 0.15] };
  const stMats = new Map<string, THREE.MeshStandardMaterial>();
  for (const sp of ctx.streets ?? []) {
    const [col, hh] = STC[sp.k] ?? [0xd6d3cd, 0];
    const m = stMats.get(sp.k) ?? mat(col, { roughness: 1 }); stMats.set(sp.k, m);
    for (const pg of Lm(sp.mp)) slab(pg, -0.02, hh + 0.02, m, false);
  }
  const vergeMs = ['yashil', 'ajratuvchi'].map(k => stMats.get(k)).filter((m): m is THREE.MeshStandardMaterial => !!m);
  // yoʻl kesimlari: arka va oraliq kirishlardan blok chegarasigacha, undan tashqariga 9 m (koʻcha tomon); eni — arka 4,5 m, oraliq 6 m; podyezd — hovli ichida, kesim yoʻq
  const road = mat(isDark() ? 0x3a3e44 : 0xd6d3cd, { roughness: 1 });
  /** p + t·u toʻgʻri chizigʻining uchastka chegarasi bilan p ga eng yaqin kesishuvi (kirish nuqtasi chegaradan ichkarida ham, tashqarida ham boʻlishi mumkin) */
  const rayEdge = (p: XY, u: XY): number | null => {
    let best: number | null = null;
    for (let i = 0; i < br.length; i++) {
      const a = br[i], b = br[(i + 1) % br.length], ex = b[0] - a[0], ey = b[1] - a[1], den = u[0] * ey - u[1] * ex;
      if (Math.abs(den) < 1e-9) continue;
      const t = ((a[0] - p[0]) * ey - (a[1] - p[1]) * ex) / den, s = ((a[0] - p[0]) * u[1] - (a[1] - p[1]) * u[0]) / den;
      if (s >= 0 && s <= 1 && (best == null || Math.abs(t) < Math.abs(best))) best = t;
    }
    return best;
  };
  for (const e of ctx.yard?.entries ?? []) {
    if (e.kind === 'podyezd') continue;
    const p = L(e.p), q = L(e.q), dx = q[0] - p[0], dy = q[1] - p[1], n = Math.hypot(dx, dy) || 1, u: XY = [-dx / n, -dy / n];   // hovlidan tashqariga
    const t = rayEdge(p, u); if (t == null || Math.abs(t) > 60) continue;
    const w = (e.kind === 'arka' ? 4.5 : 6) / 2, len = (ctx.streets?.length ? 1 : 9) + Math.max(0, -t), px = -u[1], py = u[0];   // kirish nuqtasi (koʻcha chetida) chegaradan tashqarida boʻlsa — ungacha; koʻcha chizilmagan boʻlsa yana 9 m
    const a: XY = [p[0] + u[0] * (t - 0.5), p[1] + u[1] * (t - 0.5)], bq: XY = [a[0] + u[0] * (len + 0.5), a[1] + u[1] * (len + 0.5)];
    slab([[[a[0] + px * w, a[1] + py * w], [a[0] - px * w, a[1] - py * w], [bq[0] - px * w, bq[1] - py * w], [bq[0] + px * w, bq[1] + py * w]]], 0.14, 0.02, road, false);   // blok yeri ustida
  }
  const y0 = 0.151;
  const Y = ctx.yard, VX = opt.variant ?? null;
  const lawnM = mat(0xaedb8e);   // maysa — fasl boʻyicha rang (seasonLawn)
  /** soya hisobi uchun yoʻlak nuqtalari (mahalliy) */
  let shadePts: XY[] = [];
  const treesMr: XY[] = [];   // Master reja daraxtlari (yosh — oʻsadi)
  const treesNew: { p: XY; r: number; lat: string }[] = [], treesOld: { p: XY; r: number; h: number }[] = [];
  const zones = new Set<string>();
  if (VX) {
    // Bogʻshunos varianti: zonalar, yoʻllar, qoʻlda jihozlar; Master reja qoplama/maysa fonida (variant ustiga chiziladi)
    if (Y) { for (const pg of Lm(Y.paving)) slab(pg, y0, 0.01, mat(0xe9e4da)); for (const pg of Lm(Y.green)) slab(pg, y0 + 0.01, 0.02, lawnM); for (const pg of Lm(Y.fire)) slab(pg, y0 + 0.02, 0.02, mat(0xc3c7c1)); }
    else slab([br], y0, 0.02, lawnM);
    for (const f of VX.prog.features) { const k = String(f.properties.k ?? ''); zones.add(k); slab(ringsOf(f), y0 + 0.03, 0.03, mat(hex(VX.pcol[k], 0xdddddd))); }
    // 16.12: yongʻin yoʻlagi cheti — Master rejadagidek qizil (och qoplama yoʻlakdan ajralmasdi)
    for (const f of VX.prog.features) if (f.properties.k === 'yongin') for (const r of ringsOf(f)) line([...r, r[0]], y0 + 0.09, 0xc0503a, 0.22);
    for (const f of VX.paths.features) { const g = lineOf(f); if (g.length < 2) continue; const w = Number(f.properties.w ?? 2), tier = String(f.properties.tier ?? ''), x = f.properties.st === 'kesishma'; shadePts.push(...sampleLine(g)); if (VX.pave?.features.length) continue; line(g, y0 + (x ? 0.085 : 0.06), hex(VX.tcol[tier], 0xf3ead9), Math.max(0.6, w)); }
    // 16.12: yongʻin yoʻlagi yoʻlaklar ustida — yoʻlak uchlari uning cheti boʻylab toza kesiladi; kesib oʻtish plitasi undan ham yuqori
    for (const f of VX.prog.features) if (f.properties.k === 'yongin') slab(ringsOf(f), y0 + 0.066, 0.012, mat(hex(VX.pcol.yongin, 0xc3c7c1)));
    for (const f of VX.pave?.features ?? []) slab(ringsOf(f), y0 + 0.07, 0.012, mat(0xe0d1b2));   // yaxlit qoplama (yoʻlaklar + tutashma yoylari)
    // Master reja maydonchalari variantda saqlanadi — ularning jihozlari va sport chiziqlari ham
    if (Y) { for (const p of Y.play) { const ks = p.kit.map(k => ({ c: k.c, f: k.f && Lr(k.f), l: k.l && Lr(k.l) })); for (const k of ks) furnish(k, y0 + 0.07, ks); }
      for (const s of Y.sport) { slab([Lr(s.ring)], y0 + 0.04, 0.03, mat(SPORT[s.k] ?? 0x7fb866)); for (const l of s.lines) line(Lr(l), y0 + 0.08, 0xffffff, 0.08); } }
    for (const f of VX.furn.features) slab(ringsOf(f), y0 + 0.06, 0.45, mat(hex(String(f.properties.c ?? ''), 0xb07e52)));
    for (const f of VX.plant?.features ?? []) { if (String(f.properties.g) === 'buta') { const p = ptOf(f); for (let i = 0; i < 3; i++) { const q: XY = [p[0] + Math.cos(i * 2.1) * 1.2, p[1] + Math.sin(i * 2.1) * 1.2]; const sh = new THREE.Mesh(new THREE.IcosahedronGeometry(0.9, 1), mat(0x8fbf6e)); sh.position.copy(V3(q, y0 + 0.7)); sh.castShadow = true; scene.add(sh); } } else treesNew.push({ p: ptOf(f), r: Math.max(1.2, Number(f.properties.c ?? 6) / 2), lat: String(f.properties.lat ?? '') }); }
    for (const f of VX.exist?.features ?? []) treesOld.push({ p: ptOf(f), r: Math.max(1.2, Number(f.properties.c ?? 6) / 2), h: Math.max(3, Number(f.properties.h ?? 7)) });
  } else if (Y) {
    for (const pg of Lm(Y.paving)) slab(pg, y0, 0.01, mat(0xe9e4da));
    for (const pg of Lm(Y.green)) slab(pg, y0 + 0.01, 0.02, lawnM);
    for (const pg of Lm(Y.paths)) { const r = pg; slab(r, y0 + 0.02, 0.02, mat(0xf3ead9)); shadePts.push(...samplePoly([r[0]])); }
    for (const pg of Lm(Y.fire)) { slab(pg, y0 + 0.02, 0.02, mat(0xc3c7c1)); for (const r of pg) line([...r, r[0]], y0 + 0.05, 0xc0503a, 0.22); }
    for (const p of Y.play) {
      zones.add(p.kind);
      slab([Lr(p.ring)], y0 + 0.03, 0.03, mat(PLAY[p.kind] ?? 0xe9dcc2));
      const ks = p.kit.map(k => ({ c: k.c, f: k.f && Lr(k.f), l: k.l && Lr(k.l) }));
      for (const k of ks) furnish(k, y0 + 0.06, ks);
    }
    for (const k of Y.kit) furnish({ c: k.c, f: k.f && Lr(k.f), l: k.l && Lr(k.l) }, y0 + 0.04, []);
    for (const s of Y.sport) { slab([Lr(s.ring)], y0 + 0.03, 0.03, mat(SPORT[s.k] ?? 0x7fb866)); for (const l of s.lines) line(Lr(l), y0 + 0.07, 0xffffff, 0.08); }
    for (const t of Y.trees) treesMr.push(L(t));
  }
  let years = opt.years ?? 10, month = clampM(opt.month ?? 6), hour = Math.min(22, Math.max(5, Math.round(opt.hour ?? 15))), mixId = opt.mix ?? '';
  const facts: Mr3dFacts = { shade: 0, trees: 0, years, month, hour, day: true, bloom: [], clumps: 0, lamps: 0 };
  // tungi chiroqlar (4-tur): yoʻlaklar boʻylab har ~18 m (eng koʻpi 48), 4 m ustun; tunda shar yonadi va yerga iliq doira tushadi (nuqta yorugʻlik emas — yengil)
  const lampG = new THREE.Group(); scene.add(lampG);
  const lampPts: XY[] = [];
  const addLamp = (p: XY) => { if (lampPts.length >= 48 || lampPts.some(q => Math.hypot(q[0] - p[0], q[1] - p[1]) < 14)) return; lampPts.push(p); };
  const alongs: XY[][] = VX ? VX.paths.features.map(lineOf).filter(g => g.length > 1) : (Y ? Lm(Y.paths).map(pg => [...pg[0], pg[0][0]]) : []);
  for (const g of alongs) { const pts = sampleLine(g, 18); for (let i = 1; i < pts.length; i++) addLamp(pts[i]); }
  const lampPost = mat(0x3a3f45, { roughness: 0.6, metalness: 0.4 }), lampHead = new THREE.MeshBasicMaterial({ color: 0xfff1c4 }), poolM = new THREE.MeshBasicMaterial({ color: 0xffd58a, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending });
  for (const p of lampPts) {
    const po = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 4, 6), lampPost); po.position.copy(V3(p, y0 + 2)); po.castShadow = true; scene.add(po);
    const hd = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), lampHead); hd.position.copy(V3(p, y0 + 4.1)); scene.add(hd);
    const pl = new THREE.Mesh(new THREE.CircleGeometry(5.5, 24), poolM); pl.rotation.x = -Math.PI / 2; pl.position.copy(V3(p, y0 + 0.1)); lampG.add(pl);
  }
  facts.lamps = lampPts.length;
  // oʻtloq/gulzor tarkiblari (4-tur, videodagi «Compositions»): zona ichida zichlik dona/m² bilan tuplar — tur boʻyicha bitta InstancedMesh; oy boʻyicha rang va oʻlcham (tarkib.mixLook)
  const mixZones: { ring: XY[]; mix: string; base: number }[] = [];
  if (VX) { for (const f of VX.prog.features) { const auto = MIX_OF[String(f.properties.k ?? '')]; if (!auto) continue; const rs = ringsOf(f); if (rs[0]?.length > 2) mixZones.push({ ring: rs[0], mix: auto, base: y0 + 0.07 }); } }
  else if (Y) { const gul = (k: { c: string; f?: LL[] }, base: number) => { if (k.c === 'gul' && k.f && k.f.length > 2) mixZones.push({ ring: Lr(k.f), mix: 'gulzor', base }); }; for (const p of Y.play) for (const k of p.kit) gul(k, y0 + 0.37); for (const k of Y.kit) gul(k, y0 + 0.35); }
  const mixG = new THREE.Group(); scene.add(mixG);
  const tuftGeo = new THREE.ConeGeometry(0.5, 1, 5), clumpGeo = new THREE.IcosahedronGeometry(0.5, 0), mixMs = new Map<number, THREE.MeshStandardMaterial>();
  const buildMix = () => {
    mixG.clear(); let n = 0; const tmp = new THREE.Object3D();
    for (const z of mixZones) {
      const mx = mixById(mixId || z.mix) ?? mixById(z.mix); if (!mx) continue;
      const step = 1 / Math.sqrt(mx.d), pts = samplePoly([z.ring], step); if (!pts.length) continue;
      const keep = pts.length > 2500 ? 2500 / pts.length : 1, by = mx.sp.map(() => [] as number[]);
      pts.forEach((_, i) => { if (keep < 1 && ((i * 0.618) % 1) > keep) return; let r = ((i * 7919) % 1000) / 1000; for (let si = 0; si < mx.sp.length; si++) { r -= mx.sp[si].share; if (r <= 0 || si === mx.sp.length - 1) { by[si].push(i); break; } } });
      mx.sp.forEach((sp, si) => {
        const idx = by[si]; if (!idx.length) return; const lk = mixLook(sp, month); if (lk.k <= 0) return;
        const col = hex(lk.col, 0x8fa86a); let m = mixMs.get(col); if (!m) { m = mat(col, { roughness: 1 }); mixMs.set(col, m); }
        const im = new THREE.InstancedMesh(sp.k === 'ot' ? tuftGeo : clumpGeo, m, idx.length); im.castShadow = true; im.receiveShadow = true;
        idx.forEach((pi, j) => {
          const p = pts[pi], jx = ((pi * 31) % 100) / 100 - 0.5, jy = ((pi * 17) % 100) / 100 - 0.5, hh = sp.h * lk.k * (0.8 + ((pi * 13) % 10) / 25), w = Math.max(0.25, Math.min(0.9, sp.h * 0.8)) * (0.85 + ((pi * 3) % 10) / 33);
          tmp.position.copy(V3([p[0] + jx * step, p[1] + jy * step], z.base + (sp.k === 'ot' ? hh / 2 : hh * 0.55))); tmp.scale.set(w, hh, w); tmp.rotation.y = pi; tmp.updateMatrix(); im.setMatrixAt(j, tmp.matrix);
        });
        im.instanceMatrix.needsUpdate = true; mixG.add(im); n += idx.length;
      });
    }
    facts.clumps = n; dirty = true;
  };
  // maysa rangi fasl boʻyicha (Toshkent: sugʻoriladigan maysa yozda ham yashil, sal sargʻish; qishda quruq-sargʻish)
  const LAWN = (m: number) => m === 12 || m <= 2 ? 0xb9b48a : m === 3 ? 0xa9bb7e : m === 11 ? 0xb3b77e : m >= 7 && m <= 9 ? 0xa6d07e : 0xaedb8e;
  const seasonLawn = () => { const c = LAWN(month); lawnM.color.setHex(c); for (const m of vergeMs) m.color.setHex(c); dirty = true; };
  // daraxtlar: tana + 2 qatlamli toj, ozgina xilma-xil (deterministik); yillar boʻyicha oʻsish — alohida guruh, qayta quriladi.
  // 4-tur: toj rangi oy boʻyicha (assort.PHEN: gullash — gul rangi, kuz — kuzgi rang, qish — bargsiz shaffof toj, doim yashil — toʻq).
  // Master reja daraxtlarining turi yoʻq — andoza assortiment (II-A); variant daraxtlari — oʻz turi (lat)
  const trunk = mat(0x7a5f4a), CROWN0 = [0x6fa552, 0x7fb45c, 0x5f9448, 0x8dbe6a];
  const crownMs = new Map<string, THREE.MeshStandardMaterial>();
  const crownM = (col: number, bare: boolean) => { const k = `${col}${bare ? 'b' : ''}`; let m = crownMs.get(k); if (!m) { m = mat(col, bare ? { roughness: 1, transparent: true, opacity: 0.3, depthWrite: false } : { roughness: 1 }); crownMs.set(k, m); } return m; };
  const treeG = new THREE.Group(); scene.add(treeG);
  const MRSP = ['Platanus orientalis', 'Styphnolobium japonicum', 'Catalpa speciosa', 'Tilia platyphyllos', 'Acer platanoides', 'Koelreuteria paniculata', 'Prunus armeniaca', 'Malus niedzwetzkyana', 'Cercis canadensis', 'Pinus nigra subsp. pallasiana', 'Fraxinus excelsior', 'Albizia julibrissin'];
  const crownLook = (lat: string, i: number): { col: number; bare: boolean; bloom: boolean } => {
    const ph = PHEN[lat], base = CROWN0[i % 4];
    if (ph?.e) return { col: mixHex(base, 0x3f6f44, 0.55), bare: false, bloom: false };
    if (ph?.f?.includes(month) && ph.fc) return { col: mixHex(month <= 4 ? 0x9fcf7a : base, hex(ph.fc, base), 0.62), bare: false, bloom: true };
    if (month === 12 || month <= 3) return { col: 0x8a7a66, bare: true, bloom: false };
    if (month === 4) return { col: mixHex(base, 0xb9dd7a, 0.5), bare: false, bloom: false };
    if (month === 10) return { col: ph?.a ? hex(ph.a, base) : mixHex(base, 0xd9b54a, 0.5), bare: false, bloom: false };
    if (month === 11) return { col: ph?.a ? mixHex(hex(ph.a, base), 0x9a8a70, 0.5) : 0x9a8a70, bare: false, bloom: false };
    return { col: base, bare: false, bloom: false };
  };
  let sunNow: Sun = SUN_YOZ;
  const bShade: { ring: XY[]; h: number }[] = ctx.blds.map(b => ({ ring: Lr(b.ring), h: b.h + b.z0 }));
  const buildTrees = () => {
    treeG.clear(); const g = grow(years), shTrees: { p: XY; r: number; hc: number }[] = [], bloom = new Set<string>();
    const put = (p: XY, r: number, hh: number, i: number, lat: string) => {
      const lk = crownLook(lat, i); if (lk.bloom) bloom.add(lat);
      const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.1 + 0.06 * g, 0.14 + 0.08 * g, hh, 6), trunk); tr.position.copy(V3(p, y0 + hh / 2)); tr.castShadow = true; treeG.add(tr);
      const cr = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), crownM(lk.col, lk.bare)); cr.position.copy(V3(p, y0 + hh + r * 0.6)); cr.scale.y = 0.85; cr.castShadow = !lk.bare; cr.receiveShadow = true; treeG.add(cr);
      if (r > 1.6) { const c2 = new THREE.Mesh(new THREE.IcosahedronGeometry(r * 0.65, 1), crownM(lk.bare ? lk.col : mixHex(lk.col, CROWN0[(i + 1) % 4], 0.3), lk.bare)); c2.position.copy(V3([p[0] + r * 0.35, p[1] - r * 0.2], y0 + hh + r * 1.05)); c2.castShadow = !lk.bare; treeG.add(c2); }
      if (lk.bare) for (let k = 0; k < 5; k++) {   // qishda shoxlar: 5 ta ingichka tayoq tojning ichida har tomonga
        const a = k * 1.26 + (i % 7) * 0.4, tilt = 0.55 + ((i + k) % 3) * 0.15, len = r * 1.25, br = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.06, len, 4), trunk);
        br.position.copy(V3([p[0] + Math.cos(a) * Math.sin(tilt) * len / 2, p[1] + Math.sin(a) * Math.sin(tilt) * len / 2], y0 + hh + Math.cos(tilt) * len / 2));
        br.rotation.set(Math.sin(a) * tilt, 0, -Math.cos(a) * tilt); br.castShadow = true; treeG.add(br);
      }
      shTrees.push({ p, r: lk.bare ? r * 0.35 : r, hc: hh + r * 0.6 });   // bargsiz toj — soyasi shoxlardan, kichik
    };
    treesMr.forEach((p, i) => put(p, (2.2 + ((i * 37) % 10) / 10 * 1.3) * g, (3 + ((i * 53) % 10) / 10 * 2.5) * (0.5 + 0.5 * g), i, MRSP[i % MRSP.length]));
    treesNew.forEach((t, i) => put(t.p, t.r * g, (2 + t.r * 1.2) * (0.5 + 0.5 * g), i + 1, t.lat || MRSP[i % MRSP.length]));
    treesOld.forEach((t, i) => put(t.p, t.r, Math.max(2.5, t.h - t.r), i + 2, MRSP[(i + 5) % MRSP.length]));
    facts.trees = treesMr.length + treesNew.length + treesOld.length; facts.years = years; facts.month = month; facts.hour = hour; facts.bloom = [...bloom];
    facts.shade = facts.day ? pathShade({ pts: shadePts, trees: shTrees, blds: bShade, sun: sunNow }) : 0;
    opt.onFacts?.(facts); dirty = true;
  };
  // binolar: oq, yarim shaffof hajm (urgʻu hovlida), har qavatda nozik chiziq; soyasi — quyosh holatidan (21-iyun, 15:00), osmon yorugʻligi bilan yumshoq
  const wall = mat(0xffffff, { roughness: 0.9, transparent: true, opacity: 0.5, depthWrite: false }), roof = mat(0xf6f4f0, { transparent: true, opacity: 0.6, depthWrite: false });
  const lm = new THREE.LineBasicMaterial({ color: 0xb5b0a6, transparent: true, opacity: 0.9 });
  let hmax = 0;
  for (const b of ctx.blds) {
    const r = Lr(b.ring), z0 = y0 + b.z0; hmax = Math.max(hmax, b.h + b.z0);
    if (signed(r) < 0) r.reverse();
    const me = slab([r], z0, b.h, wall, true); if (!me) continue;
    me.renderOrder = 10; me.castShadow = true;
    const rf = slab([r], z0 + b.h, 0.25, roof, false); if (rf) rf.renderOrder = 11;
    scene.add(new THREE.LineSegments(new THREE.EdgesGeometry(me.geometry, 30), lm));
    const fh = b.h / Math.max(1, b.floors);
    for (let f = 1; f < b.floors; f++) scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([...r, r[0]].map(p => V3(p, z0 + f * fh))), lm));
  }
  // yorugʻlik: osmon (oq albom) + quyosh — oy va soatdan (sukut 15-iyun 15:00 ≈ soya mezoni yoʻnalishi); 4-tur: applySun
  const hemi = new THREE.HemisphereLight(0xffffff, 0xd9d6cf, 1.6); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff4e4, 1.6); sun.castShadow = true;
  const moon = new THREE.DirectionalLight(0x9fb0d8, 0.45); moon.position.set(-200, 300, 150); moon.visible = false; scene.add(moon);   // tun: oy nuri — shakllar koʻrinsin (soyasiz)
  /** fon: tema (kun — yorugʻ, tun — toʻq); quyosh ufqdan past boʻlsa — har doim toʻq */
  const applyBg = () => { const c = facts.day ? bgCol() : BG.night; (scene.background as THREE.Color).setHex(c); scene.fog?.color.setHex(c); road.color.setHex(isDark() || !facts.day ? 0x3a3e44 : 0xd6d3cd); };
  /** quyosh holati oy va soatdan (Toshkent 41,3°, oyning 15-kuni, quyosh vaqti); ufqdan past — tun: osmon xira-koʻk, quyosh oʻchiq, chiroqlar yonadi */
  const applySun = () => {
    sunNow = sunAt(41.3, Math.round(month * 30.4 - 15), hour);
    const up = sunNow.alt > 0.03; facts.day = up;
    const ca = Math.cos(sunNow.alt), sx = Math.sin(sunNow.az), sy = Math.cos(sunNow.az), low = up ? Math.min(1, sunNow.alt / 0.35) : 0;   // past quyosh — qizgʻish, kuchsiz
    sun.visible = up; sun.position.set(sx * ca * 400, Math.max(0.02, Math.sin(sunNow.alt)) * 400, -sy * ca * 400);
    sun.intensity = 1.6 * (0.45 + 0.55 * low); sun.color.setHex(mixHex(0xffb070, 0xfff4e4, low));
    hemi.intensity = up ? 0.9 + 0.7 * low : 0.55; hemi.color.setHex(up ? 0xffffff : 0x8fa0c8);
    moon.visible = !up; lampG.visible = !up;
    applyBg(); dirty = true;
  };
  sun.shadow.mapSize.set(4096, 4096); const sc = sun.shadow.camera as THREE.OrthographicCamera; sc.left = -R; sc.right = R; sc.top = R; sc.bottom = -R; sc.near = 10; sc.far = 1200; sun.shadow.bias = -0.0004;
  scene.add(sun);
  // kamera: janubi-sharqdan 35° qiyalikda
  const r0 = R - 90, D = r0 * 1.9 + hmax * 1.2;
  cam.position.set(D * 0.5, D * 0.55, D * 0.7); cam.lookAt(0, 0, 0);
  // tema almashsa: fon va tuman rangi, yoʻl kesimi rangi (sahna qayta qurilmaydi)
  const offTheme = onTheme(() => { applyBg(); dirty = true; });
  const ctl = new OrbitControls(cam, ren.domElement); ctl.target.set(0, 4, 0); ctl.maxPolarAngle = Math.PI * 0.48; ctl.enableDamping = true; ctl.update();
  /** kamera andozalari: umumiy (tepadan qiya), yaqin (maydoncha ustidan), hovli ichidan (odam koʻzi, 1,7 m), tepadan */
  const focus = (): XY => { const r = Y?.play[0] ? Lr(Y.play[0].ring) : VX ? VX.prog.features.map(ringsOf).find(x => x[0]?.length)?.[0] : null; return r?.length ? r.reduce((t, p) => [t[0] + p[0] / r.length, t[1] + p[1] / r.length], [0, 0]) as XY : [0, 0]; };
  const yc = focus();
  const views: Record<string, () => void> = {
    umumiy: () => { cam.position.set(D * 0.5, D * 0.55, D * 0.7); ctl.target.set(0, 4, 0); },
    ichki: () => { const ang = Math.hypot(yc[0], yc[1]) > 3 ? Math.atan2(-yc[1], -yc[0]) : 0.6; const e: XY = [yc[0] + Math.cos(ang) * 26, yc[1] + Math.sin(ang) * 26]; cam.position.copy(V3(e, 1.7)); ctl.target.copy(V3(yc, 1.5)); },
    tepa: () => { cam.position.set(0.01, D * 1.1, 0.01); ctl.target.set(0, 0, 0); },
    qiya: () => { cam.position.copy(V3([yc[0] + 16, yc[1] - 24], 26)); ctl.target.copy(V3(yc, 0.5)); },
  };
  let alive = true, dirty = true;
  ctl.addEventListener('change', () => { dirty = true; });
  const loop = () => { if (!alive) return; ctl.update(); if (dirty) { ren.render(scene, cam); dirty = false; } requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
  const ro = new ResizeObserver(() => { const w = host.clientWidth, hh = host.clientHeight; if (!w || !hh) return; ren.setSize(w, hh); cam.aspect = w / hh; cam.updateProjectionMatrix(); dirty = true; });
  ro.observe(host);
  ren.domElement.classList.add('bg-3d-cv'); host.append(ren.domElement);
  applySun(); seasonLawn(); buildMix(); buildTrees();
  // Render uchun tuzilgan tavsif (GardenDiff: zona → element → material tartibi; geometriya saqlanadi — faqat uslub); 4-tur: fasl, soat, gullash, tarkib ham
  const fl = ctx.blds.map(b => b.floors), flS = fl.length ? (Math.min(...fl) === Math.max(...fl) ? `${fl[0]}` : `${Math.min(...fl)}–${Math.max(...fl)}`) : '';
  const ZEN = ZONE_EN;
  const els = [EL.tower && `${EL.tower} slide tower${EL.tower > 1 ? 's' : ''} with cone roof`, EL.swing && 'swings', EL.carousel && 'carousel', EL.sand && 'sand pit', EL.bench && 'timber benches', EL.pergola && 'pergola', EL.table && 'picnic table', EL.flower && 'flower beds', EL.beds && 'raised planting beds'].filter(Boolean).join(', ');
  const MON_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const hintOf = () => {
    const season = month <= 2 || month === 12 ? 'winter, bare deciduous trees' : month <= 4 ? 'early spring, fresh light-green foliage' : month <= 5 ? 'late spring, lush green' : month <= 8 ? 'summer, deep green' : month <= 9 ? 'late summer' : month === 10 ? 'autumn, yellow and red foliage' : 'late autumn, mostly bare trees';
    const time = facts.day ? `${hour}:00, ${hour < 10 ? 'low morning sun, long soft shadows' : hour >= 18 ? 'golden evening light, long shadows' : 'bright daylight'}` : `night, ${facts.lamps} warm path lamps glowing, dark blue sky, moonlight`;
    const mx = mixZones.length ? [...new Set(mixZones.map(z => mixById(mixId || z.mix)?.name ?? ''))].filter(Boolean) : [];
    return [
      `SCENE: residential courtyard inside one block of ${ctx.blds.length} apartment sections (${flS} floors), Tashkent, ${MON_EN[month - 1]}, ${season}, ${time}`,
      `ZONES: ${[...zones].map(z => ZEN[z] ?? z).join(', ') || 'lawn and walkways'}; lawns, paved walkways${(VX ? zones.has('yongin') : !!Y?.fire.length) ? ', fire-access lane (paved, kept free of trees, red dashed edge)' : ''}${mx.length ? `; planting mixes: ${mx.join(', ')} (${facts.clumps} perennial and grass clumps)` : ''}`,
      `ELEMENTS: ${els || 'playground equipment'}; ${facts.trees} trees (${years} years after planting)${facts.bloom.length ? `; trees in bloom: ${facts.bloom.join(', ')}` : ''}`,
      'MATERIALS: lawn grass, light concrete pavers, rubber playground surfacing, timber furniture, painted steel, white plastered facades',
      'RULES: keep every building, path, playground and tree exactly in place; do not add or remove objects; photorealistic, soft shadows',
    ].join('. ').slice(0, 1100);
  };
  return {
    el: ren.domElement, get hint() { return hintOf(); }, facts,
    view(k: string) { views[k]?.(); ctl.update(); dirty = true; },
    setYears(y: number) { years = y; buildTrees(); },
    setMonth(m: number) { month = clampM(m); applySun(); seasonLawn(); buildMix(); buildTrees(); },
    setHour(hh: number) { hour = Math.min(22, Math.max(5, Math.round(hh))); applySun(); buildTrees(); },
    setMix(id: string) { mixId = id; buildMix(); opt.onFacts?.(facts); },
    rotate(on: boolean) { ctl.autoRotate = on; ctl.autoRotateSpeed = 0.9; dirty = true; },
    async png(maxSide = 2048) {
      const w0 = host.clientWidth || W, h0 = host.clientHeight || H, s = maxSide / Math.max(w0, h0);
      ren.setPixelRatio(1); ren.setSize(Math.round(w0 * s), Math.round(h0 * s), false); cam.aspect = w0 / h0; cam.updateProjectionMatrix(); ren.render(scene, cam);
      const url = ren.domElement.toDataURL('image/png'), out = { url, w: ren.domElement.width, h: ren.domElement.height };
      ren.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); ren.setSize(w0, h0); dirty = true;
      return out;
    },
    dispose() { alive = false; offTheme(); ro.disconnect(); ctl.dispose(); scene.traverse(o => { const m = o as THREE.Mesh; m.geometry?.dispose?.(); }); ren.dispose(); ren.domElement.remove(); },
  };
}
const clampM = (m: number) => Math.min(12, Math.max(1, Math.round(m)));
/** ikki rangni aralashtirish (t — ikkinchisining ulushi) */
function mixHex(a: number, b: number, t: number): number { const ch = (s: number) => Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t); return (ch(16) << 16) | (ch(8) << 8) | ch(0); }
function signed(r: XY[]): number { let s = 0; for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; }
