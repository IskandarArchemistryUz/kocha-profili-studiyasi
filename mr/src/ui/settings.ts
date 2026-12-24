/**
 * 08.12.2026 (egasi: «Claude dagi kabi bitta Sozlamalar oynasi — tugmalar koʻp, odamlar adashyapti»).
 * Bitta oyna, hamma xizmat uchun: chapda boʻlimlar (Hisob · Tangalar · Koʻrinish · Kompaniya · Yordam), oʻngda mazmun.
 * Sozlamalar hamma xizmatda umumiy kalitlarda (mr-lang/kps_lang, mr-theme, top-pin, archemistry.costCompanyPct) — bir joyda oʻzgartirilsa, hamma joyda.
 *
 *  · openSettings(sec?) — oyna;
 *  · userMenu(o) — sarlavha uchun bitta tugma (kirgan — ism harfi, kirmagan — «Hisobga kirish» + ⚙): tezkor menyu (balans, til, tema, Sozlamalar, Chiqish).
 *    Master reja oʻz «⋯» menyusini (#prefPop) ishlatadi, mazmuni shu fayldagi qismlardan.
 */
import '../account/account.css';
import './settings.css';
import { h, svgIcon, IC, fmt, toast } from './dom';
import { sw } from './controls';
import { tr, tf, LANGS, getLang, setLang, onLang, type Lang } from '../i18n';
import { themePref, setTheme, onTheme, type Theme } from './theme';
import { isTopPinned, setTopPinned } from './autohide';
import { current, check, logout, onAuth, type Me } from '../account/session';
import { authRequired } from '../account/config';
import { loginDialog } from '../account/login';
import { buyDialog } from '../account/buy';
import { coinsDialog } from '../account/pay';

export type SetSec = 'hisob' | 'tanga' | 'korinish' | 'kompaniya' | 'yordam';
export interface SetOpts {
  /** Til oʻzgarganda xizmatning oʻz qayta chizishi (Master reja: editor.setLang); boʻlmasa — i18n.setLang */
  onLang?: (l: Lang) => void | Promise<void>;
  /** Chiqqandan keyin (Master reja: kirish talab qilinadigan qadamdan chiqish) */
  onLogout?: () => void;
  /** Egasi paneli manzili (loyihalar sahifasida — «#/egasi», xizmatlarda — «./index.html#/egasi») */
  ownerHref?: string;
  /** Xizmatning oʻz koʻrinish sozlamalari (Master reja: sahna tafsiloti, batafsil fasad, qogʻoz) — «Koʻrinish» boʻlimi oxirida */
  scene?: () => HTMLElement[];
  /** «Tanishtiruvni qayta ochish» — faqat turi bor xizmatda */
  tour?: () => void;
}

export const ICON_GEAR = '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>';
const I = {
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  coin: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5v9M9.5 9.5h3.75a1.75 1.75 0 0 1 0 3.5h-2.5a1.75 1.75 0 0 0 0 3.5H14.5"/>',
  eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  firm: '<path d="M4 21V5l8-2v18M12 9h8v12M7 8h2M7 12h2M7 16h2M15 13h2M15 17h2M3 21h18"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6v.6M12 17v.5"/>',
};
const SECS: { id: SetSec; t: string; ic: string }[] = [
  { id: 'hisob', t: 'Hisob', ic: I.user }, { id: 'tanga', t: 'Tangalar', ic: I.coin }, { id: 'korinish', t: 'Koʻrinish', ic: I.eye },
  { id: 'kompaniya', t: 'Kompaniya', ic: I.firm }, { id: 'yordam', t: 'Yordam', ic: I.help },
];
/** account/pay.ts dagi AUTO_KEY bilan bir xil («bu loyihada soʻramasdan yechilsin» roʻyxati) */
const AUTO_KEY = 'kps_auto_pay';
/** ui/editor.ts Editor.COST_CO bilan bir xil (11-qadam «Iqtisodiyot» → «Kompaniya sozlamasi sifatida saqlash») */
export const COST_CO_KEY = 'archemistry.costCompanyPct';
/** core/cost.ts PCT0 nomlari (bu yerda import qilinmaydi — xizmatlar smeta modulini yuklamasin) */
const PCT_NAME: Record<string, string> = { loyiha: 'Loyiha-qidiruv ishlari', ekspertiza: 'Ekspertiza', nazorat: 'Texnik va mualliflik nazorati', boshqaruv: 'Ishlab chiquvchining boshqaruv xarajatlari', kutilmagan: 'Kutilmagan xarajatlar', qqs: 'QQS' };

const ls = { get: (k: string): string | null => { try { return localStorage.getItem(k); } catch { return null; } }, del: (k: string) => { try { localStorage.removeItem(k); } catch { /* */ } } };
export const whoOf = (m: Me): string => m.name || m.email || m.phone || '';
export const initialOf = (m: Me): string => (whoOf(m)[0] ?? '?').toUpperCase();
const pickLang = async (l: Lang, o: SetOpts) => { if (o.onLang) await o.onLang(l); else await setLang(l); };

/* ---------- tezkor menyu qismlari (Master reja «⋯» va userMenu) ---------- */
/** Til: 10 til, ixcham tugmalar qatori — [data-lang] (eski testlar va sahifalar bilan bir xil belgi) */
export function langGrid(o: SetOpts, id = 'setLang'): HTMLElement {
  const g = h('div', { class: 'set-langs', id, role: 'radiogroup', 'aria-label': tr('Til'), 'data-notr': '' });
  const draw = () => g.replaceChildren(...LANGS.map(l => h('button', { type: 'button', role: 'radio', 'data-lang': l.id, lang: l.id, 'aria-checked': String(l.id === getLang()), 'aria-pressed': String(l.id === getLang()),
    onclick: () => { if (l.id !== getLang()) void pickLang(l.id, o).then(draw); } }, h('b', {}, l.native), h('span', {}, l.id.toUpperCase()))));
  draw(); return g;
}
/** Tema: Tizim · Yorugʻ · Tungi */
export function themeSeg(id = 'setTheme'): HTMLElement {
  const g = h('div', { class: 'seg sm', id, role: 'radiogroup', 'aria-label': tr('Mavzu') });
  const draw = () => g.replaceChildren(...([['auto', 'Tizim'], ['light', 'Kunduzgi'], ['dark', 'Tungi']] as [Theme, string][]).map(([k, t]) =>
    h('button', { type: 'button', role: 'radio', 'data-theme-k': k, 'aria-pressed': String(themePref() === k), 'aria-checked': String(themePref() === k), onclick: () => { setTheme(k); draw(); } }, tr(t))));
  draw(); return g;
}

/* ---------- oyna ---------- */
let openWrap: HTMLElement | null = null;
export function closeSettings(): void { openWrap?.dispatchEvent(new Event('set-close')); }

export function openSettings(sec: SetSec = 'hisob', o: SetOpts = {}): void {
  closeSettings();
  let cur: SetSec = sec;
  const offs: (() => void)[] = [];
  const close = () => { wrap.remove(); openWrap = null; removeEventListener('keydown', onKey, true); offs.forEach(f => f()); };
  const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
  const nav = h('nav', { class: 'set-nav', 'aria-label': tr('Sozlamalar') });
  const body = h('div', { class: 'set-body', id: 'setBody' });
  const title = h('h2', { id: 'setTitle' }, tr('Sozlamalar'));
  const box = h('div', { class: 'set-box' },
    h('div', { class: 'set-head' }, title, h('button', { class: 'ib sm kd-x', id: 'setClose', type: 'button', 'aria-label': tr('Yopish'), title: tr('Yopish'), onclick: close }, svgIcon(IC.x))),
    h('div', { class: 'set-cols' }, nav, body));
  const wrap = h('div', { class: 'kd set', id: 'settings', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'setTitle', onclick: (e: Event) => { if (e.target === wrap) close(); } }, box);
  wrap.addEventListener('set-close', close);
  const draw = () => {
    nav.replaceChildren(...SECS.map(s => {
      const b = h('button', { type: 'button', class: 'set-ni', id: `setNav-${s.id}`, 'aria-current': s.id === cur ? 'page' : null, onclick: () => { cur = s.id; draw(); } }, svgIcon(s.ic), h('span', {}, tr(s.t)));
      return b;
    }));
    body.replaceChildren(h('h3', {}, tr(SECS.find(s => s.id === cur)!.t)), ...section(cur, o, draw, close));
  };
  offs.push(onAuth(() => draw()), onLang(() => { title.textContent = tr('Sozlamalar'); draw(); }), onTheme(() => { if (cur === 'korinish') draw(); }));
  draw();
  document.body.append(wrap); openWrap = wrap; addEventListener('keydown', onKey, true);
  (nav.querySelector('[aria-current=page]') as HTMLElement | null)?.focus({ preventScroll: true });
  if (authRequired() && !current()) void check();
}

const row = (k: string, v: Node | string, sub = '', id?: string) =>
  h('div', { class: 'set-row', id }, h('div', { class: 'set-k' }, h('b', {}, k), sub ? h('span', {}, sub) : ''), h('div', { class: 'set-v' }, v));

function section(s: SetSec, o: SetOpts, redraw: () => void, close: () => void): (Node | string)[] {
  const m = current(), need = authRequired();
  const loginRow = (why: string) => [h('p', { class: 'set-lead' }, tr(why)), h('button', { class: 'btn btn-primary btn-sm', id: 'setIn', type: 'button', onclick: () => { void loginDialog(); } }, tr('Hisobga kirish'))];
  switch (s) {
    case 'hisob':
      if (!need) return [h('p', { class: 'set-lead' }, tr('Hisob oʻchirilgan (mahalliy rejim) — hamma narsa shu brauzerda.'))];
      if (!m) return loginRow('Loyihalar bulutda saqlanishi, tangalar va toza fayllar uchun hisobga kiring.');
      return [
        row(tr('Ism'), h('span', { id: 'setWho' }, m.name || '—')),
        row(tr('Pochta'), m.email || '—'),
        row(tr('Telefon'), m.phone || '—'),
        row(tr('Hisobdan chiqish'), h('button', { class: 'btn btn-sm', id: 'setOut', type: 'button', onclick: () => { void logout().then(() => { toast(tr('Hisobdan chiqdingiz')); o.onLogout?.(); }); } }, tr('Chiqish')), tr('Shu brauzerdan')),
      ];
    case 'tanga': {
      if (!need) return [h('p', { class: 'set-lead' }, tr('Hisob oʻchirilgan (mahalliy rejim) — tangalar kerak emas.'))];
      if (!m) return loginRow('Balans va tanga tarixini koʻrish uchun hisobga kiring.');
      let auto: string[] = []; try { auto = JSON.parse(ls.get(AUTO_KEY) || '[]') as string[]; } catch { /* */ }
      return [
        h('div', { class: 'kd-big' }, h('b', { class: 'mono', id: 'setBal' }, fmt(m.balance)), h('span', {}, tr('tanga · muddati tugamaydi'))),
        h('div', { class: 'kd-bal' }, tf('Bu haftaning bepul ogʻir hisobi: ${n} / 1', { n: m.trialsLeft ?? 0 })),
        h('div', { class: 'set-btns' },
          h('button', { class: 'btn btn-primary btn-sm', id: 'setBuy', type: 'button', onclick: () => { close(); void buyDialog(); } }, tr('Tanga sotib olish')),
          h('button', { class: 'btn btn-sm', id: 'setCoins', type: 'button', onclick: () => { close(); void coinsDialog(); } }, tr('Tanga tarixi'))),
        row(tr('Soʻramasdan yechish'), auto.length
          ? h('button', { class: 'btn btn-sm btn-ghost', id: 'setAutoOff', type: 'button', onclick: () => { ls.del(AUTO_KEY); toast(tr('Endi har toʻlovdan oldin soʻraladi')); redraw(); } }, tr('Hammasini oʻchirish'))
          : h('span', { class: 'set-muted' }, tr('oʻchiq')),
        auto.length ? tf('${n} ta loyihada yoqilgan', { n: auto.length }) : tr('Har toʻlovdan oldin narx koʻrsatiladi va soʻraladi'), 'setAuto'),
        h('p', { class: 'set-note' }, h('a', { href: '../narxlar.html', target: '_blank', rel: 'noopener' }, tr('Narxlar va toʻplamlar'))),
      ];
    }
    case 'korinish': {
      const pin = sw({ id: 'setPin', label: tr('Yuqori panelni avtomatik yashirish'), on: !isTopPinned(), onchange: v => setTopPinned(!v) });
      return [
        row(tr('Til'), langGrid(o), tr('Butun interfeys va hisobotlar')),
        row(tr('Mavzu'), themeSeg(), tr('«Tizim» — kompyuter sozlamasiga qarab')),
        row(tr('Yuqori panelni avtomatik yashirish'), pin, tr('Kichik ekranda xarita uchun joy (Joyshunos)')),
        ...(o.scene ? [h('h3', { style: 'margin-top:10px' }, tr('Sahna')), ...o.scene()] : []),
      ];
    }
    case 'kompaniya': {
      let co: Record<string, { pct?: number; on?: boolean }> | null = null; try { co = JSON.parse(ls.get(COST_CO_KEY) || 'null'); } catch { /* */ }
      const keys = co && typeof co === 'object' ? Object.keys(co) : [];
      return [
        h('p', { class: 'set-lead' }, tr('Kompaniyangiz foizlari bir marta saqlanadi va har yangi loyihada qoʻllanadi. Kiritish — Master reja, «Iqtisodiyot» qadami → «Narx kitobi» → «Kompaniya sozlamasi sifatida saqlash».')),
        keys.length
          ? h('div', { class: 'set-list', id: 'setCo' }, ...keys.map(k => { const v = co![k]; return h('div', { class: 'set-li', 'data-k': k }, h('span', {}, tr(PCT_NAME[k] ?? k)), h('b', { class: 'mono' }, typeof v?.pct === 'number' ? `${fmt(v.pct, 1)} %` : v?.on ? tr('yoqilgan') : '—')); }))
          : h('p', { class: 'set-muted', id: 'setCoNone' }, tr('Hali saqlanmagan — hisoblarda namuna foizlar (P) ishlatiladi.')),
        keys.length ? h('button', { class: 'btn btn-sm btn-ghost', id: 'setCoDel', type: 'button', onclick: () => { ls.del(COST_CO_KEY); toast(tr('Kompaniya foizlari oʻchirildi')); redraw(); } }, tr('Kompaniya foizlarini oʻchirish')) : '',
      ];
    }
    case 'yordam':
      return [
        o.tour ? row(tr('Tanishtiruv'), h('button', { class: 'btn btn-sm', id: 'setTour', type: 'button', onclick: () => { close(); o.tour!(); } }, tr('Qayta ochish')), tr('Qadamlar boʻyicha qisqa yoʻl')) : '',
        row(tr('Qoʻllanma va atamalar'), h('a', { class: 'btn btn-sm', href: '../atamalar.html', target: '_blank', rel: 'noopener' }, tr('Ochish'))),
        row(tr('Fikr yoki xato yuborish'), h('a', { class: 'btn btn-sm', href: '../index.html#fikr', target: '_blank', rel: 'noopener' }, tr('Yozish')), tr('Bosh sahifadagi shakl')),
        m?.owner ? row(tr('Egasi paneli'), h('a', { class: 'btn btn-sm', id: 'setOwner', href: o.ownerHref ?? './index.html#/egasi', onclick: () => close() }, tr('Panel'))) : '',
      ];
  }
}

/* ---------- sarlavha tugmasi (loyihalar sahifasi va xizmatlar) ---------- */
let menuOpen: { pop: HTMLElement; btn: HTMLElement } | null = null;
/** Menyu joyi: odatda tugma tagida va oʻng chetiga tekis. Tagiga sigʻmasa (desktop boshlash ekranida tugma chap pastda) — tepasida; ekran chetidan 8 px ichkarida qoladi */
const joyla = (pop: HTMLElement, r: DOMRect): void => {
  const H = window.innerHeight, W = window.innerWidth, ph = pop.offsetHeight, pw = pop.offsetWidth;
  const past = r.bottom + 6, tepa = r.top - 6 - ph, top = past + ph <= H - 8 || tepa < 8 && r.top < H / 2 ? past : Math.max(8, tepa);
  pop.style.top = `${Math.round(top)}px`; pop.style.left = `${Math.round(Math.max(8, Math.min(r.right - pw, W - pw - 8)))}px`;
};
const closeMenu = () => { if (!menuOpen) return; menuOpen.pop.remove(); menuOpen.btn.setAttribute('aria-expanded', 'false'); menuOpen = null; };
if (typeof document !== 'undefined') {
  document.addEventListener('pointerdown', e => { if (menuOpen && !menuOpen.pop.contains(e.target as Node) && !menuOpen.btn.contains(e.target as Node)) closeMenu(); }, true);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeMenu(); });
}

/**
 * Sarlavhadagi bitta tugma. id lar `p` prefiksi bilan: `${p}Me` (tugma), `${p}In` (kirish), `${p}Bal`, `${p}Buy`, `${p}Coins`, `${p}Owner`, `${p}Set`, `${p}Out`.
 * items — xizmatning oʻz bandlari (masalan, «Loyihalar»), menyuning yuqorisida.
 */
export function userMenu(p: string, o: SetOpts & { items?: () => (HTMLElement | string)[]; /** hisob koʻrsatilmasin (egasi havolasi rejimi) */ noAcct?: () => boolean } = {}): HTMLElement {
  const me = () => (o.noAcct?.() ? null : current()), need = () => authRequired() && !o.noAcct?.();
  const box = h('span', { class: 'um', id: `${p}Acct` });
  const item = (id: string, t: string, fn: () => void, sub = '') => h('button', { class: 'mi', id, type: 'button', onclick: () => { closeMenu(); fn(); } }, h('b', {}, tr(t)), sub ? h('span', {}, sub) : '');
  const menu = (): HTMLElement => {
    const m = me();
    return h('div', { class: 'um-pop', role: 'menu', 'aria-label': tr('Hisob va sozlamalar') }, h('div', { class: 'um-col' },
      m ? h('div', { class: 'um-who' }, h('b', {}, whoOf(m)), m.email && m.email !== whoOf(m) ? h('span', {}, m.email) : '') : '',
      m ? h('div', { class: 'um-bal' }, h('span', {}, tr('Tangalar')), h('b', { class: 'mono', id: `${p}Bal` }, fmt(m.balance))) : '',
      m ? item(`${p}Buy`, 'Tanga sotib olish', () => void buyDialog()) : '',
      m ? item(`${p}Coins`, 'Tanga tarixi', () => void coinsDialog()) : '',
      m?.owner ? h('a', { class: 'mi', id: `${p}Owner`, href: o.ownerHref ?? './index.html#/egasi', onclick: () => closeMenu() }, h('b', {}, tr('Egasi paneli'))) : '',
      ...(o.items?.() ?? []),
      h('div', { class: 'um-quick' }, h('span', {}, tr('Til')), langGrid(o, `${p}Lang`)),
      h('div', { class: 'um-quick' }, h('span', {}, tr('Mavzu')), themeSeg(`${p}Theme`)),
      item(`${p}Set`, 'Sozlamalar', () => openSettings(m ? 'hisob' : 'korinish', o), tr('Hisob, tangalar, koʻrinish, kompaniya')),
      m && need() ? item(`${p}Out`, 'Chiqish', () => void logout().then(() => { toast(tr('Hisobdan chiqdingiz')); o.onLogout?.(); })) : ''));
  };
  const draw = () => {
    const m = me();
    const btn = h('button', { class: 'um-btn' + (m ? ' me' : ''), id: `${p}Me`, type: 'button', 'aria-haspopup': 'menu', 'aria-expanded': 'false',
      title: m ? whoOf(m) : tr('Sozlamalar'), 'aria-label': m ? `${tr('Hisob va sozlamalar')}: ${whoOf(m)}` : tr('Sozlamalar') });
    if (m) btn.textContent = initialOf(m); else btn.append(svgIcon(ICON_GEAR));
    btn.onclick = e => {
      e.stopPropagation();
      if (menuOpen?.btn === btn) { closeMenu(); return; }
      closeMenu();
      const pop = menu(), r = btn.getBoundingClientRect();
      document.body.append(pop); joyla(pop, r);
      btn.setAttribute('aria-expanded', 'true'); menuOpen = { pop, btn };
    };
    box.replaceChildren(!m && need() ? h('button', { class: 'btn btn-primary btn-sm', id: `${p}In`, type: 'button', onclick: () => void loginDialog() }, tr('Hisobga kirish')) : '', btn);
  };
  draw();
  // sarlavha qayta chizilsa eski quti DOM dan chiqadi — obuna oʻzini oʻchiradi
  const offs = [onAuth(() => upd()), onLang(() => upd())];
  const upd = () => { if (!box.isConnected && box.dataset.mounted) { offs.forEach(f => f()); return; } closeMenu(); draw(); };
  requestAnimationFrame(() => { if (box.isConnected) box.dataset.mounted = '1'; });
  if (need()) void check();
  return box;
}
