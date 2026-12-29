import { describe, expect, it } from 'vitest';
import { Box3, BoxGeometry, BufferGeometry, Float32BufferAttribute, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, Vector3 } from 'three';
import { normalizeModel } from '../../src/render/model/normalize';

function box(x: number, y: number, z: number, name = '') {
  const mesh = new Mesh(new BoxGeometry(x, y, z));
  mesh.name = name;
  return mesh;
}

describe('3D modelni metrda joylashtirish', () => {
  it('Archicad: relyefdan qatʼi nazar, bino markazda, yertoʻla esa noldan pastda qoladi', () => {
    const raw = new Group();
    raw.userData.archicad = true;
    const main = box(50000, 18000, 28000);
    main.position.set(-205000, 110000, 10000);
    const ground = box(600000, 350000, 1500, 'Шар_IFC.IFC-модель Terrain SMOOTH_PART');
    const nearby = box(60000, 60000, 40000, 'Шар_IFC.IFC-модель Buildings SMOOTH_PART');
    nearby.position.x = 125000;
    raw.add(main, ground, nearby);
    const result = normalizeModel(raw, 'home.OBJ');
    expect([result.up, result.units, result.ground]).toEqual(['z', 'mm', 'zero']);
    expect(result.size.x).toBeCloseTo(50);
    expect(result.size.y).toBeCloseTo(28);
    expect(result.size.z).toBeCloseTo(18);
    expect(result.focus.min.y).toBeCloseTo(-4);
    expect(result.focus.max.y).toBeCloseTo(24);
    expect(result.focus.getCenter(new Vector3()).length()).toBeCloseTo(10);
    expect(new Box3().setFromObject(result.root).getSize(new Vector3()).x).toBeCloseTo(600);
    expect(raw.children).toHaveLength(3);
    const combined = normalizeModel(raw, 'obj', { center: 'all' });
    expect(combined.size.x).toBeCloseTo(600);
  });

  it('GLB metrda qoladi, modelning oʻz burilishi saqlanadi va yangi burchak tashqi guruhga beriladi', () => {
    const raw = box(20, 7, 14);
    raw.rotation.y = Math.PI / 2;
    raw.position.set(40000, 708, -30000);
    const { root, up, units, size, focus } = normalizeModel(raw, '.glb');
    expect([up, units]).toEqual(['y', 'm']);
    expect(size.x).toBeCloseTo(14);
    expect(size.z).toBeCloseTo(20);
    expect(focus.min.y).toBeCloseTo(0);
    root.position.set(4, 0, 8);
    root.rotation.y = Math.PI / 2;
    const center = new Box3().setFromObject(root).getCenter(new Vector3());
    expect(center.x).toBeCloseTo(4);
    expect(center.z).toBeCloseTo(8);
    expect(raw.rotation.y).toBeCloseTo(Math.PI / 2);
    expect(raw.position.toArray()).toEqual([40000, 708, -30000]);
  });

  it('birlik, balandlik va tayanch qayta tanlanganda oʻlchov ketma-ket koʻpaymaydi', () => {
    const raw = box(100, 80, 240);
    raw.userData.units = 'cm';
    raw.userData.upAxis = 'z';
    expect(normalizeModel(raw, 'obj').size.y).toBeCloseTo(2.4);
    const adjusted = normalizeModel(raw, 'obj', { units: 'ft', up: 'y', ground: 'bottom' });
    expect(adjusted.size.y).toBeCloseTo(80 * .3048);
    expect(adjusted.focus.min.y).toBeCloseTo(0);
    expect(normalizeModel(raw, 'obj').size.y).toBeCloseTo(2.4);
  });

  it('odatdagi OBJ va FBX hamda 3DS oʻqlarini hisobga oladi', () => {
    const raw = box(30, 12, 20);
    expect(normalizeModel(raw, 'obj').up).toBe('y');
    expect(normalizeModel(raw, '3ds').up).toBe('z');
    expect(normalizeModel(raw, 'dxf').up).toBe('z');
    raw.userData.unitScaleFactor = 1;
    expect(normalizeModel(raw, 'fbx').size.y).toBeCloseTo(.12);
    raw.userData.unitScaleFactor = 100;
    expect(normalizeModel(raw, 'fbx').size.y).toBeCloseTo(12);
    expect(normalizeModel(box(5000, 80, 4000), 'glb').units).toBe('m');
  });

  it('yozuvi yoʻq, koordinatalari uzoq OBJ da balandlik oʻqini topadi', () => {
    const raw = box(36000, 10000, 12000);
    raw.position.set(-350000, -88000, 6000);
    const model = normalizeModel(raw, 'obj');
    expect([model.up, model.units]).toEqual(['z', 'mm']);
    expect(model.size.y).toBeCloseTo(12);
    expect(model.focus.min.y).toBeCloseTo(0);
  });

  it('takroriy elementlarning joylashuvini ham hisoblaydi', () => {
    const row = new InstancedMesh(new BoxGeometry(2, 3, 4), new MeshBasicMaterial(), 2);
    row.setMatrixAt(0, new Matrix4().makeTranslation(20, 10, 12));
    row.setMatrixAt(1, new Matrix4().makeTranslation(31, 10, 12));
    expect(normalizeModel(row, 'ifc').size.toArray()).toEqual([13, 3, 4]);
  });

  it('boʻsh va yaroqsiz geometriyani rad etadi', () => {
    expect(() => normalizeModel(new Group(), 'obj')).toThrow();
    const geo = new BufferGeometry();
    geo.setAttribute('position', new Float32BufferAttribute([0, 0, 0, NaN, 0, 1, 0, 1, 0], 3));
    expect(() => normalizeModel(new Mesh(geo), 'obj')).toThrow();
  });
});
