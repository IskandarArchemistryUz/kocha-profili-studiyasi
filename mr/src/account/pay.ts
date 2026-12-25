/**
 * Pullik qism (27.10.2026, egasining qarori):
 *  1) Toza yuklash — har bir fayl uchun «Belgi bilan — bepul» yoki «Toza — N tanga».
 *     DXF, IFC, GLB/OBJ, Excel, PPTX — faqat toza (tanga bilan). Narx serverda (/quote, /export/ticket — server/src/prices.js).
 *     Shu holatni (fayl mazmuni xeshi) qayta yuklash — bepul (server «repeat»).
 *  2) Ogʻir hisoblar (shamol, insolyatsiya, xonadonlar): haftasiga 3 tasi bepul (14.11); generatsiya — har loyihada 3 tasi bepul;
 *     keyin narx × k (k = √(ga/3)), loyiha shifti bilan (/trial). Narx doim koʻrinadi; «bu loyihada soʻramasdan yechilsin» — ixtiyoriy.
 *  (Narx modeli D, egasi tasdiqladi 28.10.2026.)
 *  3) Mening tangalarim — balans va sarf tarixi (/me/history).
 * Egasi (akkaunt yoki «?egasi=» havolasi) — cheklovsiz.
 */
import './account.css';
import { h, svgIcon, IC, fmt, toast } from '../ui/dom';
import { kutYoz } from '../ui/kolba';
import { tr, tf } from '../i18n';
import { isOwner, ownerChecked, linkOwnerOk, setExportGate, exportArea, exportProject, type ExportMode } from '../core/wm';
import { ensureLogin } from './gate';
import { check, current, ApiError, quote, exportTicket, useTrial, ctxAreaCharge, history, projectInfo, prices, type HistItem, type Prices, type ProjInfo } from './session';
import { buyDialog } from './buy';
import { passDialog } from './pass';
import { authRequired } from './config';

/* ---------- narxlar keshi (/prices) va loyiha holati (/project/info) ---------- */
let PR: Prices | null = null, prP: Promise<void> | null = null;
const listeners = new Set<() => void>();
/** Narxlar yuklanganda (yoki loyiha holati yangilanganda) qayta chizish uchun */
export const onPrices = (f: () => void): (() => void) => { listeners.add(f); return () => listeners.delete(f); };
const emit = () => listeners.forEach(f => { try { f(); } catch { /* */ } });
/** Narxlar; xatoda — daqiqada bir marta qayta urinadi */
function loadPrices(): Promise<void> { return prP ??= prices().then(p => { PR = p; const vf = Number((p as { variantFree?: number }).variantFree); if (vf >= 0) VARIANT_FREE = Math.round(vf); emit(); }, () => { setTimeout(() => { prP = null; }, 60_000); }); }
const kOf = (ha: number): number => Math.round(Math.max(1, Math.sqrt((ha || 0) / 3)) * 10) / 10;
let PI: (ProjInfo & { id: string }) | null = null, projLoading = false;
async function loadProject(): Promise<ProjInfo | null> {
  const id = exportProject(); if (!id || !current()) return null;
  try { const p = await projectInfo(id, exportArea()); const ch = JSON.stringify(PI) !== JSON.stringify({ ...p, id }); PI = { ...p, id }; if (ch) emit(); return p; } catch { return null; }
}
export const freeMode = (): boolean => isOwner() || !authRequired();   // faqat koʻrinish (narx yorligʻi) uchun
/** 18.12: shu loyihada faol Loyiha paketi joriy maydonni qoplaydimi (server /project/info) */
export const passCovers = (pid: string | null = exportProject()): boolean => !!pid && !!PI && PI.id === pid && !!PI.pass?.covers;
/** Paket qatori (oynalarda): «Loyiha paketi — hammasi ochiq» tugmasi; faqat Master reja loyihasida */
function passOpt(close: () => void): HTMLElement | string {
  const pid = exportProject(); if (!pid || !authRequired()) return '';
  const exp = PI && PI.id === pid ? PI.pass : null;
  if (exp && !exp.covers) return opt('kdPassUp', '', tr('Paketni kattalashtirish'), tf('uchastka paket pogʻonasidan katta — faqat farq', {}), '', () => { close(); void passDialog(pid, exportArea()); });
  return opt('kdPass', '', tr('Loyiha paketi'), tr('shu loyiha · 180 kun · hammasi ochiq'), tr('narxi →'), () => { close(); void passDialog(pid, exportArea()); });
}
function fileOpt(close: () => void): HTMLElement | string {
  const pid = exportProject(); if (!pid || !authRequired()) return '';
  return opt('kdFile', '', tr('Bitta fayl'), tr('bitta toza fayl · paketga oʻtsangiz ayiriladi'), tf('${s} soʻm', { s: fmt(249000) }), () => { close(); void passDialog(pid, exportArea(), 'file'); });
}
/** 17.12: toʻlov joylari uchun egalik — faqat tekshirilgan (server /me yoki havola kaliti), localStorage belgisiga ishonilmaydi */
export async function ownerVerified(): Promise<boolean> {
  if (await linkOwnerOk()) return true;
  if (!authRequired()) return isOwner();
  await check();
  return ownerChecked();
}
/** Hisob oʻchiq (mahalliy sinov) yoki tekshirilgan egasi — toʻlovsiz */
const payFree = async (): Promise<boolean> => !authRequired() || await ownerVerified();
/** Ogʻir hisob narxi (tanga) — joriy uchastka maydoni boʻyicha */
export function heavyPrice(kind: Heavy): number | null {
  const t = PR?.trials[kind]; if (!t) return null;
  return Math.round(t.coins * (t.mr ? kOf(exportArea()) : 1));
}
/** Tugma yonidagi narx yozuvi: «5 t», bepul boʻlsa — «bepul»; egasi / hisob oʻchiq — boʻsh */
export function priceTag(kind: Heavy): string {
  if (freeMode()) return '';
  const me = current(), pid = exportProject();
  if (!me) return tr('bepul');                       // kirmagan — birinchisi doim bepul
  if (!PR) { void loadPrices(); return ''; }
  if (pid && (!PI || PI.id !== pid)) { if (!projLoading) { projLoading = true; void loadProject().finally(() => { projLoading = false; }); } return ''; }
  if (passCovers(pid)) return tr('paket');
  if (kind === 'gen' ? (PI?.genFree ?? 0) > 0 : me.trialsLeft > 0) return tr('bepul');
  if (PI && PI.id === pid && PI.spent >= PI.cap) return tr('bepul');
  return tf('${n} t', { n: fmt(heavyPrice(kind) ?? 0) });
}
const AUTO_KEY = 'kps_auto_pay';
function autoPay(pid: string | null): boolean { if (!pid) return false; try { return (JSON.parse(localStorage.getItem(AUTO_KEY) || '[]') as string[]).includes(pid); } catch { return false; } }
function setAutoPay(pid: string, on: boolean): void { try { const a = new Set(JSON.parse(localStorage.getItem(AUTO_KEY) || '[]') as string[]); if (on) a.add(pid); else a.delete(pid); localStorage.setItem(AUTO_KEY, JSON.stringify([...a])); } catch { /* */ } }
/** Loyiha shifti qatori: «Bu loyihada: 120 / 245 t» */
function projRow(): HTMLElement | string {
  const pid = exportProject(); if (!PI || PI.id !== pid) return '';
  return h('div', { class: 'kd-bal' }, PI.spent >= PI.cap ? tr('Bu loyihaning shifti toʻldi — qolgan amallar bepul') : tf('Bu loyihada: ${s} / ${c} t (shift — undan keyin bepul)', { s: fmt(PI.spent), c: fmt(PI.cap) }));
}

/** Faqat toza (belgili bepul varianti yoʻq) fayl turlari */
const PAID_ONLY = /\.(dxf|ifc|glb|gltf|obj|xlsx|xls|csv|pptx)$/i;
/** Bepul — belgisiz ham (loyiha fayli, maʼlumot) */
const ALWAYS_FREE = /\.(json)$/i;

type Svc = 'mr' | 'ks' | 'joy' | 'chz' | 'ren' | 'tr';
function service(): Svc {
  const p = location.pathname;
  if (/kochasoz/.test(p)) return 'ks';
  if (/joyshunos/.test(p)) return 'joy';
  if (/render/.test(p)) return 'ren';
  if (/transport/.test(p)) return 'tr';
  if (/chizmadon/.test(location.hash)) return 'chz';
  return 'mr';
}

/** Fayl nomi va xizmat boʻyicha narx roʻyxatidagi id (aniq id chaqiruvchi bersa — oʻsha) */
export function itemFor(name: string, item?: string): string {
  if (item) return item;
  const ext = (name.split('.').pop() || '').toLowerCase(), s = service();
  if (s === 'ks') return ext === 'dxf' ? 'ks.dxf' : ext === 'pdf' ? 'ks.a3' : 'ks.section';
  if (s === 'joy') return ext === 'pdf' ? 'joy.passport' : 'joy.axo';
  if (s === 'chz') return ext === 'pptx' || ext === 'pdf' ? 'chz.album' : 'mr.sheet';
  if (/_q\d+\.svg$|_qavatlar\.svg$|_rejalar_/.test(name)) return 'mr.floors';
  switch (ext) {
    case 'dxf': return 'mr.dxf';
    case 'ifc': return 'mr.ifc';
    case 'glb': case 'gltf': case 'obj': return 'mr.glb';
    case 'xlsx': case 'xls': case 'csv': return 'mr.tik';
    case 'png': case 'jpg': case 'jpeg': return /\d+dpi/.test(name) ? 'mr.sheet' : 'mr.png';
    case 'pptx': return 'chz.album';
    case 'pdf': return 'mr.album';
    default: return 'mr.sheet';
  }
}

async function sha(sample: string | Blob, salt: string): Promise<string> {
  const buf = typeof sample === 'string' ? new TextEncoder().encode(sample) : new Uint8Array(await sample.arrayBuffer());
  const s = new TextEncoder().encode(salt + '|'), all = new Uint8Array(s.length + buf.length); all.set(s); all.set(buf, s.length);
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256', all))].map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 40);
}

/* ---------- umumiy oyna ---------- */
function dialog(id: string, title: string, lead: string): { wrap: HTMLElement; box: HTMLElement; msg: HTMLElement; close: () => void; done: Promise<void> } {
  document.getElementById(id)?.remove();
  let fin!: () => void; const done = new Promise<void>(r => { fin = r; });
  const close = () => { wrap.remove(); removeEventListener('keydown', onKey, true); fin(); };
  const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
  const msg = h('div', { class: 'kd-msg', role: 'alert', hidden: true });
  const box = h('div', { class: 'kd-box' },
    h('button', { class: 'ib sm kd-x', type: 'button', 'aria-label': tr('Yopish'), title: tr('Yopish'), onclick: close }, svgIcon(IC.x)),
    h('h2', { id: id + 'T' }, title), lead ? h('p', { class: 'kd-lead' }, lead) : '');
  const wrap = h('div', { class: 'kd', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': id + 'T', id, onclick: (e: Event) => { if (e.target === wrap) close(); } }, box);
  document.body.append(wrap); addEventListener('keydown', onKey, true);
  return { wrap, box, msg, close, done };
}
const opt = (id: string, cls: string, title: string, sub: string, price: string, onclick: () => void) =>
  h('button', { class: 'kd-opt ' + cls, type: 'button', id, onclick }, h('b', {}, title), h('span', { class: 'sub' }, sub), h('span', { class: 'pr' }, price)) as HTMLButtonElement;

function balRow(): HTMLElement {
  const m = current();
  return h('div', { class: 'kd-bal' }, m ? tf('Balans: ${b} tanga', { b: fmt(m.balance) }) : tr('Toza fayl uchun hisobga kirasiz'), h('span', { class: 'sp' }),
    h('button', { class: 'btn btn-sm btn-ghost', type: 'button', onclick: () => { document.querySelectorAll('.kd').forEach(e => e.remove()); void buyDialog(); } }, tr('Tanga olish')));
}

/** «Tanga yetmaydi» — oynada xabar va sotib olish tugmasi */
function short(msg: HTMLElement, e: ApiError, need: number): void {
  const d = e.details;
  msg.hidden = false;
  msg.replaceChildren(tf('Tanga yetmaydi: kerak ${n}, balansda ${b}.', { n: fmt(d?.need ?? need), b: fmt(d?.balance ?? current()?.balance ?? 0) }), ' ',
    h('button', { class: 'btn btn-sm', type: 'button', onclick: () => { document.querySelectorAll('.kd').forEach(x => x.remove()); void buyDialog(); } }, tr('Tanga olish')));
}

/* ---------- 1) toza yuklash ---------- */
async function gate(o: { name: string; item?: string; sample: string | Blob; paid?: boolean }): Promise<ExportMode | null> {
  if (ALWAYS_FREE.test(o.name) && !/\.geojson$/i.test(o.name)) return 'clean';
  if (!authRequired()) return isOwner() ? 'clean' : 'wm';   // hisob oʻchirilgan (mahalliy sinov) — avvalgidek
  if (await ownerVerified()) return 'clean';   // hisob oʻchirilgan (mahalliy sinov) — avvalgidek: belgili bepul fayl
  const item = itemFor(o.name, o.item), paidOnly = !!o.paid || PAID_ONLY.test(o.name), area = exportArea();
  let price: number | null = null;
  try { price = (await quote([item], area)).coins; } catch { /* oflayn — narxsiz koʻrsatamiz */ }
  await check();   // balans qatori uchun (kirmagan — null)
  const mrSvc = service() === 'mr' || service() === 'chz';
  if (mrSvc) await loadProject();
  // 18.12: Loyiha paketi — oynasiz, server bepul ruxsatnoma beradi («Bitta fayl» qoldigʻi — oynada «Toza fayl» narxi oʻrnida)
  if (mrSvc && current() && passCovers()) {
    try {
      const t = await exportTicket([item], area, await sha(o.sample, item + '|' + o.name), exportProject());
      void loadProject();
      if (t.pass) { toast(t.pass === 'file' ? tr('Bitta fayl ishlatildi — toza fayl') : tr('Loyiha paketi — toza fayl')); return 'clean'; }
      if (t.repeat || !t.charged) return 'clean';
      await check(true); toast(tf('${n} tanga yechildi. Balans: ${b}', { n: fmt(t.charged), b: fmt(t.balance) })); return 'clean';
    } catch { /* quyida oddiy oyna */ }
  }
  return new Promise<ExportMode | null>(resolve => {
    let res: ExportMode | null = null, busy = false;
    const ext = (o.name.split('.').pop() || '').toUpperCase();
    const D = dialog('kdExport', tr('Faylni yuklash'), paidOnly
      ? tf('${e} — faqat toza fayl: tanga bilan. Bir xil holatni qayta yuklash — bepul.', { e: ext })
      : tr('Belgili fayl koʻrib chiqish uchun yetadi. Topshirish uchun — toza fayl.'));
    const fileLeft = mrSvc && PI?.id === exportProject() ? PI?.filesLeft ?? 0 : 0;
    const pr = fileLeft > 0 ? tf('Bitta fayl (qoldi ${n})', { n: fileLeft }) : price == null ? '…' : tf('${n} tanga', { n: fmt(price) });
    const paid = opt('kdClean', 'pri', tr('Toza fayl'), /\.(svg|pdf)$/i.test(o.name) ? tr('vektor · belgisiz · shu holatni qayta yuklash bepul') : tr('belgisiz · shu holatni qayta yuklash bepul'), pr, () => void buy());
    const opts = h('div', { class: 'kd-opts' },
      paidOnly ? '' : opt('kdWm', '', tr('Belgi bilan'), /\.pdf$/i.test(o.name) ? tr('rasm PDF · 1600 px · belgi rasmga pishirilgan') : /\.(svg|png|jpe?g)$/i.test(o.name) ? tr('PNG · 1600 px · belgi rasmga pishirilgan') : tr('«ARCHEMISTRY · BEPUL» setkasi'), tr('bepul'), () => { res = 'wm'; D.close(); }),
      paid);
    if (mrSvc) opts.append(...[passOpt(D.close), fileOpt(D.close)].filter(Boolean) as HTMLElement[]);
    D.box.append(h('p', { class: 't-small mono', style: 'margin:0;color:var(--muted)' }, o.name), opts, balRow(), projRow(), D.msg);
    void D.done.then(() => resolve(res));
    (paidOnly ? paid : opts.firstElementChild as HTMLElement | null)?.focus();
    async function buy(): Promise<void> {
      if (busy) return; busy = true; paid.disabled = true; D.msg.hidden = true;
      try {
        D.wrap.hidden = true;
        const ok = await ensureLogin(undefined, 'Toza fayl uchun kiring. Hisob bepul.');
        D.wrap.hidden = false;
        if (!ok) { busy = false; paid.disabled = false; return; }
        const t = await exportTicket([item], area, await sha(o.sample, item + '|' + o.name), service() === 'mr' || service() === 'chz' ? exportProject() : null);
        await check(true); void loadProject();
        toast(t.pass === 'file' ? tr('Bitta fayl ishlatildi — toza fayl') : t.pass ? tr('Loyiha paketi — toza fayl') : t.charged ? tf('${n} tanga yechildi. Balans: ${b}', { n: fmt(t.charged), b: fmt(t.balance) }) : t.capped ? tr('Loyiha shifti toʻlgan — bepul') : tr('Bu holat avval toʻlangan — qayta yuklash bepul'));
        res = 'clean'; D.close();
      } catch (e) {
        D.wrap.hidden = false;
        if (e instanceof ApiError && e.status === 402) short(D.msg, e, price ?? 0);
        else { D.msg.hidden = false; D.msg.textContent = tr(e instanceof ApiError ? e.message : 'Xato yuz berdi — qayta urinib koʻring'); }
        busy = false; paid.disabled = false;
      }
    }
  });
}

/* ---------- 2) ogʻir hisoblar va generatsiya ---------- */
export type Heavy = 'wind' | 'sun' | 'flats' | 'area' | 'gen' | 'view';
const TRIAL_NAME: Record<Heavy, string> = { wind: 'Shamol oqimi', sun: 'Insolyatsiya', flats: 'Xonadonlar hisobi', area: 'Katta hudud (3 km)', gen: 'Variant taklif qil', view: 'Koʻrinish tekshiruvi' };
/**
 * Ogʻir hisobdan oldin chaqiriladi. true — davom etish mumkin.
 * Bepul (haftalik sinov / loyihadagi bepul generatsiya / shift toʻlgan) — darhol. Pullik — narx koʻrsatilib tasdiq soʻraladi;
 * «Bu loyihada soʻramasdan yechilsin» belgilangan boʻlsa — soʻramasdan yechiladi (xabar va tarixda koʻrinadi).
 */
export async function useHeavy(kind: Heavy, ref?: string): Promise<boolean> {
  if (await payFree()) return true;
  if (!await ensureLogin(undefined, tf('Bu hisob uchun kiring. Hisob bepul — haftasiga ${n} ta ogʻir hisob bepul.', { n: PR?.trialsPerWeek ?? 3 }))) return false;
  const me = current() ?? await check();
  if (!me) return false;
  await loadPrices();
  const pid = kind === 'area' ? null : exportProject(), info = pid ? await loadProject() : null, area = exportArea();
  const run = async (): Promise<boolean> => {
    const r = await useTrial(kind, ref, pid, area);
    void check(true); void loadProject();
    if ((r as { pass?: boolean }).pass) { /* paket — xabarsiz */ }
    else if (r.free) toast(kind === 'gen' ? (r.left ? tf('Bepul generatsiya: bu loyihada yana ${n} ta', { n: r.left }) : tr('Bu loyihaning oxirgi bepul generatsiyasi')) : tr('Bu haftaning bepul ogʻir hisobi ishlatildi'));
    else if (r.charged) toast(tf('${n} tanga yechildi. Balans: ${b}', { n: fmt(r.charged), b: fmt(r.balance) }));
    else if (r.capped) toast(tr('Loyiha shifti toʻlgan — bepul'));
    return true;
  };
  const err = (e: unknown) => { toast(tr(e instanceof ApiError ? e.message : 'Xato yuz berdi — qayta urinib koʻring')); return false; };
  const free = passCovers(pid) || (kind === 'gen' ? (info?.genFree ?? 0) > 0 : me.trialsLeft > 0);
  const capFull = !!info && info.spent >= info.cap;
  if (free || capFull || autoPay(pid)) {
    try { return await run(); } catch (e) {
      if (!(e instanceof ApiError && e.status === 402)) return err(e);
      /* tanga yetmaydi — quyida oyna */
    }
  }
  const price = heavyPrice(kind) ?? 0;
  return new Promise<boolean>(resolve => {
    let ok = false, busy = false, auto = false;
    const D = dialog('kdTrial', tr(TRIAL_NAME[kind]), kind === 'gen'
      ? tf('Har loyihada ${n} ta generatsiya bepul. Keyingilari — maydonga qarab.', { n: PR?.genFree ?? 3 })
      : tf('Haftasiga ${n} ta ogʻir hisob bepul (shamol, insolyatsiya yoki xonadonlar). Dushanba kuni yangilanadi.', { n: PR?.trialsPerWeek ?? 3 }));
    const go = opt('kdTrialGo', 'pri', tr('Hisoblash'), area > 3 ? tf('uchastka ${a} ga · ×${k}', { a: fmt(area, 1), k: String(kOf(area)).replace('.', ',') }) : tr('shu loyiha uchun'), tf('${n} tanga', { n: fmt(price) }), async () => {
      if (busy) return; busy = true; go.disabled = true; D.msg.hidden = true;
      if (pid && auto) setAutoPay(pid, true);
      try { ok = await run(); D.close(); } catch (e) {
        if (e instanceof ApiError && e.status === 402) short(D.msg, e, price);
        else { D.msg.hidden = false; D.msg.textContent = tr(e instanceof ApiError ? e.message : 'Xato yuz berdi — qayta urinib koʻring'); }
        busy = false; go.disabled = false;
      }
    });
    const cb = h('input', { type: 'checkbox', id: 'kdAuto', onchange: (e: Event) => { auto = (e.target as HTMLInputElement).checked; } }) as HTMLInputElement;
    D.box.append(h('div', { class: 'kd-opts' }, go),
      pid ? h('label', { class: 'kd-auto', for: 'kdAuto' }, cb, h('span', {}, tr('Bu loyihada soʻramasdan yechilsin'), h('span', { class: 'sub' }, tr('narx va yechilgan tanga baribir xabarda va tarixda koʻrinadi')))) : '',
      passOpt(D.close), balRow(), projRow(), D.msg);
    void D.done.then(() => resolve(ok));
    go.focus();
  });
}

/**
 * 09.12 (egasi): katta atrof hududi — narx maydondan (400 ga gacha bepul). Narx koʻrsatilib tasdiq soʻraladi;
 * shu hudud (ref) qayta yuklansa — server qayta yechmaydi. true — yuklash mumkin.
 */
export async function useCtxArea(ha: number, coins: number, sub: string, ref: string): Promise<boolean> {
  if (coins <= 0 || await payFree()) return true;
  if (!await ensureLogin(undefined, tr('Katta atrof hududi uchun kiring. 400 ga gacha — bepul.'))) return false;
  const pid = exportProject(), key = `${pid ?? 'mehmon'}:${ref}`;
  if (pid && current()) { await loadProject(); if (passCovers(pid)) { try { await ctxAreaCharge(Math.round(ha * 10) / 10, key, pid); return true; } catch { /* quyida oyna */ } } }
  return new Promise<boolean>(resolve => {
    let ok = false, busy = false;
    const D = dialog('kdCtx', tr('Katta atrof hududi'), tf('${a} ga gacha bepul, keyin har ${b} ga uchun +1 tanga. Shu hududni qayta yuklash — bepul.', { a: fmt(400), b: fmt(900) }));
    const go = opt('kdCtxGo', 'pri', tr('Atrofni yuklash'), `${sub} · ${fmt(ha, ha < 100 ? 1 : 0)} ga`, tf('${n} tanga', { n: fmt(coins) }), async () => {
      if (busy) return; busy = true; go.disabled = true; D.msg.hidden = true;
      try {
        const r = await ctxAreaCharge(Math.round(ha * 10) / 10, key, pid);
        void check(true);
        if (r.charged) toast(tf('${n} tanga yechildi. Balans: ${b}', { n: fmt(r.charged), b: fmt(r.balance) }));
        else if (r.capped) toast(tr('Loyiha shifti toʻlgan — bepul'));
        ok = true; D.close();
      } catch (e) {
        if (e instanceof ApiError && e.status === 402) short(D.msg, e, coins);
        else { D.msg.hidden = false; D.msg.textContent = tr(e instanceof ApiError ? e.message : 'Xato yuz berdi — qayta urinib koʻring'); }
        busy = false; go.disabled = false;
      }
    });
    D.box.append(h('div', { class: 'kd-opts' }, go), balRow(), D.msg);
    void D.done.then(() => resolve(ok));
    go.focus();
  });
}

/** «Soʻramasdan yechilsin» — hisob menyusidan oʻchirish */
export const autoPayOn = (): boolean => autoPay(exportProject());
export function autoPayOff(): void { const p = exportProject(); if (p) setAutoPay(p, false); emit(); }
/** Maslahatchi (agent/panel.ts): pullik xulosa tasdigʻida «bu loyihada soʻramasdan yechilsin» */
export function setAutoPayHere(on: boolean): void { const p = exportProject(); if (p) setAutoPay(p, on); emit(); }

/* ---------- 3) mening tangalarim ---------- */
const REASON: Record<string, string> = { export: 'Toza fayl', trial: 'Ogʻir hisob', payment: 'Sotib olindi', ctx: 'Atrof hududi', pay: 'Sotib olindi', topup: 'Sotib olindi', gift: 'Sovgʻa', bonus: 'Sovgʻa', promo: 'Sinov kirishi', refund: 'Qaytarildi', agent: 'Maslahatchi', agent_refund: 'Qaytarildi', admin: 'Tuzatish' };
const ITEM_NAME: Record<string, string> = {
  'mr.album': 'Albom PDF', 'mr.dxf': 'DXF — reja', 'mr.dxf3d': 'DXF — 3D', 'mr.glb': 'GLB / OBJ', 'mr.tik': 'TIK — Excel', 'mr.norm': 'Meʼyoriy hisobot', 'mr.ifc': 'IFC4',
  'mr.sheet': 'Varaq', 'mr.axo': 'Aksonometriya', 'mr.floors': 'Qavat rejalari', 'mr.png': 'PNG', 'chz.album': 'Chizmadon albomi', 'ks.section': 'Koʻcha kesimi', 'ks.a3': 'Koʻchasoz A3',
  'ks.dxf': 'Koʻchasoz DXF', 'joy.passport': 'Joy pasporti', 'joy.axo': 'Joyshunos aksonometriya', 'joy.png': 'Joyshunos PNG 4K', 'joy.passport.all': 'Toʻliq hudud pasporti', 'joy.video': 'Koʻrinish videosi', wind: 'Shamol oqimi', sun: 'Insolyatsiya', flats: 'Xonadonlar hisobi', area: 'Katta hudud (3 km)', gen: 'Generatsiya',
};
function label(x: HistItem): [string, string] {
  const what = String(x.ref ?? '').split('@')[0], parts = what.split('+').map(s => tr(ITEM_NAME[s] ?? '')).filter(Boolean);
  return [tr(REASON[x.reason] ?? x.reason), parts.join(' + ')];
}
/** Narx roʻyxatidagi id (yoki «mr.dxf+mr.tik») → oʻqiladigan nom; foydalanish xaritasi uchun (hudud-panel.ts) */
export const nimaNomi = (id: string): string => id.split('+').map(s => (s === 'mr.site' ? tr('Katta uchastkani ochish') : s === 'render' ? 'Render' : ITEM_NAME[s] ? tr(ITEM_NAME[s]) : REASON[s] ? tr(REASON[s]) : s)).join(' + ');
export async function coinsDialog(): Promise<void> {
  if (!await ensureLogin(undefined, 'Tangalaringizni koʻrish uchun kiring.')) return;
  const me = await check(true); await Promise.all([loadProject(), loadPrices()]);
  const D = dialog('kdCoins', tr('Mening tangalarim'), '');
  const list = h('div', { class: 'kd-hist', role: 'list', 'aria-label': tr('Tarix') }, h('div', { class: 'row' }, h('span', { class: 'sub' }, kutYoz(tr('Yuklanmoqda…')))));
  D.box.append(
    h('div', { class: 'kd-big' }, h('b', { class: 'mono' }, fmt(me?.balance ?? 0)), h('span', {}, tr('tanga · muddati tugamaydi'))),
    h('div', { class: 'kd-bal' }, tf('Bu haftaning bepul ogʻir hisoblari: ${n} / ${t}', { n: me?.trialsLeft ?? 0, t: PR?.trialsPerWeek ?? 3 })),
    projRow(),
    h('button', { class: 'btn btn-primary btn-block', type: 'button', onclick: () => { D.close(); void buyDialog(); } }, tr('Tanga olish')),
    h('div', { class: 'glabel' }, h('span', {}, tr('Tarix'))), list, D.msg);
  try {
    const items = await history();
    list.replaceChildren(...(items.length ? items.map(x => {
      const [k, sub] = label(x), d = Number(x.delta);
      return h('div', { class: 'row', role: 'listitem' }, h('span', {}, k), h('span', { class: 'sub' }, [sub, new Date(x.created_at).toLocaleString('ru-RU', { dateStyle: 'short', timeStyle: 'short' })].filter(Boolean).join(' · ')),
        h('span', { class: 'd' + (d > 0 ? ' plus' : '') }, (d > 0 ? '+' : '−') + fmt(Math.abs(d))));
    }) : [h('div', { class: 'row' }, h('span', { class: 'sub' }, tr('Hali hech narsa yoʻq.')))]));
  } catch (e) { list.replaceChildren(h('div', { class: 'row' }, h('span', { class: 'sub' }, tr(e instanceof ApiError ? e.message : 'Xato yuz berdi — qayta urinib koʻring')))); }
}

/** Har xizmat kirish nuqtasida bir marta: yuklash darvozasini ulaydi */
/** Narxlar oldindan yuklanmaydi — faqat kerak boʻlganda (kirgan foydalanuvchi, pullik oyna): ortiqcha soʻrov va konsol xatosi boʻlmasin */
export function initPay(): void { setExportGate(gate); addEventListener('kps-pass', () => { PI = null; void loadProject(); }); }
initPay();

/* ---------- 4) Master reja: katta uchastka (egasi qarori 27.10; 28.10 — chizish bepul, 7-qadamdan «Loyihani ochish») ---------- */
export const FREE_SITE_HA = 3;
/** shu qadam raqamidan boshlab 3 ga dan katta uchastka loyihasi ochilishi kerak (1–6 — bepul) */
export const PAID_STEP_FROM = 7;
/** 18.11 (egasi): bir xil daha va parametrlarda «Boshqa variant» — shuncha marta bepul (generatsiya brauzerda, server xarajati yoʻq);
 *  narxlar jadvalida variantFree boʻlsa — oʻsha. Keyingisi oddiy generatsiya kabi hisoblanadi va yana shuncha bepul ochiladi */
export let VARIANT_FREE = 20;
/* 17.12 (toʻlov teshiklari): ochilgan maydon endi brauzerda (kps_site_unlock) emas — serverda (/project/info → siteHa).
   Narx server areaK (√(ga/3)) boʻyicha; maydon kattalashsa faqat farq olinadi. Xotirada — shu sessiyada ochilganlari (server javobidan). */
const opened = new Map<string, number>();
/** Eski (17.12 gacha) holat xeshi pogʻonasi — server avval toʻlanganini shu xesh boʻyicha ham hisobga oladi */
const legacyK = (ha: number): number => ha <= 15 ? 1 : ha <= 60 ? 1.5 : 2;
const siteHaOf = (pid: string): number => Math.max(opened.get(pid) ?? 0, PI && PI.id === pid ? Number(PI.siteHa) || 0 : 0);
/** Darhol tekshiruv (sudrab tahrirlashda): ruxsat bormi */
export function siteOk(pid: string, ha: number): boolean {
  if (!authRequired() || ha <= FREE_SITE_HA || ownerChecked() || passCovers(pid)) return true;
  if (current() && exportProject() === pid && (!PI || PI.id !== pid) && !projLoading) { projLoading = true; void loadProject().finally(() => { projLoading = false; }); }
  return siteHaOf(pid) >= ha - 1e-6;
}
/**
 * 7-qadamga oʻtishdan oldin (uchastka 3 ga dan katta boʻlsa). «Loyihani ochish — N tanga» — shu loyiha uchun bir marta;
 * maydon kattalashsa — faqat farq; boshqa kompyuterda qayta ochish — bepul (server). false — qadam ochilmaydi.
 */
export async function siteGate(pid: string, ha: number): Promise<boolean> {
  if (!authRequired() || ha <= FREE_SITE_HA || await ownerVerified()) return true;
  if (current() && exportProject() === pid) await loadProject();
  if (siteOk(pid, ha)) return true;
  const before = siteHaOf(pid);
  let price: number | null = null;
  try {
    const full = (await quote(['mr.site'], ha)).coins;
    price = before > FREE_SITE_HA ? Math.max(0, full - (await quote(['mr.site'], before)).coins) : full;
  } catch { /* */ }
  const k = kOf(ha);
  const ticket = async (): Promise<boolean> => {
    const t = await exportTicket(['mr.site'], ha, await sha(pid, 'site|k' + legacyK(ha)), pid) as { charged: number; balance: number; siteHa?: number };
    opened.set(pid, Math.max(opened.get(pid) ?? 0, Number(t.siteHa) || ha)); await check(true); void loadProject();
    toast(t.charged ? tf('${n} tanga yechildi. Balans: ${b}', { n: fmt(t.charged), b: fmt(t.balance) }) : tr('Bu loyiha avval ochilgan — bepul'));
    return true;
  };
  if ((price === 0 || (PI?.id === pid && (PI?.filesLeft ?? 0) > 0)) && current()) { try { return await ticket(); } catch { /* quyida oyna */ } }
  await check();
  return new Promise<boolean>(resolve => {
    let ok = false, busy = false;
    const D = dialog('kdSite', tf('Uchastka ${a} ga', { a: fmt(ha, 2) }), tf('${f} ga dan katta uchastkada 1–6-qadamlar bepul. Fasad, kvartiralar, xizmatlar, tekshiruv va eksport — loyihani ochgandan keyin (shu loyiha uchun bir marta).', { f: FREE_SITE_HA }));
    const go = opt('kdSiteGo', 'pri', tr('Loyihani ochish'), k > 1 ? tf('maydon koeffitsiyenti ×${k}', { k: String(k).replace('.', ',') }) : tr('7–13-qadamlar'), price == null ? '…' : tf('${n} tanga', { n: fmt(price) }), async () => {
      if (busy) return; busy = true; go.disabled = true; D.msg.hidden = true;
      try {
        D.wrap.hidden = true;
        const inOk = await ensureLogin(undefined, 'Katta uchastka uchun kiring. Hisob bepul.');
        D.wrap.hidden = false;
        if (!inOk) { busy = false; go.disabled = false; return; }
        if (await ownerVerified()) { ok = true; D.close(); return; }
        ok = await ticket();
        D.close();
      } catch (e) {
        D.wrap.hidden = false;
        if (e instanceof ApiError && e.status === 402) short(D.msg, e, price ?? 0);
        else { D.msg.hidden = false; D.msg.textContent = tr(e instanceof ApiError ? e.message : 'Xato yuz berdi — qayta urinib koʻring'); }
        busy = false; go.disabled = false;
      }
    });
    D.box.append(h('div', { class: 'kd-opts' }, go, passOpt(D.close)), balRow(), D.msg);
    void D.done.then(() => resolve(ok));
    go.focus();
  });
}

/** Tugma izohi uchun: eksport turi narxi (tanga, uchastka koeffitsienti bilan); egasi / hisob oʻchiq yoki narxlar hali yoʻq — null */
/** E3 (11.11): soʻmdagi taxmin — 10 talik toʻplam narxi boʻyicha (59 000 / 10, 18.12; server/src/prices.js PACKS p10) */
export const UZS_PER_COIN = 5900;
/** E3: tugma yorligʻi — faqat tanga («PDF · 5 tanga»), soʻmdagi taxmin — title (kursor ustiga kelganda). Narx nomaʼlum / egasi — asl yorliq */
export function coinLabel(base: string, id: string): { text: string; title: string | null } {
  const n = itemPrice(id); if (n == null || !n) return { text: base, title: null };
  return { text: `${base} · ${tf('${n} tanga', { n: fmt(n) })}`, title: tf('≈ ${s} soʻm — toza fayl (belgisiz). Bepul — belgili rasm.', { s: fmt(n * UZS_PER_COIN) }) };
}
/** 14.11 (audit «Eksport»): tugmadagi narx yorligʻi — «12 t», shift toʻlgan boʻlsa «bepul»; id 'free' — doim bepul; egasi rejimida — boʻsh */
export function itemTag(id: string): string {
  if (freeMode()) return '';
  if (id === 'free') return tr('bepul');
  const n = itemPrice(id); if (n == null) return '';
  const pid = exportProject();
  if (passCovers(pid)) return tr('paket');
  if (PI && pid && PI.id === pid && PI.spent >= PI.cap) return tr('bepul');
  return tf('${n} t', { n: fmt(n) });
}
export function itemPrice(id: string): number | null {
  if (freeMode()) return null;
  const t = PR?.items[id]; if (!t) { void loadPrices(); return null; }
  return Math.round(t.coins * (t.mr ? kOf(exportArea()) : 1));
}
