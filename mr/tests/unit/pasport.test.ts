import { describe, it, expect } from 'vitest';
import { tashqiYollar } from '../../src/scene/streets3d';
import type { XY } from '../../src/core/geo';
import { pasport, hintBilan, suvEn, MAX_HINT, TOZA } from '../../src/core/pasport';
import { belgi, yuzaTuri, tozala, maketBelgisi, bargToj, OSMON } from '../../src/scene/tozakadr';
import { cleanLimit, type Limit } from '../../src/core/limits';
import * as THREE from 'three';

const kocha = (profile: string) => ({ id: profile, axis: [[69, 41], [69.01, 41]], profile }) as never;
const suv = (x: object = {}): Limit => ({ id: 'k', kind: 'suv', status: 'saqlanadi', src: 'qolda', axis: [[69, 41], [69.01, 41]], suv: { t: 'kanal', ...x } }) as Limit;
const doc = (st: string[], limits: Limit[] = []) => ({ streets: st.map(kocha), garages: [], limits });

describe('loyiha pasporti (22.12): modelga nima bor va nima yoʻqligi', () => {
  it('parkovkasiz koʻcha — parkovka taqiqlanadi; parkovkali profil — faqat oʻsha tasmada', () => {
    expect(pasport(doc(['mahalla-15']), [])).toContain('NO PARKING');
    const t = pasport(doc(['mahalla-15', 'turar-20']), ['parkovka']);
    expect(t).not.toContain('NO PARKING'); expect(t).toContain('ONLY in the mid grey parking lanes'); expect(t).toContain('parking lane 2.5');
  });
  it('kanal: ochiq — suv va eni; usti yopiq — suv yoʻq; buziladigan — umuman yoʻq', () => {
    expect(pasport(doc([], [suv()]), [])).toContain('canal about 5 m wide');
    expect(pasport(doc([], [suv({ en: 8 })]), [])).toContain('canal about 8 m wide');
    expect(pasport(doc([], [suv({ yopiq: true })]), [])).toContain('covered underground channel');
    expect(pasport(doc([], [{ ...suv(), status: 'buziladi' }]), [])).toContain('No water');
    expect(suvEn(suv())).toBe(5);
  });
  // 22.12 AI sinovi (dron): yonma-yon ikki kanal bitta keng kanalga qoʻshilib, boʻsh maysaga daraxt ekilgan, uzoqda koʻprik paydo boʻlgan
  it('bir nechta kanal: har biri alohida va oʻz enida, orasi maysa; bitta kanalda bu gap yoʻq', () => {
    const G = 'every blue strip is a separate canal: never merge or widen them, keep the lawn between';
    expect(pasport(doc([], [suv(), { ...suv(), id: 'k2' }]), [])).toContain(G);
    expect(pasport(doc([], [suv()]), [])).not.toContain(G);
  });
  // oʻsha sinov: parkovka bir koʻchada bor, lekin model uni parkovkasiz koʻchaga ham qoʻygan
  it('parkovka faqat baʼzi koʻchalarda boʻlsa, qolgan koʻchada mashina turmasligi aytiladi', () => {
    const G = 'streets without that strip have none, only a few moving cars';
    expect(pasport(doc(['mahalla-15', 'turar-20']), [])).toContain(G);
    expect(pasport(doc(['turar-20']), [])).not.toContain(G);
  });
  it('kanal koʻcha tagidan quvurda oʻtadi, qoʻshimcha koʻprik va daraxt taqiqlanadi', () => {
    const t = pasport(doc(['mahalla-15'], [suv()]), ['yashil']);
    expect(t).toContain('in culverts under the level streets'); expect(t).toContain('extra trees, bridges'); expect(t).toContain('open where no tree is shown');
  });
  // 2-sinov: oq fon oʻrniga model oʻylab topilgan binolar, sim oʻrniga yoʻl ustida toʻsin chizgan
  it('chegara tashqarisi — boʻsh oʻtloq, unda hech narsa qurilmagan', () => {
    expect(pasport(doc([]), ['tashqi'])).toContain('open grassland outside the site, nothing built there');
  });
  // 24.12 (egasi): qush parvozida daraxtlar shar, qoʻshni binolar oq quti boʻlib chiqqan — pasport belgilar maʼnosini aytmagan
  it('shar daraxt va derazasiz qoʻshni bino — belgi, renderda haqiqiy daraxt va bino boʻladi; kadrda boʻlmasa bu gap yoʻq', () => {
    const t = pasport(doc(['mahalla-15']), ['daraxt', 'atrof', 'tashqi']);
    expect(t).toContain('grow a real mature plane, elm or maple'); expect(t).toContain('just completed new housing'); expect(t).toContain('never blank volumes');
    expect(t).toContain('new buildings, text'); expect(t).not.toContain('neighbouring buildings'); expect(t).not.toContain('nothing built there');
    const y = pasport(doc(['mahalla-15']), ['tashqi']);
    expect(y).not.toContain('TREES:'); expect(y).not.toContain('SIMPLE BLOCKS'); expect(y).toContain('neighbouring buildings');
  });
  it('uzun kadr tavsifi (balkon, 870 belgi) bilan ham taqiqlar va daraxt izohi sigʻadi', () => {
    const t = hintBilan('x'.repeat(870) + '.', doc(['mahalla-15']), ['daraxt', 'atrof', ...Object.keys(TOZA)]);
    expect(t.length).toBeLessThanOrEqual(MAX_HINT); expect(t).toContain('DO NOT ADD'); expect(t).toContain('grow a real mature plane, elm or maple');
  });
  it('elektr simi — faqat ingichka sim, yoʻl ustida toʻsin emas', () => {
    const elu = { id: 'e', kind: 'elu', status: 'saqlanadi', src: 'qolda', axis: [[69, 41], [69.01, 41]], poles: [[69, 41]] } as unknown as Limit;
    expect(pasport(doc([], [elu]), [])).toContain('thin wires only, no beam or gantry over the road');
  });
  it('server chegarasi: hint + pasport ≤ 1500, kadr tavsifi butun, gap yarmida kesilmaydi, muhimi qoladi', () => {
    const h = 'x'.repeat(870) + '.', t = hintBilan(h, doc(['mahalla-15', 'turar-20', 'tuman-40']), Object.keys(TOZA));
    expect(t.length).toBeLessThanOrEqual(MAX_HINT); expect(t.startsWith(h)).toBe(true); expect(t.endsWith('.')).toBe(true);
    expect(t).toContain('Parked cars ONLY'); expect(t).toContain('DO NOT ADD');
  });
  it('suv.yopiq va suv.en fayldan oʻqilganda saqlanadi, buzuq qiymat tashlanadi', () => {
    expect(cleanLimit(suv({ q: 2, yopiq: true, en: 7.5 }))!.suv).toEqual({ t: 'kanal', q: 2, yopiq: true, en: 7.5 });
    expect(cleanLimit(suv({ yopiq: 'ha', en: -3 }))!.suv).toEqual({ t: 'kanal' });
  });
});

describe('toza kadr: belgilar yashirinadi, yuzalar aniq rangda, keyin hammasi qaytadi', () => {
  it('belgi va yuza turi', () => {
    expect(belgi({ limit: true })).toBe(true); expect(belgi({ limit: true, poles: 'e1' })).toBe(false); expect(belgi({ limit: true, sim: 'e1' })).toBe(false);
    expect(belgi({ entries: 'podyezd' })).toBe(true); expect(belgi({ entries: 'podyezd' }, true)).toBe(false); expect(belgi({ entries: 'arka' }, true)).toBe(true);
    expect(yuzaTuri({ part: 'qatnov' })).toBe('qatnov'); expect(yuzaTuri({ part: 'chiziq' })).toBeNull(); expect(yuzaTuri({ yardOrder: 4, yardKind: 'bolalar' })).toBe('bolalar'); expect(yuzaTuri({ tree: 'crown' })).toBeNull();
  });
  it('maket belgisi: loyiha va atrof daraxti, atrof binosi; boʻsh qatlam va boshqa narsa — yoʻq', () => {
    const g = () => new THREE.PlaneGeometry(1, 1), I = (n: number) => new THREE.InstancedMesh(g(), new THREE.MeshBasicMaterial(), n), nom = <T extends THREE.Object3D>(o: T, name: string): T => { o.name = name; return o; };
    const loy = I(2); loy.userData.tree = 'crown';
    expect(maketBelgisi(loy)).toBe('daraxt'); expect(maketBelgisi(nom(I(3), 'daraxtlar'))).toBe('daraxt'); expect(maketBelgisi(nom(new THREE.Mesh(g()), 'binolar'))).toBe('atrof');
    expect(maketBelgisi(nom(I(0), 'daraxtlar'))).toBeNull(); expect(maketBelgisi(new THREE.Mesh(g()))).toBeNull();
    const S = new THREE.Scene(); S.add(loy, nom(new THREE.Mesh(g(), new THREE.MeshBasicMaterial()), 'binolar')); const t = tozala(S); expect([...t.bor].sort()).toEqual(['atrof', 'daraxt']); t.qaytar();
  });
  it('shar toj kadrda bargli tojga almashadi: joyi oʻsha, oʻlchami yaqin; keyin sahna aynan qaytadi', () => {
    const S = new THREE.Scene(), G = new THREE.Group(), g = new THREE.IcosahedronGeometry(1, 1), im = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial(), 5), m = new THREE.Matrix4(), v = new THREE.Vector3();
    for (let i = 0; i < 5; i++) im.setMatrixAt(i, m.makeScale(3, 3, 3).setPosition(i * 10 + 1, 6, i + 1)); im.userData.tree = 'crown'; G.add(im); S.add(G); const old = [...im.instanceMatrix.array];
    const t = tozala(S), N = G.children.filter(o => o.name === 'kadr toji') as THREE.InstancedMesh[], joy: number[] = [];
    expect(im.layers.mask).toBe(0); expect(N.reduce((a, n) => a + n.count, 0)).toBe(5); expect(new Set(N.map(n => n.geometry)).size).toBe(3);   // uch xil shakl
    for (const n of N) for (let k = 0; k < n.count; k++) { n.getMatrixAt(k, m); v.setFromMatrixPosition(m); joy.push(v.x); expect(v.y).toBe(6); const e = new THREE.Vector3().setFromMatrixScale(m).toArray(); expect(Math.min(...e)).toBeGreaterThan(2); expect(Math.max(...e)).toBeLessThan(3.9); }
    expect(joy.sort((a, b) => a - b)).toEqual([1, 11, 21, 31, 41]);
    for (const k of [0, 1, 2]) { const r = bargToj(k).attributes.position, R = Array.from({ length: r.count }, (_, i) => v.fromBufferAttribute(r, i).length()); expect(Math.max(...R)).toBeGreaterThan(0.9); expect(Math.max(...R)).toBeLessThan(1.35); }
    t.qaytar(); expect(G.children).toEqual([im]); expect(im.layers.mask).toBe(1); expect(im.geometry).toBe(g); expect([...im.instanceMatrix.array]).toEqual(old);
  });
  it('atrofdagi binolar kadrda derazali devor oladi, keyin oʻz materiali qaytadi; geometriya oʻzgarmaydi', () => {
    const S = new THREE.Scene(), g = new THREE.BoxGeometry(10, 9, 10), m0 = new THREE.MeshLambertMaterial(), b = new THREE.Mesh(g, m0); b.name = 'binolar';
    g.setAttribute('fid', new THREE.Int32BufferAttribute(new Array(g.attributes.position.count).fill(7), 1)); S.add(b);
    const t = tozala(S); expect(t.bor.has('atrof')).toBe(true); expect(b.material).not.toBe(m0); expect(b.geometry).toBe(g);
    t.qaytar(); expect(b.material).toBe(m0);
  });
  it('tozala() → qaytar(): qatlam, rang va shaffoflik aynan avvalgidek', () => {
    const S = new THREE.Scene(), mk = (u: object, c: number) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.6 })); Object.assign(m.userData, u); S.add(m); return m; };
    const lim = mk({ limit: true }, 0x111111), yol = mk({ part: 'trotuar' }, 0xf2f0eb), bino = mk({}, 0xabcdef), yozuv = new THREE.Group(), ich = new THREE.Mesh(); ich.visible = false; yozuv.userData.glab = 'zone'; yozuv.add(ich); S.add(yozuv);
    const yol0 = yol.material, t = tozala(S);
    expect(lim.layers.mask).toBe(0); expect(ich.layers.mask).toBe(0); expect(yol.material.color.getHex()).toBe(TOZA.trotuar.c); expect(yol.material.opacity).toBe(1); expect(yol.material).not.toBe(yol0); expect(bino.material.color.getHex()).toBe(0xabcdef); expect([...t.bor]).toEqual(['trotuar']);
    t.qaytar(); expect(yol.material).toBe(yol0);
    expect(lim.layers.mask).toBe(1); expect(ich.layers.mask).toBe(1); expect(yol.material.color.getHex()).toBe(0xf2f0eb); expect(yol.material.opacity).toBe(0.6); expect(yol.material.transparent).toBe(true);
  });
  it('chegara tashqarisi: osmon va yer kadr paytida oʻz rangida, keyin aynan qaytadi', () => {
    const S = new THREE.Scene(), fon = new THREE.Color(0xf4f3f1), mat = new THREE.MeshLambertMaterial({ color: 0xeceae5 }), yer = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat); yer.name = 'yer'; S.background = fon; S.add(yer);
    const t = tozala(S);
    expect((S.background as THREE.Color).getHex()).toBe(OSMON); expect((yer.material as unknown as THREE.MeshBasicMaterial).color.getHex()).toBe(TOZA.tashqi.c); expect([...t.bor]).toEqual(['tashqi']);
    t.qaytar();
    expect(S.background).toBe(fon); expect(yer.material).toBe(mat); expect(mat.color.getHex()).toBe(0xeceae5);
  });
});

describe('toza kadr koʻchasi (24.12): mavjud yoʻl loyiha koʻchasini uzmaydi', () => {
  const site: XY[][] = [[[-50, -50], [50, -50], [50, 50], [-50, 50]]], yol = { pts: [[-100, 5], [100, 5]] as XY[], cls: 'residential', w: 6 };
  it('hudud ichidagi boʻlagi olinadi, tashqarisi qoladi', () => {
    const r = tashqiYollar([yol], site, [[[0, -80], [0, 80]]])!; expect(r).toHaveLength(2);
    for (const x of r) for (const p of x.pts) expect(Math.abs(p[0])).toBeGreaterThanOrEqual(50);
  });
  it('loyiha koʻchasi uchi shu yoʻlga tushsa — yoʻl butun qoladi', () => { expect(tashqiYollar([yol], site, [[[0, -80], [0, 5]]])).toBeNull(); });
  it('hududdan tashqaridagi yoʻl — oʻzgarish yoʻq', () => { expect(tashqiYollar([{ ...yol, pts: [[-100, 90], [100, 90]] }], site, [])).toBeNull(); });
});
