import { describe, it, expect } from 'vitest';
import { pasport, hintBilan, suvEn, MAX_HINT, TOZA } from '../../src/core/pasport';
import { belgi, yuzaTuri, tozala, OSMON } from '../../src/scene/tozakadr';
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
    expect(t).toContain('in culverts under the level streets'); expect(t).toContain('extra trees, bridges'); expect(t).toContain('empty lawn stays empty');
  });
  // 2-sinov: oq fon oʻrniga model oʻylab topilgan binolar, sim oʻrniga yoʻl ustida toʻsin chizgan
  it('chegara tashqarisi — boʻsh oʻtloq, unda hech narsa qurilmagan', () => {
    expect(pasport(doc([]), ['tashqi'])).toContain('open grassland outside the site, nothing built there');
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
  it('tozala() → qaytar(): qatlam, rang va shaffoflik aynan avvalgidek', () => {
    const S = new THREE.Scene(), mk = (u: object, c: number) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.6 })); Object.assign(m.userData, u); S.add(m); return m; };
    const lim = mk({ limit: true }, 0x111111), yol = mk({ part: 'trotuar' }, 0xf2f0eb), bino = mk({}, 0xabcdef), yozuv = new THREE.Group(), ich = new THREE.Mesh(); yozuv.userData.glab = 'zone'; yozuv.add(ich); S.add(yozuv);
    const t = tozala(S);
    expect(lim.layers.mask).toBe(0); expect(ich.layers.mask).toBe(0); expect(yol.material.color.getHex()).toBe(TOZA.trotuar.c); expect(yol.material.opacity).toBe(1); expect(bino.material.color.getHex()).toBe(0xabcdef); expect([...t.bor]).toEqual(['trotuar']);
    t.qaytar();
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
