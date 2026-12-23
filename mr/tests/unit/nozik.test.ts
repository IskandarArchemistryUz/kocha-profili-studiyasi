import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { Ink, NumMemo, fineApt, fineAptInk, fineBuilding, fineColor, fineSeams, fineTrees, groundColor, hiddenBy, numBack, offWalls, pen, rim, roofSpot, roofSpots, tallNear, type FineBld, type FineCtx, type FinePart, type FineRoof } from '../../src/scene/nozik';
import { STYLE2, hexN, luminance, paleHex, ulPaper } from '../../src/scene/styles2';
import { buildUserLayer, paintUserLayer } from '../../src/scene/userlayers3d';
import { frame } from '../../src/core/geo';
import { roofParts } from '../../src/core/roof';
import { seams } from '../../src/core/seams';
import { slantRidge, slantTiers, slantWedge, type Slant } from '../../src/core/slant';
import { offsetEdges, tierParts } from '../../src/core/tiers';
import type { ULFeature, UserLayerMeta } from '../../src/core/userlayers';
import { insideRings } from '../../src/scene/fog';

/** 22.12 (egasi): telefon va planshet prototipidagi oq nozik chizma kompyuterdagi Master rejada ham — «daraxtlar, yoʻllar, koʻchalar, binolar, konturlari juda nozik» */
const S = STYLE2.nozik, P = S.fine!;
type P2 = [number, number];
const sq = (x: number, y: number, w: number, h: number): P2[] => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
const chroma = (h: string) => { const n = parseInt(h.slice(1), 16), c = [n >> 16, (n >> 8) & 255, n & 255]; return Math.max(...c) - Math.min(...c); };

describe('Nozik — ranglar', () => {
  it('oq varaq, siyoh chiziq: hudud oq, atrofdan ajraladi, siyoh bilan qogʻoz farqi katta', () => {
    expect(P.plate).toBe('#ffffff'); expect(S.site).toBe('#ffffff');
    expect(luminance(P.plate)).toBeGreaterThan(luminance(S.bg));
    expect((luminance(P.plate) + 0.05) / (luminance(P.ink) + 0.05)).toBeGreaterThan(15);
  });
  it('rang faqat maʼnoga: yoʻl, yoʻlak va qoplama rangsiz; yashil, suv va maydoncha rangli, lekin och', () => {
    for (const k of ['plate', 'plateSide', 'road', 'walk', 'mark', 'pave', 'path', 'shade'] as const) expect(chroma(P[k]), k).toBeLessThanOrEqual(8);
    for (const k of ['tree', 'lawn', 'strip', 'water', 'play', 'sport'] as const) { expect(chroma(P[k]), k).toBeGreaterThan(8); expect(luminance(P[k]), k).toBeGreaterThan(0.55); }
  });
  it('yer qatlamlari: qatnov qismi yoʻl rangida, maysa yashil, bolalar maydonchasi alohida; notanish narsaga tegilmaydi', () => {
    expect(groundColor({ part: 'qatnov' }, 0, P)).toBe(P.road); expect(groundColor({ part: 'yashil' }, 0, P)).toBe(P.strip);
    expect(groundColor({ yardOrder: 2 }, 0, P)).toBe(P.lawn); expect(groundColor({ yardOrder: 4, yardKind: 'bolalar' }, 0, P)).toBe(P.play);
    expect(groundColor({}, 0, P)).toBeNull();
  });
  it('bino oq, tanlangani koʻkimtir; daha tanlanganda ajraladi; qizil chiziq sokin', () => {
    const q: FineCtx = { P, own: true, sel: false, selBlock: false, selC: 0x2a6fb0, line: false }, o = new THREE.Object3D();
    expect(fineColor(o, 0, 0, q)!.c).toBe(0xffffff);
    const sel = fineColor(o, 0, 0, { ...q, sel: true })!.c!; expect(sel & 255).toBeGreaterThan(sel >> 16);
    // tanlangan binoda tizmali uy va qiya kesimning tik devorlari — devor rangida, tom rangida emas
    const devor = fineColor(o, 0, 1, { ...q, sel: true })!.c!; expect(devor).not.toBe(sel); for (const u of ['gable', 'wedgeWall', 'gableWin', 'front', 'parapet']) { o.userData = { [u]: true }; expect(fineColor(o, 0, 0, { ...q, sel: true })!.c, u).toBe(devor); }
    o.userData = { block: 0 }; const free = fineColor(o, 0, 0, { ...q, own: false })!.c, on = fineColor(o, 0, 0, { ...q, own: false, selBlock: true })!.c; expect(on).not.toBe(free);
    o.userData = { redLine: true }; expect(fineColor(o, 0xc0392b, 0, { ...q, own: false })!.c).toBe(parseInt(P.red.slice(1), 16));
  });
});

/** 23.12: umumiy koʻrinishda koʻrilganda shahar bosh rejasi qatlami (#4CE600 …) oq chizmani bosib ketgan edi */
describe('Nozik — yuklangan qatlamlar', () => {
  // dshk.shaffofqurilish.uz ranglari: qizil chiziq koridori, aholi yashash joyi, sanoat, qishloq xoʻjaligi, yashil hudud, suv boʻyi
  const GP = { koridor: 0x828282, yashash: 0xffb190, sanoat: 0xa0a0a0, qishloq: 0x4ce600, yashil: 0x98e600, suv: 0x82a844 }, paper = hexN(S.bg), hex = (c: number) => '#' + c.toString(16).padStart(6, '0');
  it('zona rangi suyuladi: och va sokin, lekin tusi saqlanadi va zonalar bir-biridan ajraladi', () => {
    for (const [k, c] of Object.entries(GP)) { const p = hex(paleHex(c, paper)); expect(luminance(p), k).toBeGreaterThan(0.55); expect(chroma(p), k).toBeLessThanOrEqual(Math.max(8, chroma(hex(c)) * 0.3)); }
    const [q, y] = [paleHex(GP.qishloq, paper), paleHex(GP.yashash, paper)]; expect((q >> 8) & 255).toBeGreaterThan(q >> 16); expect(y >> 16).toBeGreaterThan((y >> 8) & 255);
    const v = Object.values(GP).filter(c => c !== GP.sanoat).map(c => paleHex(c, paper)); for (const [i, a] of v.entries()) for (const b of v.slice(i + 1)) expect(Math.max(...[16, 8, 0].map(n => Math.abs(((a >> n) & 255) - ((b >> n) & 255))))).toBeGreaterThanOrEqual(8);
    expect(paleHex(GP.qishloq, paper, 1)).toBe(paper);
  });
  it('tungi «Studiya»da ham sokin: qora qogʻozga suyuladi, zonalar ajraladi; boshqa uslublarda asl rangi', () => {
    const q = ulPaper(STYLE2.studiya)!; expect(q).toBe(hexN(STYLE2.studiya.bg)); expect(ulPaper(S)).toBe(paper); for (const k of ['yengil', 'zona', 'fasad'] as const) expect(ulPaper(STYLE2[k]), k).toBeNull(); expect(ulPaper(null)).toBeNull();
    for (const [k, c] of Object.entries(GP)) { const p = hex(paleHex(c, q)); expect(luminance(p), k).toBeLessThan(0.14); expect(chroma(p), k).toBeLessThanOrEqual(Math.max(8, chroma(hex(c)) * 0.3)); }
    expect(paleHex(GP.qishloq, q)).not.toBe(paleHex(GP.yashash, q));
  });
  it('faqat Nozikda och; boshqa uslubga qaytganda toʻldirish va chegara asl rangida', () => {
    const o: [number, number] = [69.44, 41.29], sqr = (dx: number) => [[[o[0] + dx, o[1]], [o[0] + dx + 0.001, o[1]], [o[0] + dx + 0.001, o[1] + 0.001], [o[0] + dx, o[1] + 0.001]]] as [number, number][][];
    const m: UserLayerMeta = { id: 'ul_1', name: 'Bosh reja', kind: 'yer', file: '', added: '', count: 2, bbox: [0, 0, 1, 1], visible: true, opacity: 0.6, catField: 'zona', nameField: null, heightField: null, floorsField: null, colorBy: 'toifa', color: 0x9a9a9a, labels: false,
      cats: [{ v: 'q', label: 'q', color: GP.qishloq, on: true, n: 1 }, { v: 'y', label: 'y', color: GP.yashash, on: true, n: 1 }] };
    const data: ULFeature[] = [{ p: { zona: 'q' }, polys: [sqr(0)] }, { p: { zona: 'y' }, polys: [sqr(0.002)] }], u = buildUserLayer(m, data, frame(o), () => 0, 3, () => new THREE.Sprite());
    const rang = () => { const c = new THREE.Color(), out: string[] = []; u.group.traverse(x => { if (x instanceof THREE.LineSegments) out.push('chiziq ' + (x.material as THREE.LineBasicMaterial).color.getHexString()); else if (x instanceof THREE.Mesh) { const a = x.geometry.getAttribute('color'); out.push(c.setRGB(a.getX(0), a.getY(0), a.getZ(0)).getHexString()); } }); return out; };
    paintUserLayer(u, m, data, null); const asl = rang(); expect(asl[0]).toBe('4ce600'); expect(asl).toHaveLength(4);
    paintUserLayer(u, m, data, null, paper); const och = rang(); expect(och[0]).toBe(hex(paleHex(GP.qishloq, paper)).slice(1)); och.forEach((c, i) => expect(c).not.toBe(asl[i]));
    paintUserLayer(u, m, data, null, paper); expect(rang()).toEqual(och);   // qayta boʻyash rangni ikki marta suyultirmaydi
    paintUserLayer(u, m, data, null); expect(rang()).toEqual(asl);
    paintUserLayer(u, m, data, new Set([0]), paper); expect(rang()[0]).not.toBe(och[0]); expect(rang()[2]).toBe(och[2]);   // tanlangani koʻkimtir
  });
});

/** 23.12: «Xonadonlar» qadamidagi hajmlar toʻq rangli blok boʻlib, chizmadan ajralib turardi */
describe('Nozik — kvartira hajmlari', () => {
  const hajm = () => { const g = new THREE.BufferGeometry(), c = new THREE.Color(0xf08a4b); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0], 3)); g.setAttribute('color', new THREE.Float32BufferAttribute([c.r, c.g, c.b, c.r, c.g, c.b, c.r, c.g, c.b], 3)); return new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true })); };
  const rang = (m: THREE.Mesh) => { const a = m.geometry.getAttribute('color'); return new THREE.Color().setRGB(a.getX(2), a.getY(2), a.getZ(2)).getHex(); };
  it('rangi qavat rejasidagi och ohangga oʻtadi, boshqa uslubda asliga qaytadi', () => {
    const m = hajm(); fineApt(m, true); const c = rang(m); expect(c).toBe(0xf7bf9c); fineApt(m, true); expect(rang(m)).toBe(c);
    fineApt(m, false); expect(rang(m)).toBe(0xf08a4b); fineApt(new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial()), true);   // rangsiz chiziqqa tegilmaydi
  });
  it('siyoh: bino cheti qalin, ikki kvartira orasi ingichka; ikki qavat — bitta hajm, yonma-yon burchaklar — bitta tik chiziq', () => {
    // ikki kvartira 6 × 10 m, orasi 12 sm; ikki qavat
    const vol = (x: number, z: number) => ({ bid: 'b', ring: sq(x, 0, 6, 10), y0: z, y1: z + 2.76 }), g = fineAptInk([vol(0, 0), vol(6.12, 0), vol(0, 3), vol(6.12, 3)], P)!.geometry, a = g.getAttribute('color'), s = g.getAttribute('nzS'), d = g.getAttribute('nzD');
    let tik = 0, chet = 0, ichki = 0; for (let i = 0; i < a.count; i += 4) { if (Math.abs(d.getY(i)) > 1) { tik++; expect(d.getY(i)).toBeCloseTo(5.76, 6); } else if (s.getY(i) > 0.8) chet++; else ichki++; }
    expect({ tik, chet, ichki }).toEqual({ tik: 6, chet: 6, ichki: 2 }); expect(fineAptInk([], P)).toBeNull();
  });
  /** siyoh kesmalari: [x, y (rejada), balandlik] uchlari va qalam eni */
  const kesma = (m: THREE.Mesh) => { const g = m.geometry, p = g.getAttribute('position'), d = g.getAttribute('nzD'), s = g.getAttribute('nzS'), r = (v: number) => Math.round(v * 100) / 100 + 0;
    return Array.from({ length: p.count / 4 }, (_, q) => { const i = q * 4, a = [p.getX(i), -p.getZ(i), p.getY(i)].map(r), b = [p.getX(i) + d.getX(i), -p.getZ(i) - d.getZ(i), p.getY(i) + d.getY(i)].map(r); return { a, b, l: Math.hypot(b[0] - a[0], b[1] - a[1]), w: s.getY(i) }; }); };
  const xona = (r: [number, number][], ...f: number[]) => f.map(q => ({ bid: 'b', ring: r, y0: q * 3, y1: q * 3 + 2.76 }));
  it('pogʻonali bino: tepada rejasi kichik qavatlar pastdagisining davomi emas — havoda chiziq qolmaydi, tekis devorda qalin chiziq yoʻq', () => {
    // 3 qavat 6 × 10 m, ustida 2 qavat 6 × 6 m — birinchi burchagi va uchlari soni bir xil
    const K = kesma(fineAptInk([...xona(sq(0, 0, 6, 10), 0, 1, 2), ...xona(sq(0, 0, 6, 6), 3, 4)], P)!), yot = K.filter(k => k.l > 0.1), tik = K.filter(k => k.l < 0.1);
    expect(K.filter(k => Math.max(k.a[2], k.b[2]) > 9 && Math.max(k.a[1], k.b[1]) > 6.05)).toEqual([]);
    const past = yot.filter(k => k.a[2] < 9); expect(past.reduce((s, k) => s + k.l, 0)).toBeCloseTo(6 + 4 + 4, 0); expect(past.every(k => k.w > 0.8 && Math.max(k.a[1], k.b[1]) > 9.9)).toBe(true);   // terrasa cheti: oldi va ikki yoni
    expect(yot.filter(k => k.a[2] > 9).reduce((s, k) => s + k.l, 0)).toBeCloseTo(24, 1);
    const ust = (x: number, y: number) => tik.filter(k => k.a[0] === x && k.a[1] === y).map(k => [Math.min(k.a[2], k.b[2]), Math.max(k.a[2], k.b[2])]);
    expect([ust(0, 0), ust(6, 10), ust(6, 6)]).toEqual([[[0, 14.76]], [[0, 8.76]], [[9, 14.76]]]);
  });
  it('oradagi qavatda ikki xonadon oʻrnida bitta kattasi boʻlsa, ularning chegarasi shu qavatdan oʻtmaydi', () => {
    const A = sq(0, 0, 6, 10), B = sq(6.12, 0, 6, 10), K = kesma(fineAptInk([...xona(A, 0, 1, 3), ...xona(B, 0, 1, 3), ...xona(sq(0, 0, 12.12, 10), 2)], P)!);
    expect(K.filter(k => k.l < 0.1 && Math.abs(k.a[0] - 6.06) < 0.1 && k.a[1] === 0).map(k => [Math.min(k.a[2], k.b[2]), Math.max(k.a[2], k.b[2])]).sort((x, y) => x[0] - y[0])).toEqual([[0, 5.76], [9, 11.76]]);
    expect(K.filter(k => k.l > 0.1).every(k => k.a[2] > 11)).toBe(true);   // tekis devorda oraliq gorizontal chiziq yoʻq
  });
  it('osilib turgan (konsol) xonadonning pastki cheti ham chiziladi', () => {
    const K = kesma(fineAptInk([...xona(sq(0, 0, 6, 6), 0), ...xona(sq(0, 0, 6, 8), 1)], P)!).filter(k => k.l > 0.1 && k.a[2] === 3);
    expect(K.reduce((s, k) => s + k.l, 0)).toBeCloseTo(6 + 2 + 2, 0); expect(K.every(k => k.w < 0.8 && Math.max(k.a[1], k.b[1]) > 7.9)).toBe(true);
  });
});

describe('Nozik — tom zonalari va fasad materiallari', () => {
  const q: FineCtx = { P, own: true, sel: false, selBlock: false, selC: 0x2a6fb0, line: false };
  const ob = (u: Record<string, unknown>) => { const o = new THREE.Object3D(); o.userData = u; return o; };
  const rgb = (c: number) => [c >> 16, (c >> 8) & 255, c & 255];
  it('quyosh paneli koʻkimtir, yashil tom yashil, terrasa iliq — hammasi och, devordan ajraladi', () => {
    const [pv, gr, te] = [{ roofZone: 'pv', pvTop: true }, { roofZone: 'green' }, { roofZone: 'terr' }].map(u => rgb(fineColor(ob(u), 0, 0, q)!.c!));
    expect(pv[2]).toBeGreaterThan(pv[0]); expect(gr[1]).toBeGreaterThan(gr[0]); expect(gr[1]).toBeGreaterThan(gr[2]); expect(te[0]).toBeGreaterThan(te[2]);
    for (const c of [pv, gr, te]) { expect(Math.min(...c)).toBeGreaterThan(200); expect(c).not.toEqual([255, 255, 255]); }
  });
  it('«Fasad va tom» qadamida devor oʻz materiali rangida, tomdagi ustqurma oq qoladi; boshqa qadamlarda hammasi oq', () => {
    expect(fineColor(ob({}), 0xb5563c, 1, { ...q, mat: true })!.c).toBe(0xb5563c); expect(fineColor(ob({ roofBox: true }), 0xb5563c, 1, { ...q, mat: true })!.c).toBe(0xffffff);
    expect(fineColor(ob({}), 0xb5563c, 1, q)!.c).toBe(0xffffff);
  });
  it('terrasadagi daraxt tom balandligida va kichik; yerdagisi — relyefda', () => {
    const m = new THREE.Matrix4(), at = (o: THREE.Object3D, i: number) => { (o as THREE.InstancedMesh).getMatrixAt(i, m); return m.elements; };
    const [yer] = fineTrees([[10, 20]], () => 5, P, false, true), [tom] = fineTrees([[10, 20, 30]], () => 5, P, false, true, 0.42), a = at(yer, 0).slice(), b = at(tom, 0).slice();
    expect(b[0]).toBeCloseTo(a[0] * 0.42, 6); expect(a[13]).toBeGreaterThan(5 + 3.5); expect(b[13]).toBeCloseTo(30 + (a[13] - 5) * 0.42, 5); expect([b[12], b[14]]).toEqual([10, -20]);
  });
  it('panel qatori: konturi va undagi har modul chizigʻi; panel usti belgilanmagan mesh chizilmaydi', () => {
    // bitta qator: 10 × 2 m, 5 modul (har qator — 6 uch: 0-1 pastki chet, 5-2 yuqori chet)
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 10, 0, 10, 10, 0, 10, 10.4, -2, 0, 10, 0, 10, 10.4, -2, 0, 10.4, -2], 3)); g.userData.pvN = [5];
    const kes = (u: Record<string, unknown>) => { const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial()); m.userData = { roofZone: 'pv', ...u }; const i = fineBuilding([m], P, { z: [0, 3, 6, 9], nr: 0, low: null, up: { w: 0.4, sill: 0.8, head: 2.4 }, sel: false, dim: false }, S.sel).find(o => o.userData.fineInk) as THREE.Mesh | undefined; return i ? i.geometry.index!.count / 6 : 0; };
    // `at(5, 2)` — yuqori chet: 5-uch (0, −2) dan 2-uch (10, −2) ga
    expect(kes({ pvTop: true })).toBe(4 + 4); expect(kes({})).toBe(0);
  });
});

describe('Nozik — chiziqlar', () => {
  it('siyoh kesma: 4 uch, 2 uchburchak; nol uzunlikdagi kesma chizilmaydi', () => {
    const ink = new Ink(); expect(ink.mesh(1)).toBeNull();
    ink.seg(0, 0, 0, 5, 0, 0, pen('#000000', 1)); ink.seg(3, 1, 3, 3, 1, 3, pen('#000000', 1));
    const g = ink.mesh(13)!.geometry; expect(g.attributes.position.count).toBe(4); expect(g.index!.count).toBe(6);
  });
  it('kontur: yonma-yon ikki boʻlakning ichki cheti chizilmaydi', () => {
    // 2 × 1 m: ikkita kvadrat, toʻrtta uchburchak (x, balandlik, −y)
    const q = (x: number) => [x, 0, 0, x + 1, 0, 0, x + 1, 0, -1, x, 0, 0, x + 1, 0, -1, x, 0, -1], v = rim([...q(0), ...q(1)]); let L = 0;
    for (let i = 0; i < v.length; i += 6) { L += Math.hypot(v[i + 3] - v[i], v[i + 5] - v[i + 2]); expect(v[i] === 1 && v[i + 3] === 1).toBe(false); }
    expect(L).toBeCloseTo(6, 6);
  });
  it('hovli toʻsigʻi uy devori ustiga chizilmaydi, erkin qismi qoladi', () => {
    const uy = sq(0, 0, 10, 8);
    expect(offWalls([0, 0], [10, 0], [uy])).toEqual([]);
    expect(offWalls([0, 20], [10, 20], [uy])).toEqual([[[0, 20], [10, 20]]]);
    const [a] = offWalls([-6, 0], [10, 0], [uy]); expect(a[0]).toEqual([-6, 0]); expect(a[1][0]).toBeCloseTo(0, 6);
  });
  it('bino: WebGL chiziqlari oʻrniga bitta siyoh mesh, eski chiziq qolmaydi', () => {
    const g = new THREE.BoxGeometry(20, 9, 12), m = new THREE.Mesh(g, new THREE.MeshLambertMaterial()), e = new THREE.LineSegments(new THREE.EdgesGeometry(g), new THREE.LineBasicMaterial({ color: 0x3c3c3c })); m.position.y = e.position.y = 4.5;
    const out = fineBuilding([m, e], P, { z: [0, 3, 6, 9], nr: 0, low: null, up: { w: 0.4, sill: 0.8, head: 2.4 }, sel: false, dim: false }, S.sel);
    expect(out.some(o => (o as THREE.Line).isLine)).toBe(false); expect(out.filter(o => o.userData.fineInk)).toHaveLength(1);
    expect(out.some(o => o.userData.fineRoof)).toBe(false);   // tekis tom — raqam joyi yuzalardan qidirilmaydi
  });
});

/** 23.12: kaskad, terrasa va qiya kesilgan binoda har pogʻona alohida hajm boʻlib keladi — chizmada esa ular bitta bino */
describe('Nozik — pogʻonali va qiya kesilgan bino', () => {
  const Z = [0, 3, 6, 9, 12], bld = (x: Partial<FineBld> = {}): FineBld => ({ z: Z, nr: 0, low: null, up: { w: 0.4, sill: 0.8, head: 2.4 }, sel: false, dim: false, ...x });
  const kontur = (g: THREE.BufferGeometry, deg: number, color = 0x3c3c3c) => new THREE.LineSegments(new THREE.EdgesGeometry(g, deg), new THREE.LineBasicMaterial({ color }));
  /** sahnadagi pogʻona hajmi: qopqoq va devor, konturi bilan */
  const hajm = (ring: P2[], z0: number, z1: number, color?: number) => { const g = new THREE.ExtrudeGeometry(new THREE.Shape(ring.map(q => new THREE.Vector2(q[0], q[1]))), { depth: z1 - z0, bevelEnabled: false }); g.rotateX(-Math.PI / 2); g.translate(0, z0, 0); return [new THREE.Mesh(g, [0, 1].map(() => new THREE.MeshLambertMaterial())), kontur(g, 25, color)]; };
  /** qiya yuza yoki devor: `core/slant.ts` uchburchaklari (x, y, balandlik), konturi bilan */
  const yuza = (a: number[], u: Record<string, boolean>, dz = 0) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(a.flatMap((_v, i) => (i % 3 ? [] : [a[i], a[i + 2] + dz, -a[i + 1]])), 3)); g.computeVertexNormals(); const l = [new THREE.Mesh(g, new THREE.MeshLambertMaterial()), kontur(g, 20)]; for (const o of l) o.userData = { ...u }; return l; };
  type Kes = { a: number[]; b: number[]; en: number; toq: number };
  /** siyoh kesmalar: uchlari (x, y, balandlik), eni va toʻqligi; `order` 14 — tanlangan binoning koʻk konturi */
  const siyoh = (objs: THREE.Object3D[], order = 13, B = bld()): Kes[] => {
    const g = (fineBuilding(objs, P, B, S.sel).find(o => o.userData.fineInk && o.renderOrder === order) as THREE.Mesh).geometry, p = g.getAttribute('position'), s = g.getAttribute('nzS'), c = g.getAttribute('color'), at = (i: number) => [p.getX(i), -p.getZ(i), p.getY(i)], out: Kes[] = [];
    for (let i = 0; i < p.count; i += 4) out.push({ a: at(i), b: at(i + 2), en: s.getY(i), toq: c.getW(i) }); return out;
  };
  /** `h` balandlikdagi gorizontal chiziqlar uzunligi: tom cheti, devor osti, qavat chizigʻi */
  const uz = (L: Kes[], h: number) => { const o = { tom: 0, ost: 0, qavat: 0 }; for (const k of L) if (Math.abs(k.a[2] - h) < 0.05 && Math.abs(k.b[2] - h) < 0.05) o[k.toq < 0.2 ? 'qavat' : k.en > 0.9 ? 'tom' : 'ost'] += Math.hypot(k.b[0] - k.a[0], k.b[1] - k.a[1]); return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, +v.toFixed(2)])); };
  const tik = (L: Kes[]) => L.filter(k => Math.abs(k.a[2] - k.b[2]) > 0.5 && Math.hypot(k.a[0] - k.b[0], k.a[1] - k.b[1]) < 0.05), qiya = (L: Kes[]) => L.filter(k => Math.abs(k.a[2] - k.b[2]) > 0.5 && Math.hypot(k.a[0] - k.b[0], k.a[1] - k.b[1]) > 0.05);
  /** pastki pogʻona 20 × 12 m, yuqorisi faqat old tomondan 4 m ichkarida: yon va orqa devorlari bir tekislikda */
  const past = sq(0, 0, 20, 12), tepa = sq(0, 4, 20, 8);
  it('tekis davom etgan devorda qavat chizigʻi ingichka, qalin chiziq — faqat terrasa chetida va tomda', () => {
    const L = siyoh([...hajm(past, 0, 6), ...hajm(tepa, 6, 9)]);
    expect(uz(L, 6)).toEqual({ tom: 20 + 4 + 4, ost: 20, qavat: 8 + 8 + 20 }); expect(uz(L, 9)).toEqual({ tom: 56, ost: 0, qavat: 0 }); expect(uz(L, 0)).toEqual({ tom: 0, ost: 64, qavat: 0 });
    expect(tik(L)).toHaveLength(8);
  });
  it('tanlangan pogʻonali binoda koʻk kontur ham tekis devorni kesib oʻtmaydi', () => {
    const L = siyoh([...hajm(past, 0, 6, 0x2a6fb0), ...hajm(tepa, 6, 9, 0x2a6fb0)], 14); let s = 0; for (const k of L) if (Math.abs(k.a[2] - 6) < 0.05 && Math.abs(k.b[2] - 6) < 0.05) s += Math.hypot(k.b[0] - k.a[0], k.b[1] - k.a[1]);
    expect(s).toBeCloseTo(28 + 20, 1);
  });
  /** sahnadagi parapet (`buildOne`): har tomonda tashqi, ichki va ustki yuza; `on` — qoʻshni seksiya bilan umumiy tomonda yoʻq */
  const parapet = (ring: P2[], y0: number, y1: number, on = ring.map(() => true)) => {
    const v: number[] = [], th = 0.25, quad = (a: P2, b: P2) => v.push(a[0], y0, -a[1], b[0], y0, -b[1], b[0], y1, -b[1], a[0], y0, -a[1], b[0], y1, -b[1], a[0], y1, -a[1]);
    ring.forEach((a, i) => { if (!on[i]) return; const b = ring[(i + 1) % ring.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l * th, ny = (b[0] - a[0]) / l * th, c: P2 = [a[0] + nx, a[1] + ny], d: P2 = [b[0] + nx, b[1] + ny]; quad(a, b); quad(d, c); v.push(...[a, b, d, a, d, c].flatMap(q => [q[0], y1, -q[1]])); });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial()); m.userData.parapet = { ring, th, y0, y1, on }; return m;
  };
  it('parapetli tom: qalin chet — parapet tepasida, tom sathida esa devor davom etadi; ichki cheti va burchaklari ingichka', () => {
    const L = siyoh([...hajm(past, 0, 9), parapet(past, 9, 10.2)]);
    expect(uz(L, 9)).toEqual({ tom: 0, ost: 0, qavat: 64 }); expect(uz(L, 10.2)).toEqual({ tom: 64, ost: 2 * (19.5 + 11.5), qavat: 0 });
    const T = tik(L).filter(k => Math.min(k.a[2], k.b[2]) > 8.9); expect(T).toHaveLength(8); expect(T.filter(k => k.en > 0.7)).toHaveLength(4);   // 4 tashqi va 4 ichki burchak
  });
  it('parapet qoʻshni seksiya bilan umumiy tomonda uziladi: u yerda tom cheti oʻz sathida, ichki chiziqlar qoʻshnigacha boradi', () => {
    const L = siyoh([...hajm(past, 0, 9), parapet(past, 9, 10.2, [true, false, true, true])]);
    expect(uz(L, 9)).toEqual({ tom: 12, ost: 0, qavat: 52 }); expect(uz(L, 10.2)).toEqual({ tom: 52, ost: 19.75 * 2 + 11.5, qavat: 0 });
    expect(tik(L).filter(k => Math.min(k.a[2], k.b[2]) > 8.9).every(k => k.a[0] < 0.3)).toBe(true);
  });
  it('tanlangan binoda koʻk kontur parapet tepasidan oʻtadi, tom sathidan emas', () => {
    const L = siyoh([...hajm(past, 0, 9, 0x2a6fb0), parapet(past, 9, 10.2)], 14, bld({ sel: true })), at = (h: number) => L.filter(k => Math.abs(k.a[2] - h) < 0.05 && Math.abs(k.b[2] - h) < 0.05).reduce((s, k) => s + Math.hypot(k.b[0] - k.a[0], k.b[1] - k.a[1]), 0);
    expect(at(10.2)).toBeCloseTo(64, 1); expect(at(9)).toBe(0); expect(tik(L).filter(k => Math.max(k.a[2], k.b[2]) > 10)).toHaveLength(4);
  });
  it('fasadga taqalgan zina chiqishi parapet ortida turadi: pastki chiziqlari parapet yuzidan koʻrinib qolmaydi', () => {
    const uy = hajm(sq(5, 0.1, 4, 3), 9, 11.8); uy[0].userData.roofBox = 'zina'; const L = siyoh([...hajm(past, 0, 9), parapet(past, 9, 10.2), ...uy]).filter(k => Math.abs(k.toq - 0.52) < 0.01);   // ustqurma qalami
    expect(tik(L).map(k => [k.a[1], Math.min(k.a[2], k.b[2])].map(v => +v.toFixed(1)).join('|')).sort()).toEqual(['0.1|10.2', '0.1|10.2', '3.1|9', '3.1|9']);
    const pol = L.filter(k => Math.abs(k.a[2] - 9) < 0.05 && Math.abs(k.b[2] - 9) < 0.05); expect(pol).toHaveLength(3); expect(Math.min(...pol.flatMap(k => [k.a[1], k.b[1]]))).toBeGreaterThan(0.3);   // yon chiziqlari ham parapet ortidan boshlanadi
  });
  /** pogʻonalar roʻyxati (`core/tiers.ts`), sahnadagi balandlikda */
  const bol = (l: [P2[], number, number][], x: Partial<FinePart> = {}): FinePart[] => l.map(([ring, y0, y1]) => ({ ring, y0, y1, ...x })), sur = (r: P2[], dx: number, dy = 0): P2[] => r.map(([x, y]) => [x + dx, y + dy]);
  it('yonma-yon ikki seksiya: teng pogʻonalar orasida qalin chiziq ham, tik burchak ham yoʻq — bitta uy', () => {
    const own = bol([[past, 0, 6], [tepa, 6, 9]]), near = bol([[sur(past, 20), 0, 6], [sur(tepa, 20), 6, 9]]), L = siyoh([...hajm(past, 0, 6), ...hajm(tepa, 6, 9)], 13, bld({ parts: own, near }));
    expect(uz(L, 9).tom).toBeCloseTo(20 + 20 + 8, 1); expect(uz(L, 6).tom).toBeCloseTo(20 + 4, 1);
    const T = tik(L).filter(k => k.toq > 0.5); expect(T).toHaveLength(4); expect(T.every(k => k.a[0] < 0.01)).toBe(true);
    // chok bir marta chiziladi: ikkinchi seksiyada shu chiziq takrorlanmaydi
    const chok = (x: Partial<FinePart>) => siyoh([...hajm(past, 0, 6), ...hajm(tepa, 6, 9)], 13, bld({ parts: own, near: near.map(n => ({ ...n, ...x })) })).filter(k => k.a[0] > 19.9 && k.b[0] > 19.9 && k.toq > 0.15 && k.toq < 0.5 && k.b[2] > 5.9).length; expect(chok({})).toBeGreaterThan(0); expect(chok({ skip: true })).toBe(0);
  });
  it('baland qoʻshni yonida: terrasa cheti qoʻshni devoriga ingichkaroq tutashadi; qoʻshnining burchagi faqat ochiq qismida chiziladi', () => {
    const kas = bol([[past, 0, 6], [tepa, 6, 9]]), uy = sur(past, 20), A = siyoh([...hajm(past, 0, 6), ...hajm(tepa, 6, 9)], 13, bld({ parts: kas, near: bol([[uy, 0, 9]]) }));
    const yon = A.filter(k => k.a[0] > 19.9 && k.b[0] > 19.9 && Math.abs(k.a[2] - 6) < 0.05 && Math.abs(k.b[2] - 6) < 0.05 && k.toq > 0.2); expect(yon).toHaveLength(1); expect(yon[0].en).toBeCloseTo(0.75, 6);
    const T = tik(siyoh(hajm(uy, 0, 9), 13, bld({ parts: bol([[uy, 0, 9]]), near: kas }))).filter(k => k.a[0] < 20.01 && k.toq > 0.5); expect(T).toHaveLength(1);   // orqa burchak (20, 12): devor uzluksiz; old burchak (20, 0) kaskad chekingan joyda ochiq
    expect(T[0].a[1]).toBeCloseTo(0, 6); expect([T[0].a[2], T[0].b[2]].sort((x, y) => x - y)).toEqual([6, 9]);
  });
  it('baland qoʻshni devori bilan bitta tekislikda: umumiy balandlikda chok koʻrinadi va bir marta chiziladi', () => {
    const kas = bol([[past, 0, 6], [past, 6, 9]]), uy = bol([[sur(past, 20), 0, 12]]), yon = (x: Partial<FinePart>) => tik(siyoh([...hajm(past, 0, 6), ...hajm(past, 6, 9)], 13, bld({ parts: kas, near: uy.map(n => ({ ...n, ...x })) }))).filter(k => k.a[0] > 19.9 && Math.min(k.a[2], k.b[2]) > 5.9);
    const c = yon({}); expect(c).toHaveLength(2); for (const k of c) { expect(k.en).toBeCloseTo(0.5, 6); expect([k.a[2], k.b[2]].sort((x, y) => x - y)).toEqual([6, 9]); } expect(yon({ skip: true })).toEqual([]);
  });
  it('qoʻshni oldinga chiqib tursa, ichki burchak chizigʻi qoladi', () => {
    const own = bol([[past, 0, 6], [tepa, 6, 9]]), T = tik(siyoh([...hajm(past, 0, 6), ...hajm(tepa, 6, 9)], 13, bld({ parts: own, near: bol([[sur(sq(0, 0, 20, 13), 20, -1), 0, 9]]) }))).filter(k => k.a[0] > 19.9 && k.toq > 0.5);
    expect(T.map(k => `${Math.round(k.a[1])}|${Math.min(k.a[2], k.b[2])}`.replace('-0', '0')).sort()).toEqual(['0|0', '4|6']);
  });
  it('qiya kesilgan hajm: yuza ostidagi pogʻonalar chizilmaydi, yon devor — bitta tekislik, qiya cheti aniq', () => {
    const sl: Slant = { lo: 1, edge: 0, mode: 'qiya' }, zAt = (f: number) => Z[f], T = tierParts(past, 4, slantTiers(past, 4, sl)), W = slantWedge(past, 4, sl, zAt)!, d = T[1].ring.reduce((m, q) => Math.min(m, q[1]), Infinity);
    expect(T).toHaveLength(4); expect(d).toBeCloseTo(3, 6);
    const L = siyoh([...T.flatMap(t => hajm(t.ring, Z[t.f0], Z[t.f1])), ...yuza(W.tris, { wedge: true }, 0.03), ...yuza(W.walls, { wedgeWall: true })]);
    for (const h of [6, 9]) expect(uz(L, h)).toEqual({ tom: 0, ost: 0, qavat: 20 + 2 * (12 - d * (h / 3 - 1)) });   // old devorda chiziq yoʻq: u qiya yuza ostida
    expect(uz(L, 3)).toEqual({ tom: 20, ost: 0, qavat: 20 + 24 }); expect(uz(L, 12).tom).toBeCloseTo(20 + 20 + 3 + 3, 1);
    expect(tik(L)).toHaveLength(4 + 2 * 3); expect(tik(L).every(k => k.a[1] < 0.01 || k.a[1] > 11.99)).toBe(true);   // tik qirralar: toʻrt burchak va orqa burchaklarning yuqori qavatlari
    const q = qiya(L); expect(q.every(k => k.en > 0.9)).toBe(true); expect(q.reduce((s, k) => s + Math.hypot(k.b[0] - k.a[0], k.b[1] - k.a[1], k.b[2] - k.a[2]), 0)).toBeCloseTo(2 * 3 * Math.hypot(3, 3), 1);
  });
  it('tanlangan qiya kesilgan va tizmali binoda koʻk kontur uzilmaydi: qiya qirralar ham koʻk', () => {
    const sl: Slant = { lo: 1, edge: 0, mode: 'qiya' }, W = slantWedge(past, 4, sl, f => Z[f])!, r = sq(0, 0, 40, 12), R = slantRidge(r, 4, { lo: 1, edge: 3, mode: 'siniq' }, f => Z[f])!;
    const kes = () => [...hajm(past, 0, 3, 0x2a6fb0), ...yuza(W.tris, { wedge: true }, 0.03), ...yuza(W.walls, { wedgeWall: true })], tizma = () => [...hajm(r, 0, 3, 0x2a6fb0), ...yuza(R.roof, {}), ...yuza(R.walls, { gable: true })];
    for (const [nom, uy] of [['qiya', kes], ['tizma', tizma]] as const) {
      const kok = qiya(siyoh(uy(), 14, bld({ sel: true }))), hamma = qiya(siyoh(uy())); expect(hamma.length, nom).toBeGreaterThan(1);
      const uzun = (L: Kes[]) => L.reduce((s, k) => s + Math.hypot(k.b[0] - k.a[0], k.b[1] - k.a[1], k.b[2] - k.a[2]), 0); expect(uzun(kok), nom).toBeCloseTo(uzun(hamma), 1); expect(kok.every(k => Math.abs(k.en - 1.7) < 0.01), nom).toBe(true);
      expect(qiya(siyoh([...uy(), ...hajm(sq(90, 0, 5, 5), 0, 3)], 13, bld({ sel: true }))), nom).toEqual([]);   // ostida qora chiziq qolmaydi
    }
  });
  it('qiya yuzaning yon cheti: baland qoʻshni devoriga tutashgan qismi ingichkaroq, ochigʻi — tom cheti kabi aniq', () => {
    const sl: Slant = { lo: 1, edge: 0, mode: 'qiya' }, T = tierParts(past, 4, slantTiers(past, 4, sl)), W = slantWedge(past, 4, sl, f => Z[f])!, own = bol(T.map(t => [t.ring, Z[t.f0], Z[t.f1]]));
    const L = qiya(siyoh([...T.flatMap(t => hajm(t.ring, Z[t.f0], Z[t.f1])), ...yuza(W.tris, { wedge: true }, 0.03), ...yuza(W.walls, { wedgeWall: true })], 13, bld({ parts: own, near: bol([[sur(past, 20), 0, 9]]) }))), yon = (x: number, h: number) => L.filter(k => Math.abs(k.a[0] - x) < 0.01 && Math.abs(Math.max(k.a[2], k.b[2]) - h) < 0.1).map(k => +k.en.toFixed(2));
    for (const h of [6, 9, 12]) expect(yon(0, h), `ochiq tomon, ${h} m`).toEqual([1.05]);
    expect([6, 9, 12].map(h => yon(20, h))).toEqual([[0.75], [0.75], [1.05]]);   // qoʻshni 9 m: undan yuqorisi ochiq
  });
  it('qiya kesilgan binoda qavat soni katta qiya yuzada turadi, ensiz tepa chetida emas', () => {
    const sl: Slant = { lo: 1, edge: 0, mode: 'qiya' }, W = slantWedge(past, 4, sl, f => Z[f])!, out = fineBuilding([...hajm(past, 0, 3), ...yuza(W.tris, { wedge: true }, 0.03), ...yuza(W.walls, { wedgeWall: true })], P, bld(), S.sel), R = out.find(o => o.userData.fineRoof)?.userData.fineRoof as FineRoof; expect(R).toBeTruthy();
    const s = roofSpots(R, past); expect(s).toHaveLength(1); const [x, h, y] = s[0].at; expect(x).toBeGreaterThan(3); expect(x).toBeLessThan(17); expect(y).toBeGreaterThan(2); expect(y).toBeLessThan(8); expect(h).toBeCloseTo(3 + y + 0.08, 4); expect(s[0].n[1]).toBeCloseTo(Math.SQRT1_2, 4);
  });
  it('siniq tizma: karnizdan yuqori devor ham derazali — butun modullar, tom ostiga toʻliq sigʻadigan qavatlar', () => {
    const r = sq(0, 0, 40, 12), sl: Slant = { lo: 1, edge: 3, mode: 'siniq' }, R = slantRidge(r, 4, sl, f => Z[f])!, obj = () => [...hajm(r, 0, 3), ...yuza(R.walls, { gable: true })];
    const oyna = (B: FineBld) => fineBuilding(obj(), P, B, S.sel).find(o => o.userData.gableWin) as THREE.Mesh | undefined, m = oyna(bld())!; expect(m).toBeTruthy();
    const p = m.geometry.getAttribute('position'), W = m.geometry.getAttribute('nzW'), F = m.geometry.getAttribute('nzF'), top = (x: number, y: number) => { let h = -Infinity; for (let i = 0; i < R.walls.length; i += 18) { const [ax, ay, , bx, by, , , , hb] = R.walls.slice(i, i + 9), ha = R.walls[i + 17], L = Math.hypot(bx - ax, by - ay), t = ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / (L * L); if (t > -1e-6 && t < 1 + 1e-6 && Math.hypot(ax + (bx - ax) * t - x, ay + (by - ay) * t - y) < 0.05) h = Math.max(h, ha + (hb - ha) * t); } return h; };
    expect(p.count).toBeGreaterThan(0); expect(p.count % 6).toBe(0);
    for (let i = 0; i < p.count; i++) {
      const L = W.getY(i), n = Math.max(1, Math.floor(L / 3.3 + 0.5)), u = W.getX(i) / (L / n); expect(Math.abs(u - Math.round(u))).toBeLessThan(1e-4);   // deraza kesilmaydi: chet — modul chegarasi
      expect(top(p.getX(i), -p.getZ(i))).toBeGreaterThan(p.getY(i) - 0.02); expect(F.getX(i)).toBeCloseTo(0.4, 6);
    }
    // 2-qavat uzun devorda: tom 0,45 · 40 m da 3 m gacha bukiladi, oʻrtadagi modullar derazasiz qoladi
    const eni = new Set<number>(); for (let i = 0; i < p.count; i++) if (Math.abs(p.getZ(i)) < 0.05 && p.getY(i) < 6.1) eni.add(+p.getX(i).toFixed(2)); expect(Math.min(...eni)).toBeCloseTo(0, 1); expect(Math.max(...eni)).toBeCloseTo(40, 1); expect([...eni].some(x => x > 14 && x < 22)).toBe(false);
    expect(oyna(bld({ up: null }))).toBeUndefined(); expect(oyna(bld({ dim: true }))).toBeUndefined();
    // «Fasad» qadamida pastki qavatlar oynasi shisha rangida — bu yerda ham; boshqa qadamlarda siyoh ohangida
    const shisha = (B: FineBld) => (oyna(B)!.material as THREE.Material).defines?.NZ_GLASS; expect(shisha(bld({ glass: true }))).toBeDefined(); expect(shisha(bld())).toBeUndefined();
    // karniz balandligida qalin chiziq yoʻq: devor davom etadi
    expect(uz(siyoh(obj()), 3).tom).toBeLessThan(1);
  });
  /** sahnadagi qiya tom (`buildOne`): yuzasi, chizigʻi va fronton devorlari; `z` — devor tepasi, `e` — karniz chiqishi, `tg` — nishab */
  const qiyaTom = (ring: P2[], kind: 'ikki' | 'tort' | 'bir' | 'mansard', z: number, e = 0, rise?: number, tg = Math.tan(Math.PI / 6)) => {
    const Q = roofParts(ring, kind, rise)!, K = e ? roofParts(offsetEdges(ring, ring.map(() => -e), true)!, kind, Math.max(...Q.map(q => q.h)) + e * tg)! : Q, w = Q.flatMap(q => q.walls);
    const cheti = e ? offsetEdges(ring, ring.map(() => -e), true)! : ring, o = yuza(K.flatMap(q => q.tris), {}, z - e * tg); for (const x of o) x.userData.pitch = { y: z, ring: cheti }; const f = w.length ? [yuza(w, { front: true }, z)[0]] : []; return [...o, ...f];
  };
  const uy = (x: Partial<FineBld> = {}) => bld({ z: Z.slice(0, 4), ...x }), blok = sq(0, 0, 30, 12), H = 6 * Math.tan(Math.PI / 6);
  it('ikki nishabli tom: karniz, tizma va fronton qirrasi qalin; fronton ostida devor davom etadi — u yerda qalin chiziq yoʻq', () => {
    const L = siyoh([...hajm(blok, 0, 9), ...qiyaTom(blok, 'ikki', 9)], 13, uy());
    expect(uz(L, 9)).toEqual({ tom: 60, ost: 0, qavat: 24 }); expect(uz(L, 9 + H)).toEqual({ tom: 30, ost: 0, qavat: 0 });
    const q = qiya(L); expect(q).toHaveLength(4); expect(q.every(k => k.en > 1)).toBe(true);
  });
  it('karniz chiqib tursa — qalin chiziq uning chetida; devor tepasi tom ostida, u chizilmaydi', () => {
    const dz = 0.6 * Math.tan(Math.PI / 6), L = siyoh([...hajm(blok, 0, 9), ...qiyaTom(blok, 'tort', 9, 0.6)], 13, uy());
    expect(uz(L, 9)).toEqual({ tom: 0, ost: 0, qavat: 0 }); expect(uz(L, 9 - dz)).toEqual({ tom: 2 * (31.2 + 13.2), ost: 0, qavat: 0 });
    const q = qiya(L); expect(q).toHaveLength(4); expect(q.every(k => Math.abs(k.en - 0.75) < 0.01)).toBe(true);   // toʻrt burchakdagi qirra ingichkaroq
    const F = siyoh([...hajm(blok, 0, 9), ...qiyaTom(blok, 'ikki', 9, 0.6)], 13, uy()); expect(uz(F, 9)).toEqual({ tom: 0, ost: 0, qavat: 24 });   // fronton devori karniz ostida ham davom etadi
  });
  it('bir nishabli tom: baland tomondagi devor pastki devorning davomi, uning ikki burchagi ham chiziladi', () => {
    const h = 12 * Math.tan(Math.PI / 18), L = siyoh([...hajm(blok, 0, 9), ...qiyaTom(blok, 'bir', 9)], 13, uy());
    const s = uz(L, 9); expect([s.tom, s.ost]).toEqual([30, 0]); expect(s.qavat).toBeGreaterThan(53); expect(uz(L, 9 + h).tom).toBeCloseTo(30, 1);   // yon devor uchburchagi past burchakda nolga tushadi: 54 m dan 0,6 m kam expect(qiya(L).every(k => k.en > 1)).toBe(true);
    const T = tik(L).filter(k => Math.min(k.a[2], k.b[2]) > 8.9); expect(T.map(k => `${Math.round(k.a[0])}|${Math.round(k.a[1])}`).sort()).toEqual(['0|12', '30|12']); expect(T.every(k => Math.abs(k.en - 0.75) < 0.01)).toBe(true);
  });
  it('mansarda: pastki tik va ustki yotiq nishab orasidagi bukilma koʻrinadi, lekin tom chetidan ingichkaroq', () => {
    const L = siyoh([...hajm(blok, 0, 9), ...qiyaTom(blok, 'mansard', 9)], 13, uy()), b = L.filter(k => Math.abs(k.a[2] - 12) < 0.05 && Math.abs(k.b[2] - 12) < 0.05);
    expect(b).toHaveLength(4); expect(b.every(k => Math.abs(k.en - 0.75) < 0.01 && k.toq > 0.5)).toBe(true); expect(uz(L, 9).tom).toBeCloseTo(84, 1);
  });
  it('yonma-yon ikki seksiyaning yaxlit tomi: chokda bitta ingichka chiziq; past yoki tekis tomli qoʻshni yonida — tom cheti', () => {
    const L = (x: Partial<FinePart>, top = 9, e = 0) => siyoh([...hajm(blok, 0, 9), ...qiyaTom(blok, 'ikki', 9, e)], 13, uy({ parts: bol([[blok, 0, 9]], { pitch: 'ikki' }), near: bol([[sur(blok, 30), 0, top]], { ...x, ...(e ? { cheti: offsetEdges(sur(blok, 30), blok.map(() => -e), true)! } : {}) }) })), yon = (K: Kes[], a: number, b: number) => qiya(K).filter(k => k.a[0] > a && k.a[0] < b).map(k => +k.en.toFixed(2));
    for (const e of [0, 0.6, 1]) { expect(yon(L({ pitch: 'ikki' }, 9, e), 28, 32), `chok, karniz ${e}`).toEqual([0.55, 0.55]); expect(yon(L({ pitch: 'ikki', skip: true }, 9, e), 28, 32)).toEqual([]); expect(yon(L({ pitch: 'ikki' }, 9, e), -2, 2)).toEqual([1.05, 1.05]); }
    // karniz chiqib tursa ham chok devor choki ustida (x = 30), ikki tom ustma-ust tushgan joyning oʻrtasida
    expect(qiya(L({ pitch: 'ikki' }, 9, 1)).filter(k => k.en < 0.6).map(k => [k.a[0], k.b[0]].map(x => +x.toFixed(2)))).toEqual([[30, 30], [30, 30]]);
    for (const x of [{}, { pitch: 'tort' }]) expect(yon(L(x), 29, 31)).toEqual([1.05, 1.05]); expect(yon(L({ pitch: 'ikki' }, 6), 29, 31)).toEqual([1.05, 1.05]);
    expect(uz(L({ pitch: 'ikki' }), 9 + H).tom).toBe(30);   // tizma uzilmaydi
    expect(uz(L({ pitch: 'ikki' }, 9, 1), 9 - Math.tan(Math.PI / 6)).tom).toBeCloseTo(64, 1);   // karniz chizigʻi ham: ikki tomonda 32 m dan
  });
  it('yonma-yon ikki toʻrt nishabli tom, karniz bilan: orasidagi jarlik chizigʻi devor choki ustida, devor tepasi sathida', () => {
    const e = 0.6, cheti = offsetEdges(sur(blok, 30), blok.map(() => -e), true)!, L = siyoh([...hajm(blok, 0, 9), ...qiyaTom(blok, 'tort', 9, e)], 13, uy({ parts: bol([[blok, 0, 9]], { pitch: 'tort' }), near: bol([[sur(blok, 30), 0, 9]], { pitch: 'tort', cheti }) }));
    const j = L.filter(k => Math.abs(k.en - 0.55) < 0.01 && Math.min(k.a[0], k.b[0]) > 28); expect(j).toHaveLength(1);
    expect([j[0].a, j[0].b].sort((a, b) => a[1] - b[1]).map(p => p.map(x => +x.toFixed(2)))).toEqual([[30, 0, 9], [30, 12, 9]]);
    // qirralar jarlikka yetib tugaydi: undan narigi boʻlagi qoʻshni tom bilan bitta tekislikda yotadi; ochiq tomonda karniz burchagigacha boradi
    const uch = qiya(L).map(k => (k.a[2] < k.b[2] ? k.a : k.b).map(x => +x.toFixed(1)).join('|')).sort(); expect(uch).toEqual(['-0.6|-0.6|8.7', '-0.6|12.6|8.7', '30|0|9', '30|12|9']);
    const T = siyoh([...hajm(blok, 0, 9), ...qiyaTom(blok, 'ikki', 9, 1)], 13, uy({ parts: bol([[blok, 0, 9]], { pitch: 'ikki' }), near: bol([[sur(blok, 30), 0, 9]], { pitch: 'ikki', cheti: offsetEdges(sur(blok, 30), blok.map(() => -1), true)! }) })); expect(uz(T, 9 + H).tom).toBe(31);   // tizma ham ikki marta chizilmaydi
  });
  /** `fineSeams` chiziqlari; binolar — [halqa, tepasi, nishabli tomimi] */
  const choklar = (l: [P2[], number, boolean?][]): Kes[] => {
    const V = l.map(([ring, top]) => ({ ring, base: 0, top })), SM = seams(V), g = fineSeams(V.map((p, i) => ({ p, s: SM[i], tom: l[i][2] })), P)!.geometry, p = g.getAttribute('position'), s = g.getAttribute('nzS'), c = g.getAttribute('color'), o: Kes[] = [];
    for (let i = 0; i < p.count; i += 4) o.push({ a: [p.getX(i), -p.getZ(i), p.getY(i)], b: [p.getX(i + 2), -p.getZ(i + 2), p.getY(i + 2)], en: s.getY(i), toq: c.getW(i) }); return o;
  };
  it('choklar: tomda va devorda bitta chiziq, hamma joyda bir xil toʻqlikda; nishabli tomda ustki chiziq tomning oʻzidan', () => {
    const ol = (tom: boolean) => choklar([[blok, 9, tom], [sur(blok, 30), 9, tom]]);
    const t = ol(false); expect(t).toHaveLength(3); expect(tik(t)).toHaveLength(2); expect(ol(true)).toHaveLength(2); expect(tik(ol(true))).toHaveLength(2);
    // pogʻonali va nishabli binolarda (`near`) chok oʻsha qalamda
    const L = siyoh([...hajm(blok, 0, 9), ...qiyaTom(blok, 'ikki', 9)], 13, uy({ parts: bol([[blok, 0, 9]], { pitch: 'ikki' }), near: bol([[sur(blok, 30), 0, 9]], { pitch: 'ikki' }) })), tom = qiya(L).find(k => k.a[0] > 29 && k.a[0] < 31)!, dev = tik(L).find(k => k.a[0] > 29 && k.toq < 0.6)!;
    expect(tom.toq).toBeCloseTo(t.find(k => k.a[2] === k.b[2])!.toq, 2); expect(dev.toq).toBeCloseTo(tik(t)[0].toq, 2);
  });
  it('balandligi har xil seksiyalar: past tomning devorga tutashgan cheti va pastda davom etgan chok — bittadan', () => {
    const teng = tik(choklar([[blok, 9], [sur(blok, 30), 9]]))[0], och = (K: Kes[]) => K.filter(k => Math.abs(k.a[2] - k.b[2]) < 0.05), uz2 = (k: Kes) => [k.a, k.b].map(p => [p[0], p[1], Math.round(p[2])].join('|')).sort();
    const t = choklar([[blok, 9], [sur(blok, 30), 12]]); expect(och(t)).toHaveLength(1); expect(och(t)[0].en).toBeCloseTo(0.75, 6); expect(uz2(och(t)[0])).toEqual(['30|0|9', '30|12|9']);
    expect(tik(t).map(uz2).sort()).toEqual([['30|0|0', '30|0|9'], ['30|12|0', '30|12|9']]); expect(tik(t).every(k => Math.abs(k.toq - teng.toq) < 0.01 && k.en === teng.en)).toBe(true);
    // baland blok uchi past blokning uzun devoriga chetroqdan tutashgan: chizigʻi baland blok qirrasidan olinadi
    const u = choklar([[sq(0, 0, 60, 12), 9], [sq(10, 12, 12, 30), 12]]); expect(och(u)).toHaveLength(1); expect(uz2(och(u)[0])).toEqual(['10|12|9', '22|12|9']); expect(tik(u)).toHaveLength(2);
    // past tom nishabli — uning ustidagi chiziqni tomning oʻzi beradi, devordagi chok qoladi
    const n = choklar([[blok, 9, true], [sur(blok, 30), 12]]); expect(tik(n)).toHaveLength(2);
  });
  it('tanlangan qiya tomli bino: karniz, tizma, fronton va qirralar koʻk, ostida qora chiziq qolmaydi', () => {
    for (const [nom, e] of [['tort', 0.6], ['ikki', 0], ['mansard', 0]] as const) {
      const obj = () => [...hajm(blok, 0, 9, 0x2a6fb0), ...qiyaTom(blok, nom, 9, e)], tepa = (L: Kes[]) => L.filter(k => Math.min(k.a[2], k.b[2]) > 8.5 && k.toq > 0.2).reduce((s, k) => s + Math.hypot(k.b[0] - k.a[0], k.b[1] - k.a[1], k.b[2] - k.a[2]), 0);
      const kok = siyoh(obj(), 14, uy({ sel: true })); expect(tepa(kok), nom).toBeCloseTo(tepa(siyoh([...hajm(blok, 0, 9), ...qiyaTom(blok, nom, 9, e)], 13, uy())), 1); expect(kok.every(k => Math.abs(k.en - 1.7) < 0.01), nom).toBe(true);
      expect(tepa(siyoh([...obj(), ...hajm(sq(90, 0, 5, 5), 0, 3)], 13, uy({ sel: true }))), nom).toBe(0);
    }
  });
  it('mansarda derazachalari: ingichka chiziq, tom cheti qalamida emas; bino tanlansa ham koʻkarmaydi', () => {
    const der = () => { const g = new THREE.BoxGeometry(1.6, 1.7, 1); g.translate(15, 10, -0.5); return [new THREE.Mesh(g, new THREE.MeshLambertMaterial()), kontur(g, 25)].map(o => { o.userData = { roofWin: true }; return o; }); };
    const ich = (L: Kes[]) => L.filter(k => [k.a, k.b].every(q => q[0] > 14 && q[0] < 16 && q[2] > 9.1 && q[2] < 10.9)), obj = (c?: number) => [...hajm(blok, 0, 9, c), ...qiyaTom(blok, 'mansard', 9), ...der()];
    const d = ich(siyoh(obj(), 13, uy())); expect(d).toHaveLength(12); expect(d.every(k => k.en <= 0.55 && k.toq < 0.6)).toBe(true);
    expect(ich(siyoh(obj(0x2a6fb0), 14, uy({ sel: true })))).toEqual([]);
  });
  it('nishabli tomda raqam: baland qoʻshni toʻsgan yuza tanlanmaydi; hammasi toʻsilgan boʻlsa — avvalgidek', () => {
    const R = fineBuilding([...hajm(blok, 0, 9), ...qiyaTom(blok, 'ikki', 9)], P, uy(), S.sel).find(o => o.userData.fineRoof)!.userData.fineRoof as FineRoof, yuzi = (yon: { ring: P2[]; top: number }[]) => roofSpots(R, blok, yon).map(s => Math.sign(s.at[2] - 6)).sort();
    const old = sur(blok, 0, -12), orqa = sur(blok, 0, 12);   // karniz boʻylab ikki tomonda
    expect(yuzi([])).toEqual([-1, 1]); expect(yuzi([{ ring: old, top: 9 }])).toEqual([-1, 1]);   // teng balandlikdagi qoʻshni toʻsmaydi
    expect(yuzi([{ ring: old, top: 24 }])).toEqual([1]); expect(yuzi([{ ring: orqa, top: 24 }])).toEqual([-1]); expect(yuzi([{ ring: old, top: 24 }, { ring: orqa, top: 24 }])).toEqual([-1, 1]);
  });
  it('raqam joyi uchun atrofdan faqat nur yetadigan baland binolar olinadi — natija hamma bino bilan bir xil', () => {
    const R = fineBuilding([...hajm(blok, 0, 9), ...qiyaTom(blok, 'mansard', 9)], P, uy(), S.sel).find(o => o.userData.fineRoof)!.userData.fineRoof as FineRoof, box = sq(12, 4, 5, 4), a = roofSpot(blok, [box]); let kam = 0, farq = 0;
    for (let i = 0; i < 60; i++) {   // 20 bino, tasodifiy emas: joyi va balandligi raqamdan
      const at = (q: number) => ((i * 37 + q * 101) % 97) / 97, P3 = Array.from({ length: 20 }, (_, j) => ({ ring: sq(-150 + 300 * at(j), -150 + 300 * at(j + 31), 8 + 30 * at(j + 7), 8 + 20 * at(j + 11)), top: 6 + 40 * at(j + 53) })).filter(q => q.ring[0][0] > 32 || q.ring[1][0] < -2 || q.ring[0][1] > 14 || q.ring[2][1] < -2); P3.push({ ring: sur(blok, 0, i % 2 ? 12 : -12), top: 8 + i % 30 });
      const yon = tallNear(blok, 9, P3); if (yon.length < P3.length) kam++;
      expect(roofSpots(R, blok, yon)).toEqual(roofSpots(R, blok, P3)); expect(numBack(blok, [{ ring: box, h: 3 }], a, 9, yon)).toEqual(numBack(blok, [{ ring: box, h: 3 }], a, 9, P3));
      if (JSON.stringify(roofSpots(R, blok, yon)) !== JSON.stringify(roofSpots(R, blok))) farq++;
    }
    expect(kam).toBeGreaterThan(40); expect(farq).toBeGreaterThan(0); expect(tallNear(blok, 9, [{ ring: blok, top: 9 }])).toEqual([]);
  });
  it('raqam joyi eslab qolinadi: tom ham, atrof ham oʻzgarmasa qayta hisoblanmaydi; oʻchirilgan bino xotirada qolmaydi', () => {
    const M = new NumMemo<number>(), tom = {}; let n = 0; const ol = (id: string, R: unknown, k: string) => M.get(id, R, k, () => ++n);
    expect([ol('a', tom, 'x'), ol('a', tom, 'x'), ol('b', tom, 'x'), ol('a', tom, 'x')]).toEqual([1, 1, 2, 1]);
    expect([ol('a', {}, 'x'), ol('a', tom, 'y'), ol('a', tom, 'y')]).toEqual([3, 4, 4]);
    M.keep(new Set(['a'])); expect([ol('a', tom, 'y'), ol('b', tom, 'x')]).toEqual([4, 5]);
  });
  it('tom ichida qavat boʻlsa ham raqam qiya yuzada: tom devor tepasidan boshlanadi, derazachalar yuza hisoblanmaydi', () => {
    const g = new THREE.BoxGeometry(1.6, 1.7, 1); g.translate(15, 10, -0.5); const der = new THREE.Mesh(g, new THREE.MeshLambertMaterial()); der.userData.roofWin = true;
    const R = fineBuilding([...hajm(blok, 0, 9), ...qiyaTom(blok, 'ikki', 9, 0, 6), der], P, bld({ z: [0, 3, 6, 9, 12, 15] }), S.sel).find(o => o.userData.fineRoof)?.userData.fineRoof as FineRoof | undefined; expect(R).toBeTruthy();
    expect(R!.tris.length).toBe(9 * 6); expect(R!.edges.length).toBeGreaterThan(0); const s = roofSpots(R!, blok); expect(s).toHaveLength(2); for (const q of s) { expect(q.at[1]).toBeGreaterThan(9.5); expect(q.at[1]).toBeLessThan(15); }
  });
});

describe('Nozik — derazalar', () => {
  /** 20 × 12 m, 3 qavat: `ExtrudeGeometry` — 0-guruh tom va tub, 1-guruh devorlar (har devor 6 uch) */
  const uy = (oynasiz: number[] = [], x: Partial<FineBld> = {}) => {
    const g = new THREE.ExtrudeGeometry(new THREE.Shape([[0, 0], [20, 0], [20, 12], [0, 12]].map(p => new THREE.Vector2(p[0], p[1]))), { depth: 9, bevelEnabled: false }); g.rotateX(-Math.PI / 2);
    if (oynasiz.length) { const G = g.groups.slice(); g.clearGroups(); for (const q of G) { if (q.materialIndex !== 1) { g.addGroup(q.start, q.count, q.materialIndex); continue; } for (let i = 0; i < q.count / 6; i++) g.addGroup(q.start + i * 6, 6, oynasiz.includes(i) ? 2 : 1); } }
    const m = new THREE.Mesh(g, [0, 1, 2].map(() => new THREE.MeshLambertMaterial()));
    const side = g.groups.find(x => x.materialIndex)!.start;
    fineBuilding([m], P, { z: [0, 3, 6, 9], nr: 1, low: { w: 0.86, sill: 0.15, head: 3.2 }, up: { w: 0.4, sill: 0.8, head: 2.4 }, sel: false, dim: false, ...x }, S.sel);
    return { m, w: [0, 1, 2, 3].map(i => +g.attributes.nzF.getX(side + i * 6).toFixed(2)) };
  };
  it('birinchi qavati doʻkon boʻlsa — vitrina kengligida, devor uzunligi va qavat balandligi toʻgʻri', () => {
    const { m, w } = uy(); expect(w).toEqual([0.86, 0.86, 0.86, 0.86]);
    const W = m.geometry.attributes.nzW, L = new Set<number>(); for (let i = 0; i < W.count; i++) if (W.getY(i)) L.add(Math.round(W.getY(i))); expect([...L].sort((a, b) => a - b)).toEqual([12, 20]);
  });
  it('«Fasad» qadamida deraza shisha rangida — yaqindagi geometrik fasad bilan bir xil; boshqa qadamlarda siyoh ohangida', () => {
    const rang = (glass: boolean) => (uy([], { glass }).m.material as THREE.Material[]).map(m => m.defines?.NZ_GLASS !== undefined); expect(rang(true)).toEqual([false, true, false]); expect(rang(false)).toEqual([false, false, false]);
  });
  it('oynasiz bino uchi (alohida material guruhi) derazasiz qoladi, qolgan devorlar derazali', () => {
    const { w } = uy([1, 3]); expect(w).toEqual([0.86, 0, 0.86, 0]);
  });
});

describe('Nozik — tomdagi qavat raqami', () => {
  it('tekis tom: raqam tom ichida, zina va lift ustqurmasidan uzoqda', () => {
    const ring = sq(0, 0, 40, 14), box = sq(17, 4, 6, 6), [x, y] = roofSpot(ring, [box]);
    expect(x).toBeGreaterThan(2); expect(x).toBeLessThan(38); expect(y).toBeGreaterThan(2); expect(y).toBeLessThan(12);
    expect(x < 14 || x > 26).toBe(true);
  });
  it('ensiz yuqori pogʻona: raqam lift ustqurmasi orqasida qolib ketmaydi', () => {
    const ring = sq(0, 0, 50, 3.4), box = sq(22, 0.4, 7, 2.6), [x, y] = roofSpot(ring, [box]); expect(Math.min(Math.abs(x - 22), Math.abs(x - 29))).toBeGreaterThan(6); expect(x < 22 || x > 29).toBe(true);
    expect(y).toBeGreaterThan(1); expect(y).toBeLessThan(2.4); expect(x).toBeGreaterThan(2); expect(x).toBeLessThan(48);
  });
  it('raqamning ikkinchi joyi: faqat lift uyi raqamni toʻsgan tomondan qaralganda; raqam hech bir tomondan yashirinib qolmaydi', () => {
    // sheyderdagi shart: kamera yoʻnalishi `two.n` konusida — rejada burchagi va balandligi boʻyicha
    const ortida = ([x, t, z]: number[], e: THREE.Vector3) => { const lm = Math.hypot(x, z), lw = Math.hypot(e.x, e.z); return e.x * x + e.z * z > (lm - 2) * lw * lm && e.y < t * lw; };
    // etalon-yt dagi burchak seksiya (lift ichki burchakda), toʻgʻri seksiya va kichik tom
    const burchak: P2[] = [[133, 104], [139, 104], [139, 98], [154, 98], [154, 119], [133, 119]], tik = (g: number, b: number) => new THREE.Vector3(Math.cos(g * Math.PI / 180), Math.tan(b * Math.PI / 180), -Math.sin(g * Math.PI / 180));
    for (const [ring, box] of [[burchak, sq(139, 102.5, 5.1, 6.4)], [sq(139, 34.5, 15, 31.7), sq(139, 44.4, 6.7, 5.1)], [sq(0, 0, 18, 18), sq(6, 6.5, 6, 5)]] as [P2[], P2[]][]) {
      const a = roofSpot(ring, [box]), two = numBack(ring, [{ ring: box, h: 2.8 }], a, 30, [])!; expect(two).toBeTruthy(); expect(two.at[1]).toBe(30); let n = 0, k = 0;
      for (let g = 0; g < 360; g += 15) for (const b of [20, 30, 40, 60]) {
        const e = tik(g, b), o = ortida(two.n, e), q: P2 = o ? [two.at[0], -two.at[2]] : a; n++; if (o) k++; if (b > 50) expect(o).toBe(false);
        for (const yon of [-1, 0, 1]) for (const old of [0, 2]) expect(hiddenBy([q[0] + e.z * yon + e.x * old, q[1] + e.x * yon - e.z * old, 30], e, [{ ring: box, top: 32.8 }]), `${g}°, ${b}°, ${yon} m, ${old} m`).toBe(false);   // raqam eni ≈ 2 m, pastki qismi tomda kameraga 2 m yaqin
      }
      expect(k).toBeGreaterThan(0); expect(k / n).toBeLessThan(0.2);
    }
    // qoʻshni baland bino ikkinchi joyni toʻsmaydi; ustqurma yoʻq yoki joy tor boʻlsa — bitta joy
    const ring = sq(0, 0, 60, 15), box = sq(27, 0, 6, 6), a = roofSpot(ring, [box]), yon = a[0] > 30 ? sq(-20, 0, 20, 30) : sq(60, 0, 20, 30), b = numBack(ring, [{ ring: box, h: 3 }], a, 12, [{ ring: yon, top: 24 }])!; expect(b).toBeTruthy();
    const L = Math.hypot(b.n[0], b.n[2]); expect(hiddenBy([b.at[0], -b.at[2], 12], new THREE.Vector3(b.n[0] / L, 0.45, b.n[2] / L), [{ ring: yon, top: 24 }])).toBe(false);
    expect(numBack(burchak, [], roofSpot(burchak, []), 30, [])).toBeNull();
    const tor = sq(0, 0, 14, 7), k = sq(8, 1, 5.5, 5.5); expect(numBack(tor, [{ ring: k, h: 3 }], roofSpot(tor, [k]), 30, [])).toBeNull();
  });
  it('raqam quyosh panellaridan tashqarida turadi; panellar butun tomni qoplasa — ustqurmadan uzoqda, panel ustida', () => {
    const ring = sq(0, 0, 40, 14), box = sq(17, 4, 6, 6), chap = sq(1, 1, 14, 12), [x] = roofSpot(ring, [box], [chap]); expect(x).toBeGreaterThan(24.5);
    const [a, b] = roofSpot(ring, [box], [sq(0.2, 0.2, 39.6, 13.6)]); expect([a, b]).toEqual(roofSpot(ring, [box]));
  });
  it('past seksiya raqami baland qoʻshni ortida qolmaydi: aksonometriyadagidek qaralganda hech tomondan toʻsilmaydi', () => {
    // 160 × 140 m perimetrdan (23.12): 9 qavatli seksiya, chapda 12 qavatli burchak
    const ring = sq(-53, -64, 25, 15), box = [sq(-40.2, -54.7, 2.8, 5.7), sq(-37.3, -55.7, 2.2, 4.4)], y = 29.7, yon = [{ ring: [[-74, -64], [-53, -64], [-53, -49], [-59, -49], [-59, -43], [-74, -43]] as P2[], top: 39.6 }];
    const tosildi = (a: P2, Y: typeof yon, k = 0.7) => Array.from({ length: 24 }, (_, j) => new THREE.Vector3(Math.cos(j * Math.PI / 12), k, Math.sin(j * Math.PI / 12))).filter(d => hiddenBy([a[0], a[1], y], d, Y)).length;
    expect(tosildi(roofSpot(ring, box), yon)).toBeGreaterThan(5);   // qoʻshni aytilmasa — raqam uning yonida
    const a = roofSpot(ring, box, [], yon, y); expect(tosildi(a, yon)).toBe(0);
    const chet = (p: P2) => Math.min(p[0] + 53, -28 - p[0], p[1] + 64, -49 - p[1]); expect(chet(a)).toBeGreaterThan(2.4); for (const b of box) expect(insideRings(a, [b])).toBe(false);
    // ikki yonda baland qoʻshni — oʻrtasiga yaqin; undan past qoʻshni — joyi oʻzgarmaydi
    const ikki = [yon[0], { ring: sq(-28, -64, 25, 15), top: 39.6 }], m = roofSpot(ring, [], [], ikki, y); expect(Math.abs(m[0] + 40.5)).toBeLessThan(3);
    expect(roofSpot(ring, box, [], [{ ring: yon[0].ring, top: 29.7 }], y)).toEqual(roofSpot(ring, box));
  });
  /** ikki nishabli tom: 40 × 12 m, karniz 10 m, tizma 14 m */
  const gable = (): FineRoof => {
    const t = (...p: [number, number, number][]) => p.flat(), S1 = [...t([0, 10, 0], [40, 10, 0], [40, 14, 6]), ...t([0, 10, 0], [40, 14, 6], [0, 14, 6])], S2 = [...t([0, 10, 12], [40, 14, 6], [40, 10, 12]), ...t([0, 10, 12], [0, 14, 6], [40, 14, 6])], G = [...t([0, 10, 0], [0, 14, 6], [0, 10, 12]), ...t([40, 10, 0], [40, 10, 12], [40, 14, 6])];
    return { edges: [[[0, 6], [40, 6]]], tris: [...S1, ...S2, ...G] };
  };
  it('oʻrtasi past siniq tom: raqam chuqur tubida emas, narigi nishabning oʻrtasida — 39° dan qaralganda oldingi devor uni toʻsmaydi', () => {
    const r = sq(0, 0, 40, 15), R = slantRidge(r, 8, { lo: 5, edge: 0, mode: 'siniq' }, f => f * 3)!, tris: number[] = []; for (let i = 0; i < R.roof.length; i += 3) tris.push(R.roof[i], R.roof[i + 2], R.roof[i + 1]);
    const tom = (x: number, y: number) => { let h = -Infinity; for (let i = 0; i < tris.length; i += 9) { const [ax, ah, ay, bx, bh, by, cx, ch, cy] = tris.slice(i, i + 9), d = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy), p = ((by - cy) * (x - cx) + (cx - bx) * (y - cy)) / d, q = ((cy - ay) * (x - cx) + (ax - cx) * (y - cy)) / d; if (p > -1e-6 && q > -1e-6 && p + q < 1 + 1e-6) h = Math.max(h, p * ah + q * bh + (1 - p - q) * ch); } return h; };
    const s = roofSpots({ edges: [[[20, 0], [20, 15]], [[0, 0], [20, 0]], [[20, 0], [40, 0]], [[0, 15], [20, 15]], [[20, 15], [40, 15]]], tris }, r); expect(s).toHaveLength(2);
    for (const { at: [x, h, y], n } of s) {
      expect(h).toBeCloseTo(tom(x, y) + 0.05, 4); expect(Math.abs(y - 6.75)).toBeGreaterThan(2);
      const L = Math.hypot(n[0], n[2]), dx = n[0] / L, dy = -n[2] / L; for (let k = 0.5; k < 20; k += 0.5) expect(tom(x + dx * k, y + dy * k), `${k} m`).toBeLessThan(h + k * Math.tan(39 * Math.PI / 180));
    }
  });
  it('qiya tom: har nishabda bittadan joy, tizmadan va chetdan uzoq, balandligi yuzaning oʻzida; tik toʻsin olinmaydi', () => {
    const s = roofSpots(gable(), sq(0, 0, 40, 12)); expect(s).toHaveLength(2);
    expect(Math.sign(s[0].at[2] - 6)).toBe(-Math.sign(s[1].at[2] - 6)); expect(s[0].n[2]).toBeCloseTo(-s[1].n[2], 6);
    for (const { at: [x, h, y], n } of s) {
      expect(x).toBeGreaterThan(5); expect(x).toBeLessThan(35); expect(Math.abs(y - 6)).toBeGreaterThan(1.5); expect(Math.min(y, 12 - y)).toBeGreaterThan(1.2);
      expect(h).toBeCloseTo(14 - 4 * Math.abs(y - 6) / 6 + 0.05, 6); expect(n[1]).toBeGreaterThan(0.7);
      expect(Math.sign(n[2])).toBe(y < 6 ? 1 : -1);   // y < 6 nishabi janubga (sahnada +z) qaraydi
    }
  });
  it('bir nishabli tomda bitta joy, yuza boʻlmasa — boʻsh', () => {
    const T: FineRoof = { edges: [], tris: [0, 10, 0, 20, 10, 0, 20, 13, 10, 0, 10, 0, 20, 13, 10, 0, 13, 10] };
    expect(roofSpots(T, sq(0, 0, 20, 10))).toHaveLength(1); expect(roofSpots({ edges: [], tris: [] }, sq(0, 0, 20, 10))).toEqual([]);
  });
  it('yozuvni oldidagi baland bino toʻssa — yashirinadi; orqadagi bino toʻsmaydi; tepadan qaralganda doim koʻrinadi', () => {
    const P3 = [{ ring: sq(-10, -30, 20, 10), top: 30 }], cam = new THREE.Vector3(0, 0.6, 1).normalize();   // kamera janubda (−y → +z)
    expect(hiddenBy([0, 0, 1], cam, P3)).toBe(true); expect(hiddenBy([0, -60, 1], cam, P3)).toBe(false); expect(hiddenBy([0, 0, 1], new THREE.Vector3(0, 1, 0), P3)).toBe(false);
  });
});
