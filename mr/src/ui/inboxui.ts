/**
 * Bildirishnomalar qoʻngʻiroqchasi (18.12.2026, jamoa ishi 1-bosqich prototipi). Server — GET /inbox, POST /inbox/read (server/src/collab.js).
 * Kim nima qildi: @eslatish, javob, biriktirish, holat, «hal qilindi», buyurtmachi izohi va tasdigʻi.
 * Bosilsa — oʻsha loyiha ochiladi va «Jamoa» panelida mavzu (nuqta) koʻrsatiladi. Hisobga kirilmagan boʻlsa — koʻrinmaydi.
 * Har 60 s da (sahifa koʻrinib tursa) yangilanadi. Matnlar textContent bilan.
 */
import { tr, tf } from '../i18n';
import { api } from '../storage/cloud';
import { current as currentUser, check as checkAuth, onAuth } from '../account/session';
import { statusName, fmtPhone } from './teamui';
import { STEPS } from './steps';
import type { Status } from '../storage/collab';

export interface InboxItem {
  nid: number; kind: 'mention' | 'reply' | 'assign' | 'status' | 'resolved' | 'client' | 'approve'; actor: string; text: string | null;
  ref: { cid?: number; unit?: string; status?: Status; version?: number } | null; created: string; read: boolean;
  project: { id: string; name: string; type: string; mine: boolean; sk: string | null };
}
export const listInbox = (): Promise<{ items: InboxItem[]; unread: number }> => api('/inbox');
export const readInbox = (b: { all?: boolean; nids?: number[] }): Promise<{ ok: boolean }> => api('/inbox/read', 'POST', b);

/** Telegram bot (server/src/telegram.js): ulangan boʻlsa bildirishnomalar Telegramga ham boradi */
export interface TgState { enabled: boolean; bot: string | null; linked: boolean; username: string | null }
export const tgState = (): Promise<TgState> => api('/me/telegram');
export const tgLink = (): Promise<{ url: string }> => api('/me/telegram/link', 'POST', {});
export const tgUnlink = (): Promise<TgState> => api('/me/telegram', 'DELETE');

/** bildirishnomadan keyin ochiladigan mavzu (boshqa loyihaga oʻtilsa — sahifa yuklangach) */
const FOCUS = 'tm-focus';
export function takeFocus(id: string): number | null {
  try { const v = JSON.parse(sessionStorage.getItem(FOCUS) || 'null'); if (v?.id !== id) return null; sessionStorage.removeItem(FOCUS); return Number(v.cid) || null; } catch { return null; }
}

const CSS = `
.ibx-b{position:relative}
.ibx-b .ibx-n{position:absolute;top:-3px;right:-3px;min-width:16px;height:16px;padding:0 4px;box-sizing:border-box;border-radius:8px;background:#c0392b;color:#fff;font:700 10px/16px inherit;text-align:center}
.ibx{position:fixed;top:60px;right:12px;z-index:60;width:min(380px,calc(100vw - 24px));max-height:min(70vh,560px);display:flex;flex-direction:column;background:var(--bg,#fff);color:var(--fg,#141414);border-radius:16px;box-shadow:0 10px 34px rgba(0,0,0,.18),0 0 0 .5px var(--ln,#e4e1da);overflow:hidden;font-size:13px}
.ibx-h{display:flex;align-items:center;gap:8px;padding:10px 12px;border-bottom:1px solid var(--ln,#e4e1da)}
.ibx-h b{flex:1}
.ibx-h button,.ibx-f button{all:unset;cursor:pointer;font-size:12px;color:var(--mut,#6b6862);padding:3px 6px;border-radius:7px}
.ibx-h button:hover{background:var(--hi,#f4f2ed)}
.ibx-f{display:flex;gap:4px;padding:6px 10px;border-bottom:1px solid var(--ln,#e4e1da)}
.ibx-f button[aria-pressed=true]{background:var(--fg,#141414);color:var(--bg,#fff)}
.ibx-l{overflow:auto;flex:1}
.ibx-i{all:unset;box-sizing:border-box;display:grid;grid-template-columns:28px 1fr;gap:2px 10px;width:100%;padding:9px 12px;border-bottom:1px solid var(--ln,#e4e1da);cursor:pointer}
.ibx-i:hover{background:var(--hi,#f4f2ed)}
.ibx-i.new{background:color-mix(in srgb,#2f6fd6 7%,transparent)}
.ibx-av{grid-row:span 3;width:28px;height:28px;border-radius:50%;background:#141414;color:#fff;font:600 10.5px/28px ui-monospace,monospace;text-align:center}
.ibx-av.cl{background:#d89b1d}
.ibx-t b{font-weight:600}
.ibx-q{color:var(--mut,#6b6862);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ibx-m{color:var(--mut,#6b6862);font-size:11.5px}
.ibx-e{padding:18px 14px;color:var(--mut,#6b6862)}
.ibx-tg{display:flex;align-items:center;gap:8px;padding:9px 12px;border-top:1px solid var(--ln,#e4e1da);font-size:12px;color:var(--mut,#6b6862)}
.ibx-tg span{flex:1}
.ibx-tg button{all:unset;cursor:pointer;padding:5px 10px;border-radius:8px;font-weight:600;font-size:12px}
.ibx-tg .go{background:#2aabee;color:#fff}
.ibx-tg .off{color:var(--mut,#6b6862)}
.ibx-tg .off:hover{background:var(--hi,#f4f2ed)}
[data-theme=dark] .ibx{--bg:#1f2124;--fg:#ecebe7;--mut:#a3a19b;--ln:#34373b;--hi:#2a2d31}`;
let cssOn = false;
function css(): void { if (cssOn || typeof document === 'undefined') return; cssOn = true; const s = document.createElement('style'); s.textContent = CSS; document.head.append(s); }

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Record<string, string> = {}, ...kids: (Node | string | null)[]): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag); for (const [k, v] of Object.entries(props)) if (k === 'class') e.className = v; else e.setAttribute(k, v);
  e.append(...kids.filter((k): k is Node | string => k != null)); return e;
};
const short = (w: string): string => (w.startsWith('+') ? fmtPhone(w) : w.includes('@') ? w.split('@')[0] : w);
const initials = (w: string): string => { if (w.startsWith('+')) return w.slice(-2); const n = short(w).replace(/\s*\(buyurtmachi\)$/, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim().split(' '); return ((n[0]?.[0] ?? '') + (n[1]?.[0] ?? n[0]?.[1] ?? '')).toUpperCase(); };
const ago = (iso: string): string => {
  const s = (Date.now() - new Date(iso).getTime()) / 1e3;
  if (s < 60) return tr('hozir'); if (s < 3600) return tf('${n} daq oldin', { n: Math.floor(s / 60) });
  if (s < 86400) return tf('${n} soat oldin', { n: Math.floor(s / 3600) });
  return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
};
const unitName = (u?: string): string => { if (!u) return ''; if (!u.startsWith('q/')) return u; const s = STEPS.find(x => `q/${x.id}` === u); return s ? tf('${n}-qadam', { n: s.n }) : u; };
export function inboxLine(i: InboxItem): string {
  const a = short(i.actor), u = unitName(i.ref?.unit);
  switch (i.kind) {
    case 'mention': return tf('${a} sizni eslatdi', { a });
    case 'reply': return tf('${a} javob yozdi', { a });
    case 'assign': return u ? tf('${a} sizni masʼul qildi: ${u}', { a, u }) : tf('${a} mavzuni sizga biriktirdi', { a });
    case 'status': return tf('${a}: ${u} — ${s}', { a, u: u || tr('holat'), s: statusName((i.ref?.status ?? i.text ?? 'todo') as Status) });
    case 'resolved': return tf('${a} mavzuni hal qildi', { a });
    case 'client': return tf('${a} izoh qoldirdi', { a });
    case 'approve': return tf('${a} loyihani maʼqulladi', { a });
  }
}

export interface InboxHost {
  /** hozir ochiq loyiha id si (loyihalar sahifasida — null) */
  docId(): string | null;
  /** shu loyihaning oʻzida mavzuni koʻrsatish */
  focus(cid: number): void;
}
/** yuqori paneldagi qoʻngʻiroqcha tugmasi; dispose — taymer va obunani olib tashlaydi */
export function inboxButton(host: InboxHost): { el: HTMLElement; dispose(): void } {
  css();
  const b = el('button', { type: 'button', class: 'ib sm ibx-b', id: 'inboxBtn', 'aria-label': tr('Bildirishnomalar'), title: tr('Bildirishnomalar') });
  const icon = new DOMParser().parseFromString('<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>', 'image/svg+xml').documentElement;
  const badge = el('span', { class: 'ibx-n', id: 'inboxN' });
  b.append(document.importNode(icon, true), badge);
  let items: InboxItem[] = [], unread = 0, pop: HTMLElement | null = null, filter: 'all' | 'me' | 'client' = 'all';
  const paint = () => { badge.hidden = !unread; badge.textContent = unread > 9 ? '9+' : String(unread); b.hidden = !currentUser(); };
  let checked = false;
  async function load(): Promise<void> {
    // hisob holati hali soʻralmagan boʻlishi mumkin (masalan, sahifa yangilangan) — bir marta /me
    if (!currentUser() && !checked) { checked = true; await checkAuth().catch(() => null); }
    if (!currentUser()) { items = []; unread = 0; paint(); return; }
    try { const r = await listInbox(); items = r.items; unread = r.unread; } catch { /* eski server yoki tarmoq — jim */ }
    paint(); if (pop) draw();
  }
  function go(i: InboxItem): void {
    void readInbox({ nids: [i.nid] }).catch(() => undefined);
    i.read = true; unread = items.filter(x => !x.read).length; paint(); close();
    const cid = i.ref?.cid;
    if (host.docId() === i.project.id) { if (cid) host.focus(cid); return; }
    try { if (cid) sessionStorage.setItem(FOCUS, JSON.stringify({ id: i.project.id, cid })); } catch { /* */ }
    location.hash = i.project.mine || !i.project.sk ? `#/p/${encodeURIComponent(i.project.id)}` : `#/s/${i.project.sk}`;
  }
  function draw(): void {
    if (!pop) return;
    const list = pop.querySelector('.ibx-l')!;
    const shown = items.filter(i => filter === 'all' || (filter === 'client' ? i.kind === 'client' || i.kind === 'approve' : i.kind === 'mention' || i.kind === 'assign'));
    list.replaceChildren(...(shown.length ? shown.map(i => {
      const row = el('button', { type: 'button', class: `ibx-i${i.read ? '' : ' new'}`, 'data-nid': String(i.nid) },
        el('span', { class: `ibx-av${i.kind === 'client' || i.kind === 'approve' ? ' cl' : ''}` }, initials(i.actor)),
        el('span', { class: 'ibx-t' }, el('b', {}, inboxLine(i))),
        i.text && i.kind !== 'status' ? el('span', { class: 'ibx-q' }, `«${i.text}»`) : null,
        el('span', { class: 'ibx-m' }, `${i.project.name} · ${ago(i.created)}`));
      row.title = i.actor; row.onclick = () => go(i); return row;
    }) : [el('p', { class: 'ibx-e' }, tr('Hozircha bildirishnoma yoʻq. Sizni @eslatishsa, biror ishga masʼul qilishsa yoki buyurtmachi izoh qoldirsa — shu yerda chiqadi.'))]));
    pop.querySelectorAll<HTMLElement>('.ibx-f button').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.f === filter)));
  }
  const outside = (e: MouseEvent) => { if (pop && !pop.contains(e.target as Node) && !b.contains(e.target as Node)) close(); };
  function close(): void { pop?.remove(); pop = null; document.removeEventListener('mousedown', outside, true); }
  b.onclick = () => {
    if (pop) { close(); return; }
    const all = el('button', { type: 'button', id: 'inboxReadAll' }, tr('Hammasini oʻqildi qilish'));
    all.onclick = () => { void readInbox({ all: true }).then(load).catch(() => undefined); items.forEach(i => { i.read = true; }); unread = 0; paint(); draw(); };
    const f = (k: typeof filter, t: string) => { const x = el('button', { type: 'button', 'data-f': k }, t); x.onclick = () => { filter = k; draw(); }; return x; };
    pop = el('div', { class: 'ibx', id: 'inboxPop', role: 'dialog', 'aria-label': tr('Bildirishnomalar') },
      el('div', { class: 'ibx-h' }, el('b', {}, tr('Bildirishnomalar')), all),
      el('div', { class: 'ibx-f' }, f('all', tr('Hammasi')), f('me', tr('Menga')), f('client', tr('Buyurtmachi'))),
      el('div', { class: 'ibx-l' }),
      el('div', { class: 'ibx-tg', id: 'inboxTg', hidden: '' }));
    document.body.append(pop); document.addEventListener('mousedown', outside, true);
    draw(); void load(); void tgDraw();
  };
  /* Telegram qatori: bot sozlanmagan boʻlsa — koʻrinmaydi */
  let tgPoll: ReturnType<typeof setInterval> | null = null;
  async function tgDraw(st?: TgState): Promise<void> {
    const box = pop?.querySelector<HTMLElement>('#inboxTg'); if (!box) return;
    try { st ??= await tgState(); } catch { return; }
    if (!st.enabled) { box.hidden = true; return; }
    box.hidden = false; box.replaceChildren();
    if (st.linked) {
      const off = el('button', { type: 'button', class: 'off', id: 'inboxTgOff' }, tr('Uzish'));
      off.onclick = () => { void tgUnlink().then(x => tgDraw(x)).catch(() => undefined); };
      box.append(el('span', {}, st.username ? tf('Telegramga ulangan: @${u}', { u: st.username }) : tr('Telegramga ulangan')), off);
    } else {
      const go = el('button', { type: 'button', class: 'go', id: 'inboxTgGo' }, tr('Telegramga ulash'));
      go.onclick = () => {
        // oynani darhol ochamiz (bloklanmasin), havola kelgach manzilini qoʻyamiz
        const w = window.open('about:blank', '_blank');
        void tgLink().then(({ url }) => {
          if (w) w.location.href = url; else location.href = url;
          if (tgPoll) clearInterval(tgPoll);
          let n = 0;
          tgPoll = setInterval(() => { if (++n > 40 || !pop) { clearInterval(tgPoll!); tgPoll = null; return; }
            void tgState().then(x => { if (x.linked) { clearInterval(tgPoll!); tgPoll = null; void tgDraw(x); } }).catch(() => undefined); }, 3000);
        }).catch(() => { w?.close(); });
      };
      box.append(el('span', {}, tr('Bildirishnomalarni Telegramda oling')), go);
    }
  }
  paint(); void load();
  const timer = setInterval(() => { if (document.visibilityState === 'visible') void load(); }, 60_000);
  const off = onAuth(() => void load());
  return { el: b, dispose() { clearInterval(timer); if (tgPoll) clearInterval(tgPoll); off(); close(); } };
}
