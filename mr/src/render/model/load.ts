import { DoubleSide, LoadingManager, type Mesh, type MeshPhongMaterial, type Object3D } from 'three';

export const acceptModels = '.obj,.glb,.gltf,.fbx,.3ds,.ifc,.skp,.dxf';
export const maxModelBytes = 128 * 1024 * 1024;

// Uploaded assets never get permission to request neighbouring files or remote textures.
// GLTFLoader creates its own blob: URLs for embedded images, checked after authored URIs.
const embedded = /^data:(?:application\/(?:octet-stream|gltf-buffer)|image\/(?:png|jpe?g|webp|avif|bmp));base64,/i;
const whitePixel = 'data:image/gif;base64,R0lGODlhAQABAIAAAP///wAAACH5BAEAAAEALAAAAAABAAEAAAICRAEAOw==';

function localFiles() {
  return new LoadingManager().setURLModifier(url =>
    embedded.test(url) || url.startsWith('blob:') ? url : whitePixel);
}

async function readGltf(buf: ArrayBuffer) {
  const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
  const loader = new GLTFLoader(localFiles());
  loader.register(({ json }) => {
    for (const resources of [json.buffers, json.images]) {
      for (const { uri } of resources ?? []) {
        if (uri !== undefined && (typeof uri !== 'string' || !embedded.test(uri))) throw Error('external');
      }
    }
    return { name: 'LabLocalFiles' };
  });
  return (await loader.parseAsync(buf, '')).scene;
}

// Without an MTL, use the OBJ material names for a restrained architectural preview.
// Leave vertex colours intact. This neither downloads textures nor changes the file.
function shadeObj(mat: MeshPhongMaterial) {
  mat.side = DoubleSide;
  if (mat.vertexColors) return;
  const name = mat.name.toLowerCase();
  if (/glass|glaz|стекл|скло|oyna/.test(name)) {
    mat.color.setHex(0x8eaab4);
    mat.transparent = true;
    mat.opacity = 0.62;
    mat.depthWrite = false;
  } else if (/wood|дерев|yogʻoch|oak|timber/.test(name)) mat.color.setHex(0xb39373);
  else if (/copper|медь|мідь|8025/.test(name)) mat.color.setHex(0x966953);
  else if (/brick|цегл|кирпич|клінкер/.test(name)) mat.color.setHex(0xba826d);
  else if (/metal|метал|chrome|хром|iron|steel|7004/.test(name)) mat.color.setHex(0x798286);
  else if (/grass|трава|green/.test(name)) mat.color.setHex(0x91a282);
  else if (/terrain|ground|concrete|бетон|цоколь/.test(name)) mat.color.setHex(0xbab8b2);
  else if (/1015|штукатурка/.test(name)) mat.color.setHex(0xe6dbca);
  else mat.color.setHex(0xeae8e2);
  mat.shininess = 12;
}

export function cleanObj(text: string): string {
  // Some Archicad language packs emit a non-comment line before every face.
  // Limit input to geometry, grouping and materials, without logging each line.
  return text.replace(/\\\r?\n/g, '').replace(/^(?![ \t]*(?:v[nt]?|f|g|o|s|usemtl)[ \t])[^\r\n]+/gm, '');
}

async function readObj(buf: ArrayBuffer) {
  const { OBJLoader } = await import('three/addons/loaders/OBJLoader.js');
  const text = new TextDecoder().decode(buf);
  const root = new OBJLoader().parse(cleanObj(text));
  root.userData.archicad = /^(?:trace_obj|shadow_obj)[ \t]/im.test(text);
  root.traverse(o => {
    const mesh = o as Mesh;
    if (!mesh.isMesh) return;
    for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
      if ('isMeshPhongMaterial' in m) shadeObj(m as MeshPhongMaterial);
    }
  });
  return root;
}

// Three's TDSLoader advances by the declared length of each child. Reject broken
// chunks before parsing, including zero-length children that would never advance.
function check3ds(buf: ArrayBuffer) {
  const data = new DataView(buf);
  const containers = new Set([0x3d3d, 0x4000, 0x4100, 0x4120, 0xafff, 0xa200, 0xa204, 0xa210, 0xa230]);
  function check(pos: number, end: number, depth: number) {
    if (depth > 10 || pos > end) throw Error('format');
    while (pos < end) {
      const type = data.getUint16(pos, true);
      const next = pos + data.getUint32(pos + 2, true);
      if (next < pos + 6 || next > end) throw Error('format');
      if (containers.has(type)) {
        let start = pos + 6;
        if (type === 0x4000) { // object name
          while (start < next && data.getUint8(start) !== 0) start++;
          start++;
        }
        if (type === 0x4120) start += 2 + 8 * data.getUint16(start, true); // face indices
        check(start, next, depth + 1);
      }
      pos = next;
    }
  }
  if (data.getUint16(0, true) !== 0x4d4d || data.getUint32(2, true) !== buf.byteLength) throw Error('format');
  check(6, buf.byteLength, 0);
}

async function parse(ext: string, buf: ArrayBuffer): Promise<Object3D> {
  if (ext === 'obj') return readObj(buf);
  if (ext === 'glb' || ext === 'gltf') return readGltf(buf);
  if (ext === 'fbx') {
    const { FBXLoader } = await import('three/addons/loaders/FBXLoader.js');
    return new FBXLoader(localFiles()).parse(buf, '');
  }
  if (ext === '3ds') {
    check3ds(buf);
    const { TDSLoader } = await import('three/addons/loaders/TDSLoader.js');
    return new TDSLoader(localFiles()).parse(buf, '');
  }
  throw Error('format');
}

export async function loadModel(name: string, buf: ArrayBuffer, signal?:AbortSignal): Promise<Object3D> {
  if (!buf.byteLength || buf.byteLength > maxModelBytes) throw Error('size');
  let raw: Object3D;
  const ext=name.toLowerCase().split('.').pop() ?? '';
  if (['ifc','skp','dxf'].includes(ext)) {
    return (await import('./cad')).readCad(ext,buf,readGltf,signal);
  }
  try {
    raw = await parse(ext, buf);
  } catch (err) {
    if (err instanceof Error && err.message === 'external') throw err;
    throw Error('format');
  }
  let surfaces = 0;
  raw.traverse(o => {
    const mesh = o as Mesh;
    if (!mesh.isMesh) return;
    const p = mesh.geometry.getAttribute('position');
    if (!p || (mesh.geometry.index?.count ?? p.count) < 3) return;
    for (let i = 0; i < p.count; i++) {
      if (!Number.isFinite(p.getX(i)) || !Number.isFinite(p.getY(i)) || !Number.isFinite(p.getZ(i))) throw Error('format');
    }
    surfaces++;
  });
  if (!surfaces) throw Error('empty');
  return raw;
}
