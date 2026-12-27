import { getProject } from '../../storage/db';
import type { RenderSrc } from '../inbox';
import { routeOrder } from './plan';
import type { Geography } from './geography';
import type { RkCam } from '../../scene/rakurslar';

export interface Shot { id: string; view: string; label: string; src: string; hint?: string }
export async function cameras(project: string, src: RenderSrc[], host: HTMLElement) {
  const doc = await getProject(project);
  const items: Shot[] = [];
  let unavailable = false;
  let geo: Geography | undefined;
  if (doc?.buildings.some(b => b.floors > 0)) {
    const poses: RkCam[] = [];
    // Render only the local project. Do not touch the editor's active camera or its selection.
    try {
      const { Scene3D } = await import('../../scene/scene');
      const { deriveMemo } = await import('../../core/derive');
      const world = new Scene3D(host);
      try {
        world.update(doc);
        world.setRoofBoxes(doc, deriveMemo(doc).roofBoxes ?? []);
        world.setView('persp');
        world.frameDoc(doc);
        const shots = world.rakursKadrlari(16/9, true);
        for (const view of routeOrder) {
          const found = shots.find(s => s.cam.id === view);
          if (!found) continue;
          items.push({ id:view, view, label:found.cam.nom, src:found.img, hint:found.cam.hint });
          poses.push(found.cam);
        }
      } finally { world.dispose(); }
    } catch { unavailable = true; }
    // Avtomatik kadr bilan xaritadagi kamera bitta manbadan olinadi.
    // Yuklangan rasmlar uchun kamera yoki manzil taxmin qilinmaydi.
    try {
      const { geography } = await import('./geography');
      geo = await geography(doc, poses, () => !host.isConnected);
    } catch { /* Reja ixtiyoriy, kadrlarni baribir ochamiz. */ }
  }
  // Render's inbox has already been scoped to this project by listSrc().
  const seen = new Set(items.map(o => o.src));
  for (const s of src) {
    if (s.from !== 'mr' && s.from !== 'fayl') continue;
    if (seen.has(s.img) || !s.img.startsWith('data:image/')) continue;
    seen.add(s.img);
    items.push({id:'src-'+s.id, view:'custom', label:s.name, src:s.img, hint:s.hint});
  }
  return { title:doc?.name, items, unavailable, revision:doc?.updated ?? '', geo };
}
