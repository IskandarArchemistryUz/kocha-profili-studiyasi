import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { Ink, fineApt, fineAptInk, fineBuilding, fineColor, fineTrees, groundColor, hiddenBy, offWalls, pen, rim, roofSpot, roofSpots, type FineCtx, type FineRoof } from '../../src/scene/nozik';
import { STYLE2, hexN, luminance, paleHex } from '../../src/scene/styles2';
import { buildUserLayer, paintUserLayer } from '../../src/scene/userlayers3d';
import { frame } from '../../src/core/geo';
import type { ULFeature, UserLayerMeta } from '../../src/core/userlayers';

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

describe('Nozik — derazalar', () => {
  /** 20 × 12 m, 3 qavat: `ExtrudeGeometry` — 0-guruh tom va tub, 1-guruh devorlar (har devor 6 uch) */
  const uy = (oynasiz: number[] = []) => {
    const g = new THREE.ExtrudeGeometry(new THREE.Shape([[0, 0], [20, 0], [20, 12], [0, 12]].map(p => new THREE.Vector2(p[0], p[1]))), { depth: 9, bevelEnabled: false }); g.rotateX(-Math.PI / 2);
    if (oynasiz.length) { const G = g.groups.slice(); g.clearGroups(); for (const q of G) { if (q.materialIndex !== 1) { g.addGroup(q.start, q.count, q.materialIndex); continue; } for (let i = 0; i < q.count / 6; i++) g.addGroup(q.start + i * 6, 6, oynasiz.includes(i) ? 2 : 1); } }
    const m = new THREE.Mesh(g, [0, 1, 2].map(() => new THREE.MeshLambertMaterial()));
    const side = g.groups.find(x => x.materialIndex)!.start;
    fineBuilding([m], P, { z: [0, 3, 6, 9], nr: 1, low: { w: 0.86, sill: 0.15, head: 3.2 }, up: { w: 0.4, sill: 0.8, head: 2.4 }, sel: false, dim: false }, S.sel);
    return { m, w: [0, 1, 2, 3].map(i => +g.attributes.nzF.getX(side + i * 6).toFixed(2)) };
  };
  it('birinchi qavati doʻkon boʻlsa — vitrina kengligida, devor uzunligi va qavat balandligi toʻgʻri', () => {
    const { m, w } = uy(); expect(w).toEqual([0.86, 0.86, 0.86, 0.86]);
    const W = m.geometry.attributes.nzW, L = new Set<number>(); for (let i = 0; i < W.count; i++) if (W.getY(i)) L.add(Math.round(W.getY(i))); expect([...L].sort((a, b) => a - b)).toEqual([12, 20]);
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
  it('raqam quyosh panellaridan tashqarida turadi; panellar butun tomni qoplasa — ustqurmadan uzoqda, panel ustida', () => {
    const ring = sq(0, 0, 40, 14), box = sq(17, 4, 6, 6), chap = sq(1, 1, 14, 12), [x] = roofSpot(ring, [box], [chap]); expect(x).toBeGreaterThan(24.5);
    const [a, b] = roofSpot(ring, [box], [sq(0.2, 0.2, 39.6, 13.6)]); expect([a, b]).toEqual(roofSpot(ring, [box]));
  });
  /** ikki nishabli tom: 40 × 12 m, karniz 10 m, tizma 14 m */
  const gable = (): FineRoof => {
    const t = (...p: [number, number, number][]) => p.flat(), S1 = [...t([0, 10, 0], [40, 10, 0], [40, 14, 6]), ...t([0, 10, 0], [40, 14, 6], [0, 14, 6])], S2 = [...t([0, 10, 12], [40, 14, 6], [40, 10, 12]), ...t([0, 10, 12], [0, 14, 6], [40, 14, 6])], G = [...t([0, 10, 0], [0, 14, 6], [0, 10, 12]), ...t([40, 10, 0], [40, 10, 12], [40, 14, 6])];
    return { edges: [[[0, 6], [40, 6]]], tris: [...S1, ...S2, ...G] };
  };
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
