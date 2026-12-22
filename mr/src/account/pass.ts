/**
 * 18.12.2026 (egasi tasdiqladi 17.12): «Loyiha paketi» — shu loyiha uchun 180 kun hammasi ochiq (toza fayllar, ogʻir hisoblar,
 * katta uchastka, atrof), pogʻona uchastka maydonidan; ilk 20 ta — asoschilar narxi (−40 %). «Bitta fayl» — bitta toza fayl,
 * 14 kun ichida paketga oʻtilsa, toʻlangani ayiriladi. Narx faqat serverdan (/pass/quote), toʻlov — Payme / Click / karta;
 * yuridik shaxslar uchun hisob-faktura (info@archemistry.uz).
 */
import './account.css';
import { provLogos } from './paylogos';
import { h, svgIcon, IC, fmt } from '../ui/dom';
import { kutYoz } from '../ui/kolba';
import { tr, tf } from '../i18n';
import { payConfig, createOrder, passQuote, ApiError, type PassQuote } from './session';
import { ensureLogin } from './gate';

const PROVIDERS = [{ id: 'payme', name: 'Payme' }, { id: 'click', name: 'Click' }, { id: 'multicard', name: 'Visa / Mastercard' }] as const;
type Prov = typeof PROVIDERS[number]['id'];
export const INVOICE_MAIL = 'info@archemistry.uz';

/** Pogʻona yorligʻi: «3–10 ga» */
export function tierLabel(id: string): string {
  return ({ s: tr('3 ga gacha'), m: tf('${a}–${b} ga', { a: 3, b: 10 }), l: tf('${a}–${b} ga', { a: 10, b: 25 }), xl: tf('${a}–${b} ga', { a: 25, b: 60 }), xxl: tr('60 ga dan katta') } as Record<string, string>)[id] ?? id;
}
const som = (n: number) => tf('${s} soʻm', { s: fmt(n) });
const date = (iso: string) => new Date(iso).toLocaleDateString('ru-RU');

/**
 * Paket yoki «Bitta fayl» oynasi. Toʻlov sahifasiga oʻtadi (qaytishda buy.ts handlePayReturn holatni tekshiradi).
 * Hisob-faktura — xat qoralamasi (loyiha raqami va maydon bilan).
 */
export async function passDialog(project: string, areaHa: number, kind: 'pass' | 'file' = 'pass'): Promise<void> {
  if (!await ensureLogin(undefined, 'Loyiha paketi uchun kiring. Hisob bepul.')) return;
  document.getElementById('kdPass')?.remove();
  /** Multicard yolgʻiz boʻlsa — uning sahifasida Payme va Click ham bor */
  const alone = (id: string) => id === 'multicard' && enabled.length === 1;
  let prov: Prov | null = null, busy = false, q: PassQuote | null = null, enabled: Prov[] = [];
  const close = () => { wrap.remove(); removeEventListener('keydown', onKey, true); };
  const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
  const msg = h('div', { class: 'kd-msg', role: 'alert', hidden: true });
  const err = (e: unknown) => { msg.hidden = false; msg.textContent = tr(e instanceof ApiError ? e.message : 'Xato yuz berdi — qayta urinib koʻring'); };
  const body = h('div', { class: 'pk-body' }, h('p', { class: 't-small' }, kutYoz(tr('Yuklanmoqda…'))));
  const provs = h('div', { class: 'tb-provs', role: 'group', 'aria-label': tr('Toʻlov usuli') });
  const go = h('button', { class: 'btn btn-primary btn-block', id: 'pkGo', type: 'button' }, tr('Toʻlovga oʻtish')) as HTMLButtonElement;
  const inv = h('a', { class: 'btn btn-ghost btn-block', id: 'pkInv', target: '_blank', rel: 'noopener' }, tr('Hisob-faktura (yuridik shaxs)')) as HTMLAnchorElement;
  const amount = (): number => kind === 'file' ? (q?.file?.uzs ?? 249000) : (q?.uzs ?? 0);
  const sync = () => {
    provs.replaceChildren(...PROVIDERS.filter(p => enabled.includes(p.id)).map(p => h('button', { class: 'tb-prov', type: 'button', 'data-prov': p.id, 'aria-label': alone(p.id) ? tr('Karta, Payme yoki Click') : p.name, 'aria-pressed': String(p.id === prov), onclick: () => { prov = p.id; sync(); } }, provLogos(p.id, alone(p.id)), h('span', { class: 'sub' }, alone(p.id) ? tr('Karta, Payme yoki Click') : p.name))));
    go.disabled = busy || !prov || !q || !!q.have || !(amount() > 0);
    go.textContent = busy ? '…' : q && amount() > 0 ? tf('Toʻlash — ${s}', { s: som(amount()) }) : tr('Toʻlovga oʻtish');
    const subj = kind === 'file' ? 'Bitta fayl' : 'Loyiha paketi';
    inv.href = `mailto:${INVOICE_MAIL}?subject=${encodeURIComponent(`Archemistry Lab — ${subj} (hisob-faktura)`)}&body=${encodeURIComponent(`Loyiha: ${project}\nMaydon: ${fmt(q?.ha ?? areaHa, 2)} ga\nPogʻona: ${q ? tierLabel(q.tier) : ''}\nSumma: ${fmt(amount())} soʻm\n\nKompaniya nomi:\nSTIR (INN):\nBank rekvizitlari:\nAloqa uchun telefon:\n`)}`;
  };
  go.onclick = async () => {
    if (!prov || busy) return; busy = true; msg.hidden = true; sync();
    try { const o = await createOrder(kind, prov, { project, areaHa, back: location.pathname + location.search + location.hash }); location.href = o.url; return; } catch (x) { err(x); }
    busy = false; sync();
  };
  const title = kind === 'file' ? tr('Bitta fayl') : tr('Loyiha paketi');
  const wrap = h('div', { class: 'kd', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'pkT', id: 'kdPass', onclick: (e: Event) => { if (e.target === wrap) close(); } },
    h('div', { class: 'kd-box' },
      h('button', { class: 'ib sm kd-x', type: 'button', 'aria-label': tr('Yopish'), title: tr('Yopish'), onclick: close }, svgIcon(IC.x)),
      h('h2', { id: 'pkT' }, title), body, provs, go, inv,
      h('p', { class: 't-small kd-hint' }, kind === 'file'
        ? tr('Shu loyihadan bitta toza fayl (belgisiz). 14 kun ichida Loyiha paketini olsangiz, bu summa ayiriladi.')
        : tr('Toʻlov qaytariladi, agar hech bir toza fayl yuklanmagan va sovgʻa tangalar ishlatilmagan boʻlsa.')),
      msg));
  document.body.append(wrap); addEventListener('keydown', onKey, true); sync();
  try {
    const [qq, c] = await Promise.all([passQuote(project, areaHa), payConfig()]);
    q = qq; enabled = PROVIDERS.map(p => p.id).filter(id => !!(c as unknown as Record<string, boolean>)[id]); prov = enabled[0] ?? null;
    if (!enabled.length) { msg.hidden = false; msg.textContent = tr('Onlayn toʻlov tez orada ulanadi — hozircha hisob-faktura orqali.'); }
    body.replaceChildren(...passSummary(q, kind));
  } catch (x) { body.replaceChildren(); err(x); }
  sync();
}

/** Oyna mazmuni: pogʻona, narx (asoschilar narxi chizilgan roʻyxat narxi bilan), nima kiradi, ayirma/yangilash */
function passSummary(q: PassQuote, kind: 'pass' | 'file'): HTMLElement[] {
  const area = h('div', { class: 'kd-bal' }, tf('Uchastka ${a} ga · pogʻona: ${t}', { a: fmt(q.ha, 2), t: tierLabel(q.tier) }));
  if (kind === 'file') {
    return [area, h('div', { class: 'pk-price' }, h('b', { class: 'mono' }, som(q.file?.uzs ?? 249000))),
      h('ul', { class: 'pk-list' }, h('li', {}, tr('bitta toza fayl (DXF, PDF albom, IFC yoki boshqasi)')), h('li', {}, tr('katta uchastkani ochish')), h('li', {}, tf('${d} kun ichida', { d: q.file?.days ?? 30 })))];
  }
  if (q.have) return [area, h('div', { class: 'kd-bal' }, tf('Bu loyihada paket faol — ${d} gacha', { d: date(q.expiresAt ?? '') }))];
  const price = h('div', { class: 'pk-price' },
    q.founder && q.list ? h('s', { class: 'mono pk-old' }, som(q.list)) : '', ' ', h('b', { class: 'mono' }, som(q.uzs ?? 0)));
  return [
    q.founder ? h('div', { class: 'pk-founder' }, tf('Asoschilar narxi −40 % · qoldi ${n} / 20', { n: q.foundersLeft ?? 0 })) : '',
    area, price,
    q.upgrade ? h('div', { class: 'kd-bal' }, tf('Yangilash: avval toʻlangan ${p} ayirildi, muddat oʻsha — ${d} gacha', { p: som(q.upgrade.paid), d: date(q.upgrade.expiresAt) })) : '',
    q.renew ? h('div', { class: 'kd-bal' }, tf('Uzaytirish: muddat ${d} da tugagan, yana ${n} kun — roʻyxat narxining 25 %', { d: date(q.renew.expiredAt), n: q.days ?? 180 })) : '',
    q.credit ? h('div', { class: 'kd-bal' }, tf('«Bitta fayl» uchun toʻlangan ${p} ayirildi', { p: som(q.credit) })) : '',
    h('ul', { class: 'pk-list' },
      h('li', {}, tf('${d} kun — shu loyihada hammasi ochiq', { d: q.days ?? 180 })),
      h('li', {}, tr('toza fayllar: albom, DXF, IFC, GLB, TIK, varaqlar')),
      h('li', {}, tr('ogʻir hisoblar, generatsiya, katta atrof hududi')),
      q.renderCoins ? h('li', {}, tf('+${n} tanga Render uchun', { n: q.renderCoins })) : ''),
  ].filter(Boolean) as HTMLElement[];
}
