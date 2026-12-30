import type { TopoRaw } from '../core/topo';
import { API_BASE } from '../account/config';
import { DWG_LIMIT, DXF_LIMIT, dwgVersion, dwgMeters, type DwgSurvey } from '../core/dwg';
import { h, fmt } from './dom';
import { tr, tf } from '../i18n';
import './dwg.css';

const unreadable = 'DWG faylini oʻqib boʻlmadi. ASCII DXF yoki XYZ faylini tanlang.';
const offline = 'DWG xizmatiga ulanib boʻlmadi. Internetni tekshiring yoki DXF faylini tanlang.';
const expired = 'DWG faylini oʻqish vaqti tugadi.';

async function convert(file: File, version: string, signal: AbortSignal): Promise<DwgSurvey> {
  // Sinov chizmalari hech qachon jonli API ga ketmaydi. Foydalanuvchi sozlamasidan manzil olmaymiz.
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
  if (!local && !['https://archemistry.uz', 'https://www.archemistry.uz'].includes(location.origin)) throw Error(offline);
  const url = (local ? location.origin : API_BASE) + '/dwg/convert';
  const res = await fetch(url, {
    method: 'POST', credentials: local ? 'omit' : 'include', redirect: 'error', cache: 'no-store',
    headers: { 'Content-Type': 'application/octet-stream' }, body: file, signal, referrerPolicy: 'strict-origin',
  }).catch(() => { throw Error(offline); });
  if (res.status === 401) throw Error('Davom etish uchun kiring.');
  if (res.status === 429) throw Error('DWG xizmati hozir band. Birozdan keyin qayta urining.');
  if (res.status === 504) throw Error(expired);
  if (!res.ok) throw Error([413, 415, 422].includes(res.status) ? unreadable : offline);
  const size = Number(res.headers.get('content-length'));
  if (res.headers.get('content-type')?.split(';')[0] !== 'application/dxf' ||
    !Number.isSafeInteger(size) || size <= 0 || size > DXF_LIMIT) {
    await res.body?.cancel();
    throw Error(unreadable);
  }
  const dxf = await res.arrayBuffer();
  if (signal.aborted || dxf.byteLength !== size) throw Error(unreadable);
  const worker = new Worker(new URL('../core/dwg.worker.ts', import.meta.url), { type: 'module' });
  try {
    return await new Promise<DwgSurvey>((resolve, reject) => {
      const fail = () => reject(Error(unreadable));
      signal.addEventListener('abort', fail, { once: true });
      worker.onmessage = ({ data }) => data?.survey ? resolve(data.survey) : fail();
      worker.onerror = worker.onmessageerror = fail;
      worker.postMessage({ dxf, version }, [dxf]);
    });
  } finally { worker.terminate(); }
}

async function read(file: File, current: () => boolean): Promise<DwgSurvey | null> {
  if (!file.size || file.size > DWG_LIMIT) throw Error('DWG fayli boʻsh yoki 32 MB dan katta.');
  const version = dwgVersion(await file.slice(0, 6).arrayBuffer());
  if (!version) throw Error('Bu DWG versiyasi tanilmadi. ASCII DXF yoki XYZ faylini tanlang.');
  if (!current()) return null;
  const cancel = h('button', { type: 'button', class: 'btn btn-sm', id: 'dwg-decline' }, tr('Bekor qilish'));
  const upload = h('button', { type: 'button', class: 'btn btn-sm btn-primary', id: 'dwg-upload' }, tr('Yuborish va oʻgirish'));
  const status = h('p', { role: 'status', class: 'dwg-explain' },
    tr('Fayl Archemistry serverida vaqtincha qayta ishlanadi. Asl DWG fayli saqlanmaydi.'));
  const dialog = h('dialog', { id: 'dwg-transfer', 'aria-labelledby': 'dwg-heading' },
    h('h2', { id: 'dwg-heading' }, tr('DWG faylini oʻgirish')),
    h('p', { class: 'dwg-name' }, file.name, ' · ', fmt(file.size / 1024, 1), ' KB'), status,
    h('div', { class: 'dwg-actions' }, cancel, upload));
  document.body.append(dialog);
  const ctl = new AbortController();
  let timer = 0, timedOut = false;
  const watch = window.setInterval(() => { if (!current()) dialog.close(); }, 300);
  try {
    return await new Promise<DwgSurvey | null>((resolve, reject) => {
      const stop = () => { ctl.abort(); resolve(null); };
      cancel.onclick = stop;
      dialog.oncancel = stop;
      dialog.onclose = stop;
      upload.onclick = async () => {
        if (upload.disabled) return;
        if (!current()) return stop();
        upload.disabled = true;
        status.textContent = tr('DWG oʻqilmoqda…');
        timer = window.setTimeout(() => { timedOut = true; ctl.abort(); }, 90_000);
        try {
          const result = await convert(file, version, ctl.signal);
          resolve(current() ? result : null);
        } catch (e) {
          if (timedOut) reject(Error(expired));
          else if (ctl.signal.aborted || !current()) resolve(null);
          else reject(e);
        }
      };
      dialog.showModal();
    });
  } finally {
    clearInterval(watch);
    clearTimeout(timer);
    ctl.abort();
    dialog.close();
    dialog.remove();
  }
}

export async function openDwg(file: File, current: () => boolean): Promise<TopoRaw | null> {
  const s = await read(file, current);
  if (!s || !current()) return null;
  const close = h('button', { type: 'button', class: 'btn btn-sm', id: 'dwg-cancel' }, tr('Bekor qilish'));
  const actions = h('div', { class: 'dwg-actions' }, close);
  const box = h('dialog', { id: 'dwg-panel', 'aria-labelledby': 'dwg-title' },
    h('h2', { id: 'dwg-title' }, tr('Toposyomka')),
    h('p', { class: 'dwg-name' }, file.name, ' · ', s.version),
    h('span', { class: 't-small' }, tr('DWG fayli oʻgirildi. Asl fayl serverda saqlanmadi.')));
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
