/**
 * Master reja ichidagi Koʻchasoz oynasi (12.11, egasi maketni maʼqulladi: «Master reja ↔ Koʻchasoz: koʻcha profili oynasi»).
 * Oʻrtada Koʻchasoz B (Kesim · Reja · 3D) — `kochasoz.html?embed` ramkada. Koʻchasoz har oʻzgarishni postMessage bilan yuboradi.
 * 22.12 (egasi: bir xil va sodda koʻrinish): oʻngdagi toʻrtinchi ustun olib tashlandi — chizmaga joy ochildi. Tekshiruv (ShNQ 2.07.01-23,
 * checkProfile) holati, qoʻllanadigan joy va «Master rejaga qoʻllash» bitta pastki qatorda; tekshiruvning oʻzi holat bosilsa ochiladi.
 * Oyna koʻcha bosib turilgan joydan (`from`) yoki bosilgan tugmadan oʻsib chiqadi.
 */
import './kswin.css';
import { withPN } from '../core/plannorm';
import type { NormSet } from '../norms/sets';
import { h, IC, svgIcon, fmt } from './dom';
import { kolba } from './kolba';
import { RANG } from './parda';
import { tr, tf } from '../i18n';
import { CATS, checkProfile, profileWidth, type Profile } from '../core/profiles';
import { ksToProfile, prepKochasoz, openInKochasoz, type KsEl } from '../kochasoz/fromMr';
import { uid } from '../core/doc';

export type KsScope = 'one' | 'all' | 'tpl';
export interface KsWinOpts {
  base: Profile;
  /** koʻcha nomi (sarlavha va «Faqat …» tugmasi) */
  label: string;
  /** shu koʻcha id si va shu profildagi barcha koʻchalar id lari */
  street: string; same: string[];
  /** foydalanuvchi profili (doc.profiles) boʻlsa — «barcha koʻchalar» uni oʻz joyida yangilaydi */
  isUser: boolean;
  /** xorijiy loyiha (meʼyor toʻplami ≠ UZ) — belgi «andoza» */
  intl?: boolean;
  /** meʼyor toʻplami — profil tekshiruvi uchun */
  norms?: NormSet;
  /** profil faqat shu koʻchaga tegishli boʻlsa — «Faqat shu koʻcha» ham oʻz joyida yangilaydi */
  onApply: (p: Profile, streets: string[], scope: KsScope) => void;
  /** Koʻchasozni toʻliq oynada ochish (eski yoʻl — saqlanadi) */
  name: string;
  /** oyna shu nuqtadan ochiladi (koʻcha bosib turilgan joy), ekran koordinatasida */
  from?: { x: number; y: number };
}

interface KsSt { els: KsEl[]; sk?: string; uk?: string; rl?: number; /** roʻyxatdan boshqa tayyor kesim olingan boʻlsa — uning nomi */ nom?: string }

let open: HTMLElement | null = null;

/** Doiradagi profil id va nomi (sof: test qilinadi) */
export function scopeTarget(o: Pick<KsWinOpts, 'base' | 'label' | 'street' | 'same' | 'isUser'>, scope: KsScope, mkId: () => string = () => uid('u_')): { id: string; name: string; streets: string[] } {
  if (scope === 'tpl') return { id: mkId(), name: `${o.base.name} · ${tr('andoza')}`, streets: [] };
  if (scope === 'all') return { id: o.isUser ? o.base.id : mkId(), name: o.isUser ? o.base.name : `${o.base.name} · ${tr('Koʻchasoz')}`, streets: o.same };
  const solo = o.isUser && o.same.length === 1 && o.same[0] === o.street;
  return { id: solo ? o.base.id : mkId(), name: solo ? o.base.name : `${o.base.name} — ${o.label}`, streets: [o.street] };
}

export function openKsWindow(o: KsWinOpts): void {
  open?.remove();
  prepKochasoz(o.base);   // sarlavhada — koʻcha raqami, chap panelda — profil nomi
  const W0 = profileWidth(o.base);
  let st: KsSt | null = null, dirty = false, first = '', scope: KsScope = 'one';
  const prev = document.activeElement as HTMLElement | null;

  const status = h('span', { class: 'ksw-st', id: 'kswSt', role: 'status' });
  const applyBtn = h('button', { class: 'btn ksw-go', id: 'kswApply', type: 'button', disabled: true }, tr('Master rejaga qoʻllash')) as HTMLButtonElement;
  const scopeBox = h('div', { class: 'seg ksw-scope', role: 'radiogroup', 'aria-label': tr('Qoʻllanadigan joy') });
  /** roʻyxatdan boshqa kesim olinsa, profil oʻsha kesim nomini oladi */
  const base = (): Profile => (st?.nom ? { ...o.base, name: st.nom } : o.base);
  const conv = (): Profile | null => (st?.els?.length ? ksToProfile(st, o.base, 'tmp', base().name) : null);

  const holat = h('button', { type: 'button', class: 'ksw-hol', id: 'kswHol', 'aria-expanded': false, 'aria-controls': 'kswRoy', onclick: () => royxat(roy.hidden) });
  const jami = h('span', { class: 'ksw-r', id: 'kswJami' }), roy = h('div', { class: 'ksw-roy', id: 'kswRoy', role: 'group', 'aria-label': tr('Tekshiruv'), hidden: true });
  const checks = h('div', { class: 'ksw-chk', id: 'kswChk' }, holat, jami, roy);
  const royxat = (och: boolean): void => { roy.hidden = !och; holat.setAttribute('aria-expanded', String(och)); };
  const row = (ok: boolean | 'warn', text: string, tag: string) => h('div', { class: 'ksw-r' }, h('i', { class: ok === true ? 'ok' : ok === 'warn' ? 'warn' : 'bad' }), h('span', {}, text), h('span', { class: 'num' }, tag));
  function renderChecks(): void {
    const p = conv() ?? o.base, iss = withPN(o.norms, () => checkProfile(p)), W = profileWidth(p), cat = CATS[p.cat], teng = Math.abs(W - W0) < 0.01, jadval = /\d+-jadval/.exec(cat.clause)?.[0] ?? '2.07.01-23';
    holat.replaceChildren(h('i', { class: iss.length ? 'bad' : 'ok' }), h('span', {}, iss.length ? tf('${n} ta chetlanish', { n: iss.length }) : tr('Meʼyorga mos')), svgIcon('<path d="M7 14l5-5 5 5"/>'));
    holat.title = `${tr('Tekshiruv')}: ${tr(cat.name)}`;
    jami.replaceChildren(h('i', { class: teng ? 'ok' : 'warn' }), h('span', { class: 'num' }, `${fmt(W, 1)} / ${fmt(W0, 1)} m`)); jami.title = tr('Jami = qizil chiziqlar orasi');
    roy.replaceChildren(
      row(true, tr(cat.name), o.norms === 'UA' ? 'ДБН' : o.intl ? tr('andoza') : 'ShNQ'),
      ...(iss.length ? iss.map(x => row(false, `${x.what}: ${x.value}`, x.norm)) : [row(true, tr('Meʼyorga mos.'), jadval)]),
      row(teng ? true : 'warn', tr('Jami = qizil chiziqlar orasi'), `${fmt(W, 1)} / ${fmt(W0, 1)}`));
    status.textContent = dirty ? tr('Oʻzgarishlar Master rejaga qoʻllanmagan') : tr('Oʻzgarish yoʻq');
    applyBtn.disabled = !st?.els?.length; applyBtn.classList.toggle('btn-primary', dirty);
  }
  function renderScope(): void {
    const n = o.same.length, opts: [KsScope, string, string][] = [['one', tf('Faqat ${name}', { name: o.label }), ''], ...(n > 1 ? [['all', tf('Hammasi (${n})', { n }), tf('Shu profildagi barcha koʻchalar (${n})', { n })] as [KsScope, string, string]] : []), ['tpl', tr('Yangi andoza'), tr('Yangi andoza sifatida saqlash')]];
    scopeBox.replaceChildren(...opts.map(([k, t, izoh]) => h('button', { type: 'button', role: 'radio', 'data-scope': k, 'aria-checked': String(scope === k), title: izoh || null, onclick: () => { scope = k; renderScope(); } }, t)));
  }

  const frame = h('iframe', { class: 'ksw-frame', id: 'kswFrame', src: './kochasoz.html?embed=1#/b', title: tr('Koʻchasoz: kesim muharriri') }) as HTMLIFrameElement;
  function onMsg(e: MessageEvent): void {
    if (e.source !== frame.contentWindow || e.origin !== location.origin) return;
    const d = e.data as { type?: string; st?: KsSt };
    if (d?.type !== 'ks-street' || !Array.isArray(d.st?.els)) return;
    const sig = JSON.stringify(d.st!.els);
    if (!st) { first = sig; card.classList.add('tayyor'); }
    dirty = sig !== first;
    st = d.st!; renderChecks();
  }
  function close(): void { window.removeEventListener('message', onMsg); document.removeEventListener('keydown', onKey, true); ov.remove(); if (open === ov) open = null; prev?.focus?.(); }
  function onKey(e: KeyboardEvent): void { if (e.key !== 'Escape' || document.activeElement === frame) return; e.stopPropagation(); if (!roy.hidden) { royxat(false); holat.focus(); } else close(); }
  applyBtn.onclick = () => {
    const p = conv(); if (!p) return;
    const t = scopeTarget({ ...o, base: base() }, scope);
    o.onApply({ ...p, id: t.id, name: t.name }, t.streets, scope); close();
  };

  const card = h('div', { class: 'ksw-card', role: 'dialog', 'aria-modal': 'true', 'aria-label': tr('Koʻchasoz') },
    h('div', { class: 'ksw-hd' },
      h('span', { class: 'ksw-chip', 'data-svc': 'ks' }, h('i', { class: 'bl bor' }), tr('Koʻchasoz')), h('b', {}, o.label),
      h('span', { class: 'sp' }),
      h('button', { type: 'button', class: 'btn btn-sm btn-ghost', id: 'kswFull', title: tr('Koʻchasozni toʻliq oynada ochish (Master rejadan chiqiladi)'), onclick: () => openInKochasoz(o.base, o.name) }, tr('Toʻliq oyna')),
      h('button', { type: 'button', class: 'btn icon-btn', id: 'kswX', 'aria-label': tr('Yopish'), title: tr('Yopish'), onclick: () => close() }, svgIcon(IC.x))),
    h('div', { class: 'ksw-bd' }, frame, h('div', { class: 'ksw-yuk', 'aria-hidden': 'true' }, kolba(RANG.ks, 56))),
    h('div', { class: 'ksw-ft' }, checks, status, h('span', { class: 'sp' }), scopeBox,
      h('button', { type: 'button', class: 'btn ksw-no', id: 'kswCancel', onclick: () => close() }, tr('Bekor qilish')), applyBtn));
  const ov = h('div', { class: 'ksw', id: 'ksWin', onclick: (e: Event) => { if (e.target === ov) close(); else if (!roy.hidden && !checks.contains(e.target as Node)) royxat(false); } }, card);
  window.addEventListener('message', onMsg);
  document.addEventListener('keydown', onKey, true);
  renderScope(); renderChecks();
  document.body.append(ov); open = ov;
  { const b = prev instanceof HTMLButtonElement ? prev.getBoundingClientRect() : null, q = o.from ?? (b?.width ? { x: b.x + b.width / 2, y: b.y + b.height / 2 } : null), r = card.getBoundingClientRect();
    if (q) { card.style.transformOrigin = `${Math.round(q.x - r.left)}px ${Math.round(q.y - r.top)}px`; card.classList.add('nuqtadan'); } }
  (card.querySelector('#kswX') as HTMLElement).focus();
}
