import type { TopoRaw } from '../core/topo';
import { DWG_LIMIT, dwgMeters, type DwgSurvey } from '../core/dwg';
import { h, fmt } from './dom';
import { tr, tf } from '../i18n';
import './dwg.css';

async function read(file: File): Promise<DwgSurvey> {
  if (!file.size || file.size > DWG_LIMIT) throw Error('DWG fayli boʻsh yoki 32 MB dan katta.');
  const bytes = await file.arrayBuffer();
  const worker = new Worker(new URL('../core/dwg.worker.ts', import.meta.url), { type: 'module' });
  let timer = 0;
  try {
    return await new Promise((resolve, reject) => {
      const fail = (reason?: string) => reject(Error(reason === 'version'
        ? 'Bu DWG versiyasi tanilmadi. ASCII DXF yoki XYZ faylini tanlang.'
        : reason === 'module' ? 'DWG modulini yuklab boʻlmadi. Internetni tekshiring yoki ASCII DXF faylini tanlang.'
        : 'DWG faylini oʻqib boʻlmadi. ASCII DXF yoki XYZ faylini tanlang.'));
      worker.onmessage = ({ data }) => data?.survey ? resolve(data.survey) : fail(data?.error);
      worker.onerror = () => fail('module');
      worker.onmessageerror = () => fail();
      timer = window.setTimeout(() => reject(Error('DWG faylini oʻqish vaqti tugadi.')), 60_000);
      worker.postMessage(bytes, [bytes]);
    });
  } finally {
    clearTimeout(timer);
    worker.terminate();
  }
}

export async function openDwg(file: File, current: () => boolean): Promise<TopoRaw | null> {
  const s = await read(file);
  if (!current()) return null;
  const close = h('button', { type: 'button', class: 'btn btn-sm', id: 'dwg-cancel' }, tr('Bekor qilish'));
  const actions = h('div', { class: 'dwg-actions' }, close);
  const box = h('dialog', { id: 'dwg-panel', 'aria-labelledby': 'dwg-title' },
    h('h2', { id: 'dwg-title' }, tr('Toposyomka')),
    h('p', { class: 'dwg-name' }, file.name, ' · ', s.version),
    h('span', { class: 't-small' }, tr('Fayl shu brauzerda oʻqiladi.')));
  let result: TopoRaw | null = null;
  close.onclick = () => box.close();
  if (s.issue) {
    box.append(h('div', { class: 'note warn' }, tr(s.issue === 'empty'
      ? 'Balandlik topilmadi. 3D nuqtalar, balandlikli gorizontallar yoki balandlik yozuvlari kerak.'
      : s.issue === 'line' ? 'Bir chiziqda yotmagan kamida uchta balandlik nuqtasi kerak.'
      : 'Bitta joyda turli balandliklar topildi. Chizmadagi qatlamlarni tekshiring.')));
  } else {
    const m = tr('m');
    const units = (id: string) => h('select', { id, class: 'inp' },
      h('option', { value: '' }, tr('Birliklarni tanlang')),
      h('option', { value: '1', selected: s.units === 6 }, tr('Metrlarda')),
      h('option', { value: '0.01' }, tr('Santimetrlarda')),
      h('option', { value: '0.001' }, tr('Millimetrlarda')));
    const xy = units('dwg-xy'), z = units('dwg-z');
    const known = ({4: 'mm', 5: 'cm', 6: m} as Record<number, string>)[s.units] ?? tr('nomaʼlum');
    const preview = h('div', { class: 'dwg-metrics', 'aria-live': 'polite' });
    const submit = h('button', { type: 'button', id: 'dwg-use', class: 'btn btn-sm btn-primary' }, tr('Qoʻllash'));
    const verified = h('input', { type: 'checkbox', id: 'dwg-check-z' });
    box.append(h('div', { class: 'dwg-grid' },
      h('label', {}, tr('Reja · X, Y'), xy), h('label', {}, tr('Balandlik · Z'), z)), preview);
    if (s.units !== 6) box.append(h('div', { class: 'note warn' }, tr('Fayldagi birlik'), ' — ', known, '. ', tr('Reja va balandlik birliklarini alohida tekshiring.')));
    if (s.raw.zFrom === 'text') box.append(h('div', { class: 'note warn' },
      tr('Balandliklar yozuvlardan olindi. Ularni tekshirib tasdiqlang.'),
      h('label', { class: 'dwg-check' }, verified, tr('Balandlik belgilarini tekshirdim'))));
    const update = () => {
      const k = Number(xy.value), v = Number(z.value);
      preview.textContent = tf('${n} nuqta', { n: fmt(s.count) }) + '\n' +
        (k && v ? tr('Chizma oʻlchami') + ' · ' + fmt(s.width * k, 2) + ' × ' + fmt(s.height * k, 2) + ' ' + m +
          '\n' + tr('Balandlik') + ' · ' + fmt(s.min * v, 3) + ' – ' + fmt(s.max * v, 3) + ' ' + m
          : tr('Birliklarni tanlang'));
      submit.disabled = !k || !v || (s.raw.zFrom === 'text' && !verified.checked);
    };
    xy.onchange = z.onchange = verified.onchange = update;
    update();
    submit.onclick = () => {
      if (submit.disabled) return;
      if (current()) result = dwgMeters(s, Number(xy.value), Number(z.value));
      box.close();
    };
    actions.append(submit);
  }
  box.append(actions);
  document.body.append(box);
  return new Promise(resolve => {
    box.onclose = () => { box.remove(); resolve(result); };
    box.showModal();
  });
}
