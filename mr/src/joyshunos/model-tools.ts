import { getLang, onLang } from '../i18n';
import { h, svgIcon, toast } from '../ui/dom';
import type { ModelOptions } from '../render/model/normalize';
import type { PlacedModel } from './model-placement';
import './model-tools.css';

export const modelLabel = (uz: string, en: string, ru: string) =>
  getLang() === 'uz' ? uz : getLang() === 'ru' ? ru : en;

export function bindModelTools(host: HTMLElement, model: PlacedModel, apply: (options: ModelOptions) => void,
  focus: () => void, dropped?: { rotate(): void; remove(): void }) {
  const t = modelLabel;
  const el = h('div', { id: 'joyModelTools', class: 'joy-model-tools' });
  host.append(el);
  function paint() {
    const summary = h('summary', {});
    const panel = h('details', {}, summary);
    const box = h('div', { class: 'joy-model-options' });
    const dimensions = h('output', { 'aria-live': 'polite' });
    const fields = new Map<keyof ModelOptions, HTMLSelectElement>();
    function refresh() {
      const v = model.frame;
      summary.textContent = t('Model', 'Model', 'Модель') + ' · ' + v.units + ' · ' + v.up.toUpperCase() + '↑';
      dimensions.textContent = [v.size.x, v.size.z, v.size.y].map(x => +x.toFixed(2)).join(' × ') + ' m';
      for (const [key, field] of fields) field.value = v[key];
    }
    function update(changes: ModelOptions) {
      try { apply(changes); }
      catch { toast(t('Oʻlchamni tekshiring', 'Check the model dimensions', 'Проверьте размеры модели')); }
      refresh();
    }
    function field(key: keyof ModelOptions, title: string, values: [string, string][]) {
      const select = h('select', { name: key }, ...values.map(([value, name]) => h('option', { value }, name)));
      fields.set(key, select);
      select.onchange = () => {
        const { units, up, ground, center } = model.frame;
        update({ units, up, ground, center, [key]: select.value });
      };
      box.append(h('label', {}, title, select));
    }
    box.append(dimensions);
    field('units', t('Birlik', 'Units', 'Единицы'), [['m', 'm'], ['mm', 'mm'], ['cm', 'cm'], ['ft', 'ft']]);
    field('up', t('Yuqori oʻq', 'Up axis', 'Ось вверх'), [['y', 'Y'], ['z', 'Z']]);
    field('ground', t('Yer sathi', 'Ground level', 'Уровень земли'), [
      ['zero', t('Nol belgisi', 'Origin', 'Отметка 0')],
      ['bottom', t('Model tagi', 'Base', 'Низ модели')],
    ]);
    field('center', t('Markaz', 'Center on', 'Центр'), [
      ['building', t('Bino', 'Building', 'Здание')], ['all', t('Butun model', 'Whole model', 'Вся модель')],
    ]);
    const auto = h('button', { type: 'button', class: 'btn btn-sm', 'data-auto': '', onclick: () => update({}) },
      t('Avtomatik moslash', 'Auto-detect', 'Определить заново'));
    box.append(auto);
    if (dropped) box.append(
      h('button', { type: 'button', class: 'btn btn-sm btn-ghost', 'data-rotate': '', onclick: dropped.rotate },
        t('↻ 15° burish', '↻ Rotate 15°', '↻ Повернуть на 15°')),
      h('button', { type: 'button', class: 'btn btn-sm btn-ghost', onclick: dropped.remove },
        t('Modelni olib tashlash', 'Remove model', 'Убрать модель')));
    panel.append(box);
    const label = t('Modelga yaqinlashish', 'Fit model', 'Показать модель целиком');
    const fit = h('button', { type: 'button', id: 'joyModelFit', title: label, 'aria-label': label,
      onclick: () => { panel.open = false; focus(); } },
      svgIcon('<path d="M9 3H4v5M15 3h5v5M9 21H4v-5m11 5h5v-5M8 12h8m-4-4v8"/>'));
    el.replaceChildren(panel, fit);
    el.onkeydown = e => { if (e.key === 'Escape') { panel.open = false; summary.focus(); } };
    panel.addEventListener('focusout', e => { if (e.relatedTarget && !el.contains(e.relatedTarget as Node)) panel.open = false; });
    refresh();
  }
  paint();
  const unsubscribe = onLang(paint);
  const close = () => { const panel = el.querySelector('details'); if (panel) panel.open = false; };
  host.addEventListener('pointerdown', outside);
  function outside(e: PointerEvent) { if (!el.contains(e.target as Node)) close(); }
  return () => { host.removeEventListener('pointerdown', outside); unsubscribe(); el.remove(); };
}
