/**
 * Koʻchasoz — kirish nuqtasi (app/kochasoz.html). Kanvasdagi «Koʻchasoz» sahifasi maketlari:
 *   #/a Tarmoq · #/b Kesim · #/c Chorraha · #/e Mikromodel · #/grafika Grafik kutubxona · #/varaq Albom varagʻi.
 * Qobiq: ekotizim sarlavhasi (5 xizmat), til (uz/en/ru), tungi rejim. Har rejim holati brauzerda saqlanadi;
 * B va Varaq bitta koʻcha maʼlumotini (kesim, rejadagi elementlar, tarmoqlar) birga ishlatadi.
 */
import { scoped, ctxProject, projectHref } from '../core/projctx';
import { isSvcId } from '../storage/svcprojects';
import { xizmatlarNav } from '../ui/xizmatlar';
import { setSvcThumb, shrink } from '../storage/svcthumb';
import { svcWatch } from '../storage/cloud';
// 3b-1: loyiha ichida — holat oʻzgarsa, loyiha bulutda boʻlsa bulutga yuboriladi
{ const p = ctxProject(); if (p) { svcWatch(p); setTimeout(() => { void import('./totarmoq').then(m => m.warmOsm(p)); }, 1500); } }
import { userMenu } from '../ui/settings';   // 08.12: bitta Sozlamalar (til, tema, hisob)
import { sahnaBtn } from '../ui/sahna';
import '../ui/ds2.css';
import './ks.css';
import '../ui/profiltanlov.css';   // 22.12: tayyor kesimlar qatori — Master rejadagi profil tanlovi bilan bitta
import { onTheme } from '../ui/theme';
import { h, svgIcon, toast, download } from '../ui/dom';
import { svcGlow } from '../ui/backdrop';
import { mrBackBtn } from '../ui/mrback';
import { logoSvg } from '../ui/logo';
import { tr, tf, getLang, setLang, onLang } from '../i18n';
import { mount, type DCLogic, type Mounted } from './dc';
import { exportSvg, exportPdf, sendToChizmadon, saveJson, openJson, svgText, cleanSvg, exportPng, safeName } from './io';
import { KESIM_OPTS_DEF, kesimDxf, type KesimOpts } from './kesimdxf';
import { zonesOf, zonesText, zoneSvg, OTHER_C, type Zone } from './zonamap';
import { qurilma, toliqTanla, toliqmi } from '../ui/telefon/qurilma';
import { initStats } from '../core/stats';
import '../account/pay';
import { isDesktop } from '../ui/desktop';
import { kesimNomi } from './ksapply';
import { ksRejimQ, ksRejimTanlov, DESK_HIDDEN_MODES } from './rejim';   // 19.12: ?rejim=kesim|tanlov, desktopda Chorraha/muhit yoʻq
initStats('ks');

type BoardId = 'a' | 'b' | 'c' | 'e' | 'grafika' | 'varaq';
interface BoardDef { load: () => Promise<{ default: new (p?: Record<string, unknown>) => DCLogic }>; tpl: () => Promise<{ default: string }>; title: string }
const BOARDS: Record<BoardId, BoardDef> = {
  a: { load: () => import('./boards/a'), tpl: () => import('./boards/a.html?raw'), title: 'Tarmoq' },
  b: { load: () => import('./boards/b'), tpl: () => import('./boards/b.html?raw'), title: 'Kesim' },
  c: { load: () => import('./boards/c'), tpl: () => import('./boards/c.html?raw'), title: 'Chorraha' },
  e: { load: () => import('./boards/e'), tpl: () => import('./boards/e.html?raw'), title: 'Mikromodel' },
  grafika: { load: () => import('./boards/grafika'), tpl: () => import('./boards/grafika.html?raw'), title: 'Grafik kutubxona' },
  varaq: { load: () => import('./boards/varaq'), tpl: () => import('./boards/varaq.html?raw'), title: 'Chizmadon varagʻi' },
};
const MODE_KEY: Record<string, BoardId | 'd'> = { A: 'a', B: 'b', C: 'c', D: 'd', E: 'e' };

/* ---------- tayyor qismlar (2026-10-18, Iskandar: «tayyor qismlarni chiqaramiz, tayyormaslarini yashirib — tez orada») ----------
 * Saytda: B (Kesim, Reja va Aksonometriya koʻrinishlari) va Albom varagʻi. Qolganlari — «Tez orada» belgisi bilan, bosilmaydi;
 * Grafik kutubxona — butunlay yashirin. «?beta» bilan ochilsa (brauzerda eslab qolinadi) — hammasi ochiq, ishlab chiqish uchun. */
const BETA = (() => {
  try {
    const q = new URLSearchParams(location.search);
    if (q.has('beta')) localStorage.setItem('ks-beta', q.get('beta') === '0' ? '0' : '1');
    return localStorage.getItem('ks-beta') === '1';
  } catch { return false; }
})();
/** ?embed — Master reja ichidagi oyna (MR «Koʻchasozda tahrirlash»): sarlavha yoʻq, faqat B; har oʻzgarish ota oynaga yuboriladi */
const EMBED = (() => { try { return new URLSearchParams(location.search).has('embed') && window.parent !== window; } catch { return false; } })();
if (EMBED) document.body.classList.add('ks-embed');
const READY_BOARDS = new Set<BoardId>(['b', 'c', 'varaq']);
const READY_MODES = new Set(['A', 'B', 'C']);
/** 13.11 (Iskandar): Chorraha (harakat modeli bilan) saytda — «beta» belgisi bilan */
/* 14.11 (Iskandar, «qani?»): A Tarmoq — xaritada chizish (studiya: koʻcha chizish, sathlar, harakatni sinash, funksional rejim) */
const BETA_MODES = new Set(['A', 'C']);
const HIDDEN_MODES = new Set(['E']);
const READY_VIEWS = new Set([0, 1, 2, 3, 4, 5, 6]);   // B: Kesim, Reja, Aksonometriya, koʻz balandligidan (3 piyoda, 4 bola, 5 velosipedchi, 6 haydovchi) (saqlangan 7 — 24.12 dagi alohida «3D» — aksonometriyaga oʻtadi)
const ready = (id: BoardId) => BETA || READY_BOARDS.has(id);
const SOON = () => tr('Tez orada');
/** Shablon qiymatlari: tayyor boʻlmagan rejim tugmalariga belgi, B koʻrinishlaridan faqat tayyorlari */
function gate(v0: Record<string, unknown>): Record<string, unknown> {
  // 19.12 (egasi): desktop ilovada Chorraha va Koʻcha muhiti yoʻq
  const v = isDesktop() && Array.isArray(v0.modes) ? { ...v0, modes: (v0.modes as { k: string }[]).filter(m => !DESK_HIDDEN_MODES.has(m.k)) } : v0;
  if (BETA) return v;
  const o = { ...v };
  /* Mikromodel saytda umuman koʻrinmaydi (Iskandar, 10:24: «alohida takomillashtiramiz, keyin chiqaramiz») */
  if (Array.isArray(o.modes)) o.modes = (o.modes as { k: string }[]).filter(m => !HIDDEN_MODES.has(m.k)).map(m => READY_MODES.has(m.k) ? (BETA_MODES.has(m.k) ? { ...m, soon: 'beta' } : m) : { ...m, dis: 'true', soon: SOON() });
  if (Array.isArray(o.views)) o.views = (o.views as unknown[]).filter((_x, i) => READY_VIEWS.has(i));
  /* 28.10 (5B): saytda faqat «Kesim» tayyor — rejimlar qatori yashiriladi, chizma tepaga koʻtariladi */
  if (Array.isArray(o.modes) && (o.modes as { dis?: string }[]).filter(m => !m.dis).length <= 1) { o.mtCls = 'off'; if (typeof o.pCls === 'string') o.pCls = `${o.pCls} nomt`; }
  return o;
}

/* ---------- saqlash ---------- */
/** B va Varaq uchun umumiy koʻcha (kesim) maʼlumoti */
const STREET = ['PL', 'els', 'rl', 'tplName', 'TPL', 'sk', 'uk', 'U', 'bL', 'bR', 'eL', 'eR', 'gfx', 'showU'];
const SHARED: Partial<Record<BoardId, string[]>> = { b: STREET, varaq: STREET, c: ['TPL'] };
/** faqat oʻsha oynada kerak (saqlanmaydi): tanlangan zona/tarmoq */
const VOLATILE = new Set(['sel', 'selU', 'vw', 'skMenu', 'ukMenu', 'peMenu', 'zaMenu', 'noCap', 'tq', 'tqO', 'tgS']);
const LS = { get(k: string): Record<string, unknown> | null { try { return JSON.parse(localStorage.getItem(scoped(k)) || 'null'); } catch { return null; } },
  set(k: string, v: unknown): void { try { localStorage.setItem(scoped(k), JSON.stringify(v)); } catch { /* toʻla */ } } };
const pick = (o: Record<string, unknown>, keys: string[]) => Object.fromEntries(keys.filter(k => k in o).map(k => [k, o[k]]));
const omit = (o: Record<string, unknown>, keys: string[]) => Object.fromEntries(Object.entries(o).filter(([k, v]) => !keys.includes(k) && typeof v !== 'function'));

/* ---------- qobiq ---------- */
const ICON = {
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
  lib: '<path d="M5 4v16M10 4v16M15 5l4 15"/>',
  sheet: '<path d="M4 5h16v14H4zM4 15h16M12 15v4"/>',
  map: '<path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2zM9 4v14M15 6v14"/>',
  save: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
  open: '<path d="M4 7h6l2 2h8v10H4zM4 7V5h6"/>',
};
const app = document.getElementById('ks')!;
const header = h('header', { class: 'eko glass' });
// 4-bosqich: xizmatning jonli fon naqshi va sarlavha ostidagi yonuvchi chiziq
svcGlow(header);
const stage = h('div', { class: 'ks-stage', id: 'ksStage' });
app.replaceChildren(header, stage);

/* 16.12 (egasi, ThinkPad ~1024×500): ochiladigan menyu karta yoki panel ichida kesilmasin — ekranga nisbatan
   (position: fixed) tugma ostiga qoʻyiladi; pastda joy yetmasa yuqoriga ochiladi, baribir sigʻmasa — oʻzi aylanadi */
function fitMenu(menu: HTMLElement): void {
  const wrap = menu.parentElement, a = wrap?.querySelector<HTMLElement>(':scope > button');
  if (!wrap || !a || !menu.isConnected) return;
  const pad = 8, gap = 4, vw = innerWidth, vh = innerHeight, ar = a.getBoundingClientRect(), wr = wrap.getBoundingClientRect();
  // 16.12 kechqurun: tor/past ekranda panel ichi CSS zoom (0,86) bilan kichraygan — oʻlchovlar ekranda, style esa menyuning oʻz pikselida
  const z = (menu as HTMLElement & { currentCSSZoom?: number }).currentCSSZoom || 1;
  const exp = !!menu.closest('.ks-exp'), w = Math.min(vw - 2 * pad, exp ? 250 : Math.max(wr.width, 200 * z));
  Object.assign(menu.style, { position: 'fixed', width: `${w / z}px`, right: 'auto', bottom: 'auto', maxHeight: 'none', overflowY: 'auto', zIndex: '60' });
  // yuqoriga ochilganda sarlavha (Fayl, xizmatlar) ostiga kirmasin
  const eb = header.offsetParent ? header.getBoundingClientRect().bottom : 0, top0 = Math.max(pad, eb + gap);
  const hh = menu.getBoundingClientRect().height, below = vh - ar.bottom - gap - pad, above = ar.top - gap - top0;
  const up = menu.classList.contains('up') ? (hh <= above || above > below) : (hh > below && above > below);
  const mh = Math.max(80, up ? above : below), top = up ? Math.max(top0, ar.top - gap - Math.min(hh, mh)) : ar.bottom + gap;
  const left = Math.max(pad, Math.min(vw - pad - w, exp ? ar.right - w : wr.left));
  Object.assign(menu.style, { top: `${top / z}px`, left: `${left / z}px`, maxHeight: `${mh / z}px` });
}
const fitMenus = () => stage.querySelectorAll<HTMLElement>('.ks-menu').forEach(fitMenu);
new MutationObserver(ms => {
  if (ms.some(m => [...m.addedNodes].some(n => n instanceof HTMLElement && (n.matches('.ks-menu') || !!n.querySelector('.ks-menu'))))) fitMenus();
}).observe(stage, { childList: true, subtree: true });
addEventListener('resize', fitMenus);
/* tor kartada koʻrinishlar segmenti (Kesim · Reja · Akso · Piyoda …) aylanadi: tanlangani doim koʻrinadi, sichqoncha gʻildiragi gorizontal suradi */
const VSEG = '.ws-b main .card>div:first-child>.seg:first-child', vSeen = new WeakSet<Element>();
new MutationObserver(() => {
  const sg = stage.querySelector<HTMLElement>(VSEG); if (!sg || vSeen.has(sg)) return; vSeen.add(sg);
  requestAnimationFrame(() => { const on = sg.querySelector<HTMLElement>('[aria-pressed="true"]'); if (on && sg.scrollWidth > sg.clientWidth) { const a = on.getBoundingClientRect(), b = sg.getBoundingClientRect(); sg.scrollLeft += a.left + a.width / 2 - (b.left + b.width / 2); } });
}).observe(stage, { childList: true, subtree: true });
stage.addEventListener('wheel', e => {
  const sg = (e.target as Element).closest?.<HTMLElement>(VSEG);
  if (sg && sg.scrollWidth > sg.clientWidth && Math.abs(e.deltaY) > Math.abs(e.deltaX)) { sg.scrollLeft += e.deltaY; e.preventDefault(); }
}, { passive: false });
document.addEventListener('scroll', e => { if (!(e.target instanceof Element && e.target.closest('.ks-menu'))) fitMenus(); }, true);

function ib(id: string, label: string, icon: string, on: () => void, extra = ''): HTMLButtonElement {
  const b = h('button', { class: `btn btn-sm btn-ghost icon-btn ${extra}`, id, type: 'button', title: tr(label), 'aria-label': tr(label), onclick: on }); b.append(svgIcon(icon)); b.querySelector('svg')!.classList.add('ic', 'sm'); return b;
}
function renderHeader(): void {
  const cur = route().id;
  header.replaceChildren(
    mrBackBtn('kochasoz'),
    h('a', { class: 'brand', href: '../index.html', title: tr('Bosh sahifa'), 'aria-label': 'Archemistry Lab' }, logoSvg(20)),
    h('span', { class: 'vr' }),
    xizmatlarNav('ks'),
    h('span', { class: 'sp' }),
    ...(BETA ? [(() => { const b = ib('ksGrafika', 'Grafik kutubxona', ICON.lib, () => go('grafika')); b.setAttribute('aria-pressed', String(cur === 'grafika')); return b; })()] : []),
    (() => { const b = ib('ksVaraq', 'Chizmadon varagʻi', ICON.sheet, () => go('varaq')); b.setAttribute('aria-pressed', String(cur === 'varaq')); return b; })(),
    fileMenu(),
    sahnaBtn(),   // 18.11 (T1): sahna rejimi — P / Esc
    // 08.12 (egasi: bitta Sozlamalar): til, tema va hisob — bitta tugma (ui/settings.ts)
    userMenu('ks', { onLang: l => setLang(l) }),
  );
  // 16.12 (egasi, ThinkPad): tor ekranda xizmatlar qatori aylanadi — joriy xizmat koʻrinib tursin (scrollIntoView emas: u .ws ni ham surib yuboradi)
  requestAnimationFrame(() => { const nav = header.querySelector<HTMLElement>('.svc'), on = nav?.querySelector<HTMLElement>('a.on'); if (nav && on && nav.scrollWidth > nav.clientWidth) nav.scrollLeft = on.offsetLeft - (nav.clientWidth - on.offsetWidth) / 2; });
}

/** 28.10 (5B): saqlash, ochish va oldingi studiya — bitta «Fayl» menyusida */
let fileOpen = false;
function fileMenu(): HTMLElement {
  const close = () => { fileOpen = false; renderHeader(); };
  // 16.12 (egasi, ThinkPad): uzun izohli band ikki qatorda (nom ustida, izoh ostida) — qatorlar ustma-ust tushmaydi
  const item = (id: string, label: string, note: string, on: () => void) => h('button', { type: 'button', role: 'menuitem', id, class: note.length > 12 ? 'two' : null, onclick: () => { close(); on(); } }, h('span', {}, tr(label)), h('span', { class: 't-foot' }, note));
  const btn = h('button', { class: 'btn btn-sm btn-ghost', id: 'ksFile', type: 'button', 'aria-haspopup': 'menu', 'aria-expanded': fileOpen, onclick: () => { fileOpen = !fileOpen; renderHeader(); } }, tr('Fayl'));
  const chev = svgIcon('<path d="M6 9l6 6 6-6"/>'); chev.classList.add('ic', 'sm'); btn.append(chev);
  return h('div', { class: 'ks-filew' }, btn, fileOpen ? h('div', { class: 'ks-fmenu', role: 'menu' },
    item('ksSave', 'Saqlash', '.json', () => saveJson(allState())),
    item('ksOpen', 'Faylni ochish', '.json', () => openJson(o => { restoreAll(o); toast(tr('Fayl ochildi')); })),
    /* 13.11 (Iskandar): xaritada chizish studiyasi hammaga ochiq — beta (chorrahada harakatni sinash bilan) */
    item('ksOld', 'Xaritada ishlash', 'beta · ' + tr('xaritada chizish va harakatni sinash'), () => { void import('./totarmoq').then(m => m.openTarmoq(ctxProject(), toast)); })) : null);
}
document.addEventListener('pointerdown', e => {
  const t = e.target as Element;
  if (fileOpen && !t.closest?.('.ks-filew')) { fileOpen = false; renderHeader(); }
  /* Kesim: ochiq roʻyxat/menyu tashqarida bosilsa yopiladi */
  if (current?.id === 'b' && !t.closest?.('.ks-dd-wrap')) {
    const st = current.m.inst.state as Record<string, unknown>, ks = ['skMenu', 'ukMenu', 'peMenu', 'zaMenu'].filter(k => st[k]);
    if (ks.length) current.m.inst.setState(Object.fromEntries(ks.map(k => [k, false])) as never);
  }
}, true);
document.addEventListener('keydown', e => { if (e.key === 'Escape' && fileOpen) { fileOpen = false; renderHeader(); } });

/* ---------- marshrut ---------- */
function route(): { id: BoardId } {
  if (EMBED) return { id: 'b' };
  const m = /^#\/(a|b|c|e|grafika|varaq)\b/.exec(location.hash), id = (m?.[1] as BoardId) ?? 'b';
  if (isDesktop() && id === 'c') return { id: 'b' };   // 19.12: desktopda Chorraha yoʻq
  return { id: ready(id) ? id : 'b' };
}
function go(id: BoardId): void { location.hash = `#/${id}`; }

let current: { id: BoardId; m: Mounted } | null = null;
let seq = 0;
/** 23.12 (egasi): telefon va planshetda Kesim oʻz ekranida (qurilma/). Holati va saqlanishi shu yerdagi bilan bitta; Master reja ichidagi oyna kompyuterdagidek */
const QR = EMBED ? 'kompyuter' : qurilma();
async function qurilmaEkran(inst: DCLogic, Motor: new (p?: Record<string, unknown>) => DCLogic): Promise<Mounted> {
  const pid = ctxProject(), host = {
    root: stage, inst, Motor, guruhlar: (await import('./boards/b')).mrGuruh, loyiha: () => pid,
    loyihaNomi: async () => (pid ? (await (await import('../storage/db')).getProject(pid).catch(() => null))?.name ?? '' : ''),
    chiqish: () => { location.href = pid && !isSvcId(pid) ? projectHref(pid) : './'; }, toliqKor: () => { toliqTanla(true); location.reload(); },
  };
  const e = QR === 'telefon' ? (await import('./qurilma/telefon')).ksTelefon(host) : (await import('./qurilma/planshet')).ksPlanshet(host);
  app.classList.add('ks-qur'); inst.componentDidMount?.();
  return { inst, root: stage, render: () => inst.__r?.(), destroy: () => { inst.componentWillUnmount?.(); e.dispose(); app.classList.remove('ks-qur'); } };
}
async function show(): Promise<void> {
  const { id } = route(), my = ++seq;
  renderHeader();
  document.title = `${tr(BOARDS[id].title)} — ${tr('Koʻchasoz')} · Archemistry Lab`;
  if (current?.id === id) return;
  const [Cls, tpl] = await Promise.all([BOARDS[id].load(), BOARDS[id].tpl()]);
  if (my !== seq) return;
  if (current) persist(current.id, current.m.inst);   // 200 ms kechikishdagi oxirgi oʻzgarish yoʻqolmasin (masalan, chet tanlab darhol varaqqa oʻtish)
  if (stage.querySelector('[data-axo3d]')) void import('./axo3dView').then(m => m.axoSync(null));
  current?.m.destroy(); current = null;
  const inst = new Cls.default({});
  const shared = SHARED[id] ?? [];
  inst.state = { ...inst.state, ...(LS.get(`ks-${id}`) ?? {}), ...(shared.length ? pick(LS.get('ks-street') ?? {}, shared) : {}) };
  const street = LS.get('ks-street');
  if ((id === 'b' || id === 'varaq') && typeof street?.pendingTpl === 'string') {
    inst.state = applyTpl(inst.state, street.pendingTpl);
    const { pendingTpl: _p, ...rest } = street; LS.set('ks-street', rest);
  }
  if (id === 'varaq') inst.state = { ...inst.state, sel: -1, selU: -1 };
  if (EMBED) inst.state = { ...inst.state, view: 0 };   // MR oynasi — Kesim koʻrinishidan
  if (id === 'b' && !BETA && !READY_VIEWS.has(inst.state.view as number)) inst.state = { ...inst.state, view: inst.state.view === 7 ? 2 : 0 };
  let t: ReturnType<typeof setTimeout> | undefined;
  inst.__changed = () => { clearTimeout(t); t = setTimeout(() => persist(id, inst), 200); };
  stage.dataset.board = id;
  if (location.hash !== `#/${id}`) history.replaceState(null, '', `#/${id}`);
  const qur = id === 'b' && QR !== 'kompyuter';
  if (qur) stage.replaceChildren();
  const m = qur ? await qurilmaEkran(inst, Cls.default) : mount(stage, tpl.default, inst, gate);
  if (my !== seq) { m.destroy(); return; }
  current = { id, m };
  if (id === 'b' && !qur) fitWidth(inst);
  if (EMBED) persist(id, inst);   // ota oyna boshlangʻich holatni ham olsin
  thumbLater();   // 23.11: yangi loyihada ham karta rasmi (oʻzgarishsiz)
  (window as unknown as { __ks: unknown }).__ks = current;   // e2e testlar uchun
  (window as unknown as { __ksZona: unknown }).__ksZona = zonaPack;   // 16.12: zona xaritasi (e2e)
}
/** B: kesim chizmasi kartani toʻldiradi — viewBox eni karta nisbatiga qarab (pastki qator shu bilan bir vertikalda) */
let ro: ResizeObserver | null = null;
function fitWidth(inst: DCLogic): void {
  ro?.disconnect();
  const card = stage.querySelector<HTMLElement>('.ws-b main > .card');
  if (!card || typeof ResizeObserver === 'undefined') return;
  const upd = () => { const r = card.getBoundingClientRect(); if (r.width < 50 || r.height < 50) return; const vw = Math.round(680 * r.width / r.height); if (vw !== (inst.state as { vw?: number }).vw) inst.setState({ vw }); };
  ro = new ResizeObserver(upd); ro.observe(card); upd();
}
/** 23.11: Loyihalarim kartasi — joriy chizmaning kichik nusxasi (eng katta SVG), saqlashdan 2,5 s keyin */
let thT: ReturnType<typeof setTimeout> | undefined;
function thumbLater(): void {
  const pid = ctxProject(); if (!pid?.startsWith('s_')) return;
  clearTimeout(thT); thT = setTimeout(() => {
    let best: SVGSVGElement | null = null, ba = 0;
    stage.querySelectorAll<SVGSVGElement>('main svg').forEach(sv => { const r = sv.getBoundingClientRect(), a = r.width * r.height; if (a > ba) { ba = a; best = sv; } });
    if (best && ba > 40_000) void shrink(best).then(u => setSvcThumb(pid, u));
  }, 2500);
}
function persist(id: BoardId, inst: DCLogic): void {
  const st = inst.state as Record<string, unknown>, shared = SHARED[id] ?? [];
  thumbLater();
  LS.set(`ks-${id}`, omit(st, [...shared, ...VOLATILE]));
  if (shared.length) LS.set('ks-street', { ...(LS.get('ks-street') ?? {}), ...pick(st, shared) });
  if (EMBED && id === 'b') try { window.parent.postMessage({ type: 'ks-street', st: { els: st.els, sk: st.sk, uk: st.uk, rl: st.rl, nom: kesimNomi(st) } }, location.origin); } catch { /* ota oyna yopilgan */ }
}
function allState(): Record<string, unknown> {
  if (current) persist(current.id, current.m.inst);
  const o: Record<string, unknown> = { kind: 'archemistry-kochasoz', v: 1, street: LS.get('ks-street') };
  for (const id of Object.keys(BOARDS)) o[id] = LS.get(`ks-${id}`);
  return o;
}
function restoreAll(o: Record<string, unknown>): void {
  if (o.kind !== 'archemistry-kochasoz') throw new Error(tr('Bu Koʻchasoz fayli emas'));
  if (o.street) LS.set('ks-street', o.street);
  for (const id of Object.keys(BOARDS)) if (o[id]) LS.set(`ks-${id}`, o[id]);
  const id = current?.id; current?.m.destroy(); current = null; if (id) void show();
}

/* ---------- B: raqamni bosib, qiymat kiritish (zona eni, qizil chiziqlar orasi, tarmoq oʻrni/chuqurligi) ---------- */
type ZEl = [string, number, Record<string, unknown>?];
interface BSt { els: ZEl[]; rl: number; sel: number; selU: number; U: { k: string; x: number; d: number }[]; zm?: { z: number; x: number; y: number } | null; pL?: boolean; pR?: boolean }
const fmn = (v: number) => { const t = String(Math.round(v * 100) / 100); return getLang() === 'uz' ? t.replace('.', ',') : t; };
function numEdit(t: HTMLElement): void {
  if (!current || current.id !== 'b') return;
  const inst = current.m.inst, st = inst.state as unknown as BSt, kind = t.dataset.ed!;
  if (kind === 'nm') {   // koʻcha (kesim) nomi — matn
    document.querySelector('.ks-numed')?.remove();
    const r0 = t.getBoundingClientRect(), ti = h('input', { class: 'ks-numed ks-nmed', type: 'text', maxlength: '60', 'aria-label': tr('Kesim nomi'), value: String((inst.state as { tplName?: string }).tplName ?? '') }) as HTMLInputElement;
    ti.style.left = `${Math.round(r0.left - 4)}px`; ti.style.top = `${Math.round(r0.top + r0.height / 2 - 15)}px`;
    document.body.append(ti); ti.focus(); ti.select(); let fin = false;
    const end = (ok: boolean) => { if (fin) return; fin = true; const v = ti.value.trim(); ti.remove(); if (ok && v) inst.setState({ tplName: v } as never); };
    ti.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); end(true); } else if (e.key === 'Escape') { e.preventDefault(); end(false); } });
    ti.addEventListener('blur', () => end(true)); return;
  }
  let ei = -1, val: number, lo: number, hi: number;
  if (kind === 'w') { const b = t.closest<HTMLElement>('.blk'); if (!b || b.dataset.ei === '') return; ei = Number(b.dataset.ei); val = st.els[ei]?.[1]; lo = 0.3; hi = st.els[ei]?.[0] === 'kanal' ? 300 : 40; }
  else if (kind === 'zw') { ei = Math.min(st.sel, st.els.length - 1); val = st.els[ei]?.[1]; lo = 0.3; hi = st.els[ei]?.[0] === 'kanal' ? 300 : 40; }
  else if (kind === 'rl') { val = st.rl; lo = 3; hi = 200; }
  else if (kind === 'kq' || kind === 'kd') { ei = Math.min(st.sel, st.els.length - 1); const kf = (st.els[ei]?.[2] ?? {}) as { q?: number; dep?: number }; val = kind === 'kq' ? (kf.q ?? 10) : (kf.dep ?? 2.6); lo = kind === 'kq' ? 0.05 : 0.5; hi = kind === 'kq' ? 5000 : 12; }
  else { const u = st.U[st.selU]; if (!u) return; val = kind === 'ux' ? u.x : u.d; lo = kind === 'ux' ? -8 : 0.2; hi = kind === 'ux' ? st.rl + 8 : 8; }
  if (val == null || !isFinite(val)) return;
  document.querySelector('.ks-numed')?.remove();
  const r = t.getBoundingClientRect(), inp = h('input', { class: 'ks-numed', type: 'text', inputmode: 'decimal', 'aria-label': tr('Qiymat, m'), value: fmn(val) }) as HTMLInputElement;
  inp.style.left = `${Math.round(r.left + r.width / 2 - 38)}px`; inp.style.top = `${Math.round(r.top + r.height / 2 - 15)}px`;
  document.body.append(inp); inp.focus(); inp.select();
  let done = false;
  const finish = (ok: boolean) => {
    if (done) return; done = true; const v = parseFloat(inp.value.replace(',', '.').replace(/[^\d.\-]/g, '')); inp.remove();
    if (!ok || !isFinite(v)) return;
    const nv = Math.round(Math.min(hi, Math.max(lo, v)) * 100) / 100, s2 = inst.state as unknown as BSt;
    if (kind === 'w' || kind === 'zw') inst.setState({ els: s2.els.map((e, i) => i === ei ? [e[0], nv, { ...(e[2] ?? {}) }] : [e[0], e[1], { ...(e[2] ?? {}) }]) } as never);
    else if (kind === 'kq' || kind === 'kd') inst.setState({ els: s2.els.map((e, i) => i === ei ? [e[0], e[1], { ...(e[2] ?? {}), [kind === 'kq' ? 'q' : 'dep']: nv }] : [e[0], e[1], { ...(e[2] ?? {}) }]) } as never);
    else if (kind === 'rl') inst.setState({ rl: nv } as never);
    else inst.setState({ U: s2.U.map((u, i) => i === s2.selU ? { ...u, [kind === 'ux' ? 'x' : 'd']: nv } : u) } as never);
    if (nv !== v) toast(tf('Chegara: ${a}–${b} m', { a: fmn(lo), b: fmn(hi) }));
  };
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); finish(true); } else if (e.key === 'Escape') { e.preventDefault(); finish(false); } });
  inp.addEventListener('blur', () => finish(true));
}
stage.addEventListener('click', e => {
  const t = (e.target as Element).closest?.<HTMLElement>('[data-ed]');
  if (!t || current?.id !== 'b' || !stage.contains(t)) return;
  setTimeout(() => numEdit(t));   // zona tugmasi avval tanlansin
});

/* ---------- B: chizmani yaqinlashtirish — gʻildirak, sudrash (yaqinlashganda yoki oʻrta tugma), klaviatura ---------- */
type Zm = { z: number; x: number; y: number };
let liveZ: Zm | null = null, zT: ReturnType<typeof setTimeout> | undefined, noClick = false;
const zSvg = () => stage.querySelector<SVGSVGElement>('.ws-b main > .card svg[role=img]');
const zClamp = (z: Zm, w: number, hh: number): Zm => ({ z: z.z, x: Math.min(0, Math.max(w * (1 - z.z), z.x)), y: Math.min(0, Math.max(hh * (1 - z.z), z.y)) });
function zApply(svg: SVGSVGElement, z: Zm): void { svg.style.transform = z.z <= 1.001 ? 'none' : `translate(${z.x.toFixed(1)}px, ${z.y.toFixed(1)}px) scale(${z.z.toFixed(4)})`; }
function zCommit(z: Zm | null): void { if (!current || current.id !== 'b') return; current.m.inst.setState({ zm: z && z.z > 1.001 ? z : null } as never); liveZ = null; }
function zAt(f: number, mx?: number, my?: number): void {
  const svg = zSvg(); if (!svg || !current) return; const r = svg.parentElement!.getBoundingClientRect();
  const z0 = liveZ ?? ((current.m.inst.state as unknown as BSt).zm ?? { z: 1, x: 0, y: 0 }), z1 = Math.max(1, Math.min(8, z0.z * f));
  const px = mx ?? r.width / 2, py = my ?? r.height / 2;
  liveZ = zClamp({ z: z1, x: px - (px - z0.x) * z1 / z0.z, y: py - (py - z0.y) * z1 / z0.z }, r.width, r.height); zApply(svg, liveZ);
  clearTimeout(zT); const z = liveZ; zT = setTimeout(() => zCommit(z), 180);
}
stage.addEventListener('wheel', e => {
  if (current?.id !== 'b') return; const svg = zSvg(); if (!svg) return;
  const tg = e.target as Element; if (!svg.parentElement!.contains(tg) || tg.closest('.ks-zm, .seg, .ks-exp, .ks-menu, button')) return;
  e.preventDefault(); const r = svg.parentElement!.getBoundingClientRect();
  zAt(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015)), e.clientX - r.left, e.clientY - r.top);
}, { passive: false });
stage.addEventListener('pointerdown', e => {
  if (current?.id !== 'b') return; const svg = zSvg(); if (!svg || !svg.contains(e.target as Node)) return;
  if ((e.target as Element).closest('.ks-hnd, .ks-uh, .ks-bb')) return;
  const z0 = (current.m.inst.state as unknown as BSt).zm; if (!z0 && e.button !== 1) return;
  const r = svg.parentElement!.getBoundingClientRect(), sx = e.clientX, sy = e.clientY, base = z0 ?? { z: 1, x: 0, y: 0 }; let moved = false;
  if (e.button === 1) e.preventDefault();
  const mv = (ev: PointerEvent) => {
    const dx = ev.clientX - sx, dy = ev.clientY - sy; if (!moved && Math.hypot(dx, dy) < 4) return;
    if (!moved) { moved = true; svg.classList.add('ks-pan'); }
    liveZ = zClamp({ z: base.z, x: base.x + dx, y: base.y + dy }, r.width, r.height); zApply(svg, liveZ);
  };
  const up = () => { window.removeEventListener('pointermove', mv); svg.classList.remove('ks-pan'); if (moved) { noClick = true; setTimeout(() => { noClick = false; }, 0); zCommit(liveZ); } };
  window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up, { once: true });
});
stage.addEventListener('click', e => { if (noClick) { e.stopPropagation(); e.preventDefault(); noClick = false; } }, true);
document.addEventListener('keydown', e => {
  if (current?.id !== 'b' || e.metaKey || e.altKey) return; const tg = e.target as HTMLElement;
  if (tg.closest('input, textarea, [contenteditable]')) return;
  if (e.ctrlKey && !['=', '+', '-', '0'].includes(e.key)) return;
  const inst = current.m.inst, st = inst.state as unknown as BSt;
  if (e.key === '+' || e.key === '=') { e.preventDefault(); zAt(1.25); }
  else if (e.key === '-') { e.preventDefault(); zAt(0.8); }
  else if (e.key === '0') { e.preventDefault(); zCommit(null); }
  else if (e.key === '[' && !e.ctrlKey) inst.setState({ pL: !st.pL } as never);
  else if (e.key === ']' && !e.ctrlKey) inst.setState({ pR: !st.pR } as never);
});

/* rejim tugmalari (A–E) va «Kesimini ochish (B)» havolasi — shablon ichida, bu yerda ushlanadi */
stage.addEventListener('click', e => {
  const t = e.target as HTMLElement;
  const tab = t.closest('.mtab');
  if (tab) {
    const k = MODE_KEY[(tab as HTMLElement).dataset.k ?? ''];
    if (tab.getAttribute('aria-disabled') === 'true') { toast(tr('Tez orada — bu boʻlim hali ishlab chiqilmoqda')); return; }
    if (k === 'd') { toast(tr('Koʻcha muhiti — maketi hali chizilmagan')); return; }
    if (k === 'a' && !BETA) { void import('./totarmoq').then(m => m.openTarmoq(ctxProject(), toast)); return; }   // Tarmoq — yangi sahifa (14.11: noldan interfeys, studiya dvigateli)
    if (k) go(k);
    return;
  }
  const a = t.closest('a[href="#/b"]');
  if (a && current?.id === 'a') {
    e.preventDefault();
    openFromNetwork(current.m.inst.state as Record<string, unknown>);
    return;
  }
  const btn = t.closest('button');
  if (btn?.dataset.ksexp && current?.id === 'b') { toggleExportMenu(btn); return; }
  if (btn && current?.id === 'varaq') {
    const lbl = btn.textContent?.trim();
    const svg = stage.querySelector<SVGSVGElement>('.ws-varaq svg[role=img]');
    const name = `${tr('Koʻchasoz')} — ${(current.m.inst.state as { tplName?: string }).tplName ?? ''}`;
    if (!svg) return;
    if (lbl === 'SVG') exportSvg(svg, name);
    else if (lbl === 'PDF') void exportPdf(svg, name);
    else if (lbl === 'DXF') toast(tr('DXF: varaqni Chizmadonga yuboring — u yerdan DXF/PDF/PPTX eksporti bor'));
    else if (btn.dataset.ren) void varaqToRender(svg, name);
    else if (btn.classList.contains('btn-primary')) sendToChizmadon(svg, name);
  }
});

/* ---------- B · kesim: eksport menyusi (DXF · SVG · PNG 2×/4× · PDF) ---------- */
const EXP_OPTS_KEY = 'ks-exp-opts';
function toggleExportMenu(btn: HTMLElement): void {
  const wrap = btn.parentElement as HTMLElement, old = wrap.querySelector('.ks-menu');
  if (old) { old.remove(); btn.setAttribute('aria-expanded', 'false'); return; }
  const svg = stage.querySelector<SVGSVGElement>('.ws-b svg[role=img]'); if (!svg) return;
  const st = current!.m.inst.state as { els?: [string, number][]; rl?: number; tplName?: string };
  const base = `${st.tplName || tr('Koʻcha')}_${tr('kesim')}_${new Date().toISOString().slice(0, 10)}`;
  const axo = !!stage.querySelector('[data-axo3d]');
  const opts: KesimOpts = { ...KESIM_OPTS_DEF, ...(LS.get(EXP_OPTS_KEY) ?? {}) };
  const close = () => { menu.remove(); btn.setAttribute('aria-expanded', 'false'); document.removeEventListener('pointerdown', outside, true); };
  const outside = (e: Event) => { if (!wrap.contains(e.target as Node)) close(); };
  const run = (f: () => unknown) => () => { close(); void f(); };
  const item = (label: string, note: string, f: () => unknown) => h('button', { type: 'button', role: 'menuitem', onclick: run(f) }, h('span', {}, label), h('span', { class: 't-foot' }, note));
  const ck = (k: keyof KesimOpts, label: string) => {
    const box = h('span', { class: `check${opts[k] ? ' on' : ''}` }); box.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12l5 5 9-10"></path></svg>';
    const b = h('button', { type: 'button', role: 'menuitemcheckbox', class: 'ks-ck', 'aria-checked': String(opts[k]), onclick: () => { opts[k] = !opts[k]; LS.set(EXP_OPTS_KEY, opts); box.classList.toggle('on', opts[k]); b.setAttribute('aria-checked', String(opts[k])); } }, box, h('span', {}, label));
    return b;
  };
  const menu = h('div', { class: 'ks-menu', role: 'menu' },
    item('DXF', tr('AutoCAD · Archicad, 1:1 m'), async () => {
      if (!svg.dataset.g) { toast(tr('DXF faqat «Kesim» koʻrinishida chiqariladi')); return; }
      const txt = await kesimDxf({ svg, widths: (st.els ?? []).map(e => e[1]), rl: st.rl ?? 0, name: base }, opts).catch(e => { toast(`DXF: ${(e as Error).message}`); return null; });
      if (txt) download(`${safeName(base)}.dxf`, txt, 'application/dxf');
    }),
    item('SVG', axo ? tr('rasm ichida') : tr('vektor'), async () => { if (axo) { const a = await axoSvg(2); if (a) download(`${safeName(base)}.svg`, svgText(a), 'image/svg+xml'); return; } download(`${safeName(base)}.svg`, svgText(cleanSvg(svg)), 'image/svg+xml'); }),
    item('PNG 2×', tr('rasm'), () => axo ? axoPngDl(base, 2) : exportPng(cleanSvg(svg), `${safeName(base)}.png`, 2)),
    item('PNG 4×', tr('chop etish uchun'), () => axo ? axoPngDl(base, 4) : exportPng(cleanSvg(svg), `${safeName(base)}.png`, 4)),
    ...(!axo && svg.dataset.g ? [item(tr('Render studiyasiga'), tr('Koʻcha kesimi'), () => kesimToRender(svg, st as { bL?: number; bR?: number; eL?: string; eR?: string }, base))] : []),
    // 16.12 (egasi: «zonalarga oʻz ID si»): reja, aksonometriya va koʻz balandligidagi koʻrinishlar — rasm bilan birga zona ID-xaritasi va zona pasporti
    ...(!axo && !svg.dataset.g ? [item(tr('Render studiyasiga'), tr('zona xaritasi bilan'), () => zonaToRender(svg, (st.els ?? []) as ZEls, viewName(st), (st as { view?: number }).view === 1 ? 'reja' : 'kocha'))] : []),
    // 16.12 (egasi: «faqat kesim emas, tepadan koʻrinishi ham Chizmadon va Master rejaga»): har koʻrinish varaq boʻlib Chizmadonga
    ...(!axo ? [item(tr('Chizmadonga'), tr('varaq sifatida'), () => sendToChizmadon(chzSvg(svg), viewName(st)))] : []),
    ...(pjApplyFn() ? [item(tr('Master rejaga qoʻllash'), tr('kesim loyiha koʻchasiga'), () => pjApplyFn()?.())] : []),
    item('PDF', 'A3', async () => { if (axo) { const a = await axoSvg(3); if (a) await exportPdf(a, base); return; } await exportPdf(cleanSvg(svg), base); }),
    h('hr', {}),
    h('div', { class: 'ks-mh' }, tr('DXF ga kiritish')),
    ck('sil', tr('Siluetlar')), ck('util', tr('Tarmoqlar')), ck('legend', tr('Legenda')), ck('bld', tr('Binolar')), ck('title', tr('Sarlavha')));
  wrap.append(menu); btn.setAttribute('aria-expanded', 'true'); fitMenu(menu);
  setTimeout(() => document.addEventListener('pointerdown', outside, true));
}

/** B · 3D aksonometriya: PNG yuklab olish va rasmli SVG (PDF uchun) */
async function axoPngDl(base: string, k: number): Promise<void> {
  const r = await (await import('./axo3dView')).axoPng(k); if (!r) return;
  const blob = await (await fetch(r.url)).blob(); download(`${safeName(base)}.png`, blob, 'image/png');
}
async function axoSvg(k: number): Promise<SVGSVGElement | null> {
  const r = await (await import('./axo3dView')).axoPng(k); if (!r) return null;
  const NS = 'http://www.w3.org/2000/svg', w = r.w / k, h = r.h / k, sv = document.createElementNS(NS, 'svg');
  sv.setAttribute('xmlns', NS); sv.setAttribute('viewBox', `0 0 ${w} ${h}`);
  const im = document.createElementNS(NS, 'image'); im.setAttribute('href', r.url); im.setAttribute('width', String(w)); im.setAttribute('height', String(h)); sv.append(im);
  return sv;
}
/** Varaq (SVG) → PNG → Render studiyasi (asos rasm, «Koʻcha») */
async function varaqToRender(svg: SVGSVGElement, name: string): Promise<void> {
  try {
    const vb = svg.viewBox.baseVal, W = 2400, H = Math.round(W * (vb.height || 1) / (vb.width || 1));
    const c = svg.cloneNode(true) as SVGSVGElement; c.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); c.setAttribute('width', String(W)); c.setAttribute('height', String(H));
    const u = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(c)], { type: 'image/svg+xml' })), im = new Image(); im.src = u; await im.decode();
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d')!; g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.drawImage(im, 0, 0, W, H); URL.revokeObjectURL(u);
    const { sendToRender } = await import('../render/inbox');
    await sendToRender({ name, from: 'ks', subj: 'kocha', img: cv.toDataURL('image/png'), w: W, h: H });
  } catch (e) { toast(`Render: ${(e as Error).message}`); }
}

/* ---------- 16.12: zona pasporti (zonamap.ts) — Render «zonalar» referensi va zona tekshiruvi ---------- */
const VIEW_N = ['kesim', 'reja', 'aksonometriya', 'piyoda koʻzi', 'bola koʻzi', 'velosipedchi koʻzi', 'haydovchi koʻzi'];
const viewName = (st: { tplName?: string; view?: number }): string => `${tr('Koʻchasoz')} — ${st.tplName || tr('Koʻcha')} · ${tr(VIEW_N[st.view ?? 0] ?? 'kesim')}`;
/** Chizmadon uchun: UI va tanlov belgilari olinadi, yozuvlar qoladi */
const chzSvg = (svg: SVGSVGElement): SVGSVGElement => { const c = cleanSvg(svg); c.removeAttribute('style'); c.querySelectorAll('[data-zn]').forEach(e => e.removeAttribute('data-zn')); return c; };
/** Loyiha koʻchasidan ochilgan boʻlsa — «Master rejaga qoʻllash» (boards/b.ts pjApply) */
const pjApplyFn = (): (() => void) | null => { const inst = current?.m.inst as unknown as { renderVals?: () => Record<string, unknown> } | undefined; const v = inst?.renderVals?.(); return v?.pjOn && typeof v.pjApply === 'function' ? v.pjApply as () => void : null; };
type ZEls = [string, number, Record<string, unknown>?][];
/** SVG → PNG dataURL (W px kenglik, fon rangi) */
async function svgPng(c: SVGSVGElement, W: number, bg: string): Promise<{ url: string; w: number; h: number }> {
  const vb = c.viewBox.baseVal, H = Math.round(W * (vb.height || 1) / (vb.width || 1));
  c.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); c.setAttribute('width', String(W)); c.setAttribute('height', String(H)); c.removeAttribute('style');
  const u = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(c)], { type: 'image/svg+xml' })), im = new Image(); im.src = u; await im.decode();
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d')!; g.fillStyle = bg; g.fillRect(0, 0, W, H); g.drawImage(im, 0, 0, W, H); URL.revokeObjectURL(u);
  return { url: cv.toDataURL('image/png'), w: W, h: H };
}
/** Joriy koʻrinish (akso / koʻz balandligi) → toza rasm + ID-xarita (bir xil kadr) + zona pasporti */
export async function zonaPack(svg: SVGSVGElement, els: ZEls, W = 2400, chk = false): Promise<{ img: string; map: string; w: number; h: number; zones: Zone[]; text: string; chk?: { zona: string; otish: string } }> {
  const c = cleanSvg(svg);
  c.querySelectorAll('[data-ly="DIMROW"], [data-ly="KS_DIM"], [data-ly="KS_TEXT"], [data-ly="KS_LEGEND"], [data-ly="KS_RED_LINE"], text').forEach(e => e.remove());
  const zones = zonesOf(els);
  const [img, map] = await Promise.all([svgPng(c.cloneNode(true) as SVGSVGElement, W, '#ffffff'), svgPng(zoneSvg(c, zones), W, OTHER_C)]);
  // tekshiruvchi uchun: oʻtish joyi oʻz zonasi rangida + alohida oʻtish joyi niqobi (piksel qaysi zonaning oʻtish joyi ekani)
  const ck = chk ? await Promise.all([svgPng(zoneSvg(c, zones, 'zona'), W, OTHER_C), svgPng(zoneSvg(c, zones, 'faqat'), W, OTHER_C)]) : null;
  return { img: img.url, map: map.url, w: img.w, h: img.h, zones, text: zonesText(zones), ...(ck ? { chk: { zona: ck[0].url, otish: ck[1].url } } : {}) };
}
async function zonaToRender(svg: SVGSVGElement, els: ZEls, name: string, subj: 'kocha' | 'reja'): Promise<void> {
  try {
    const p = await zonaPack(svg, els, 2400, true);
    const { sendToRender } = await import('../render/inbox');
    // mask — modelga zona xaritasi («zonalar» referensi), hint — zona roʻyxati; zmap — Render natijani zona-zona tekshiradi (zonacheck.ts)
    await sendToRender({ name, from: 'ks', subj, img: p.img, w: p.w, h: p.h, mask: p.map, hint: p.text,
      ...(p.chk ? { zmap: { zona: p.chk.zona, otish: p.chk.otish, zones: p.zones.map(z => ({ id: z.id, t: z.t, c: z.c, ...(z.x ? { x: z.x } : {}) })) } } : {}) });
  } catch (e) { toast(`Render: ${(e as Error).message}`); }
}

/**
 * B · kesim → Render studiyasi (18.11, taqqoslov №2 sahna 6): oʻlcham zanjiri, zona kodlari, legenda, qizil chiziqlar,
 * yozuvlar va «N qavat» tugmalarisiz toza kesim (yer osti pastigacha) + chap/oʻng qavatlar soni (subj «kesim»).
 * Jonli sinov (18.11): uzilish belgisi bilan kesilgan binoni model oʻzicha choʻzardi (9 → ~14 qavat) — shuning uchun
 * eksport vaqtida bino toʻliq balandlikda chiziladi (noCap) va kadr yuqoriga kengaytiriladi; soʻng ekran avvalgi holatiga qaytadi.
 */
async function kesimToRender(svg: SVGSVGElement, st: { bL?: number; bR?: number; eL?: string; eR?: string }, name: string): Promise<void> {
  const inst = current?.m.inst as { setState(p: Record<string, unknown>): void } | undefined, draw = () => current?.m.render();   // setState chizishni rAF ga qoldiradi — eksport uchun darhol chizamiz
  try {
    const px = parseFloat(svg.dataset.px ?? ''), G = parseFloat(svg.dataset.g ?? ''), d1 = parseFloat(svg.dataset.d1 ?? '');
    const bino = (n: number | undefined, e: string | undefined) => Number.isInteger(n) && (n as number) > 0 && (!e || e === 'bino');
    const hOf = (n: number) => (4.2 + (n - 1) * 3.2) * px;
    const tall = Math.max(bino(st.bL, st.eL) ? hOf(st.bL as number) : 0, bino(st.bR, st.eR) ? hOf(st.bR as number) : 0);
    inst?.setState({ noCap: true }); draw();
    const live = stage.querySelector<SVGSVGElement>('.ws-b svg[role=img]') ?? svg;
    const c = live.cloneNode(true) as SVGSVGElement;
    inst?.setState({ noCap: false }); draw();
    // cleanSvg (io.ts) bilan bir xil UI tozalash + render uchun: oʻlcham qatlamlari, zona kodlari, legenda, qizil chiziqlar va barcha yozuvlar
    c.querySelectorAll('[data-ly="UI"], [data-ly="DIMROW"], [data-ly="KS_DIM"], [data-ly="KS_TEXT"], [data-ly="KS_LEGEND"], [data-ly="KS_RED_LINE"], text, .ks-hnd, .ks-uh, .ks-bb, rect[style*="cursor"]').forEach(e => e.remove());
    c.querySelectorAll('[data-ly], [data-bk]').forEach(e => { e.removeAttribute('data-ly'); e.removeAttribute('data-bk'); });
    const vb = svg.viewBox.baseVal, y0 = Number.isFinite(G) && tall > 0 ? Math.min(vb.y, Math.floor(G - tall - 24)) : vb.y;
    const Hc = (Number.isFinite(d1) ? Math.min(vb.y + vb.height, d1 - 28) : vb.y + vb.height) - y0;
    c.setAttribute('viewBox', `${vb.x} ${y0} ${vb.width} ${Hc}`); c.removeAttribute('style'); c.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    const W = 2400, H = Math.round(W * Hc / (vb.width || 1)); c.setAttribute('width', String(W)); c.setAttribute('height', String(H));
    const u = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(c)], { type: 'image/svg+xml' })), im = new Image(); im.src = u; await im.decode();
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d')!; g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.drawImage(im, 0, 0, W, H); URL.revokeObjectURL(u);
    const facts: Record<string, number> = {};
    if (bino(st.bL, st.eL)) facts.floorsLeft = st.bL as number;
    if (bino(st.bR, st.eR)) facts.floorsRight = st.bR as number;
    const { sendToRender } = await import('../render/inbox');
    await sendToRender({ name, from: 'ks', subj: 'kesim', img: cv.toDataURL('image/png'), w: W, h: H, ...(Object.keys(facts).length ? { facts } : {}) });
  } catch (e) { inst?.setState({ noCap: false }); draw(); toast(`Render: ${(e as Error).message}`); }
}

/** A (tarmoq) da tanlangan koʻcha toifasi → B dagi mos tayyor kesim (B ochilganda qoʻllanadi) */
const NET_TPL: Record<string, string> = { sh1: 'Magistral · tramvayli', sh2: 'Avtobus koridori', tm: 'Tuman koʻchasi', mh: 'Mahalla koʻchasi', pd: 'Piyoda koʻchasi' };
function openFromNetwork(st: Record<string, unknown>): void {
  const S = st.S as { k: string }[] | undefined, q = S?.[st.sel as number];
  if (q && NET_TPL[q.k]) LS.set('ks-street', { ...(LS.get('ks-street') ?? {}), pendingTpl: NET_TPL[q.k] });
  go('b');
}
type Tpl = [string, unknown, [string, number, Record<string, unknown>][], string, string, Record<string, unknown>[]?];
/** Tayyor kesimni koʻcha holatiga yuklash (B dagi «Tayyor kesimlar» tugmasi bilan bir xil) */
function applyTpl(state: Record<string, unknown>, name: string): Record<string, unknown> {
  const t = (state.TPL as Tpl[] | undefined)?.find(x => x[0] === name); if (!t) return state;
  const w = t[2].reduce((a, e) => a + e[1], 0);
  return { ...state, els: t[2].map(e => [e[0], e[1], { ...e[2] }]), rl: Math.round(w * 100) / 100, tplName: t[0], sk: t[3], uk: t[4], sel: 0, selU: -1, U: [], PL: (t[5] ?? []).map(p => ({ ...p })) };
}

window.addEventListener('hashchange', () => void show());
onLang(() => { renderHeader(); current?.m.render(); document.documentElement.lang = getLang(); });
onTheme(() => renderHeader());
document.documentElement.lang = getLang();
void show();
if (!EMBED && toliqmi() && matchMedia('(pointer:coarse)').matches) document.body.append(h('button', { type: 'button', class: 'btn', id: 'ksQayt', style: 'position:fixed;left:12px;bottom:calc(12px + env(safe-area-inset-bottom));z-index:60;min-height:44px', onclick: () => { toliqTanla(false); location.reload(); } }, tr(Math.min(innerWidth, innerHeight) < 600 ? 'Telefon koʻrinishi' : 'Planshet koʻrinishi')));
// 19.12: «Nima qilasiz?» — rejim tanlovi (ishga tushirish oynasidan yoki havoladan)
if (ksRejimQ() === 'tanlov' && !EMBED) ksRejimTanlov(r => {
  if (r === 'kesim') go('b');
  else if (r === 'chorraha') go('c');
  else if (BETA) go('a');
  else void import('./totarmoq').then(m => m.openTarmoq(ctxProject(), toast));
});
