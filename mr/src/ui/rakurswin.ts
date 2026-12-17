/**
 * 16.12 (egasi, «Avtomat rakurslar»): Master reja sahnasidan 6 kanon kadr (scene/rakurslar.ts) — kadrlar tasmasi oynasi.
 * Har kadr belgilanadi/olib tashlanadi, «Joriy koʻrinish» oʻz kamerasini qoʻshadi; «Renderga yuborish» — Render «Rakurslar toʻplami»
 * andozasi bilan ochiladi (har kadr oʻz prompti bilan). Sahnaga tegmaydi: kadrlar oldindan olingan rasm.
 */
import { h, IC, svgIcon } from './dom';
import { tr, tf } from '../i18n';
import { RK_QOSH, type RkCam } from '../scene/rakurslar';
import './rakurswin.css';

export interface RkItem { id: string; nom: string; sub: string; img: string; hint?: string; facts?: Record<string, number>; sty?: string; /** qoʻshimcha kadr — sukut boʻyicha belgilanmagan, alohida qatorda */ qosh?: boolean }
export interface RkWinOpts {
  items: RkItem[];
  /** har kadr narxi (tanga) — tugmada koʻrsatiladi; 0 — koʻrsatilmaydi */
  coins: number;
  /** joriy koʻrinish kadri (bosilganda olinadi) */
  current: () => RkItem;
  onSend: (sel: RkItem[]) => Promise<void> | void;
}

let open: HTMLElement | null = null;

/** Kamera → roʻyxat elementi (sof: test qilinadi) */
export function rkItem(c: RkCam, img: string): RkItem {
  const qosh = RK_QOSH.includes(c.id);
  const alt = c.pos[1] >= 30 ? `${Math.round(c.pos[1])} m` : `${c.pos[1].toFixed(1).replace('.', ',')} m`;
  const sub = c.axo ? tr('Akso') : `${alt} · ${c.lens} mm${c.two ? ` · ${tr('2 nuqta')}` : ''}${c.cut ? ` · ${tr('kesim')}` : ''}`;
  return { id: c.id, nom: tr(c.nom), sub, img, hint: c.hint, facts: c.facts, ...(c.sty ? { sty: c.sty } : {}), ...(qosh ? { qosh: true } : {}) };
}

export function openRakursWin(o: RkWinOpts): void {
  open?.remove();
  const items = [...o.items], on = new Set(items.filter(x => !x.qosh).map(x => x.id));
  const prev = document.activeElement as HTMLElement | null;
  const grid = h('div', { class: 'rkw-grid', id: 'rkwGrid' }), qgrid = h('div', { class: 'rkw-grid rkw-q', id: 'rkwQosh' });
  const qhd = h('div', { class: 'rkw-qh' }, h('b', {}, tr('Qoʻshimcha kadrlar')), h('small', {}, tr('ixtiyoriy — kerakligini belgilang')));
  const go = h('button', { type: 'button', class: 'btn btn-primary', id: 'rkwSend' }) as HTMLButtonElement;
  const count = h('span', { class: 'rkw-n', id: 'rkwN' });
  const close = (): void => { root.remove(); open = null; prev?.focus?.(); };
  const card = (x: RkItem, i: number) => h('label', { class: 'rkw-k', 'data-rk': x.id, 'aria-pressed': on.has(x.id) },
    h('img', { src: x.img, alt: x.nom, loading: 'lazy' }),
    h('span', { class: 'rkw-i' }, h('b', {}, `${i + 1} · ${x.nom}`), h('small', {}, x.sub)),
    h('input', { type: 'checkbox', checked: on.has(x.id), 'aria-label': x.nom, onchange: (ev: Event) => { if ((ev.target as HTMLInputElement).checked) on.add(x.id); else on.delete(x.id); paint(); } }));
  const paint = (): void => {
    const main = items.filter(x => !x.qosh), extra = items.filter(x => x.qosh);
    grid.replaceChildren(...main.map(card));
    qgrid.replaceChildren(...extra.map((x, i) => card(x, main.length + i)));
    qhd.hidden = qgrid.hidden = !extra.length;
    const n = on.size;
    count.textContent = tf('${n} / ${m} kadr', { n, m: items.length });
    go.disabled = !n;
    go.replaceChildren(svgIcon(IC.next), tf('Renderga yuborish · ${n} kadr', { n }), o.coins ? h('em', { class: 'ren-price' }, tf('${c} tanga', { c: n * o.coins })) : '');
  };
  go.onclick = async () => { go.disabled = true; try { await o.onSend(items.filter(x => on.has(x.id))); } finally { go.disabled = false; } };
  const addCur = h('button', { type: 'button', class: 'btn', id: 'rkwCur', onclick: () => { const c = o.current(); const id = `joriy${items.filter(x => x.id.startsWith('joriy')).length + 1}`; items.push({ ...c, id }); on.add(id); paint(); } }, svgIcon(IC.plus), tr('Joriy koʻrinish'));
  const root = h('div', { class: 'rkw', role: 'dialog', 'aria-modal': 'true', 'aria-label': tr('Rakurslar toʻplami'), id: 'rkw' },
    h('div', { class: 'rkw-card' },
      h('div', { class: 'rkw-hd' }, h('b', {}, tr('Rakurslar toʻplami')), count, h('span', { class: 'sp' }),
        h('button', { type: 'button', class: 'btn icon-btn btn-ghost', 'aria-label': tr('Yopish'), onclick: close }, svgIcon(IC.x))),
      h('p', { class: 'rkw-note' }, tr('Kadrlar sahnaning haqiqiy kamerasidan olindi: koʻcha, hovli, balkon, fasad detali, dron, qush parvozi. Keraksizini olib tashlang, oʻz koʻrinishingizni qoʻshing — Render har kadrni oʻz prompti bilan chizadi.')),
      h('div', { class: 'rkw-body' }, grid, qhd, qgrid),
      h('div', { class: 'rkw-ft' }, addCur, h('span', { class: 'sp' }), h('button', { type: 'button', class: 'btn', onclick: close }, tr('Yopish')), go)));
  root.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
  root.addEventListener('click', e => { if (e.target === root) close(); });
  paint(); document.body.append(root); open = root; go.focus();
}
