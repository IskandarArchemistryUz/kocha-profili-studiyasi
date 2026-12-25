/** Egasi paneli (#/egasi): foydalanuvchilar, to'lovlar, tanga sarfi — server /owner/stats; tashriflar — GoatCounter havolasi.
 *  Pochtalar sukut boʻyicha yashirin («Koʻrsatish» — /owner/reveal); qator bosilsa — foydalanuvchi kartochkasi (/owner/user/:id). */
import './account.css';
import { h, fmt, icl, IC, svgIcon } from '../ui/dom';
import { kutYoz } from '../ui/kolba';
import { tr, tf, getLang } from '../i18n';
import { ownerStats, ownerGrant, ownerGiftSignup, ownerReveal, ownerUser, ownerUsage, check, type OwnerStats, type OwnerContact, type OwnerUsage } from './session';

const GOAT = 'https://archemistry.goatcounter.com';
const MERCHANT = 'https://merchant.multicard.uz';
const so = (v: number) => `${fmt(v)} ${tr('soʻm')}`;

function kpi(id: string, label: string, value: string, sub?: string): HTMLElement {
  return h('div', { class: 'own-kpi', 'data-k': id }, h('span', { class: 'k' }, label), h('b', {}, value), sub ? h('small', {}, sub) : '');
}
type Cell = string | number | HTMLElement;
/** open[i] berilsa — qator bosiladi (klaviaturadan ham) va foydalanuvchi kartochkasi ochiladi */
function table(head: string[], rows: Cell[][], empty: string, open?: ((() => void) | null)[]): HTMLElement {
  if (!rows.length) return h('p', { class: 't-small own-empty' }, empty);
  return h('table', { class: 'own-t' }, h('thead', {}, h('tr', {}, ...head.map((x) => h('th', {}, x)))),
    h('tbody', {}, ...rows.map((r, i) => {
      const go = open?.[i];
      const cells = r.map((c) => h('td', {}, c instanceof HTMLElement ? c : String(c)));
      return go ? h('tr', { class: 'own-click', tabindex: 0, onclick: go, onkeydown: (e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } } }, ...cells)
        : h('tr', {}, ...cells);
    })));
}

/* ---------- davlat: bayroq + nom (Intl, interfeys tilida) ---------- */
const flag = (cc: string) => /^[A-Z]{2}$/.test(cc) ? String.fromCodePoint(...[...cc].map((c) => 0x1f1a5 + c.charCodeAt(0))) : '';
function countryName(cc: string): string {
  try { return new Intl.DisplayNames([getLang(), 'en'], { type: 'region' }).of(cc) ?? cc; } catch { return cc; }
}
const country = (cc?: string | null): string => (cc ? `${flag(cc)} ${countryName(cc)}`.trim() : '—');

/* ---------- pochtani ochish: holat sahifa davomida saqlanadi (Yangilash bosilsa ham) ---------- */
let shown = false;
const contacts = new Map<number, OwnerContact>();
/** Kim: yashirin boʻlsa — server bergan yarim yashirin qiymat, ochiq boʻlsa — toʻliq pochta (yoki telefon) */
const whoOf = (uid: number | undefined, masked: string | null): string => {
  const c = shown && uid ? contacts.get(uid) : undefined;
  return c ? (c.email ?? c.phone ?? masked ?? '—') : (masked ?? '—');
};
function bars(days: { day: string; c: number }[], label = tr('Kunlik roʻyxatdan oʻtish, 30 kun')): HTMLElement {
  const map = new Map(days.map((d) => [d.day, d.c]));
  const out: { day: string; c: number }[] = [];
  const today = new Date();
  for (let i = 29; i >= 0; i--) { const d = new Date(today.getTime() - i * 864e5); const k = d.toLocaleDateString('sv-SE', { timeZone: 'Asia/Tashkent' }); out.push({ day: k, c: map.get(k) ?? 0 }); }
  const max = Math.max(1, ...out.map((d) => d.c));
  return h('div', { class: 'own-bars', role: 'img', 'aria-label': label },
    ...out.map((d) => h('span', { class: 'bar', title: `${d.day}: ${d.c}`, style: `height:${Math.max(2, (d.c / max) * 100)}%` })));
}

const GRANT_MAX = 5000;
const when = (at: string) => new Date(at).toLocaleString('ru-RU', { timeZone: 'Asia/Tashkent', dateStyle: 'short', timeStyle: 'short' });
const newKey = () => (crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2, 12)}`);

/** Sinov kirishi: pochta boʻyicha tanga berish. Ikki bosqich (avval nima boʻlishi koʻrsatiladi, keyin «Tasdiqlash») — xato pochtaga ketmasin. */
function grantForm(reload: () => void): HTMLElement {
  let key = newKey(), armed = false, busy = false;
  const email = h('input', { class: 'input', id: 'ownGrantEmail', type: 'email', autocomplete: 'off', placeholder: tr('pochta@misol.uz'), 'aria-label': tr('Pochta manzili') }) as HTMLInputElement;
  const coins = h('input', { class: 'input', id: 'ownGrantCoins', type: 'number', min: 1, max: GRANT_MAX, step: 1, inputmode: 'numeric', placeholder: tr('Tanga soni'), 'aria-label': tr('Tanga soni') }) as HTMLInputElement;
  const note = h('input', { class: 'input', id: 'ownGrantNote', maxlength: 200, value: tr('Sinov kirishi'), 'aria-label': tr('Izoh') }) as HTMLInputElement;
  const msg = h('p', { class: 't-small own-grant-msg', id: 'ownGrantMsg', role: 'status' });
  const go = h('button', { class: 'btn btn-sm', id: 'ownGrantGo', type: 'submit' }, tr('Tanga berish'));
  const disarm = () => { if (!armed) return; armed = false; go.textContent = tr('Tanga berish'); msg.textContent = ''; };
  [email, coins, note].forEach((el) => el.addEventListener('input', disarm));
  const form = h('form', { class: 'own-grant', id: 'ownGrant', onsubmit: (e: Event) => {
    e.preventDefault(); if (busy) return;
    const em = email.value.trim().toLowerCase(), n = Number(coins.value);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(em) || !Number.isInteger(n) || n < 1 || n > GRANT_MAX) { armed = false; go.textContent = tr('Tanga berish'); msg.textContent = tr('Pochta va 1 dan 5000 gacha tanga sonini kiriting.'); return; }
    if (!armed) { armed = true; go.textContent = tr('Tasdiqlash'); msg.textContent = tf('${e} hisobiga ${n} tanga beriladi. Sotuv hisoblanmaydi.', { e: em, n: fmt(n) }); return; }
    busy = true; go.disabled = true;
    void ownerGrant(em, n, note.value.trim(), key).then((r) => {
      msg.textContent = (r.applied ? tf('Berildi: ${e} — ${n} tanga, balans ${b}.', { e: em, n: fmt(r.coins), b: fmt(r.balance) }) : tr('Bu soʻrov allaqachon bajarilgan — tanga qayta yozilmadi.'))
        + (r.isNew ? ' ' + tr('Hisob hali ochilmagan edi — shu pochta bilan kirganda tanga tayyor turadi.') : '');
      key = newKey(); email.value = ''; coins.value = ''; reload();
    }, (err: Error) => { msg.textContent = err.message; }).finally(() => { busy = false; armed = false; go.disabled = false; go.textContent = tr('Tanga berish'); });
  } }, email, coins, note, go);
  return h('section', { class: 'own-sec', id: 'ownGrantSec' }, h('h2', {}, tr('Sinov kirishi')),
    h('p', { class: 't-small' }, tr('Pochta boʻyicha tanga berish — sotuv emas, statistikada «sovgʻa» qatorida koʻrinadi.')), form, msg, giftAllForm(reload));
}

/** 16.11: roʻyxatdan oʻtish sovgʻasini hali olmagan barcha hisoblarga — bir marta; har biriga kirganda xabar chiqadi */
function giftAllForm(reload: () => void): HTMLElement {
  let armed = false, busy = false;
  const msg = h('p', { class: 't-small own-grant-msg', id: 'ownGiftAllMsg', role: 'status' });
  const go = h('button', { class: 'btn btn-sm', id: 'ownGiftAll', type: 'button', onclick: () => {
    if (busy) return;
    if (!armed) { armed = true; go.textContent = tr('Tasdiqlash'); msg.textContent = tr('Roʻyxatdan oʻtish sovgʻasini hali olmagan barcha hisoblarga beriladi (har biriga bir marta). Kirganda xabar chiqadi.'); return; }
    busy = true; go.disabled = true;
    void ownerGiftSignup().then((r) => { msg.textContent = tf('Berildi: ${n} hisobga ${c} tangadan.', { n: fmt(r.credited), c: fmt(r.coins) }); reload(); },
      (err: Error) => { msg.textContent = err.message; }).finally(() => { busy = false; armed = false; go.disabled = false; go.textContent = tr('Eski hisoblarga sovgʻa'); });
  } }, tr('Eski hisoblarga sovgʻa'));
  return h('div', { class: 'own-giftall' }, go, msg);
}

function render(s: OwnerStats, grant: HTMLElement, toggle: HTMLElement): HTMLElement[] {
  const u = s.users, p = s.payments, c = s.coins;
  const card = (uid?: number) => (uid ? () => void userCard(uid) : null);
  const cs = s.countries;
  const stateName: Record<string, string> = { paid: tr('toʻlangan'), new: tr('kutilmoqda'), cancelled: tr('bekor') };
  return [
    h('section', { class: 'own-sec' }, h('h2', {}, tr('Foydalanuvchilar')),
      h('div', { class: 'own-kpis' },
        kpi('users', tr('Jami'), fmt(u.total), tf('bugun +${a} · 7 kun +${b} · 30 kun +${c}', { a: u.d1, b: u.d7, c: u.d30 })),
        kpi('active', tr('Faol (kirgan)'), fmt(u.active7), tf('7 kunda · 30 kunda ${n}', { n: u.active30 })),
        kpi('method', tr('Kirish usuli'), `${u.google} / ${u.email} / ${u.phone}`, tr('Google / pochta / telefon'))),
      h('h3', {}, tr('Roʻyxatdan oʻtish — 30 kun')), bars(s.signups),
      h('div', { class: 'own-h3row' }, h('h3', {}, tr('Oxirgi roʻyxatdan oʻtganlar')), toggle),
      h('p', { class: 't-small own-hint' }, tr('Batafsil koʻrish uchun qatorni bosing')),
      h('div', { class: 'own-scroll', id: 'ownPeople' }, table([tr('Roʻyxatdan oʻtgan'), tr('Kim'), tr('Davlat'), tr('Kirish usuli'), tr('Balans'), tr('Oxirgi kirish')],
        (s.people ?? []).map((r) => [r.at ? when(r.at) : '—', whoOf(r.uid, r.who), country(r.country), r.method === 'google' ? 'Google' : tr(r.method === 'email' ? 'pochta' : 'telefon'), fmt(r.balance), r.seen ? when(r.seen) : tr('hali kirmagan')]),
        tr('Hali foydalanuvchi yoʻq'), (s.people ?? []).map((r) => card(r.uid)))),
      cs ? h('div', { class: 'own-two', id: 'ownCountries' },
        h('div', {}, h('h3', {}, tr('Roʻyxatdan oʻtganlar davlati')), table([tr('Davlat'), tr('Soni')], cs.users.map((r) => [country(r.country), r.c]), tr('Hali davlat maʼlumoti yoʻq'))),
        h('div', {}, h('h3', {}, tr('30 kunda kirganlar')), table([tr('Davlat'), tr('Soni')], cs.active30.map((r) => [country(r.country), r.c]), tr('Hali davlat maʼlumoti yoʻq'))),
        cs.unknown ? h('p', { class: 't-small own-empty own-span' }, tf('Davlati nomaʼlum: ${n} — eski hisoblar yoki Cloudflare davlatni bermagan', { n: fmt(cs.unknown) })) : '',
        // 18.11: davlat IP manzildan (server/src/geoip.js) — DB-IP Lite litsenziyasi (CC BY 4.0) shu yozuvni talab qiladi; brend matni tarjima qilinmaydi
        h('p', { class: 't-small own-span', id: 'ownGeoCredit' }, 'IP Geolocation by ', h('a', { href: 'https://db-ip.com', target: '_blank', rel: 'noopener' }, 'DB-IP'))) : ''),
    h('section', { class: 'own-sec' }, h('h2', {}, tr('Toʻlovlar')),
      h('div', { class: 'own-kpis' },
        kpi('revenue', tr('Jami tushum'), so(p.revenue), tf('30 kunda ${s}', { s: so(p.revenue30) })),
        kpi('paid', tr('Toʻlovlar'), fmt(p.paid), tf('${n} ta xaridor', { n: p.buyers })),
        kpi('open', tr('Tugallanmagan'), fmt(p.open), tf('bekor qilingan ${n}', { n: p.cancelled }))),
      h('div', { class: 'own-two' },
        h('div', {}, h('h3', {}, tr('Toʻplam boʻyicha')), table([tr('Toʻplam'), tr('Soni'), tr('Summa')], p.byPack.map((r) => [r.pack, r.c, so(r.s)]), tr('Hali toʻlov yoʻq'))),
        h('div', {}, h('h3', {}, tr('Toʻlov tizimi')), table([tr('Tizim'), tr('Soni'), tr('Summa')], p.byPs.map((r) => [r.ps, r.c, so(r.s)]), tr('Hali toʻlov yoʻq')))),
      h('h3', {}, tr('Oxirgi buyurtmalar')),
      table(['#', tr('Vaqt'), tr('Kim'), tr('Toʻplam'), tr('Summa'), tr('Tizim'), tr('Holat')],
        p.recent.map((r) => [r.id, new Date(r.at).toLocaleString('ru-RU', { timeZone: 'Asia/Tashkent', dateStyle: 'short', timeStyle: 'short' }), whoOf(r.uid, r.who), `${r.pack} (${r.coins})`, so(r.amount), r.ps, stateName[r.state] ?? r.state]),
        tr('Hali buyurtma yoʻq'), p.recent.map((r) => card(r.uid)))),
    h('section', { class: 'own-sec' }, h('h2', {}, tr('Tangalar va xizmatlar')),
      h('div', { class: 'own-kpis' },
        kpi('bought', tr('Sotib olingan'), fmt(c.bought), tf('sovgʻa ${n}', { n: c.granted })),
        kpi('spent', tr('Sarflangan'), fmt(c.spent)),
        kpi('projects', tr('Pullik loyihalar'), fmt(s.projects.n), tf('generatsiya ${n}', { n: s.projects.gen }))),
      h('div', { class: 'own-two' },
        h('div', {}, h('h3', {}, tr('Tanga sarfi — 30 kun')), table([tr('Turi'), tr('Nima'), tr('Soni'), tr('Tanga')], c.spend30.map((r) => [r.reason, r.item, r.c, r.coins]), tr('Hali sarf yoʻq'))),
        h('div', {}, h('h3', {}, tr('Toza yuklashlar — 30 kun')), table([tr('Nima'), tr('Soni')], c.exports30.map((r) => [r.bundle, r.c]), tr('Hali yuklash yoʻq'))))),
    grant,
    h('section', { class: 'own-sec' }, h('h3', {}, tr('Berilgan sinov kirishlari')),
      table([tr('Vaqt'), tr('Kim'), tr('Tanga'), tr('Izoh')], (c.grants ?? []).map((r) => [when(r.at), whoOf(r.uid, r.who), fmt(r.coins), r.note || '—']), tr('Hali sinov kirishi berilmagan'),
        (c.grants ?? []).map((r) => card(r.uid)))),
    h('section', { class: 'own-sec own-links' }, h('h2', {}, tr('Boshqa manbalar')),
      h('a', { class: 'btn', href: GOAT, target: '_blank', rel: 'noopener', id: 'ownGoat' }, tr('Tashriflar va xizmatlar — GoatCounter ↗')),
      h('a', { class: 'btn', href: MERCHANT, target: '_blank', rel: 'noopener', id: 'ownMc' }, tr('Toʻlovlar va bankka oʻtkazmalar — Multicard ↗')),
      h('p', { class: 't-small' }, tr('GoatCounter: sahifa koʻrishlar, qayerdan kelgan, mamlakat va hodisalar (ev/… — qadamlar, eksportlar, ogʻir hisoblar). Statistika anonim.'))),
  ];
}

/* ---------- foydalanish: voronka, qaytish, eng koʻp harakatlar (/owner/usage) ---------- */
const SVC: Record<string, string> = { mr: 'Master reja', joy: 'Joyshunos', ks: 'Koʻchasoz', ren: 'Render' };
const pct = (a: number, b: number) => (b > 0 ? `${Math.round((a / b) * 100)} %` : '—');
function usage(x: OwnerUsage): HTMLElement {
  const FL: Record<string, string> = {
    open: tr('Master rejani ochdi'), step1: tr('1-qadam: joy va uchastka'), login: tr('Hisobga kirdi'),
    step3: tr('3-qadam: parsellar va zonalar'), paid: tr('Birinchi pullik harakat'),
  };
  const top = x.funnel[0]?.c ?? 0;
  const funnel = h('div', { class: 'own-funnel', id: 'ownFunnel' }, ...x.funnel.map((f, i) => {
    const prev = i ? x.funnel[i - 1].c : f.c;
    return h('div', { class: 'own-fl' },
      h('span', { class: 'own-fl-l' }, FL[f.key] ?? f.key),
      h('span', { class: 'own-fl-bar' }, h('i', { style: `width:${top ? Math.max(1, (f.c / top) * 100) : 0}%` })),
      h('b', {}, fmt(f.c)),
      h('small', {}, i ? tf('oldingisidan ${p}', { p: pct(f.c, prev) }) : ''));
  }));
  const label = (n: string) => n.replace(/^click\//, '').replace(/^[a-z]+\//, '');
  return h('section', { class: 'own-sec', id: 'ownUsage' }, h('h2', {}, tr('Foydalanish')),
    h('p', { class: 't-small own-hint' }, x.since ? tf('Maʼlumot yigʻilishi boshlangan: ${t}', { t: when(x.since) }) : tr('Hali maʼlumot yoʻq')),
    h('h3', {}, tr('Faol brauzerlar — 30 kun')), bars(x.daily.map((d) => ({ day: d.d, c: d.who })), tr('Kunlik faol brauzerlar, 30 kun')),
    h('h3', {}, tr('Voronka — 30 kun')), funnel,
    h('div', { class: 'own-two' },
      h('div', {}, h('h3', {}, tr('Xizmatlar — 30 kun')), table([tr('Xizmat'), tr('Brauzerlar'), tr('Soni')], x.services.map((r) => [SVC[r.svc] ?? r.svc, r.who, r.c]), tr('Hali maʼlumot yoʻq'))),
      h('div', {}, h('h3', {}, tr('Qaytish — roʻyxatdan oʻtgan haftasi boʻyicha')),
        table([tr('Hafta'), tr('Soni'), ...[1, 2, 3, 4].map((k) => tf('${n}-hafta', { n: k }))],
          x.cohorts.map((r) => [r.wk, r.size, ...r.w.map((v) => (v == null ? '—' : `${v} (${pct(v, r.size)})`))]), tr('Hali maʼlumot yoʻq')))),
    sourcesDevices(x),
    h('h3', {}, tr('Eng koʻp harakatlar — 30 kun')),
    h('div', { class: 'own-scroll own-scroll-sm', id: 'ownTop' }, table([tr('Xizmat'), tr('Harakat'), tr('Soni'), tr('Brauzerlar')],
      x.top.map((r) => [SVC[r.svc] ?? r.svc, label(r.name), r.c, r.who]), tr('Hali maʼlumot yoʻq'))),
    errorsSec(x));
}

/** Manba (UTM yoki kelgan sayt — birinchi ochilish), kampaniyalar, qurilma */
function sourcesDevices(x: OwnerUsage): HTMLElement {
  const dv = x.devices ?? [];
  const all = dv.reduce((a, d) => a + d.who, 0);
  const DN: Record<string, string> = { desktop: tr('Kompyuter'), tablet: tr('Planshet'), phone: tr('Telefon') };
  const srcName = (s: string) => (s === '-' ? tr('Toʻgʻridan-toʻgʻri') : s);
  return h('div', {},
    h('h3', {}, tr('Qurilma — 30 kun')),
    h('div', { class: 'own-kpis own-kpis-sm', id: 'ownDevices' }, ...dv.map((d) =>
      kpi('dev-' + d.k, DN[d.k], `${fmt(d.who)} · ${pct(d.who, all)}`, d.k === 'desktop' ? undefined : tf('sensorli ${n}', { n: d.touch })))),
    h('p', { class: 't-small own-hint' }, tr('Ekran kengligi: telefon < 768 px, planshet 768–1279 px, kompyuter ≥ 1280 px.')),
    h('div', { class: 'own-two', id: 'ownSources' },
      h('div', {}, h('h3', {}, tr('Qayerdan kelishdi — 30 kun')),
        table([tr('Manba'), tr('Brauzerlar'), tr('Hisobga kirdi')], (x.sources ?? []).map((r) => [srcName(r.s), r.who, `${r.login} (${pct(r.login, r.who)})`]), tr('Hali maʼlumot yoʻq'))),
      h('div', {}, h('h3', {}, tr('UTM kampaniyalar — 30 kun')),
        table([tr('Manba'), tr('Kampaniya'), tr('Brauzerlar')], (x.campaigns ?? []).map((r) => [r.s, r.c || '—', r.who]), tr('Hali UTM belgili havola orqali kelmagan')))));
}

/** Brauzer xatolari, WebGL yoʻqolishi, taxminiy qulash */
function errorsSec(x: OwnerUsage): HTMLElement {
  const EN: Record<string, string> = { 'err/js': tr('JS xato'), 'err/promise': tr('Promise xatosi'), 'err/webgl-lost': tr('WebGL yoʻqoldi (xotira)'), 'err/crash': tr('Taxminiy qulash'), 'err/bg-kill': tr('Fonda yopilgan (qulash emas)') };
  return h('div', { id: 'ownErrors' },
    h('h3', {}, tr('Xatolar — 30 kun')),
    h('p', { class: 't-small own-hint' }, tr('«Taxminiy qulash» — tab koʻrinib turganda sahifa yopilmay oʻchgan (koʻpincha xotira yetmaganda). «Fonda yopilgan» — brauzer fondagi tabni oʻzi tushirgan, qulash emas. Ikkalasi keyingi ochilishda sanaladi.')),
    h('div', { class: 'own-scroll own-scroll-sm' }, table([tr('Turi'), tr('Xizmat'), tr('Matn'), tr('Joy'), tr('Soni'), tr('Brauzerlar'), tr('Oxirgi')],
      (x.errors ?? []).map((r) => [EN[r.name] ?? r.name, SVC[r.svc] ?? r.svc, r.m || '—', r.src || '—', r.c, r.who, when(r.last)]), tr('Xato qayd etilmagan'))));
}

/* ---------- foydalanuvchi kartochkasi ---------- */
async function userCard(uid: number): Promise<void> {
  document.getElementById('ownCard')?.remove();
  const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
  const close = () => { wrap.remove(); removeEventListener('keydown', onKey, true); };
  const content = h('div', { class: 'own-card-body' }, h('p', { class: 't-small' }, kutYoz(tr('Yuklanmoqda…'))));
  const title = h('h2', { id: 'ownCardT' }, tr('Foydalanuvchi'));
  const box = h('div', { class: 'kd-box own-card' },
    h('button', { class: 'ib sm kd-x', type: 'button', 'aria-label': tr('Yopish'), title: tr('Yopish'), onclick: close }, svgIcon(IC.x)), title, content);
  const wrap = h('div', { class: 'kd', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'ownCardT', id: 'ownCard', onclick: (e: Event) => { if (e.target === wrap) close(); } }, box);
  document.body.append(wrap); addEventListener('keydown', onKey, true);
  try {
    const u = await ownerUser(uid);
    const stateName: Record<string, string> = { paid: tr('toʻlangan'), new: tr('kutilmoqda'), cancelled: tr('bekor') };
    const t = (at: string | null) => (at ? when(at) : '—');
    title.textContent = u.email ?? u.phone ?? `#${u.id}`;
    const meta = [u.name, u.method === 'google' ? 'Google' : tr(u.method === 'email' ? 'pochta' : 'telefon'), country(u.country), u.lang?.toUpperCase(), tf('roʻyxatdan oʻtgan: ${t}', { t: t(u.at) })].filter(Boolean).join(' · ');
    content.replaceChildren(
      h('p', { class: 't-small own-meta' }, meta),
      h('div', { class: 'own-kpis own-kpis-sm' },
        kpi('bal', tr('Balans'), fmt(u.coins.balance)),
        kpi('bought', tr('Sotib olingan'), fmt(u.coins.bought), tf('sovgʻa ${n}', { n: u.coins.granted })),
        kpi('spent', tr('Sarflangan'), fmt(u.coins.spent))),
      h('div', { class: 'own-two' },
        h('div', {}, h('h3', {}, tr('Kirishlar')), table([tr('Vaqt'), tr('Davlat'), tr('Shahar')], u.sessions.map((r) => [t(r.at), country(r.country), r.city ?? '—']), tr('Hali kirish yoʻq'))),
        h('div', {}, h('h3', {}, tr('Xizmatlar boʻyicha sarf')), table([tr('Nima'), tr('Soni'), tr('Tanga')], u.spendByItem.map((r) => [r.item, r.c, r.coins]), tr('Hali sarf yoʻq')))),
      h('div', { class: 'own-two' },
        h('div', {}, h('h3', {}, tr('Buyurtmalar')), table([tr('Vaqt'), tr('Toʻplam'), tr('Summa'), tr('Holat')], u.orders.map((r) => [t(r.at), `${r.pack} (${r.coins})`, so(r.amount), stateName[r.state] ?? r.state]), tr('Hali buyurtma yoʻq'))),
        h('div', {}, h('h3', {}, tr('Loyihalar')), table([tr('Loyiha'), tr('Tanga'), tr('Generatsiya'), tr('Vaqt')], u.projects.map((r) => [r.project, r.spent, r.gen, t(r.at)]), tr('Hali pullik loyiha yoʻq')))),
      h('h3', {}, tr('Tanga harakati')),
      h('div', { class: 'own-scroll own-scroll-sm' }, table([tr('Vaqt'), tr('Oʻzgarish'), tr('Turi'), tr('Nima'), tr('Izoh')],
        u.ledger.map((r) => [t(r.at), (r.delta > 0 ? '+' : '') + fmt(r.delta), r.reason, r.item, r.note || '—']), tr('Hali tanga harakati yoʻq'))));
  } catch (e) { content.replaceChildren(h('p', { class: 't-small own-empty' }, (e as Error).message)); }
}

export async function ownerPage(root: HTMLElement): Promise<void> {
  document.title = `${tr('Egasi paneli')} — Archemistry Lab`;
  const body = h('div', { class: 'own-body' }, h('p', { class: 't-small' }, kutYoz(tr('Yuklanmoqda…'))));
  const upd = h('small', { class: 'own-at' });
  root.replaceChildren(h('main', { class: 'home own', id: 'ownerPage' },
    h('div', { class: 'home-top' }, h('a', { class: 'btn btn-ghost btn-sm', href: '#/', style: 'text-decoration:none' }, ...icl(IC.back, tr('Loyihalar'))),
      h('button', { class: 'btn btn-sm', id: 'ownRefresh', onclick: () => void load() }, tr('Yangilash'))),
    h('h1', { class: 't-display' }, tr('Egasi paneli')), upd, body));
  const use = h('div', { class: 'own-body' });
  body.after(use);
  const xarita = h('section', { class: 'own-sec hx', id: 'ownHudud', hidden: true });
  body.before(xarita);
  const grant = grantForm(() => void load());
  let last: OwnerStats | null = null;
  const toggle = h('button', { class: 'btn btn-ghost btn-sm', id: 'ownReveal', type: 'button', 'aria-pressed': 'false', onclick: () => void flip() }) as HTMLButtonElement;
  const label = () => { toggle.textContent = shown ? tr('Pochtalarni yashirish') : tr('Pochtalarni koʻrsatish'); toggle.setAttribute('aria-pressed', String(shown)); };
  const ids = (s: OwnerStats) => [...new Set([...(s.people ?? []).map((r) => r.uid), ...s.payments.recent.map((r) => r.uid), ...(s.coins.grants ?? []).map((r) => r.uid)]
    .filter((x): x is number => !!x && !contacts.has(x)))];
  async function fetchContacts(s: OwnerStats): Promise<void> {
    const need = ids(s); if (!need.length) return;
    const r = await ownerReveal(need);
    for (const [k, v] of Object.entries(r.contacts)) contacts.set(Number(k), v);
  }
  const paint = () => { if (last) body.replaceChildren(...render(last, grant, toggle)); label(); };
  async function flip(): Promise<void> {
    if (!last) return;
    if (!shown) { toggle.disabled = true; try { await fetchContacts(last); shown = true; } catch (e) { upd.textContent = (e as Error).message; } finally { toggle.disabled = false; } }
    else shown = false;
    paint();
  }
  async function load(): Promise<void> {
    try {
      const me = await check(true);
      if (!me?.owner) { body.replaceChildren(h('p', { class: 't-small own-empty', id: 'ownDenied' }, tr('Bu sahifa faqat sayt egasi uchun.'))); return; }
      // foydalanish boʻlimi — alohida soʻrov (ogʻirroq); xato boʻlsa asosiy panel baribir chiqadi
      void ownerUsage().then((x) => use.replaceChildren(usage(x))).catch((e) => use.replaceChildren(h('p', { class: 't-small own-empty' }, (e as Error).message)));
      void import('./hudud-panel').then((m) => m.hududPanel(xarita)).catch((e) => { xarita.hidden = false; xarita.replaceChildren(h('p', { class: 't-small own-empty' }, (e as Error).message)); });
      const s = await ownerStats();
      if (shown) await fetchContacts(s);
      last = s;
      upd.textContent = tf('Yangilangan: ${t}', { t: new Date(s.at).toLocaleString('ru-RU', { timeZone: 'Asia/Tashkent' }) });
      paint();
    } catch (e) { body.replaceChildren(h('p', { class: 't-small own-empty' }, (e as Error).message)); }
  }
  await load();
}
