import type { Object3D } from 'three';
import type { LngLat } from '../core/doc';
import { scoped } from '../core/projctx';
import { cachePut } from '../storage/db';
import { toast } from '../ui/dom';
import { modelLabel as t } from './model-tools';

// Files stay within this tab and its per-project cache. Keep the existing
// Joyshunos cache format so a page reload can use the regular OBJ/GLB reader.
async function droppedFile(file: File) {
  const { loadModel, cleanObj, maxModelBytes } = await import('../render/model/load');
  if (!file.size || file.size > maxModelBytes) throw Error('size');
  const buf = await file.arrayBuffer();
  const raw = await loadModel(file.name, buf);
  if (/\.obj$/i.test(file.name)) {
    const clean = cleanObj(new TextDecoder().decode(buf));
    return { raw, name: file.name, buf: new TextEncoder().encode(clean).buffer };
  }
  if (/\.gl(?:tf|b)$/i.test(file.name)) return { raw, name: file.name, buf };
  const { normalizeModel } = await import('../render/model/normalize');
  const { GLTFExporter } = await import('three/addons/exporters/GLTFExporter.js');
  const { root } = normalizeModel(raw, file.name);
  const glb = await new GLTFExporter().parseAsync(root, { binary: true }) as ArrayBuffer;
  const name = file.name.replace(/\.[^.]+$/, '.glb');
  // Keep line-only DXF drawings. A second mesh-only GLB validation would
  // reject those plans. Reopening the generated cache gives the same Y-up scene.
  return { raw: root, name, buf: glb };
}

export function bindDrop(host: HTMLElement, current: () => LngLat | undefined, place: (raw: Object3D) => void) {
  let token = 0;
  const fileDrag = (e: DragEvent) => e.dataTransfer?.types.includes('Files');
  function over(e: DragEvent) {
    if (!fileDrag(e)) return;
    e.preventDefault();
    if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
    host.dataset.modelLabel = t('3D modelni shu yerga tashlang', 'Drop a 3D model here', 'Перетащите сюда 3D-модель');
    host.classList.add('joy-drop-model');
  }
  function leave(e: DragEvent) {
    if (!host.contains(e.relatedTarget as Node | null)) host.classList.remove('joy-drop-model');
  }
  async function drop(e: DragEvent) {
    host.classList.remove('joy-drop-model');
    if (!fileDrag(e)) return;
    e.preventDefault();
    const center = current(), file = e.dataTransfer?.files[0];
    if (!file) return;
    if (!center) { toast(t('Xarita ochilishini kuting', 'Wait for the map to load', 'Дождитесь загрузки карты')); return; }
    const job = ++token, key = scoped('joy-model');
    toast(t('Model ochilmoqda…', 'Loading model…', 'Загрузка модели…'));
    try {
      const { raw, name, buf } = await droppedFile(file);
      const point = current();
      if (job !== token || !point || point[0] !== center[0] || point[1] !== center[1]) return;
      place(raw);
      toast(t('Model joylashtirildi', 'Model placed', 'Модель размещена'));
      try { await cachePut(key, { name, buf, center }); }
      catch { toast(t('Model shu sahifada ochildi, saqlash uchun joy yetmadi', 'Model opened, but storage is full', 'Модель открыта, но места для сохранения нет')); }
    } catch (e) {
      if (job !== token) return;
      toast(e instanceof Error && e.message === 'size'
        ? t('128 MB gacha fayl tanlang', 'Choose a file up to 128 MB', 'Выберите файл до 128 МБ')
        : t('3D model ochilmadi', 'Could not open the 3D model', 'Не удалось открыть 3D-модель'));
    }
  }
  host.addEventListener('dragover', over);
  host.addEventListener('dragleave', leave);
  host.addEventListener('drop', drop);
  return {
    cancel() { token++; },
    dispose() {
      token++;
      host.removeEventListener('dragover', over);
      host.removeEventListener('dragleave', leave);
      host.removeEventListener('drop', drop);
      host.classList.remove('joy-drop-model');
      delete host.dataset.modelLabel;
    },
  };
}
