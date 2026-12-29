import * as THREE from 'three';
import { normalizeModel, type ModelOptions } from '../render/model/normalize';
import { scoped } from '../core/projctx';

type Placement = ReturnType<typeof normalizeModel>;
export type PlacedModel = {
  source: THREE.Object3D;
  display: THREE.Object3D;
  format: string;
  identity: string;
  frame: Placement;
  rotation: number;
};

// OBJLoader always sets materialLibraries, even for an OBJ without its companion MTL.
// GLTFLoader returns a scene with no such field. The model cache uses the same loaders.
function identify(source: THREE.Object3D): string {
  return 'materialLibraries' in source ? 'obj' : 'glb';
}

// Keep adjustments only for the last model in this project. The file, names and
// coordinates are not copied to localStorage. Vertex samples distinguish similar meshes.
function modelId(source: THREE.Object3D, format: string): string {
  let id = 0;
  source.traverse(o => {
    const pos = (o as THREE.Mesh).geometry?.attributes?.position;
    if (!pos?.count) return;
    for (const v of [pos.count, pos.getX(0), pos.getY(0), pos.getZ(0), pos.getX(pos.count - 1)]) {
      id = Math.imul(31, id) + Math.round(1000 * v) | 0;
    }
  });
  return format + '-' + id;
}

function saved(identity: string): { options: ModelOptions; rotation: number } {
  try {
    const s = JSON.parse(localStorage.getItem(scoped('joy-model-placement')) || 'null');
    if (s?.identity === identity && ['m', 'cm', 'mm', 'ft'].includes(s.units) && ['y', 'z'].includes(s.up)
      && ['zero', 'bottom'].includes(s.ground) && ['building', 'all'].includes(s.center)) {
      const { up, units, ground, center } = s;
      return { options: { up, units, ground, center }, rotation: Number.isFinite(s.rotation) ? s.rotation : 0 };
    }
  } catch { /* Private browsing or an old setting. */ }
  return { options: {}, rotation: 0 };
}

export function rememberModel(model: PlacedModel | null): void {
  try {
    const key = scoped('joy-model-placement');
    if (!model) { localStorage.removeItem(key); return; }
    const { units, up, ground, center } = model.frame;
    localStorage.setItem(key, JSON.stringify({ identity: model.identity, units, up, ground, center, rotation: model.rotation }));
  } catch { /* Placement still works without storage. */ }
}

// The blue display uses the same geometry buffers. Its generated edges must never
// participate in subsequent unit/axis detection or get added a second time.
function attachDisplay(frame: Placement, source: THREE.Object3D, display: THREE.Object3D) {
  const holder = source.parent!;
  holder.remove(source);
  holder.add(display);
  if (frame.size.y < .01) holder.position.y += .1; // Place 2D plans just above the map.
  return frame;
}

export function prepareModel(source: THREE.Object3D, format = identify(source)): PlacedModel {
  const identity = modelId(source, format);
  const { options, rotation } = saved(identity);
  const next = normalizeModel(source, format, options);
  const display = source.clone(true);
  const facade = new THREE.MeshLambertMaterial({ color: 0x9abcdb, emissive: 0x304863, side: THREE.DoubleSide });
  const window = new THREE.MeshLambertMaterial({ color: 0x54748e, emissive: 0x1a3146, side: THREE.DoubleSide });
  const site = new THREE.MeshLambertMaterial({ color: 0xe2ded7, emissive: 0x85837f, side: THREE.DoubleSide });
  const edge = new THREE.LineBasicMaterial({ color: 0x385574, transparent: true, opacity: .62 });
  let remaining = 120_000;
  display.traverse(o => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const context = /terrain|topography|surroundings|context|ifcsite|ifc.*\b(?:buildings|frame)\b/i.test(m.name);
    const glazed = /glass|glaz|oyna|стекл|скло/i.test(m.name);
    m.material = context ? site : glazed ? window : facade;
    m.castShadow = m.receiveShadow = true;
    if (context) return;
    const n = (m.geometry.index?.count ?? m.geometry.attributes.position.count) / 3;
    // EdgesGeometry needs an additional hash table per triangle. Retain the
    // actual faces, but skip outlines on very dense or instanced geometry.
    if (n > remaining || (m as THREE.InstancedMesh).isInstancedMesh) return;
    remaining -= n;
    m.add(new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry, 30), edge));
  });
  return { source, format, identity, display, rotation, frame: attachDisplay(next, source, display) };
}

export function reframe(model: PlacedModel, options: ModelOptions) {
  const next = normalizeModel(model.source, model.format, options);
  const previous = model.frame.root;
  model.frame = attachDisplay(next, model.source, model.display);
  previous.removeFromParent();
  return model.frame;
}

export function frameModel(model: PlacedModel, cam: THREE.OrthographicCamera | THREE.PerspectiveCamera,
  target: THREE.Vector3, viewport: { w: number; h: number; width: number; height: number }) {
  const { root, focus } = model.frame;
  root.updateWorldMatrix(true, false);
  const mid = focus.getCenter(new THREE.Vector3()).applyMatrix4(root.matrixWorld);
  const dir = cam.position.clone().sub(target).normalize();
  if (!dir.lengthSq()) dir.set(1, .9, 1).normalize();
  const radius = Math.max(.25, .5 * focus.getSize(new THREE.Vector3()).length());
  const fw = viewport.width / viewport.w, fh = viewport.height / viewport.h;
  if (cam instanceof THREE.OrthographicCamera) {
    const span = Math.min((cam.right - cam.left) * fw, (cam.top - cam.bottom) * fh);
    cam.zoom = THREE.MathUtils.clamp(.72 * span / (2 * radius), .05, 5000);
    cam.position.copy(mid).addScaledVector(dir, Math.max(1, radius * 4));
  } else {
    const half = Math.tan(THREE.MathUtils.degToRad(cam.getEffectiveFOV() / 2)) * Math.min(cam.aspect * fw, fh);
    cam.position.copy(mid).addScaledVector(dir, Math.max(cam.near + radius + 1, radius / Math.sin(Math.atan(.72 * half))));
  }
  target.copy(mid);
  cam.updateProjectionMatrix();
}
