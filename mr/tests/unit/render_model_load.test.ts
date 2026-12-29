import { describe, expect, it, vi } from 'vitest';
import { Mesh, MeshPhongMaterial, type Object3D } from 'three';
import { acceptModels, loadModel } from '../../src/render/model/load';

const encoded = (s: string) => new TextEncoder().encode(s).buffer;
const triangle = 'v 0 0 0\nv 1000 0 0\nv 0 0 3000\nf 1 2 3';
function firstMesh(object: Object3D) {
  let result: Mesh | undefined;
  object.traverse(o => { if (o instanceof Mesh && !result) result = o; });
  expect(result).toBeDefined();
  return result!;
}

// One triangle with no sidecar files.
function glb() {
  const json = JSON.stringify({
    asset: { version: '2.0' }, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0 }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 } }] }],
    accessors: [{ bufferView: 0, componentType: 5126, count: 3, type: 'VEC3', min: [0, 0, 0], max: [1, 1, 0] }],
    bufferViews: [{ buffer: 0, byteLength: 36 }], buffers: [{ byteLength: 36 }],
  });
  const length = Math.ceil(json.length / 4) * 4;
  const bytes = new ArrayBuffer(28 + length + 36);
  new Uint32Array(bytes, 0, 5).set([0x46546c67, 2, bytes.byteLength, length, 0x4e4f534a]);
  new Uint8Array(bytes, 20, length).set(new TextEncoder().encode(json.padEnd(length)));
  new Uint32Array(bytes, 20 + length, 2).set([36, 0x004e4942]);
  new Float32Array(bytes, 28 + length).set([0, 0, 0, 1, 0, 0, 0, 1, 0]);
  return bytes;
}

describe('Render · mahalliy 3D model', () => {
  it('Archicad OBJ satrlarini ortiqcha ogohlantirishsiz oʻqiydi va asl oʻlchamlarni saqlaydi', async () => {
    const warn = vi.spyOn(console, 'warn');
    try {
      const raw = await loadModel('Київ.OBJ', encoded([
        'mtllib wall.mtl', 'trace_obj wall.obj', 'shadow_obj wall.obj', 'g 0_ЗОВН GLASS',
        'usemtl Скло', 'Кількість вершин: 3', triangle,
      ].join('\r\n')));
      const mesh = firstMesh(raw);
      expect(raw.userData.archicad).toBe(true);
      expect(mesh.geometry.attributes.position.getZ(2)).toBe(3000);
      expect((mesh.material as MeshPhongMaterial).transparent).toBe(true);
      expect(warn).not.toHaveBeenCalled();
    } finally { warn.mockRestore(); }
  });

  it('GLB faylda saqlangan yuzalarni oladi', async () => {
    const mesh = firstMesh(await loadModel('home.glb', glb()));
    expect(mesh.geometry.attributes.position.count).toBe(3);
  });

  it('glTF tashqi faylga murojaat qilmaydi', async () => {
    const request = vi.spyOn(globalThis, 'fetch');
    try {
      for (const uri of ['../texture.png', 'https://example.org/mesh.bin', 'blob:local']) {
        const body = { asset: { version: '2.0' }, scenes: [{}], buffers: [{ uri, byteLength: 36 }] };
        await expect(loadModel('a.gltf', encoded(JSON.stringify(body)))).rejects.toThrow('external');
      }
      expect(request).not.toHaveBeenCalled();
    } finally { request.mockRestore(); }
  });

  it('FBX uchburchagini ochadi', async () => {
    const mesh = firstMesh(await loadModel('home.fbx', encoded("; FBX 7.4.0 project file\nFBXHeaderExtension:  {\n\tFBXVersion: 7400\n}\nObjects:  {\n\tGeometry: 1, \"Geometry::Wall\", \"Mesh\" {\n\t\tVertices: *9 {\n\t\t\ta: 0,0,0,1,0,0,0,1,0\n\t\t}\n\t\tPolygonVertexIndex: *3 {\n\t\t\ta: 0,1,-3\n\t\t}\n\t}\n\tModel: 2, \"Model::Wall\", \"Mesh\" {\n\t\tVersion: 232\n\t}\n}\nConnections:  {\n\tC: \"OO\",1,2\n\tC: \"OO\",2,0\n}\n")));
    expect(mesh.geometry.attributes.position.count).toBe(3);
  });

  it('3DS uchburchagini ochadi va oʻlchami buzilgan boʻlakni rad etadi', async () => {
    function chunk(type: number, ...data: number[]) {
      return [type & 255, type >> 8, data.length + 6, 0, 0, 0, ...data];
    }
    const points = new Uint8Array(new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]).buffer);
    const geo = chunk(0x4100, ...chunk(0x4110, 3, 0, ...points), ...chunk(0x4120, 1, 0, 0, 0, 1, 0, 2, 0, 0, 0));
    const bytes = new Uint8Array(chunk(0x4d4d, ...chunk(0x3d3d, ...chunk(0x4000, 65, 0, ...geo))));
    const mesh = firstMesh(await loadModel('A.3ds', bytes.buffer));
    expect(mesh.geometry.index?.count).toBe(3);
    bytes[8] = 0;
    await expect(loadModel('B.3ds', bytes.buffer)).rejects.toThrow('format');
  });

  it('nomaʼlum format, boʻsh yoki buzilgan modelni rad etadi', async () => {
    expect(acceptModels.split(',')).toEqual(expect.arrayContaining(['.obj', '.glb', '.gltf', '.fbx', '.3ds']));
    await expect(loadModel('home.pln', encoded(triangle))).rejects.toThrow('format');
    await expect(loadModel('home.obj', new ArrayBuffer(0))).rejects.toThrow('size');
    await expect(loadModel('home.obj', encoded('v 1 2 3'))).rejects.toThrow('empty');
    await expect(loadModel('home.obj', encoded(triangle.replace('3000', 'NaN')))).rejects.toThrow('format');
  });
});
