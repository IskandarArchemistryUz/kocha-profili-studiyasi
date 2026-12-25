import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { otishQamrov, buildAxo, axoLG, ortaTur, type AxoSection } from '../../src/kochasoz/axo3d';
import { konturQur } from '../../src/kochasoz/uch/kontur';
import { kozBosh, kozJoy, kozKadr, kozQur, KOZ } from '../../src/kochasoz/uch/koz';
import { MEBEL, buildMebel, type MebelKind } from '../../src/kochasoz/uch/mebel';
import { ODAM, buildOdam, type OdamKind } from '../../src/kochasoz/uch/odam';

/** Koʻchasoz «3D» koʻrinishi — qabul testi (24.12.2026, egasi soʻrovi: bekat, oʻtish joyi, skameyka, odamlar) */
const sahna = (els: AxoSection['els']): THREE.Scene => buildAxo({ els, rl: els.reduce((a, e) => a + e[1], 0), bL: 0, bR: 0 }, 'rangli').scene;
const nomlar = (s: THREE.Scene, k: 'mebel' | 'odam' | 'transport'): string[] => { const o: string[] = []; s.traverse(e => { if (e.userData[k]) o.push(String(e.userData[k])); }); return o; };
const BRT: AxoSection['els'] = [['piy', 3], ['yash', 2, { daraxt: true, orin: true }], ['qat', 3.5], ['med', 4, { bekat: true }], ['bus', 3.75], ['bus', 3.75], ['med', 4, { bekat: true }], ['qat', 3.5], ['piy', 3]];

describe('Koʻchasoz 3D', () => {
  it('oʻrtadagi bekat: BRT ≥ 4 m, tramvay ≥ 3 m; sigʻmasa yoki yonida transport boʻlmasa — yoʻq', () => {
    expect(ortaTur(BRT, 3)).toEqual(['brt', 1]); expect(ortaTur(BRT, 6)).toEqual(['brt', -1]);
    expect(ortaTur([['med', 3, { bekat: true }], ['tram', 3.5]], 0)).toEqual(['trambekat', 1]);
    expect(ortaTur([['med', 3.5, { bekat: true }], ['bus', 3.75]], 0)).toBeNull();
    expect(ortaTur([['med', 5, { bekat: true }], ['qat', 3.5]], 0)).toBeNull(); expect(ortaTur([['med', 5], ['bus', 3.75]], 0)).toBeNull();
  });
  it('oʻrtadagi bekatga ikki uchidan piyoda oʻtish joyi bor: uchastka uzayadi, svetoforlar qoʻyiladi', () => {
    expect(axoLG(BRT)).toBe(52); expect(axoLG([['piy', 3], ['qat', 3.5]])).toBe(40);
    const m = nomlar(sahna(BRT), 'mebel'); expect(m.filter(x => x === 'brt')).toHaveLength(2); expect(m.filter(x => x === 'svetofor').length).toBeGreaterThanOrEqual(4);
  });
  it('yoʻl chetidagi bekat: yoʻlak ≥ 3,4 m boʻlsa — issiq iqlim uchun pavilyon, aks holda ixcham pavilyon', () => {
    expect(nomlar(sahna([['piy', 4], ['bus', 3.75, { bekat: true }], ['qat', 3.5], ['piy', 3]]), 'mebel')).toContain('iqlim');
    const m = nomlar(sahna([['piy', 2.5], ['bus', 3.75, { bekat: true }], ['qat', 3.5], ['piy', 3]]), 'mebel'); expect(m).toContain('bekat'); expect(m).not.toContain('iqlim');
  });
  it('grafika oʻchirilsa, odam, velosipedchi va transport chizilmaydi', () => {
    const E = (v: boolean): AxoSection['els'] => [['piy', 3, { odam: v }], ['velo', 2, { velochi: v }], ['qat', 3.5, { mashina: v }], ['bus', 3.75, { avtobus: v }]];
    expect(nomlar(sahna(E(true)), 'odam').length).toBeGreaterThan(5); expect(nomlar(sahna(E(false)), 'odam')).toHaveLength(0);
  });
  it('parklet avtoturargoh oʻrniga qoʻyiladi: 3D da bor va ustiga mashina tushmaydi', () => {
    const els: AxoSection['els'] = [['piy', 3], ['park', 2.5, { mashina: true }], ['qat', 3.5, { mashina: false }], ['piy', 3]], S = buildAxo({ els, rl: 12, bL: 0, bR: 0, PL: [{ t: 'parklet', z: 1, y: 15, l: 6 }] }, 'rangli').scene; S.updateMatrixWorld(true);
    expect(nomlar(S, 'mebel')).toContain('parklet');
    const kuz: number[] = []; S.traverse(e => { if (e.name === 'shina') kuz.push(new THREE.Box3().setFromObject(e).getCenter(new THREE.Vector3()).z); });
    expect(kuz.length).toBeGreaterThan(2); expect(kuz.every(z => z < 13 || z > 23)).toBe(true);
  });
  it('rejaga qoʻyiladigan har bir element 3D da ham chiziladi', () => {
    const T: [string, string, number, string][] = [['shpalera', 'yash', 8, 'shpalera'], ['buta', 'yash', 3, 'buta'], ['pavilyon', 'front', 6.6, 'pavilyon'], ['peshtaxta', 'front', 2.1, 'peshtaxta'], ['kiosk', 'front', 3, 'kiosk'], ['yuklash', 'park', 8, 'yuk'], ['taksi', 'park', 6, 'taksibelgi'], ['samokat', 'mebel', 4, 'samokat'], ['terrasa', 'front', 6, 'kafe'], ['velopark', 'yash', 5, 'velo'], ['orindiq', 'yash', 2, 'skameyka'], ['axlat', 'mebel', 0.6, 'urna'], ['gul', 'front', 1, 'vazon'], ['bekat', 'park', 10, 'bekat'], ['parklet', 'park', 6, 'parklet'], ['daraxt', 'yash', 2.5, 'panjara']];
    for (const [t, zona, l, model] of T) { const S = buildAxo({ els: [['piy', 3], [zona, 3], ['qat', 3.5], ['piy', 3]], rl: 12.5, bL: 0, bR: 0, PL: [{ t, z: 1, y: 10, l }] }, 'rangli').scene; expect(nomlar(S, 'mebel'), t).toContain(model); if (t === 'taksi' || t === 'yuklash') expect(nomlar(S, 'transport'), t).toContain(t === 'taksi' ? 'taksi' : 'furgon'); }
  });
  it('kuzatuvchi tomondagi bino shaffof va toʻliq balandlikda; narigi tomondagi — yaxlit', () => {
    for (const near of [true, false]) { const S = buildAxo({ els: [['piy', 3], ['qat', 3.5], ['piy', 3]], rl: 9.5, bL: 5, bR: 5 }, 'rangli', near).scene, p: THREE.Object3D[] = []; S.traverse(o => { if (o.name === 'shaffof') p.push(o); });
      expect(p).toHaveLength(1); const b = new THREE.Box3().setFromObject(p[0]); expect(b.max.y).toBeCloseTo(16, 1); expect(b.min.x > 5).toBe(near); }
  });
  it('kontur: har mashina, odam va mebel alohida; daraxt va yer konturga kirmaydi', () => {
    const S = sahna([['piy', 3], ['yash', 3, { daraxt: true }], ['qat', 3.5], ['piy', 3]]), n = nomlar(S, 'odam').length + nomlar(S, 'mebel').length + nomlar(S, 'transport').length, K = konturQur(S);
    expect(K.mats.length - 2).toBe(n); expect(K.juft.length).toBeGreaterThan(n);
  });
  it('koʻz balandligi: har kuzatuvchi oʻz zonasida, harakat yoʻnalishi tomonida; zona boʻlmasa mosi olinadi', () => {
    const sec: AxoSection = { els: [['piy', 3], ['velo', 2], ['qat', 3.5], ['qat', 3.5], ['velo', 2], ['piy', 3]], rl: 17, bL: 3, bR: 3 };
    expect([3, 4, 5, 6].map(k => kozJoy(sec, k as 3).zona)).toEqual(['piy', 'piy', 'velo', 'qat']);
    for (const k of [3, 4, 5, 6] as const) expect(kozJoy(sec, k).x).toBeGreaterThan(8.5);
    expect([3, 4, 5, 6].map(k => KOZ[k as 3].m)).toEqual([1.6, 1, 1.45, 1.15]);
    expect(kozJoy({ ...sec, els: [['piy', 3], ['qat', 7], ['piy', 3]], rl: 13 }, 5).zona).toBe('qat');
  });
  it('koʻz balandligi: koʻcha davom etadi, ikkala bino yaxlit, kuzatuvchi hech narsaning ichida turmaydi', () => {
    const sec: AxoSection = { els: [['piy', 3], ['qat', 3.5], ['qat', 3.5], ['piy', 3]], rl: 13, bL: 4, bR: 4 }, S = buildAxo(sec, 'rangli', null).scene, K = kozQur(S, sec, new THREE.Color('#fff')), cam = new THREE.PerspectiveCamera();
    let sh = 0; S.traverse(o => { if (o.name === 'shaffof') sh++; }); expect(sh).toBe(0);
    const b = new THREE.Box3().setFromObject(S); expect(b.min.z).toBeLessThan(-70); expect(b.max.z).toBeGreaterThan(110);
    for (const k of [3, 4, 5, 6] as const) { const j = kozJoy(sec, k); cam.position.set(j.x, j.y + KOZ[k].m, kozBosh(K, j.x)); kozKadr(K, cam); for (const n of K.narsa) if (n.o.visible && n.tur !== 'daraxt') expect(n.b.containsPoint(cam.position)).toBe(false); }
  });
  it('oʻtish joyi trotuardan trotuargacha uzluksiz: gazon yoʻq, bordyur zinasi yoʻq, ustida mashina va daraxt turmaydi', () => {
    const G: AxoSection['els'][] = [
      [['front', 3], ['piy', 3], ['yash', 3, { daraxt: true, orin: true, buta: true }], ['mebel', 0.6, { fonar: true }], ['park', 2.5, { mashina: true }], ['qat', 3.5, { zebra: true }], ['med', 4, { daraxt: true, fonar: true }], ['qat', 3.5, { zebra: true }], ['park', 2.5, { mashina: true }], ['mebel', 0.6], ['yash', 3, { daraxt: true }], ['piy', 3]],
      [['piy', 3], ['velo', 1.8], ['yash', 2, { daraxt: true }], ['bus', 3.75], ['qat', 3.25, { zebra: true }], ['tram', 6], ['qat', 3.25, { zebra: true }], ['velo', 1.8], ['piy', 3]], [['piy', 3], ['qat', 3.5, { zebra: true }], ['qat', 3.5], ['piy', 3]]];
    for (const els of G) {
      const rl = els.reduce((a, e) => a + e[1], 0), S = buildAxo({ els, rl, bL: 0, bR: 0 }, 'rangli').scene, q = otishQamrov(els)!, yer: THREE.Object3D[] = [], ustida: string[] = []; S.updateMatrixWorld(true);
      S.children[0].children.forEach(o => { const u = o.userData; if (u.mebel || u.odam || u.transport || u.daraxt) { const b = new THREE.Box3().setFromObject(o); if (!u.odam && (u.daraxt ? o.position.z > 1.5 && o.position.z < 5.5 : b.max.z > 1.6 && b.min.z < 5.4) && b.max.x > 6 && b.min.x < rl - 3) ustida.push(String(u.mebel ?? u.transport ?? 'daraxt')); } else if ((o as THREE.Mesh).isMesh) yer.push(o); });
      expect(ustida).toEqual([]);
      const x0 = els.slice(0, q.a + 1).reduce((a, e) => a + e[1], 0) - 1, x1 = els.slice(0, q.b).reduce((a, e) => a + e[1], 0) + 1, R = new THREE.Raycaster(); let old: number | null = null;
      for (let x = x0; x <= x1; x += 0.1) { R.set(new THREE.Vector3(x + 0.003, 5, 3.52), new THREE.Vector3(0, -1, 0)); const h = R.intersectObjects(yer, false)[0], c = '#' + ((h.object as THREE.Mesh).material as THREE.MeshStandardMaterial).color.getHexString(); expect(c, `x=${x.toFixed(1)}`).not.toBe('#a5cc80'); if (old !== null) expect(Math.abs(h.point.y - old), `x=${x.toFixed(1)}`).toBeLessThan(0.075); old = h.point.y; }
    }
  });
  it('bekat tablosi va kozirogi osti piyoda boshidan baland; old tomonda (yon devorlar orasida) toʻsiq yoʻq', () => {
    const g = buildMebel('iqlim'), v = new THREE.Vector3(); let past = 9; g.updateMatrixWorld(true);
    g.traverse(o => { const m = o as THREE.Mesh; if (!m.isMesh) return; const p = m.geometry.attributes.position; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld); if (Math.abs(v.x) < 3.2 && v.z > 0.2 && v.z < 1.7 && v.y > 0.05) past = Math.min(past, v.y); } });
    expect(past).toBeGreaterThanOrEqual(2.2);
  });
  it('har model quriladi, NaN yoʻq, yerdan pastga tushmaydi', () => {
    const ko = (g: THREE.Object3D): void => { const b = new THREE.Box3().setFromObject(g); expect(Number.isFinite(b.min.y + b.max.y + b.min.x + b.max.z)).toBe(true); expect(b.min.y).toBeGreaterThan(-0.06); };
    (Object.keys(MEBEL) as MebelKind[]).forEach(k => ko(buildMebel(k))); (Object.keys(ODAM) as OdamKind[]).forEach(k => { for (let v = 0; v < 6; v++) ko(buildOdam(k, v)); });
  });
});
