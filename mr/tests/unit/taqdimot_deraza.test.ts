/** 22.12 («Mijozga taqdimot», 2-bosqich): istalgan derazani bosib, oʻsha joydan manzarani koʻrish — deraza tanlash, qavatlar, kamera oʻrni.
 *  Egasi qarori (22.12): xona va mebel chizilmaydi, ular Binokorga qoladi. */
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import type { XY } from '../../src/core/geo';
import { houseDetail } from '../../src/scene/scene';
import { Derazalar, pogonalar, type Oyna } from '../../src/taqdimot/deraza';
import { derazaJoyi, type Nuqta } from '../../src/taqdimot/joylar';
import { yengilModel, type Toj } from '../../src/taqdimot/model';
import { joyHol, sahnaga, siljish, Tosiq, yol, yonalish } from '../../src/taqdimot/parvoz';
import { bino, derazalar, FH, lam, loyiha, rasm, sahna } from './taq_bino';

const quti = (x0: number, y0: number, x1: number, y1: number): XY[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const A = { id: 'a', r: quti(0, 0, 20, 10), floors: 7 };
const bos = (D: ReturnType<typeof derazalar>, dan: Nuqta, ga: Nuqta) => D.tanla(sahnaga(dan), sahnaga(ga).sub(sahnaga(dan)).normalize());
const yaxlit = (v: number[]) => v.map(x => Math.round(x * 100) / 100 + 0);
/** 20 m li devorda 6 modul: chapdan i-derazaning oʻrtasi */
const ortasi = (i: number) => (i + 0.5) * 20 / 6;

describe('Derazalar roʻyxati chizilgan devorlardan olinadi', () => {
  it('har devorda chizilgani bilan teng deraza: soni, tashqi tomoni, oyna oʻlchami; tor boʻlakda deraza yoʻq', () => {
    const { devor } = yengilModel([sahna(bino([[0, 0], [20, 0], [20, 10], [2, 10], [2, 12], [0, 12]], 2 * 3.3, rasm(), 5, 'b7'))]);
    expect(devor.map(v => [v.bino, +Math.hypot(v.b[0] - v.a[0], v.b[1] - v.a[1]).toFixed(2), v.k]).sort((p, q) => +q[1] - +p[1])).toEqual([['b7', 20, 6], ['b7', 18, 5], ['b7', 12, 4], ['b7', 10, 3]]);
    for (const v of devor) {
      const m: XY = [(v.a[0] + v.b[0]) / 2 + v.n[0] * 0.5, (v.a[1] + v.b[1]) / 2 + v.n[1] * 0.5], ichida = (m[0] > 0 && m[0] < 20 && m[1] > 0 && m[1] < 10) || (m[0] > 0 && m[0] < 2 && m[1] >= 10 && m[1] < 12);
      expect(ichida, 'normal tashqariga').toBe(false); expect(Math.hypot(...v.n)).toBeCloseTo(1, 6); expect(yaxlit([v.z0, v.z1])).toEqual([5, 11.6]); expect(v.oyna).toEqual({ w: 0.55, sill: 0.9, head: 2.4 });
    }
  });
  it('yakka uyda chizilgan har oyna bitta deraza, eshik deraza emas', () => {
    const b = { ...loyiha({ id: 'uy', r: quti(0, 0, 12, 8), floors: 2 }).buildings[0], ayvon: 'old' as const }, m = houseDetail(b, quti(0, 0, 12, 8), 3, 3, [], false)!; m.userData.bid = 'uy';
    const { devor } = yengilModel([sahna(m)]); expect(devor).toHaveLength(2 * (3 + 3 + 2 + 2) - 1);   // 12 m da 3 ta, 8 m da 2 ta; biri eshik
    for (const v of devor) { expect([v.bino, v.k, !!v.tayyor]).toEqual(['uy', 1, true]); expect(yaxlit([Math.hypot(v.b[0] - v.a[0], v.b[1] - v.a[1]), v.z1 - v.z0])).toEqual([1.2, 1.4]); }
    expect([...new Set(devor.map(v => yaxlit([v.z0])[0]))].sort()).toEqual([3.9, 6.9]);
  });
  it('qiya tizmali binoning yuqori qavatlaridagi alohida oynalar ham', () => {
    const g = new THREE.BufferGeometry(), x = 7, P = [[x, 12], [x + 1.6, 12], [x + 1.6, 13.5], [x, 12], [x + 1.6, 13.5], [x, 13.5]].flatMap(([a, h]) => [a, h, -4]); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals();
    const o = new THREE.Mesh(g, lam(0x86a0b0)); o.userData.bid = 'q'; const { devor: [v, ...yana] } = yengilModel([sahna(o)]); expect(yana).toEqual([]);
    expect([v.bino, v.k, !!v.tayyor, yaxlit([v.z0, v.z1])]).toEqual(['q', 1, true, [12, 13.5]]);
  });
});

describe('Derazani bosib tanlash', () => {
  it('bosilgan joydagi derazaning oʻzi: binosi, qavati, oʻrni va qaragan tomoni', () => {
    const D = derazalar(loyiha(A)), o = bos(D, [10, -40, 1.6], [ortasi(2) + 0.4, 0, 3 * FH + 1.5])!;
    expect([o.bino, o.qavat]).toEqual(['a', 4]); expect(yaxlit(o.p)).toEqual(yaxlit([ortasi(2), 0, 3 * FH])); expect(yaxlit(o.n)).toEqual([0, -1]); expect(o.h).toBeCloseTo(FH, 6);
    expect(yaxlit([o.en, o.past, o.ust])).toEqual(yaxlit([0.55 * 20 / 6, 0.9, 2.4]));   // tanlangan oyna ekranda aynan shu oʻlchamda chegaralanadi
  });
  it('orqadagi deraza tanlanmaydi: oldidagi bino, uning tomi va atrofdagi mavjud uy toʻsadi', () => {
    const B = { id: 'b', r: quti(0, -30, 20, -20), floors: 3 }, D = derazalar(loyiha(A, B)), nishon = (q: number): Nuqta => [ortasi(3), 0, (q - 1) * FH + 1.5];
    expect(bos(D, [10, -80, 1.6], nishon(2))?.bino).toBe('b'); expect(bos(D, [10, -45, 26], nishon(7))?.qavat).toBe(7);   // past binoning ustidan koʻrinadi
    expect(bos(D, [10, -45, 16.6], nishon(1))).toBeNull();   // yuqoridan: nur oldidagi binoning tomiga tushadi
    const uy = { ring: quti(-5, -30, 25, -20), top: 12 }; expect(bos(derazalar(loyiha(A), { atrof: [uy] }), [10, -80, 1.6], nishon(2))).toBeNull();
    expect(bos(D, [10, -80, 1.6], [10, -50, 0])).toBeNull(); expect(D.tanla(sahnaga([10, -80, 1.6]), new THREE.Vector3(0, 1, 0))).toBeNull();   // yer, osmon
  });
  it('qoʻshni binoga tutash va 3 metrdan yaqin devorga qaragan deraza tanlanmaydi, ochilgan yuqori qavatlari tanlanadi', () => {
    const yon = (oraliq: number, floors: number) => derazalar(loyiha(A, { id: 'c', r: quti(20 + oraliq, 0, 40 + oraliq, 10), floors })).ustun(sharqiy).map(o => o.qavat), sharqiy = derazalar(loyiha(A)).yaqin('a', 6, [20, 5], [1, 0])!;
    expect(yaxlit(sharqiy.p)).toEqual(yaxlit([20, 5, 5 * FH])); expect(yon(0, 4)).toEqual([5, 6, 7]); expect(yon(2, 4)).toEqual([5, 6, 7]); expect(yon(5, 4)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(bos(derazalar(loyiha(A, { id: 'c', r: quti(22, 0, 40, 10), floors: 7 })), [21, -30, 10], [20, 5, 10])).toBeNull();
  });
  it('qavatlar: shu deraza ustidagi va ostidagi derazalar; pogʻonali binoda yuqorisi ichkarida, stilobat ustida sanoq yerdan', () => {
    const P = derazalar(loyiha({ id: 'p', r: quti(0, 0, 40, 24), floors: 6, tiers: [{ from: 4, inset: 4 }] })), l = P.ustun(bos(P, [20, -40, 1.6], [18, 0, 2])!);
    expect(l.map(o => o.qavat)).toEqual([1, 2, 3, 4, 5, 6]); expect(l.map(o => yaxlit(o.p)[1])).toEqual([0, 0, 0, 4, 4, 4]); for (const o of l) { expect(Math.abs(o.p[0] - l[0].p[0])).toBeLessThan(2.5); expect(yaxlit([o.p[2]])).toEqual(yaxlit([(o.qavat - 1) * FH])); }
    expect(derazalar(loyiha({ id: 's', r: quti(0, 0, 20, 10), floors: 3, z0: 2 })).yaqin('s', 3, [10, 0], [0, -1])!.qavat).toBe(3);
  });
  it('bino kesimida olib tashlangan tomondagi deraza ham, kesilgan yuza ham tanlanmaydi', () => {
    // kesim chizigʻi x = 10 boʻylab: sharqiy yarmi olib tashlangan, kamera sharqda
    const D = derazalar(loyiha(A, { id: 'c', r: quti(-40, 0, -20, 10), floors: 7 })), kes = new THREE.Plane(new THREE.Vector3(-1, 0, 0), 10), qara = (ga: Nuqta) => { const o = sahnaga([60, 5, 30]); return D.tanla(o, sahnaga(ga).sub(o).normalize(), kes); };
    expect(bos(D, [60, 5, 30], [20, 5, 8])?.bino).toBe('a'); expect(qara([20, 5, 8])).toBeNull(); expect(qara([10, 5, 8])).toBeNull(); expect(qara([-20, 5, 8])).toBeNull();   // a binoning kesilgan yuzasi toʻsadi
    expect(qara([-20, 5, 22])?.bino, 'kesilgan binoning ustidan').toBe('c'); expect(D.tanla(sahnaga([12, -8, 8]), sahnaga([-20, 4, 8]).sub(sahnaga([12, -8, 8])).normalize(), kes)?.bino).toBe('c');
  });
});

describe('Tom shakllari', () => {
  const T = [{ from: 3, inset: 3, edge: 0 }, { from: 4, inset: 3, edge: 0, chain: true }], qiya = (mode: string, r = quti(0, 0, 20, 10)) => loyiha({ id: 'q', r, floors: 4, tiers: T, slant: { lo: 2, edge: 0, mode } });
  /** Labdagi tizma oynalari: devor chizigʻi boʻylab, har devorda bittadan, 4-qavatda */
  const oynalar = (r: XY[]) => { const g = new THREE.BufferGeometry(), z = 3 * FH + 0.94; g.setAttribute('position', new THREE.Float32BufferAttribute(r.flatMap((p, i) => { const q = r[(i + 1) % r.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]), N = (t: number, h: number) => [(p[0] + q[0]) / 2 + (q[0] - p[0]) / L * t, h, -(p[1] + q[1]) / 2 - (q[1] - p[1]) / L * t]; return [N(-0.8, z), N(0.8, z), N(0.8, z + 1.4), N(-0.8, z), N(0.8, z + 1.4), N(-0.8, z + 1.4)].flat(); }), 3)); g.computeVertexNormals(); const m = new THREE.Mesh(g, lam(0x86a0b0)); m.userData.bid = 'q'; return yengilModel([sahna(m)]).devor; };
  it('qiya tizmali binoda yuqori oynalar tashqariga qaraydi, bino rejasi qaysi tomonga aylantirib chizilgan boʻlmasin', () => {
    for (const r of [quti(0, 0, 20, 10), quti(0, 0, 20, 10).reverse()]) { const D = new Derazalar(qiya('tizma', r), { devor: oynalar(r) }); for (const [at, n] of [[[10, 0], [0, -1]], [[20, 5], [1, 0]], [[10, 10], [0, 1]], [[0, 5], [-1, 0]]] as [XY, XY][]) { const o = D.yaqin('q', 4, at, n); expect(o && yaxlit([...o.n, o.p[0], o.p[1]]), `${n}`).toEqual(yaxlit([...n, ...at])); } }
  });
  it('qiya kesilgan binoda pogʻona ustini qiya tom yopadi: kamera uchun u toʻliq hajm; pogʻona rejimida terrasa ochiq', () => {
    const b = (mode: string) => pogonalar(qiya(mode)).map(h => yaxlit([h.asos, h.tepa])); for (const m of ['tizma', 'siniq', 'qiya']) expect(b(m), m).toEqual([yaxlit([0, 4 * FH])]); expect(b('pogona')).toHaveLength(3);
  });
  it('tom ichidagi qavat devor emas: tom devor tugagan joydan boshlanadi, orqadagi bino uning chetidan koʻrinadi', () => {
    const B = { id: 'b', r: quti(0, -30, 20, -20), floors: 4, roof: 'ikki', roofF: 1 }, D = derazalar(loyiha(A, B)), [h] = pogonalar(loyiha(B)); expect(yaxlit([h.asos, h.tepa])).toEqual(yaxlit([0, 3 * FH + FH + 1.8]));
    // nur tomning past chetidan, devor tepasidan 1 m balandda oʻtadi; tizmasi (oʻrtasi) ustidan oʻta olmaydi
    const z = 3 * FH + 0.6; expect(D.tanla(sahnaga([-15, -30.2, z]), sahnaga([ortasi(0), 0, z]).sub(sahnaga([-15, -30.2, z])).normalize())?.bino).toBe('a'); expect(bos(D, [10, -60, z], [ortasi(3), 0, z + 1])).toBeNull();
  });
});

describe('Derazadan koʻrinish', () => {
  const D = derazalar(loyiha(A)), o = D.yaqin('a', 5, [10, 0], [0, -1])!;
  const balkon = (o: Oyna, chuq: number) => { const x = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), lam(0xffffff), 1), n = new THREE.Vector3(o.n[0], 0, -o.n[1]); x.setMatrixAt(0, new THREE.Matrix4().compose(sahnaga(o.p).addScaledVector(n, chuq / 2), new THREE.Quaternion(), new THREE.Vector3(2.8, 0.9, chuq))); return yengilModel([sahna(x)]).qismlar; };
  it('kamera odam boʻyida, binodan tashqarida, qarashi devorga tik; yuqori qavatdan hovliga biroz pastga qaraydi', () => {
    const past = derazaJoyi(D.yaqin('a', 1, [10, 0], [0, -1])!, D), j = derazaJoyi(o, D), h = joyHol(j);
    expect(j.oyna).toBe(o); expect(yaxlit(j.p)).toEqual(yaxlit([o.p[0], -0.5, 4 * FH + 1.6])); expect(j.ikki).toBe(true);
    const q = yonalish(h.yaw, 0); expect(yaxlit([q.x, -q.z])).toEqual([0, -1]); expect(yaxlit(j.chiq!.slice(0, 2))).toEqual([0, -1]);
    expect(h.sy).toBeLessThan(-0.1); expect(Math.abs(joyHol(past).sy)).toBeLessThan(0.02);
  });
  it('balkon yoki quyosh toʻsgichi boʻlsa, kamera uning tashqarisida turadi', () => {
    for (const chuq of [0.7, 1.2, 1.5]) { const B = derazalar(loyiha(A), { jism: balkon(o, chuq) }), chet = -derazaJoyi(o, B).p[1]; expect(chet, `${chuq} m`).toBeGreaterThan(chuq); expect(chet).toBeLessThan(chuq + 0.4); expect(derazaJoyi(B.yaqin('a', 3, [10, 0], [0, -1])!, B).p[1], 'balkonsiz qavat').toBeCloseTo(-0.5, 6); }
  });
  it('roʻparadagi binogacha masofa koʻz balandligida; past bino ustidan ochiq', () => {
    const B = derazalar(loyiha(A, { id: 'b', r: quti(-10, -50, 30, -40), floors: 4 })); expect(B.qarshi(B.yaqin('a', 2, [10, 0], [0, -1])!)).toBeCloseTo(40, 1); expect(B.qarshi(B.yaqin('a', 6, [10, 0], [0, -1])!)).toBeNull(); expect(D.qarshi(o)).toBeNull();
    expect(derazalar(loyiha(A), { atrof: [{ ring: quti(-10, -80, 30, -70), top: 30 }] }).qarshi(o)).toBeCloseTo(70, 1);
  });
  it('koʻrinadigan daraxtlar sanaladi: orqadagi, bino toʻsgani va uzoqdagisi kirmaydi', () => {
    const toj = ([[10, -20], [4, -30], [30, -60], [10, 40], [10, -46], [10, -150], [90, -3]] as XY[]).map(([x, y]) => ({ x, h: 6, z: -y, r: 2.4 }));
    const T = derazalar(loyiha(A, { id: 'b', r: quti(5, -44, 15, -38), floors: 9 }), { toj }); expect(T.daraxt(T.yaqin('a', 4, [10, 0], [0, -1])!)).toBe(3);
  });
});

describe('Taqdimot oʻzi ochadigan deraza', () => {
  const B = loyiha({ id: 'a', r: quti(0, 0, 60, 12), floors: 7 }), at: XY = [30, 0], n: XY = [0, -1], tan = (toj: Toj[]) => derazalar(B, { toj }).manzarali('a', 3, at, n)!, siz = tan([]), toj = (x: number, uz: number): Toj => ({ x, h: siz.p[2] + 1, z: uz, r: 3 });
  it('oldini yaqin daraxt toʻssa, shu qavat va shu devordagi yonroq deraza tanlanadi', () => {
    expect(siz).toEqual(derazalar(B).yaqin('a', 3, at, n)); const o = tan([toj(siz.p[0], 8)]), d = Math.abs(o.p[0] - siz.p[0]);
    expect([o.qavat, o.n]).toEqual([3, siz.n]); expect(d).toBeGreaterThan(6); expect(d).toBeLessThanOrEqual(15);
  });
  it('uzoqdagi yoki yonboshdagi daraxt tanlovni oʻzgartirmaydi; hamma joy bir xil toʻsilgan boʻlsa — eng yaqini', () => {
    expect(tan([toj(siz.p[0], 60), toj(siz.p[0] + 20, 4)])).toEqual(siz); expect(tan(Array.from({ length: 41 }, (_, i) => toj(siz.p[0] + (i - 20) * 60 / 18, 8)))).toEqual(siz);
  });
});

describe('Qavatdan qavatga', () => {
  it('kamera balkon plitasini aylanib oʻtadi, derazadan derazaga 2 soniyagacha', () => {
    const D = derazalar(loyiha(A)), [q3, q4, q7] = [3, 4, 7].map(q => D.yaqin('a', q, [10, 0], [0, -1])!), hol = (o: Oyna, chet: number) => { const j = derazaJoyi(o, D); return joyHol({ ...j, p: [j.p[0], -chet, j.p[2]] }); };
    for (const [a, b, T] of [[hol(q3, 0.5), hol(q4, 1.35), 1], [hol(q4, 1.35), hol(q3, 0.5), 1], [hol(q3, 0.5), hol(q7, 1.65), 2]] as const) {
      const y = siljish(a, b); expect(y.T).toBeLessThanOrEqual(T); expect(y.at(0).p.distanceTo(a.p)).toBeLessThan(1e-6); expect(y.at(1).p.distanceTo(b.p)).toBeLessThan(1e-6);
      for (let t = 0; t <= 1; t += 0.01) { const { p } = y.at(t), sath = Math.abs(p.y / FH - Math.round(p.y / FH)) * FH; if (sath < 0.35 && t > 0.02 && t < 0.98) expect(p.z, `${p.y.toFixed(1)} m da`).toBeGreaterThan(1.55); }
    }
  });
  it('pogʻonali binoda yuqori qavat derazasi oldi ochiq: pastki pogʻonaning tomi ustida ham kamera binoga tegmaydi', () => {
    const d = loyiha({ id: 'p', r: quti(0, 0, 40, 24), floors: 6, tiers: [{ from: 4, inset: 4 }] }), D = derazalar(d), T = new Tosiq(pogonalar(d)), j = derazaJoyi(D.yaqin('p', 5, [20, 4], [0, -1])!, D);
    expect(T.bino(sahnaga(j.p), 0.3)).toBe(false); expect(T.bino(sahnaga([20, 2, 2 * FH]), 0.3), 'pastki pogʻona ichi').toBe(true); expect(T.bino(sahnaga([20, 12, 5 * FH]), 0.3), 'yuqori pogʻona ichi').toBe(true);
  });
});

describe('Loyiha atrofidagi mavjud binolar', () => {
  // fasad roʻparasida, 20 m narida: keng va loyihadagi binodan ikki baravar baland
  const qoshni = [{ ring: quti(-30, -34, 50, -20), top: 45 }], d = loyiha(A), D = derazalar(d, { atrof: qoshni }), T = new Tosiq(pogonalar(d), [], () => 0, qoshni);
  it('koʻchadan derazaga uchganda kamera qoʻshni bino ichidan oʻtmaydi', () => {
    const y = yol({ p: sahnaga([10, -60, 1.6]), yaw: 0, pit: 0, tv: 0.5, sy: 0, uz: 0 }, joyHol(derazaJoyi(D.yaqin('a', 3, [10, 0], [0, -1])!, D)), T);
    for (let t = 0; t <= 1; t += 0.01) { const { p } = y.at(t); if (p.y < 45 && p.x > -30 && p.x < 50 && -p.z > -34 && -p.z < -20) expect.fail(`${Math.round(t * 100)} % da qoʻshni bino ichida`); }
  });
  it('«tomlar ustida» degani loyiha tomlariga qarab, qoʻshni minoraga qarab emas', () => { expect(T.tepa).toBe(new Tosiq(pogonalar(d)).tepa); });
});
