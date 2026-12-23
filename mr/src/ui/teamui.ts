/**
 * «Jamoa» paneli (01.12.2026): rejadagi izohlar va dahani odamga biriktirish. Server — /collab/<sk>/… (storage/collab.ts).
 * Yengil: oʻng tomonda bitta tor panel, uch boʻlim («Muhokama» · «Dahalar» · «Qadamlar»); rejada faqat raqamli nuqtalar.
 * 08.12 (egasi: «barcha soha vakillaridan kimdir kirib tekshirishi yoki toʻldirishi»; «farqi yoʻq kim kirishi, asosiysi jamoa boʻlib
 * ishlash imkoniyati»): «Qadamlar» — har 13 qadamga masʼul, holat va qisqa eslatma; «Tayyor» ni boshqa aʼzo qoʻysa — «Tekshirdi».
 * Server oʻzgarmaydi: dahalar bilan bitta biriktirish jadvali, kod — `q/<qadam id>` (STEP_UNIT).
 * Nuqtalar — sahna ustidagi HTML qatlam; joylashuv faqat panel ochiqligida, har kadrda yangilanadi (kamera aylanadi).
 * Barcha matn textContent bilan chiqadi (izoh HTML sifatida talqin qilinmaydi).
 * 18.12 (1-bosqich prototipi): 4-boʻlim «Faoliyat» (versiyalar — kim saqlagan, muhim/nomlangan nusxalar, buyurtmachi tasdiqlari,
 * soʻnggi izoh va biriktirishlar); izohda @eslatish; buyurtmachi izohlari belgisi; bildirishnomadan izohga oʻtish (focus);
 * «review» havolasi bilan ochilganda — buyurtmachi koʻrinishi: ismini yozib izoh qoldiradi va «Maʼqulladim» bosadi.
 */
import { joyNom } from '../chizmadon/qurilma/joy';
import { tr, tf } from '../i18n';
import { kutYoz } from './kolba';
import type { Project } from '../core/doc';
import type { XY } from '../core/geo';
import { unitList, unitAt, type Unit } from '../core/units';
import { teamKey, listComments, addComment, patchComment, delComment, listAssign, setAssign, listVersions, labelVersion, guestList, guestAdd, guestApprove, STATUSES, type Comment, type Assign, type Person, type TeamRole, type Status, type Version, type Approval } from '../storage/collab';
import { getVia } from '../storage/via';
import { current as currentUser, check as checkAuth } from '../account/session';
import { loginDialog } from '../account/login';
import { STEPS } from './steps';

export interface TeamHost {
  doc(): Project;
  /** sahna konteyneri (#scene) — nuqtalar qatlami shu ichida */
  scene: HTMLElement;
  pick(clientX: number, clientY: number): XY | null;
  toScreen(x: number, y: number): { x: number; y: number };
  /** joriy qadam raqami (izoh qaysi qadamda yozilgani) */
  step(): number;
  openShare(): void;
  /** 09.12: biriktirish oʻzgardi — qadam sarlavhasidagi «Masʼul · holat» qatori yangilansin */
  changed?(): void;
}
export type TeamTab = 'c' | 'u' | 'q' | 'f';
export interface TeamPanel { open(tab?: TeamTab): void; close(): void; readonly isOpen: boolean; dispose(): void; /** 18.12: bildirishnomadan — mavzuni ochib, nuqtaga */ focus(cid: number): void; /** 23.12: planshetda qalam bilan aylantirilgan joyga yangi izoh */ yangi(p: XY): void }
/** qadam biriktirishining kodi (dahalar bilan bitta jadvalda; daha kodi «D-…» — toʻqnashmaydi) */
export const STEP_UNIT = (id: string): string => `q/${id}`;
const isStepUnit = (u: string): boolean => u.startsWith('q/');

const CSS = `
.tm{--bg:#fff;--fg:#141414;--mut:#6b6862;--ln:#e4e1da;--hi:#f4f2ed;position:fixed;right:12px;top:72px;bottom:136px;z-index:40;width:min(340px,calc(100vw - 24px));display:flex;flex-direction:column;background:var(--bg);color:var(--fg);border-radius:16px;box-shadow:0 10px 34px rgba(0,0,0,.16),0 0 0 .5px var(--ln);font:13px/1.4 inherit;overflow:hidden}
[data-theme=dark] .tm{--bg:#1f2124;--fg:#ecebe7;--mut:#a3a19b;--ln:#34373b;--hi:#2a2d31}
.tm-h{display:flex;align-items:center;gap:6px;padding:10px 10px 8px 14px;border-bottom:1px solid var(--ln)}
.tm-tabs{display:flex;gap:2px;flex:1}
.tm :where(button){all:unset;box-sizing:border-box;cursor:pointer;font:inherit}
.tm button:focus-visible,.tm select:focus-visible,.tm textarea:focus-visible{outline:2px solid var(--fg);outline-offset:1px}
.tm-tab{padding:5px 10px;border-radius:9px;color:var(--mut);font-weight:600}
.tm-tab[aria-selected=true]{background:var(--fg);color:var(--bg)}
.tm-x{width:28px;height:28px;border-radius:8px;text-align:center;color:var(--mut);font-size:16px}
.tm-x:hover,.tm-b:hover{background:var(--hi)}
.tm-body{flex:1;overflow:auto;padding:10px 12px 14px;display:flex;flex-direction:column;gap:10px}
.tm-b{padding:6px 11px;border-radius:9px;border:1px solid var(--ln);white-space:nowrap;font-size:12.5px}
.tm-b.pri{background:var(--fg);color:var(--bg);border-color:var(--fg)}
.tm-b[disabled]{opacity:.5;cursor:default}
.tm-b.s{padding:3px 8px;border-color:transparent;color:var(--mut)}
.tm-row{display:flex;gap:6px;align-items:center;flex-wrap:wrap}
.tm-note{color:var(--mut);font-size:12.5px;margin:0}
.tm-err{color:#b3261e;font-size:12.5px;margin:0}
[data-theme=dark] .tm-err{color:#ff8a80}
.tm textarea,.tm select{font:inherit;color:var(--fg);background:var(--bg);border:1px solid var(--ln);border-radius:9px;padding:6px 8px;min-width:0}
.tm textarea{width:100%;box-sizing:border-box;resize:vertical;min-height:54px}
.tm select{height:30px;padding:0 6px;max-width:100%}
.tm-th{border:1px solid var(--ln);border-radius:12px;padding:9px 10px;display:flex;flex-direction:column;gap:6px}
.tm-th.on{border-color:var(--fg)}
.tm-th.done{opacity:.62}
.tm-n{display:inline-grid;place-items:center;min-width:20px;height:20px;padding:0 5px;border-radius:10px;background:var(--fg);color:var(--bg);font-size:11.5px;font-weight:700;box-sizing:border-box}
.tm-meta{color:var(--mut);font-size:11.5px;display:flex;gap:6px;flex-wrap:wrap;align-items:center}
.tm-meta b{color:var(--fg);font-weight:600}
.tm-chip{border:1px solid var(--ln);border-radius:7px;padding:0 6px;font-size:11.5px}
.tm-txt{margin:0;white-space:pre-wrap;word-break:break-word}
.tm-re{border-left:2px solid var(--ln);padding-left:8px;display:flex;flex-direction:column;gap:2px}
.tm-u{display:grid;grid-template-columns:minmax(52px,auto) 1fr;gap:4px 8px;align-items:center;border-bottom:1px solid var(--ln);padding:7px 0}
.tm-u b{font-weight:600}
.tm-u .sel{grid-column:1/-1;display:flex;gap:6px}
.tm-u .sel select{flex:1 1 0}
.tm-q{grid-template-columns:18px 1fr;padding:6px 0}
.tm-q>b{color:var(--mut);font-size:11.5px}
.tm-q.on{background:var(--hi);margin:0 -6px;padding:6px;border-radius:8px}
.tm-q input,.tm-q .tm-meta{grid-column:2/-1}
.tm-q input{font:inherit;font-size:12.5px;color:var(--fg);background:var(--bg);border:1px solid var(--ln);border-radius:9px;height:28px;padding:0 8px;min-width:0}
.tm-q .ok{color:#1e7a3c;font-weight:600}
[data-theme=dark] .tm-q .ok{color:#7fd39a}
.tm-pins{position:absolute;inset:0;pointer-events:none;z-index:6;overflow:hidden}
.tm-pin{all:unset;position:absolute;left:0;top:0;pointer-events:auto;cursor:pointer;min-width:22px;height:22px;padding:0 5px;box-sizing:border-box;border-radius:11px 11px 11px 2px;background:#141414;color:#fff;font:700 11.5px/22px inherit;text-align:center;box-shadow:0 0 0 2px #fff,0 2px 8px rgba(0,0,0,.3);will-change:transform}
.tm-pin.on{background:#c0392b}
.tm-pin.done{background:#8a8780}
.tm-pin.draft{background:#c0392b;pointer-events:none}
.tm-placing #scene,.tm-placing #scene canvas{cursor:crosshair !important}
#teamMenu{display:none}
.so{display:flex;flex-wrap:wrap;align-items:center;gap:4px 8px;margin:6px 0 2px;font-size:12.5px;color:inherit;cursor:pointer;background:none;border:0;padding:2px 0;text-align:left;font-family:inherit;border-radius:8px}
.so:empty{display:none}
.so:focus-visible{outline:2px solid currentColor;outline-offset:2px}
.so-av{width:22px;height:22px;border-radius:50%;background:#141414;color:#fff;font:600 10px/22px ui-monospace,monospace;text-align:center;flex:none}
[data-theme=dark] .so-av{background:#ecebe7;color:#141414}
.so-st{display:inline-flex;align-items:center;gap:5px;padding:2px 8px;border-radius:999px;border:1px solid var(--ln,#e4e1da);font-size:11.5px}
.so-st i{width:7px;height:7px;border-radius:50%;display:inline-block}
.so-mut{color:var(--mut,#6b6862);font-size:11.5px}
.so-ln{flex-basis:100%;padding-left:30px;font-size:11.5px}
.so-ok{color:#1e7a3c;font-weight:600}
[data-theme=dark] .so-ok{color:#7fd39a}
.tm-chip.ext{border-color:#d89b1d;color:#8a5a00;background:#fdf3dc}
[data-theme=dark] .tm-chip.ext{color:#f0c060;background:#3a2f17}
.tm-chip.keep{border-color:#2f6fd6;color:#2f6fd6}
.tm-chip.ok{border-color:#1e7a3c;color:#1e7a3c}
.tm-v{display:grid;grid-template-columns:38px 1fr auto;gap:2px 8px;align-items:center;border-bottom:1px solid var(--ln);padding:7px 0}
.tm-v>b{font:600 12px ui-monospace,monospace;color:var(--mut)}
.tm-v .tm-meta{grid-column:2/3}
.tm-ev{display:flex;gap:8px;align-items:flex-start;padding:5px 0;font-size:12.5px}
.tm-ev i{flex:none;width:8px;height:8px;border-radius:50%;margin-top:5px;background:var(--mut)}
.tm-h2{margin:6px 0 0;font-size:12px;font-weight:700;color:var(--mut);text-transform:uppercase;letter-spacing:.04em}
.tm-ap{border:1px solid #1e7a3c;border-radius:12px;padding:10px;display:flex;flex-direction:column;gap:6px;background:color-mix(in srgb,#1e7a3c 6%,var(--bg))}
.tm input.tm-in{font:inherit;color:var(--fg);background:var(--bg);border:1px solid var(--ln);border-radius:9px;height:30px;padding:0 8px;min-width:0;width:100%;box-sizing:border-box}
@media (max-width:1180px){.top #teamPop{display:none}#teamMenu{display:block}}`;
let cssOn = false;
function css(): void { if (cssOn || typeof document === 'undefined') return; cssOn = true; const s = document.createElement('style'); s.textContent = CSS; document.head.append(s); }
css();   // modul yuklanganda: yuqori paneldagi tugma / menyu qatori koʻrinishi shu yerda (style.css ga tegilmaydi)

type Kid = Node | string | null | false | undefined;
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Record<string, string> = {}, ...kids: Kid[]): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag); for (const [k, v] of Object.entries(props)) if (k === 'class') e.className = v; else e.setAttribute(k, v);
  e.append(...kids.filter((k): k is Node | string => k != null && k !== false)); return e;
};
const btn = (text: string, cls = '', id = ''): HTMLButtonElement => { const b = el('button', { type: 'button', class: `tm-b ${cls}`.trim() }, text); if (id) b.id = id; return b; };
const when = (iso: string): string => { const d = new Date(iso); return Number.isNaN(+d) ? '' : d.toLocaleString(undefined, { dateStyle: 'short', timeStyle: 'short' }); };
export const statusName = (s: Status): string => tr(s === 'doing' ? 'Ishda' : s === 'review' ? 'Tekshiruvda' : s === 'done' ? 'Tayyor' : 'Boshlanmagan');
/** 18.12: telefon «+998 90 123 45 67» koʻrinishida */
export const fmtPhone = (w: string): string => { const m = /^\+998(\d{2})(\d{3})(\d{2})(\d{2})$/.exec(w); return m ? `+998 ${m[1]} ${m[2]} ${m[3]} ${m[4]}` : w; };
const short = (email: string | null): string => (email ? (email.startsWith('+') ? fmtPhone(email) : email.split('@')[0]) : '—');

export function teamPanel(h: TeamHost): TeamPanel {
  css();
  let box: HTMLElement | null = null, body: HTMLElement, pins: HTMLElement | null = null;
  let tab: TeamTab = 'c', sk: string | null = null, role: TeamRole = 'comment', me = '';
  let comments: Comment[] = [], assigns: Assign[] = [], people: Person[] = [];
  let active: number | null = null, showDone = false, placing = false, draft: { x: number; y: number; unit?: string } | null = null;
  let raf = 0, poll: ReturnType<typeof setInterval> | null = null, gate: 'view' | 'local' | 'login' | 'err' | null = null, errMsg = '', busy = false;
  // 18.12: «Faoliyat» va buyurtmachi (review havolasi) koʻrinishi
  let versions: Version[] = [], approvals: Approval[] = [], guest: string | null = null, guestVer = 0, focusCid: number | null = null, guestNote = '';
  const guestNameGet = (): string => { try { return localStorage.getItem('tm-guest-name') ?? ''; } catch { return ''; } };
  const guestNameSet = (v: string): void => { try { localStorage.setItem('tm-guest-name', v); } catch { /* */ } };
  const threads = () => comments.filter(c => c.parent == null);
  const num = (c: Comment) => threads().indexOf(c) + 1;

  /* ───── rejadagi nuqtalar ───── */
  const pinEls = new Map<number | 'draft', HTMLElement>();
  function drawPins(): void {
    if (!pins) return;
    pins.replaceChildren(); pinEls.clear();
    for (const c of threads()) {
      if (c.anchor?.x == null || c.anchor.y == null || (c.resolved && !showDone && c.cid !== active)) continue;
      const p = el('button', { type: 'button', class: `tm-pin${c.cid === active ? ' on' : ''}${c.resolved ? ' done' : ''}`, 'data-cid': String(c.cid), 'aria-label': `${tr('Izoh')} ${num(c)}` }, String(num(c)));
      p.onclick = e => { e.stopPropagation(); active = c.cid; tab = 'c'; render(); body.querySelector(`[data-th="${c.cid}"]`)?.scrollIntoView({ block: 'nearest' }); };
      pins.append(p); pinEls.set(c.cid, p);
    }
    if (draft) { const p = el('span', { class: 'tm-pin draft', id: 'tmDraftPin' }, '+'); pins.append(p); pinEls.set('draft', p); }
    place();
  }
  function place(): void {
    if (!pins) return;
    const r = h.scene.getBoundingClientRect();
    const put = (e: HTMLElement, x: number, y: number) => { const s = h.toScreen(x, y); e.style.transform = `translate(${Math.round(s.x - r.left)}px,${Math.round(s.y - r.top - 22)}px)`; };
    for (const c of threads()) { const e = pinEls.get(c.cid); if (e && c.anchor?.x != null && c.anchor.y != null) put(e, c.anchor.x, c.anchor.y); }
    const d = pinEls.get('draft'); if (d && draft) put(d, draft.x, draft.y);
  }
  const loop = () => { raf = requestAnimationFrame(loop); place(); };

  /* ───── nuqta qoʻyish rejimi: rejaga bitta bosish ───── */
  const stop = (e: Event) => { if (placing && h.scene.contains(e.target as Node) && !(e.target as HTMLElement).closest?.('.tm-pin')) { e.stopPropagation(); e.preventDefault(); } };
  const onDown = (e: PointerEvent) => {
    if (!placing || !h.scene.contains(e.target as Node)) return;
    e.stopPropagation(); e.preventDefault();
    const p = h.pick(e.clientX, e.clientY); if (!p) return;
    const u = unitAt(units(), p);
    draft = { x: p[0], y: p[1], ...(u ? { unit: u.code } : {}) };
    setPlacing(false); render(); (body.querySelector('#tmNewText') as HTMLTextAreaElement | null)?.focus();
  };
  const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && placing) { e.stopPropagation(); setPlacing(false); render(); } };
  function setPlacing(on: boolean): void {
    placing = on; document.documentElement.classList.toggle('tm-placing', on);
    const f = on ? 'addEventListener' : 'removeEventListener';
    document[f]('pointerdown', onDown as EventListener, true); document[f]('pointerup', stop, true); document[f]('click', stop, true); document[f]('keydown', onKey as EventListener, true);
  }
  let unitsCache: { doc: Project; list: Unit[] } | null = null;
  function units(): Unit[] { const d = h.doc(); if (unitsCache?.doc !== d) unitsCache = { doc: d, list: unitList(d) }; return unitsCache.list; }

  /* ───── server ───── */
  async function load(quiet = false): Promise<void> {
    if (!box) return;
    try {
      if (!sk && !guest) {
        const v = await getVia(h.doc().id);
        if (v?.token && v.mode === 'review') guest = v.token;
      }
      if (guest) {
        const g = await guestList(guest);
        comments = g.items.map(c => ({ cid: c.cid, parent: c.parent, author: c.author, body: c.body, anchor: c.anchor, assignee: null, resolved: c.resolved, resolvedBy: null, created: c.created, edited: null, ext: !c.team }));
        approvals = g.approvals; guestVer = g.version; role = 'comment'; me = guestNameGet(); gate = null; tab = 'c';
        if (box) render();
        return;
      }
      if (!sk) {
        const k = await teamKey(h.doc().id);
        if ('no' in k) {
          if (k.no === 'local' && !(currentUser() ?? await checkAuth().catch(() => null))) gate = 'login'; else gate = k.no;
          render(); return;
        }
        sk = k.sk;
      }
      const [c, a, v] = await Promise.all([listComments(sk), listAssign(sk), listVersions(sk).catch(() => null)]);
      comments = c.items; assigns = a.items; people = a.people; role = c.role; me = c.me; gate = null;
      if (v) { versions = v.items; approvals = v.approvals; }
      if (focusCid != null && comments.some(x => x.cid === focusCid)) { active = focusCid; tab = 'c'; focusCid = null; }
    } catch (e) {
      if (quiet) return;
      const code = (e as { code?: string })?.code;
      gate = code === 'auth' ? 'login' : 'err'; errMsg = (e as Error)?.message || tr('Server xatosi');
    }
    if (box) render();
  }
  // 09.12: amallar navbat bilan — tez ketma-ket tanlov (masʼul, keyin holat) tashlab yuborilmaydi (avval band paytida yoʻqolardi)
  let queue: Promise<void> = Promise.resolve();
  function act(fn: () => Promise<unknown>): Promise<void> {
    const run = queue.then(async () => {
      busy = true; errMsg = '';
      try { await fn(); await load(true); h.changed?.(); } catch (e) { errMsg = (e as Error)?.message || tr('Server xatosi'); }
      busy = false; if (box) render();
    });
    queue = run.catch(() => undefined);
    return run;
  }

  /* ───── chizish ───── */
  const personSel = (v: string | null, label: string, none: string): HTMLSelectElement => {
    const s = el('select', { 'aria-label': label }, el('option', { value: '' }, none));
    for (const p of people) { const o = el('option', { value: p.email }, p.email.startsWith('+') ? fmtPhone(p.email) : p.email); o.selected = p.email === v; s.append(o); }
    if (v && !people.some(p => p.email === v)) { const o = el('option', { value: v }, v); o.selected = true; s.append(o); }
    return s;
  };

  function viewComments(): Kid[] {
    const out: Kid[] = [];
    if (draft) {
      const ta = el('textarea', { id: 'tmNewText', maxlength: '2000', placeholder: tr('Izoh matni'), 'aria-label': tr('Izoh matni') });
      const who = personSel(null, tr('Kimga'), tr('Hech kimga biriktirilmagan')); who.id = 'tmNewWho';
      const send = btn(tr('Yuborish'), 'pri', 'tmNewSend'), cancel = btn(tr('Bekor qilish'), '', 'tmNewCancel');
      send.onclick = () => { const t = ta.value.trim(); if (!t) { ta.focus(); return; } const d = draft!;
        const anchor = { x: d.x, y: d.y, ...(d.unit ? { unit: d.unit } : {}), step: h.step() };
        if (guest) { const nm = guestNameGet().trim(); if (!nm) { errMsg = tr('Avval ismingizni yozing'); render(); return; }
          void act(async () => { const r = await guestAdd(guest!, { name: nm, body: t, anchor }); draft = null; active = r.comment.cid; }); return; }
        void act(async () => { const r = await addComment(sk!, { body: t, anchor, assignee: who.value || null }); draft = null; active = r.comment.cid; }); };
      cancel.onclick = () => { draft = null; render(); };
      if (!guest) ta.placeholder = tr('Izoh matni · @ism — eslatish (unga xabar boradi)');
      out.push(el('div', { class: 'tm-th on', id: 'tmNew' }, el('div', { class: 'tm-meta' }, el('b', {}, tr('Yangi izoh')), draft.unit ? el('span', { class: 'tm-chip' }, draft.unit) : null), ta, guest ? null : who, el('div', { class: 'tm-row' }, send, cancel)));
    } else {
      const add = btn(placing ? tr('Rejada joyni bosing… (Esc — bekor)') : tr('+ Izoh'), placing ? '' : 'pri', 'tmAdd');
      add.onclick = () => { setPlacing(!placing); render(); };
      const nDone = threads().filter(c => c.resolved).length;
      const tg = nDone ? btn(showDone ? tr('Hal qilinganlarni yashirish') : tf('Hal qilinganlar · ${n}', { n: nDone }), 's', 'tmDone') : null;
      if (tg) tg.onclick = () => { showDone = !showDone; render(); };
      const rf = btn('↻', 's', 'tmRefresh'); rf.title = tr('Yangilash'); rf.setAttribute('aria-label', tr('Yangilash')); rf.onclick = () => void load();
      out.push(el('div', { class: 'tm-row' }, add, tg, rf));
    }
    if (guest) out.unshift(...viewGuestTop());
    const list = threads().filter(c => showDone || !c.resolved || c.cid === active);
    if (!list.length && !draft) out.push(el('p', { class: 'tm-note', id: 'tmEmpty' }, tr('Hali izoh yoʻq. «+ Izoh» ni bosib, rejada joyni koʻrsating.')));
    for (const c of list) {
      const on = c.cid === active, mine = c.author === me;
      const head = el('div', { class: 'tm-meta' }, el('span', { class: 'tm-n' }, String(num(c))), el('b', {}, short(c.author)), el('span', {}, when(c.created)),
        c.anchor?.unit ? el('span', { class: 'tm-chip' }, joyNom(c.anchor.unit)) : null, c.ext && !guest ? el('span', { class: 'tm-chip ext' }, tr('Buyurtmachi')) : null, c.resolved ? el('span', { class: 'tm-chip' }, tr('hal qilindi')) : null);
      head.title = c.author;
      const th = el('div', { class: `tm-th${on ? ' on' : ''}${c.resolved ? ' done' : ''}`, 'data-th': String(c.cid) }, head, el('p', { class: 'tm-txt' }, c.body));
      if (c.assignee) th.append(el('div', { class: 'tm-meta' }, `${tr('Masʼul')}: `, el('b', {}, c.assignee.startsWith('+') ? fmtPhone(c.assignee) : c.assignee)));
      const res = comments.filter(r => r.parent === c.cid);
      for (const r of res) { const m = el('div', { class: 'tm-meta' }, el('b', {}, short(r.author)), r.ext && !guest ? el('span', { class: 'tm-chip ext' }, tr('Buyurtmachi')) : guest && !r.ext ? el('span', { class: 'tm-chip' }, tr('Loyiha jamoasi')) : null, el('span', {}, when(r.created))); m.title = r.author; th.append(el('div', { class: 'tm-re' }, m, el('p', { class: 'tm-txt' }, r.body))); }
      if (on) {
        const ta = el('textarea', { maxlength: '2000', placeholder: tr('Javob yozish'), 'aria-label': tr('Javob yozish'), style: 'min-height:38px' });
        const send = btn(tr('Javob'), 'pri'); send.dataset.act = 'reply';
        send.onclick = () => { const t = ta.value.trim(); if (!t) { ta.focus(); return; }
          if (guest) { const nm = guestNameGet().trim(); if (!nm) { errMsg = tr('Avval ismingizni yozing'); render(); return; } void act(() => guestAdd(guest!, { name: nm, body: t, parent: c.cid })); return; }
          void act(() => addComment(sk!, { body: t, parent: c.cid })); };
        if (guest) { th.append(ta, el('div', { class: 'tm-row' }, send)); out.push(th); continue; }
        const done = btn(c.resolved ? tr('Qayta ochish') : tr('Hal qilindi')); done.dataset.act = 'resolve';
        done.onclick = () => void act(() => patchComment(sk!, c.cid, { resolved: !c.resolved }));
        const who = personSel(c.assignee, tr('Masʼul'), tr('Hech kimga biriktirilmagan')); who.dataset.act = 'assign';
        who.onchange = () => void act(() => patchComment(sk!, c.cid, { assignee: who.value || null }));
        const row = el('div', { class: 'tm-row' }, send, done);
        if (mine || role === 'owner') { const d = btn(tr('Oʻchirish'), 's'); d.dataset.act = 'del'; d.onclick = () => { if (confirm(tr('Izoh javoblari bilan oʻchirilsinmi?'))) void act(async () => { await delComment(sk!, c.cid); active = null; }); }; row.append(d); }
        th.append(ta, who, row);
      } else { th.style.cursor = 'pointer'; th.onclick = () => { active = c.cid; render(); }; if (res.length) th.append(el('div', { class: 'tm-meta' }, tf('${n} ta javob', { n: res.length }))); }
      out.push(th);
    }
    return out;
  }

  function viewUnits(): Kid[] {
    const us = units(), by = new Map(assigns.map(a => [a.unit, a]));
    const out: Kid[] = [];
    if (!us.length) out.push(el('p', { class: 'tm-note', id: 'tmNoUnits' }, tr('Rejada hali daha yoʻq — avval koʻchalar va kvartallarni chizing.')));
    else out.push(el('p', { class: 'tm-note' }, role === 'comment' ? tr('Sizga biriktirilgan daha holatini oʻzgartira olasiz.') : tr('Har dahaga bitta masʼul va holat. Koʻchalar qayta chizilsa daha kodlari siljishi mumkin.')));
    const full = role !== 'comment';
    const row = (code: string, sub: string, gone: boolean) => {
      const a = by.get(code) ?? null, own = !!a?.email && a.email === me;
      const who = personSel(a?.email ?? null, tf('${c} masʼuli', { c: code }), tr('Masʼul yoʻq')); who.dataset.unit = code; who.disabled = !full;
      who.onchange = () => void act(() => setAssign(sk!, { unit: code, email: who.value || null }));
      const st = el('select', { 'aria-label': tf('${c} holati', { c: code }) }); st.dataset.status = code; st.disabled = !(full || own);
      for (const s of STATUSES) { const o = el('option', { value: s }, statusName(s)); o.selected = (a?.status ?? 'todo') === s; st.append(o); }
      st.onchange = () => void act(() => setAssign(sk!, { unit: code, status: st.value as Status }));
      const r = el('div', { class: 'tm-u', 'data-u': code }, el('b', {}, code), el('span', { class: 'tm-meta' }, sub), el('div', { class: 'sel' }, who, st));
      if (gone && full) { const x = btn(tr('Olib tashlash'), 's'); x.onclick = () => void act(() => setAssign(sk!, { unit: code, clear: true })); r.append(x); }
      return r;
    };
    for (const u of us) out.push(row(u.code, `${(u.area / 1e4).toFixed(2).replace('.', ',')} ${tr('ga')}`, false));
    const known = new Set(us.map(u => u.code));
    for (const a of assigns) if (!known.has(a.unit) && !isStepUnit(a.unit)) out.push(row(a.unit, tr('rejada yoʻq'), true));
    return out;
  }

  /** 08.12: 13 qadam — masʼul, holat, eslatma; kim oxirgi oʻzgartirgani va «Tayyor» ni kim tasdiqlagani */
  function viewSteps(): Kid[] {
    const by = new Map(assigns.map(a => [a.unit, a])), full = role !== 'comment', cur = h.step();
    const out: Kid[] = [el('p', { class: 'tm-note' }, role === 'comment' ? tr('Sizga biriktirilgan qadam holati va eslatmasini oʻzgartira olasiz.')
      : tr('Har qadamga bitta masʼul va holat — jamoaning istalgan aʼzosi. Ish tugasa «Tekshiruvda», boshqa aʼzo tekshirib «Tayyor» qiladi.'))];
    for (const s of STEPS) {
      const code = STEP_UNIT(s.id), a = by.get(code) ?? null, own = !!a?.email && a.email === me, n = s.n;
      const who = personSel(a?.email ?? null, tf('${n}-qadam masʼuli', { n }), tr('Masʼul yoʻq')); who.dataset.qstep = s.id; who.disabled = !full;
      who.onchange = () => void act(() => setAssign(sk!, { unit: code, email: who.value || null }));
      const st = el('select', { 'aria-label': tf('${n}-qadam holati', { n }) }); st.dataset.qstatus = s.id; st.disabled = !(full || own);
      for (const x of STATUSES) { const o = el('option', { value: x }, statusName(x)); o.selected = (a?.status ?? 'todo') === x; st.append(o); }
      st.onchange = () => void act(() => setAssign(sk!, { unit: code, status: st.value as Status }));
      const nt = el('input', { type: 'text', maxlength: '300', placeholder: tr('Qisqa eslatma'), 'aria-label': tf('${n}-qadam eslatmasi', { n }) });
      nt.value = a?.note ?? ''; nt.dataset.qnote = s.id; nt.disabled = !(full || own);
      nt.onchange = () => { const v = nt.value.trim(); if (v !== (a?.note ?? '')) void act(() => setAssign(sk!, { unit: code, note: v || null })); };
      // «Tayyor» ni masʼuldan boshqa kishi qoʻysa — tekshiruv; oʻzi qoʻysa — tekshirilmagan
      const meta = !a ? null : a.status === 'done'
        ? (a.email && a.by !== a.email ? el('span', { class: 'ok' }, `✓ ${tf('Tekshirdi: ${who} · ${t}', { who: short(a.by), t: when(a.updated) })}`) : el('span', {}, tf('Tayyor, tekshirilmagan: ${who} · ${t}', { who: short(a.by), t: when(a.updated) })))
        : el('span', {}, tf('Oxirgi oʻzgarish: ${who} · ${t}', { who: short(a.by), t: when(a.updated) }));
      if (meta) meta.title = a!.by;
      // yengil: masʼul yoki eslatma boʻlmasa — faqat ikki tanlov (eslatma maydoni chiqmaydi)
      out.push(el('div', { class: `tm-u tm-q${n === cur ? ' on' : ''}`, 'data-q': s.id }, el('b', {}, String(n)), el('span', {}, tr(s.title)),
        el('div', { class: 'sel', style: 'grid-column:2/-1' }, who, st), a?.email || a?.note ? nt : null, meta ? el('span', { class: 'tm-meta' }, meta) : null));
    }
    return out;
  }

  /** 18.12: «Faoliyat» — versiyalar (kim saqlagan), buyurtmachi tasdiqlari, soʻnggi izoh va biriktirishlar */
  function viewActivity(): Kid[] {
    const out: Kid[] = [];
    const canLabel = role !== 'comment';
    type Ev = { t: string; node: HTMLElement };
    const evs: Ev[] = [];
    const ev = (t: string, color: string, ...kids: Kid[]) => evs.push({ t, node: el('div', { class: 'tm-ev' }, el('i', { style: `background:${color}` }), el('div', {}, ...kids, el('div', { class: 'tm-meta' }, when(t)))) });
    for (const a of approvals) ev(a.created, '#1e7a3c', el('b', {}, a.name), ' ', el('span', { class: 'tm-chip ok' }, tr('Buyurtmachi')), ' ', tf('v${v} ni maʼqulladi', { v: a.version }), a.note ? el('p', { class: 'tm-txt' }, `«${a.note}»`) : null);
    for (const c of comments) { const th = c.parent == null; ev(c.created, c.ext ? '#d89b1d' : '#141414', el('b', {}, short(c.author)), ' ', th ? tr('izoh qoldirdi') : tr('javob yozdi'), c.ext ? el('span', { class: 'tm-chip ext', style: 'margin-left:6px' }, tr('Buyurtmachi')) : null, el('p', { class: 'tm-txt', style: 'color:var(--mut)' }, c.body.length > 90 ? c.body.slice(0, 90) + '…' : c.body)); }
    for (const a of assigns) { const st = isStepUnit(a.unit) ? STEPS.find(s => STEP_UNIT(s.id) === a.unit) : null;
      ev(a.updated, DOT[a.status], el('b', {}, short(a.by)), ' ', tf('${u}: ${s}', { u: st ? tf('${n}-qadam', { n: st.n }) : a.unit, s: statusName(a.status) }), a.email ? ` · ${tr('masʼul')} ${short(a.email)}` : ''); }
    evs.sort((a, b) => b.t.localeCompare(a.t));
    out.push(el('h4', { class: 'tm-h2' }, tr('Versiyalar')));
    if (!versions.length) out.push(el('p', { class: 'tm-note' }, tr('Hali saqlangan nusxa yoʻq.')));
    else out.push(el('p', { class: 'tm-note' }, tr('Oxirgi 5 ta avtosaqlash, har soatning birinchi nusxasi va nomlangan nusxalar saqlanadi.')));
    for (const v of versions) {
      const ap = approvals.filter(a => a.version === v.version);
      const meta = el('div', { class: 'tm-meta' }, el('b', {}, v.by ? short(v.by) : '—'), el('span', {}, when(v.created)),
        v.label ? el('span', { class: 'tm-chip keep' }, v.label) : v.keep ? el('span', { class: 'tm-chip' }, tr('soatlik nusxa')) : null,
        ...ap.map(a => el('span', { class: 'tm-chip ok' }, `✓ ${a.name}`)));
      if (v.by) meta.title = v.by;
      const row = el('div', { class: 'tm-v', 'data-ver': String(v.version) }, el('b', {}, `v${v.version}`), meta);
      if (canLabel) {
        const b = btn(v.label ? tr('Nomini olish') : tr('Nomlash'), 's'); b.dataset.label = String(v.version);
        b.onclick = () => { const l = v.label ? null : prompt(tr('Nusxa nomi (masalan: «Buyurtmachiga 18.12»)'), ''); if (!v.label && !l) return; void act(() => labelVersion(sk!, v.version, l)); };
        row.append(b);
      }
      out.push(row);
    }
    out.push(el('h4', { class: 'tm-h2' }, tr('Soʻnggi harakatlar')));
    if (!evs.length) out.push(el('p', { class: 'tm-note' }, tr('Hali harakat yoʻq.')));
    out.push(...evs.slice(0, 40).map(e => e.node));
    return out;
  }
  /** 18.12: buyurtmachi koʻrinishi tepasi — ism va «Maʼqulladim» */
  function viewGuestTop(): Kid[] {
    const nm = el('input', { class: 'tm-in', id: 'tmGuestName', maxlength: '60', placeholder: tr('Ismingiz (masalan: Akmal T., buyurtmachi)'), 'aria-label': tr('Ismingiz') });
    nm.value = guestNameGet(); nm.onchange = () => { guestNameSet(nm.value.trim()); me = nm.value.trim(); };
    const mine = approvals.filter(a => a.version === guestVer);
    const box2 = el('div', { class: 'tm-ap', id: 'tmApprove' }, el('b', {}, tf('Loyiha · v${v}', { v: guestVer })));
    if (mine.length) box2.append(el('p', { class: 'tm-note' }, `✓ ${tf('${n} maʼqullagan · ${t}', { n: mine.map(a => a.name).join(', '), t: when(mine[0].created) })}`));
    const note = el('input', { class: 'tm-in', id: 'tmApproveNote', maxlength: '300', placeholder: tr('Qisqa fikr (ixtiyoriy)'), 'aria-label': tr('Qisqa fikr') });
    note.value = guestNote; note.oninput = () => { guestNote = note.value; };   // qayta chizishda yoʻqolmaydi
    const ok = btn(tr('✓ Maʼqulladim'), 'pri', 'tmApproveBtn');
    ok.onclick = () => { const n = (nm.value || guestNameGet()).trim(); if (!n) { nm.focus(); errMsg = tr('Avval ismingizni yozing'); render(); return; } guestNameSet(n);
      void act(async () => { await guestApprove(guest!, { name: n, note: guestNote.trim() || undefined, version: guestVer }); guestNote = ''; }); };
    box2.append(note, el('div', { class: 'tm-row' }, ok), el('p', { class: 'tm-note' }, tr('Izoh qoldirish: «+ Izoh» ni bosib, rejada joyni koʻrsating. Izohlaringizni faqat loyiha jamoasi koʻradi.')));
    return [nm, box2];
  }

  function render(): void {
    if (!box) return;
    box.querySelectorAll<HTMLElement>('.tm-tab').forEach(t => { t.hidden = !!guest && t.dataset.tab !== 'c'; });
    box.querySelectorAll<HTMLElement>('.tm-tab').forEach(t => t.setAttribute('aria-selected', String(t.dataset.tab === tab)));
    const kids: Kid[] = [];
    if (gate === 'view') kids.push(el('p', { class: 'tm-note', id: 'tmGate' }, tr('Havola orqali ochilgan loyihada izohlar koʻrinmaydi. Izoh yozish uchun egasi sizni pochta orqali taklif qilishi kerak.')));
    else if (gate === 'login') { const b = btn(tr('Hisobga kirish'), 'pri', 'tmLogin'); b.onclick = async () => { if (await loginDialog()) void load(); }; kids.push(el('p', { class: 'tm-note', id: 'tmGate' }, tr('Izohlar va biriktirish uchun hisobga kiring.')), el('div', { class: 'tm-row' }, b)); }
    else if (gate === 'local') { const b = btn(tr('Ulashish'), 'pri', 'tmShare'); b.onclick = () => { api.close(); h.openShare(); }; kids.push(el('p', { class: 'tm-note', id: 'tmGate' }, tr('Izohlar va biriktirish bulutdagi loyihada ishlaydi. Avval loyihani bulutga koʻchiring va jamoani taklif qiling.')), el('div', { class: 'tm-row' }, b)); }
    else if (gate === 'err') { const b = btn(tr('Qayta urinish'), '', 'tmRetry'); b.onclick = () => void load(); kids.push(el('p', { class: 'tm-err', role: 'alert' }, errMsg), el('div', { class: 'tm-row' }, b)); }
    else if (!sk && !guest) kids.push(el('p', { class: 'tm-note' }, kutYoz(tr('Yuklanmoqda…'))));
    else if (guest) { if (errMsg) kids.push(el('p', { class: 'tm-err', role: 'alert' }, errMsg)); kids.push(...viewComments()); }
    else { if (errMsg) kids.push(el('p', { class: 'tm-err', role: 'alert' }, errMsg)); kids.push(...(tab === 'c' ? viewComments() : tab === 'u' ? viewUnits() : tab === 'f' ? viewActivity() : viewSteps())); }
    const top = body.scrollTop;
    // yozilayotgan qadam eslatmasi qayta chizishda (fon yangilanishi, boshqa tanlov) yoʻqolmaydi
    const ae = document.activeElement as HTMLInputElement | null, keep = ae && body.contains(ae) && ae.dataset.qnote ? { id: ae.dataset.qnote, v: ae.value, a: ae.selectionStart, b: ae.selectionEnd } : null;
    body.replaceChildren(...kids.filter((k): k is Node | string => k != null && k !== false));
    body.scrollTop = top;
    if (keep) { const n = body.querySelector<HTMLInputElement>(`input[data-qnote="${keep.id}"]`); if (n && !n.disabled) { n.value = keep.v; n.focus(); n.setSelectionRange(keep.a, keep.b); } }
    drawPins();
  }

  const api: TeamPanel = {
    get isOpen() { return !!box; },
    open(t) {
      if (t) tab = t;
      if (box) { render(); return; }
      body = el('div', { class: 'tm-body' });
      const mk = (id: TeamTab, text: string) => { const b = el('button', { type: 'button', class: 'tm-tab', role: 'tab', 'data-tab': id, id: id === 'c' ? 'tmTabC' : id === 'u' ? 'tmTabU' : id === 'f' ? 'tmTabF' : 'tmTabQ' }, text); b.onclick = () => { tab = id; if (placing) setPlacing(false); render(); }; return b; };
      const x = el('button', { type: 'button', class: 'tm-x', id: 'tmClose', 'aria-label': tr('Yopish'), title: tr('Yopish') }, '×'); x.onclick = () => api.close();
      box = el('aside', { class: 'tm', id: 'teamPanel', 'aria-label': tr('Jamoa') }, el('div', { class: 'tm-h' }, el('div', { class: 'tm-tabs', role: 'tablist' }, mk('c', tr('Muhokama')), mk('u', tr('Dahalar')), mk('q', tr('Qadamlar')), mk('f', tr('Faoliyat'))), x), body);
      document.body.append(box);
      pins = el('div', { class: 'tm-pins', id: 'tmPins' }); h.scene.append(pins);
      raf = requestAnimationFrame(loop);
      poll = setInterval(() => { if (!busy && !draft && !placing && document.visibilityState === 'visible') void load(true); }, 60_000);
      render(); void load();
    },
    close() {
      if (!box) return;
      if (placing) setPlacing(false);
      cancelAnimationFrame(raf); if (poll) clearInterval(poll); poll = null;
      box.remove(); box = null; pins?.remove(); pins = null; pinEls.clear(); draft = null;
    },
    dispose() { api.close(); },
    yangi(p) {
      const u = unitAt(units(), p); draft = { x: p[0], y: p[1], ...(u ? { unit: u.code } : {}) }; if (placing) setPlacing(false);
      api.open('c'); (body?.querySelector('#tmNewText') as HTMLTextAreaElement | null)?.focus();
    },
    focus(cid) {
      if (comments.some(c => c.cid === cid)) { active = cid; tab = 'c'; } else focusCid = cid;
      api.open('c');
      requestAnimationFrame(() => body?.querySelector(`[data-th="${cid}"]`)?.scrollIntoView({ block: 'nearest' }));
    },
  };
  return api;
}

/* ───── 09.12 (egasi, namuna A): qadam sarlavhasi ostida «Masʼul · holat» ───── */
const DOT: Record<Status, string> = { todo: '#8a8780', doing: '#2f6fd6', review: '#d89b1d', done: '#1e7a3c' };
const initials = (email: string): string => { if (email.startsWith('+')) return email.slice(-2); const n = email.split('@')[0].replace(/[^\p{L}\p{N}]+/gu, ' ').trim().split(' '); return ((n[0]?.[0] ?? '') + (n[1]?.[0] ?? n[0]?.[1] ?? '')).toUpperCase(); };
export interface StepStrip { mount(stepId: string, n: number): HTMLElement; refresh(): void; dispose(): void }
/**
 * Loyiha ulashilgan va jamoada 2+ aʼzo boʻlsa: joriy qadam masʼuli, holati va «✓ Tekshirdi» (Jamoa → «Qadamlar» bilan bitta maʼlumot).
 * Ulashilmagan, kirilmagan yoki xato — hech narsa chiqmaydi (yengil). Bosilsa — Jamoa → «Qadamlar».
 */
export function stepStrip(host: { docId(): string; openSteps(): void }): StepStrip {
  let doc = '', sk: string | null = null, assigns: Assign[] = [], people: Person[] = [], ok = false, busy = false;
  let cur: { el: HTMLElement; id: string; n: number } | null = null;
  const timer = setInterval(() => { if (cur?.el.isConnected && document.visibilityState === 'visible') refresh(); }, 60_000);
  function paint(): void {
    if (!cur) return;
    const { el: box, id, n } = cur;
    box.replaceChildren();
    if (!ok || people.length < 2) return;
    const a = assigns.find(x => x.unit === STEP_UNIT(id)) ?? null;
    box.setAttribute('aria-label', tf('${n}-qadam masʼuli', { n }));
    if (!a || (!a.email && a.status === 'todo')) { box.append(el('span', { class: 'so-mut' }, tr('+ Masʼul biriktirish'))); return; }
    if (a.email) box.append(el('span', { class: 'so-av' }, initials(a.email)), el('span', {}, short(a.email)));
    const st = el('span', { class: 'so-st' }, el('i', { style: `background:${DOT[a.status]}` }), statusName(a.status));
    box.append(st);
    if (a.status !== 'done') { box.append(el('span', { class: 'so-mut' }, when(a.updated))); return; }
    box.append(a.email && a.by !== a.email
      ? el('span', { class: 'so-ln so-ok' }, `✓ ${tf('Tekshirdi: ${who} · ${t}', { who: short(a.by), t: when(a.updated) })}`)
      : el('span', { class: 'so-ln so-mut' }, tf('Tayyor, tekshirilmagan: ${who} · ${t}', { who: short(a.by), t: when(a.updated) })));
  }
  function refresh(): void {
    if (busy) return;
    const d = host.docId(); if (d !== doc) { doc = d; sk = null; ok = false; assigns = []; people = []; }
    busy = true;
    void (async () => {
      try {
        if (!sk) { const k = await teamKey(d); if ('no' in k) { ok = false; return; } sk = k.sk; }
        const a = await listAssign(sk); if (d !== doc) return;
        assigns = a.items; people = a.people; ok = true;
      } catch { ok = false; }
      finally { busy = false; paint(); }
    })();
  }
  return {
    mount(id, n) {
      const box = el('button', { type: 'button', class: 'so', id: 'stepOwner' });
      box.onclick = () => host.openSteps();
      cur = { el: box, id, n }; paint();
      if (host.docId() !== doc || !ok) refresh();
      return box;
    },
    refresh,
    dispose() { clearInterval(timer); cur = null; },
  };
}
