import { Box3, Group, Matrix4, Vector3, type InstancedMesh, type Mesh, type Object3D } from 'three';

export type Up = 'y' | 'z';
export type Units = 'm' | 'mm' | 'cm' | 'ft';
export interface ModelOptions {
  up?: Up;
  units?: Units;
  ground?: 'zero' | 'bottom';
  center?: 'building' | 'all';
}

const metres = { m: 1, mm: .001, cm: .01, ft: .3048 };
type Part = { box: Box3; count: number; context: boolean };

// Reference terrain, neighbouring massing and its frame can be hundreds of metres
// away. Keep every layer, but aim the camera at the building when one is present.
const contextName = /(?:^|[\s_.-])(?:terrain|ground|topography|surroundings|context|ifcsite)(?:$|[\s_.-])|ifc.*\b(?:buildings|frame)\b/i;

function readParts(raw: Object3D) {
  const parts: Part[] = [];
  const world = new Box3();
  const point = new Vector3(), matrix = new Matrix4(), transformed = new Box3();
  raw.traverseVisible(node => {
    const mesh = node as Mesh;
    if (!mesh.isMesh && !(node as Object3D & { isLine?: boolean }).isLine) return;
    const pos = mesh.geometry.getAttribute('position');
    if (!pos?.count) return;
    const box = new Box3();
    const inst = mesh as InstancedMesh;
    // Scan coordinates directly: imported accessor min/max may be missing or stale.
    for (let i = 0; i < pos.count; i++) {
      point.fromBufferAttribute(pos, i);
      if (!inst.isInstancedMesh) point.applyMatrix4(node.matrixWorld);
      box.expandByPoint(point);
    }
    if (inst.isInstancedMesh) {
      if (!inst.count) return;
      const local = box.clone();
      box.makeEmpty();
      for (let i = 0; i < inst.count; i++) {
        inst.getMatrixAt(i, matrix);
        matrix.premultiply(node.matrixWorld);
        box.union(transformed.copy(local).applyMatrix4(matrix));
      }
    }
    if (![...box.min.toArray(), ...box.max.toArray()].every(Number.isFinite)) throw Error('geometry');
    let context = false;
    for (let p: Object3D | null = node; p && p !== raw; p = p.parent) {
      if (contextName.test(p.name)) { context = true; break; }
    }
    parts.push({ box, context, count: pos.count * (inst.isInstancedMesh ? inst.count : 1) });
    world.union(box);
  });
  if (world.isEmpty() || world.min.equals(world.max)) throw Error('geometry');
  return { parts, world };
}

function buildingBox(parts: Part[], world: Box3) {
  const candidates = parts.filter(p => !p.context);
  if (!candidates.length) return world;
  const total = candidates.reduce((a, p) => a + p.count, 0);
  const primary = new Box3();
  let covered = 0;
  for (const p of candidates) {
    if (p.count < total * .002) continue;
    primary.union(p.box);
    covered += p.count;
  }
  // A detached slab or survey mark must not push a dense building out of frame.
  // Only apply the distance filter if the dense parts already cover nearly all vertices.
  const span = primary.getSize(new Vector3());
  const guard = covered > .97 * total && span.length() > 0
    ? primary.clone().expandByScalar(.5 * Math.max(span.x, span.y, span.z)) : null;
  const box = new Box3();
  for (const p of candidates) {
    if (!guard || guard.containsBox(p.box)) box.union(p.box);
  }
  return box.isEmpty() || box.min.equals(box.max) ? world : box;
}

function inferUnits(raw: Object3D, format: string, span: Vector3): Units {
  const units = raw.userData.units;
  if (units === 'mm' || units === 'cm' || units === 'm' || units === 'ft') return units;
  if (format === 'fbx') {
    const cm = Number(raw.userData.unitScaleFactor);
    for (const u of ['mm', 'cm', 'm', 'ft'] as const) {
      if (Math.abs(cm - metres[u] * 100) < .00001) return u;
    }
  }
  // GLTF and the IFC loader supply metres. OBJ has no unit metadata.
  if (['glb', 'gltf', 'ifc'].includes(format)) return 'm';
  const longest = Math.max(span.x, span.y, span.z);
  return longest >= 5000 ? 'mm' : longest > 750 ? 'cm' : 'm';
}

/** Focus and size are in metres, relative to the new placement root. Source
 * geometry and its own local transforms remain intact across manual overrides. */
export function normalizeModel(raw: Object3D, ext: string, options: ModelOptions = {}) {
  const format = ext.toLowerCase().split('.').pop()!;
  raw.removeFromParent();
  raw.updateMatrixWorld(true);
  const { parts, world } = readParts(raw);
  const center = options.center ?? 'building';
  const bounds = center === 'all' ? world : buildingBox(parts, world);
  const sourceUp = String(raw.userData.upAxis ?? '').toLowerCase();
  // Some OBJ exporters omit all comments. A remote plan with Z crossing
  // the zero datum, but both X and Y far from it, is strong evidence of Z up.
  const remotePlan = format === 'obj' && bounds.min.z <= 0 && bounds.max.z > 0 &&
    Math.min(Math.abs(bounds.min.x), Math.abs(bounds.max.x)) > bounds.max.x - bounds.min.x &&
    Math.min(Math.abs(bounds.min.y), Math.abs(bounds.max.y)) > bounds.max.y - bounds.min.y;
  const archicad = raw.userData.archicad === true ||
    (format === 'obj' && raw.children.some(n => /\b(?:flat|smooth)_part\b/i.test(n.name)));
  const up: Up = options.up ?? (sourceUp === 'y' || sourceUp === 'z' ? sourceUp :
    archicad || remotePlan || format === '3ds' || format === 'dxf' ? 'z' : 'y');
  const units = options.units ?? inferUnits(raw, format, bounds.getSize(new Vector3()));
  const root = new Group(), frame = new Group();
  frame.scale.setScalar(metres[units]);
  if (up === 'z') frame.rotation.x = -Math.PI / 2;
  frame.updateMatrix();
  const focus = bounds.clone().applyMatrix4(frame.matrix);
  const size = focus.getSize(new Vector3());
  // A shallow basement belongs below grade. Relocate models with an absolute
  // altitude or a geometric midpoint origin so that their bottom sits on the map.
  const ground = options.ground ?? (focus.min.y <= 1e-6 && focus.min.y >= -.4 * size.y && focus.max.y > 0 ? 'zero' : 'bottom');
  const mid = focus.getCenter(new Vector3());
  frame.position.set(-mid.x, ground === 'bottom' ? -focus.min.y : 0, -mid.z);
  focus.translate(frame.position);
  frame.add(raw);
  root.add(frame);
  root.updateMatrixWorld(true);
  return { root, up, units, center, ground, size, focus };
}
