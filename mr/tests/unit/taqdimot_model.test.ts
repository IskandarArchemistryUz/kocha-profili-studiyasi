/** 22.12 («Mijozga taqdimot», 1-bosqich): Master reja sahnasidan mijozga koʻrsatiladigan yengil model — chizma belgilarisiz, oʻrni va soni aniq */
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { yengilModel, type Qism } from '../../src/taqdimot/model';
import { eshiklar } from '../../src/taqdimot/eshik';

const lam = (color: number, o: object = {}) => new THREE.MeshLambertMaterial({ color, ...o }), tekis = (color: number, o: object = {}) => new THREE.MeshBasicMaterial({ color, ...o });
const quti = (x: number, m: THREE.Material | THREE.Material[] = lam(0xe3d9c8)) => { const o = new THREE.Mesh(new THREE.BoxGeometry(10, 6, 10), m); o.position.set(x, 3, 0); o.castShadow = true; return o; };
const yuza = (x: number, y: number, order: number, u: object, color = 0xd5e4c4) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(4, 4).rotateX(-Math.PI / 2), tekis(color, { transparent: true, opacity: .5, depthWrite: false })); o.position.set(x, y, 0); o.renderOrder = order; Object.assign(o.userData, u); return o; };
const chiziq = (color = 0x3c3c3c, u: object = {}) => { const o = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(5, 0, 0)]), new THREE.LineBasicMaterial({ color, transparent: true, opacity: .5 })); Object.assign(o.userData, u); return o; };
const sahna = (...o: THREE.Object3D[]) => { const g = new THREE.Group(); g.add(...o); return g; };
const uchb = (q: Qism) => (q.geo.index?.count ?? q.geo.attributes.position.count) / 3 * (q.nusxa?.soni ?? 1);
const tur = (qs: Qism[], t: Qism['tur']) => qs.filter(q => q.tur === t);
const rasm = () => { const t = new THREE.DataTexture(new Uint8Array(4), 1, 1); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / 3, -1 / 3.3); t.offset.set(0, 1 / 3.3); return t; };
/** Labdagi kabi bino: rejasi ring, bitta boʻlak — tom [0] va derazali devor [1] */
const bino = (ring: [number, number][], h: number, map = rasm()) => { const g = new THREE.ExtrudeGeometry(new THREE.Shape(ring.map(p => new THREE.Vector2(p[0], p[1]))), { depth: h, bevelEnabled: false }).rotateX(-Math.PI / 2), w = lam(0xe9e0d1, { map }); w.userData.winMap = map; const o = new THREE.Mesh(g, [lam(0xf6f5f2), w]); o.castShadow = o.receiveShadow = true; return o; };

describe('Taqdimot modeli', () => {
  it('chizma belgilari, yozuvlar va koʻrinmaydigan narsalar olinmaydi', () => {
    const yopiq = sahna(quti(40)); yopiq.visible = false;
    const { qismlar } = yengilModel([sahna(
      quti(0), yopiq, new THREE.Sprite(), new THREE.Points(), new THREE.GridHelper(),
      quti(60, lam(0xffffff, { colorWrite: false })),                       // faqat soya tashlaydigan devor
      yuza(0, .4, 6.6, { entries: 'podyezd' }), yuza(5, .4, 6.6, { fireLane: true }), yuza(9, .4, 5, { limit: true }),
      quti(80, tekis(0xffffff, { map: rasm() })),                           // yerdagi yozuv
      quti(90, tekis(0x8f2f22, { depthTest: false })),                      // hamma narsaning ustidan chiziladigan belgi
      chiziq(0xd9534f, { jointScheme: true }), chiziq(0xa3bd8c, { alleyGrid: true }), chiziq(0x1d1d1b, { entry: true }), chiziq(0xc0392b, { siteLine: true }), chiziq(0xf08c1e),
    )]);
    expect(qismlar.map(q => [q.tur, uchb(q)])).toEqual([['hajm', 12]]);
  });

  it('bir xil qismlar bitta chizishga yigʻiladi, oʻrni, rangi va soni saqlanadi', () => {
    const g = sahna(quti(0, lam(0xff0000)), quti(20, lam(0x00ff00)), quti(-30, lam(0xffffff, { transparent: true, opacity: .45 }))); g.position.y = 2;
    const { qismlar } = yengilModel([g]), [a, b] = tur(qismlar, 'hajm').sort((p, q) => q.shaffof - p.shaffof);
    expect([qismlar.length, uchb(a), uchb(b), a.shaffof, b.shaffof]).toEqual([2, 24, 12, 1, .45]);
    a.geo.computeBoundingBox(); expect(a.geo.boundingBox).toEqual(new THREE.Box3(new THREE.Vector3(-5, 2, -5), new THREE.Vector3(25, 8, 5)));
    const P = a.geo.attributes.position, C = a.geo.attributes.color; for (let i = 0; i < P.count; i++) expect([C.getX(i), C.getY(i)]).toEqual(P.getX(i) < 10 ? [1, 0] : [0, 1]);
  });

  it('yer yuzalari Labdagi tartibda qoladi, turi yozilgan; daha rangi oʻrniga maysa, hovli koʻcha bilan deyarli bir sathda', () => {
    const { qismlar } = yengilModel([sahna(yuza(0, .12, 9.2, { part: 'qatnov' }, 0xc8c6c1), yuza(0, .3, 6, { block: 0, use: 'turar' }, 0xf3d9a4), yuza(9, .3, 6, { block: 1, use: 'maktab' }, 0xf8dc6c), yuza(0, .32, 6.21, { yardOrder: 1 }, 0xf1eee8), yuza(3, .35, 6.24, { yardOrder: 4, yardKind: 'bolalar' }, 0xf0c58a))]);
    const l = tur(qismlar, 'yer'), y = (q: Qism) => +q.geo.attributes.position.getY(0).toFixed(3);
    expect(l.map(q => [q.yuza, q.tartib, uchb(q), q.shaffof])).toEqual([['yashil', 6, 4, 1], ['trotuar', 6.21, 2, 1], ['bolalar', 6.24, 2, 1], ['qatnov', 9.2, 2, 1]]);
    expect(l[0].rang).toBe(0xd5e4c4); expect(l.map(y)).toEqual([.05, .07, .1, .12]);
    expect(l.every(q => !q.soya)).toBe(true);
    const tepalik = yengilModel([sahna(yuza(0, .32, 6.21, { yardOrder: 1 }))], [], true).qismlar[0]; expect(y(tepalik)).toBe(.32);   // relyefda sath tushirilmaydi: yuza tepalik ostida qolib ketmasin
  });

  it('derazalar har devorda butun sonda va har qavatda bittadan; tor boʻlakda deraza yoʻq', () => {
    const { qismlar } = yengilModel([sahna(bino([[0, 0], [20, 0], [20, 10], [2, 10], [0, 8]], 6.6))]), d = tur(qismlar, 'devor')[0], P = d.geo.attributes.position, U = d.geo.attributes.uv, dev = new Map<string, number>(), bosh: number[] = [];
    for (let i = 0; i < P.count; i += 6) { const xs = [0, 1, 2, 3, 4, 5].map(k => P.getX(i + k)), zs = [0, 1, 2, 3, 4, 5].map(k => P.getZ(i + k)), L = Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs)), us = [0, 1, 2, 3, 4, 5].map(k => U.getX(i + k)); bosh.push(Math.min(...us)); dev.set(L.toFixed(1), +(Math.max(...us) - Math.min(...us)).toFixed(3));
      for (let k = 0; k < 6; k++) expect(U.getY(i + k)).toBeCloseTo(P.getY(i + k) / 3.3, 3); }
    expect(Object.fromEntries(dev)).toEqual({ '20.0': 6, '10.0': 3, '18.0': 5, '2.8': 1, '8.0': 2 });
    expect(bosh.every(Number.isInteger)).toBe(true); expect(new Set(bosh).size).toBe(bosh.length);   // rasm surilmaydi; oqshomda yonadigan oynalar har devorda boshqacha
    expect(uchb(d)).toBe(10); expect(tur(qismlar, 'hajm').map(uchb)).toEqual([6]);   // tom va tag — derazasiz
    const tor = yengilModel([sahna(bino([[0, 0], [2, 0], [2, 2], [0, 2]], 3.3))]).qismlar.find(q => q.tur === 'devor')!.geo.attributes.uv; for (let i = 0; i < tor.count; i++) expect(tor.getX(i)).toBe(tor.getX(i - i % 6));
  });

  it('bir xil shakldagi nusxalar birlashadi, daraxt tojlari qaytadi', () => {
    const N = (n: number, c: number, x: number, u: object = {}) => { const o = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), lam(c), n), m = new THREE.Matrix4(); for (let i = 0; i < n; i++) o.setMatrixAt(i, m.compose(new THREE.Vector3(x + i * 6, 5, 0), new THREE.Quaternion(), new THREE.Vector3(3, 3, 3))); o.position.y = 1; o.castShadow = true; Object.assign(o.userData, u); return o; };
    const { qismlar, toj } = yengilModel([sahna(N(3, 0xb7c9a7, 0, { tree: 'crown' }), N(2, 0xb7c9a7, 50, { tree: 'crown' }), N(4, 0x7a6650, 0))]), l = tur(qismlar, 'nusxa');
    expect(l.map(q => q.nusxa!.soni).sort()).toEqual([4, 5]);
    expect(toj).toHaveLength(5); expect(toj[1]).toEqual({ x: 6, h: 6, z: 0, r: 3 });
    const m = new THREE.Matrix4().fromArray(l.find(q => q.nusxa!.soni === 5)!.nusxa!.mat, 3 * 16), p = new THREE.Vector3().setFromMatrixPosition(m); expect(p.toArray()).toEqual([50, 6, 0]);
  });

  it('daraxt toji deraza oldidan ham yumaloq: Lab uzoqdan soddalashtirgan shar oʻrniga silliq shar, kattaligi oʻsha; konus toj oʻz shaklida qoladi', () => {
    const N = (g: THREE.BufferGeometry, n: number, nom = '') => { const o = new THREE.InstancedMesh(g, lam(0xb7c9a7), n), m = new THREE.Matrix4(); for (let i = 0; i < n; i++) o.setMatrixAt(i, m.makeTranslation(i * 6, 5, 0)); o.name = nom; if (!nom) o.userData.tree = 'crown'; return o; };
    const uch = (q: Qism) => q.geo.attributes.position.count, bir = (q: Qism) => uchb(q) / q.nusxa!.soni;
    for (const d of [0, 1]) {
      const [q] = yengilModel([sahna(N(new THREE.IcosahedronGeometry(1, d), 3))]).qismlar, [a] = yengilModel([], [sahna(N(new THREE.IcosahedronGeometry(1, d), 3, 'daraxtlar'))]).qismlar;
      for (const x of [q, a]) { expect(bir(x)).toBeGreaterThan(240); expect(uch(x)).toBeLessThan(240); x.geo.computeBoundingSphere(); expect(x.geo.boundingSphere!.radius).toBeCloseTo(1, 2); }   // uch soni avvalgi 80 yuzli shardan (240) oshmaydi
    }
    const konus = new THREE.ConeGeometry(0.85, 1.9, 6, 1); expect(yengilModel([sahna(N(konus, 2))]).qismlar[0].geo.attributes.position).toBe(konus.attributes.position);
    const kop = yengilModel([], [sahna(N(new THREE.IcosahedronGeometry(1, 0), 2000, 'daraxtlar'))]).qismlar[0]; expect(uchb(kop)).toBeLessThan(300_000);   // katta shahar atrofi telefonda ham yengil
  });

  it('atrof nusxa olinmasdan, alohida belgilanib beriladi', () => {
    const uy = quti(100, lam(0xffffff)); uy.name = 'binolar'; const cheg = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(1, 0, 0)]), new THREE.LineDashedMaterial({ color: 0xe0281e })); cheg.name = 'atrof chegarasi';
    const yol = yuza(50, .1, 3.1, {}, 0x585b62); yol.name = 'yoʻllar';
    const { qismlar } = yengilModel([sahna(quti(0))], [sahna(uy, cheg, yol)]), a = qismlar.filter(q => q.atrof);
    expect(a.map(q => [q.tur, q.tartib])).toEqual([['hajm', 0], ['yer', 3.1]]);
    expect(a[0].geo.attributes.position).toBe(uy.geometry.attributes.position); expect(a[0].joy!.elements[12]).toBe(100); expect(a[1].yuza).toBe('qatnov');
  });

  it('katta loyihada ham chizishlar soni oshmaydi', () => {
    const der = rasm(), g = sahna(...Array.from({ length: 150 }, (_, i) => { const o = bino([[0, 0], [30, 0], [30, 14], [0, 14]], 3.3 * (3 + i % 9), der); o.position.set(i * 137 % 900, 0, i * 71 % 900); return o; }), ...Array.from({ length: 300 }, () => chiziq()));
    const { qismlar } = yengilModel([g]); expect(qismlar.length).toBeLessThanOrEqual(3); expect(qismlar.reduce((s, q) => s + (q.tur === 'chiziq' ? 0 : uchb(q)), 0)).toBe(150 * 12);
  });

  it('kirish eshigi: loyihadagi har kirish nuqtasida bittadan, devorga yopishgan, tashqariga qaragan, yer sathida', () => {
    const hj = [{ id: 'a', r: [[0, 0], [20, 0], [20, 10], [0, 10]] as [number, number][], asos: 0, tepa: 30 }, { id: 'b', r: [[0, 40], [0, 50], [20, 50], [20, 40]] as [number, number][], asos: 0, tepa: 30 }];   // ikkinchisi teskari yoʻnalishda chizilgan
    const qs = eshiklar([[10, 11.5], [21.5, 5], [10, 38.5], [60, 60]], hj, x => x / 10); expect(qs.length).toBeGreaterThan(0);   // toʻrtinchi nuqta yonida bino yoʻq
    for (const q of qs) {
      expect([q.tur, q.nusxa!.soni, q.nusxa!.mat.length]).toEqual(['nusxa', 3, 48]);
      const joy = [0, 1, 2].map(i => { const m = new THREE.Matrix4().fromArray(q.nusxa!.mat, i * 16); return [0, 1].map(z => new THREE.Vector3(0, 0, z).applyMatrix4(m).toArray().map(v => Math.round(v * 100) / 100 + 0)); });
      expect(joy).toEqual([[[10, 1, -10], [10, 1, -11]], [[20, 2, -5], [21, 2, -5]], [[10, 1, -40], [10, 1, -39]]]);
      q.geo.computeBoundingBox(); const { min, max } = q.geo.boundingBox!; expect(min.z).toBeGreaterThan(-1e-3); expect(min.y).toBeGreaterThan(-1e-3); expect(max.y).toBeLessThan(3); expect(max.x - min.x).toBeLessThan(2.8);
    }
    expect(eshiklar([], hj)).toEqual([]);
  });

  it('faqat render kadri uchun hajmlar (odam, mebel) alohida qism: ekranda koʻrsatilmaydi', () => {
    const odam = quti(20, lam(0x8d9096)); odam.userData.faqatRender = true;
    const { qismlar } = yengilModel([sahna(quti(0), quti(40), odam)]); expect(qismlar.map(q => [uchb(q), !!q.faqatRender])).toEqual([[24, false], [12, true]]);
  });
});
