/**
 * Uzun roʻyxat (02.12, egasi: «kerakligini topish uchun pastga cheksiz tushish kerak»): turi boʻyicha guruh,
 * guruhda birinchi `per` ta qator + «Yana N ta», qidiruv. Qatorlar va ularning tugmalari oʻzgarmaydi — faqat joylashuvi.
 * Roʻyxat `min` tadan qisqa boʻlsa — avvalgidek, oʻzgarishsiz chiqadi.
 * Tanlangan qator doim koʻrinadi (guruhi ochiq, «Yana» ichida qolmaydi).
 */
import { h } from './dom';
import { tr, tf } from '../i18n';

export interface LLItem {
  /** guruh kaliti (tur) */
  group: string;
  /** guruh nomi (allaqachon tarjima qilingan) */
  groupLabel: string;
  /** guruh rangi (ixtiyoriy) */
  color?: string;
  /** qidiruv matni */
  text: string;
  /** qator va unga tegishli tugunlar (masalan tanlangan qatorning tahrir bloki) */
  nodes: HTMLElement[];
  sel?: boolean;
}
/** shut — tanlangan qatori bor, lekin foydalanuvchi yopgan guruhlar; sel — oxirgi koʻrilgan tanlov (yangi tanlovda shut tozalanadi) */
export interface LLState { flip: Set<string>; more: Set<string>; q: string; shut?: Set<string>; sel?: string }
export const llState = (): LLState => ({ flip: new Set(), more: new Set(), q: '', shut: new Set() });

const CHEV = '<path d="m6 9 6 6 6-6"/>';
const chev = (open: boolean) => {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('class', 'll-chev');
  s.style.transform = open ? 'rotate(180deg)' : '';
  s.innerHTML = CHEV; return s;
};

/**
 * `box` ichiga qatorlarni guruhlab joylaydi. Qidiruv maydonini qaytaradi (roʻyxat qisqa boʻlsa — null);
 * uni chaqiruvchi roʻyxat ustiga qoʻyadi.
 */
export function longList(box: HTMLElement, items: LLItem[], st: LLState, redraw: () => void,
  o: { id: string; min?: number; per?: number; placeholder?: string }): HTMLElement | null {
  const min = o.min ?? 8, per = o.per ?? 6;
  if (items.length <= min) { for (const it of items) box.append(...it.nodes); return null; }
  const order: string[] = [], by = new Map<string, LLItem[]>();
  for (const it of items) { if (!by.has(it.group)) { by.set(it.group, []); order.push(it.group); } by.get(it.group)!.push(it); }
  const many = order.length > 1, few = order.length <= 3;
  // ARIA: guruhlar boʻlsa, har guruh tanasi — oʻz roʻyxati (sarlavha tugmasi listbox ichida turmasin)
  const lb = box.getAttribute('role') === 'listbox' && many;
  if (lb) box.removeAttribute('role');
  // 09.12 (egasi: «yigʻish va ochish yaxshi ishlamayapti»): tanlangan qatori bor guruh ham yopiladi; yangi qator tanlansa — yana ochiladi
  const shut = st.shut ??= new Set(), selKey = items.find(x => x.sel)?.text ?? '';
  if (selKey !== (st.sel ?? '')) { shut.clear(); st.sel = selKey; }
  const refs: { g: string; head: HTMLElement | null; cnt: HTMLElement | null; body: HTMLElement; rows: { it: LLItem; extra: boolean }[]; moreBtn: HTMLElement | null; open: boolean }[] = [];
  for (const g of order) {
    const list = by.get(g)!, hasSel = list.some(x => x.sel);
    const open = !many || (hasSel ? !shut.has(g) : few !== st.flip.has(g));
    const cnt = many ? h('span', { class: 'v', 'data-llcnt': g }, String(list.length)) : null;
    const head = many ? h('button', { class: 'li ll-head', type: 'button', 'data-llg': g, 'aria-expanded': open,
      onclick: () => {
        if (hasSel) { if (open) shut.add(g); else shut.delete(g); }
        else if (st.flip.has(g)) st.flip.delete(g); else st.flip.add(g);
        redraw();
      } },
      list[0].color ? h('i', { class: 'sw', style: `background:${list[0].color}` }) : '',
      h('span', { class: 'k' }, list[0].groupLabel), cnt, chev(open)) : null;
    const body = h('div', { class: 'll-body', 'data-llb': g, role: lb ? 'listbox' : null, 'aria-label': lb ? list[0].groupLabel : null });
    const showAll = st.more.has(g);
    const rows = list.map((it, k) => ({ it, extra: !showAll && k >= per && !it.sel }));
    for (const r of rows) { for (const n of r.it.nodes) { if (r.extra) n.hidden = true; body.append(n); } }
    const hiddenN = rows.filter(r => r.extra).length;
    const moreBtn = hiddenN ? h('button', { class: 'li ll-more', type: 'button', 'data-llmore': g, onclick: () => { st.more.add(g); redraw(); } },
      h('span', { class: 'k' }, tf('Yana ${n} ta', { n: hiddenN }))) : null;
    if (moreBtn) body.append(moreBtn);
    if (!open) body.hidden = true;
    if (head) box.append(head);
    box.append(body);
    refs.push({ g, head, cnt, body, rows, moreBtn, open });
  }
  const apply = () => {
    const q = st.q.trim().toLocaleLowerCase();
    for (const r of refs) {
      let n = 0;
      for (const row of r.rows) {
        const hit = !q || row.it.text.toLocaleLowerCase().includes(q);
        const show = q ? hit : !row.extra;
        if (show) n++;
        for (const node of row.it.nodes) node.hidden = !show;
      }
      if (r.moreBtn) r.moreBtn.hidden = !!q;
      // qidiruvda sarlavhada — topilganlar soni
      if (r.cnt) r.cnt.textContent = String(q ? n : r.rows.length);
      if (r.head) r.head.hidden = !!q && n === 0;
      r.body.hidden = q ? n === 0 : !r.open;
    }
  };
  const inp = h('input', { type: 'search', class: 'input ll-q', id: `${o.id}Q`, value: st.q, placeholder: o.placeholder ?? tr('Qidirish'), 'aria-label': o.placeholder ?? tr('Qidirish'),
    oninput: (e: Event) => { st.q = (e.target as HTMLInputElement).value; apply(); } });
  if (st.q) apply();
  return inp;
}
