/**
 * Yoʻlboshlovchi tur — «Tanishtiruv» (06.11.2026; koʻrinishi va harakatlari 22.12.2026 da qaytadan): muharrirga birinchi kirishda ekran ustiga
 * kalka yoyilgandek och parda tushadi, kerakli joy undan kesib ochiladi, qora chiziq bilan oʻraladi va 58,6° vinoska bilan varaqqa ulanadi.
 * Varaqda chizma (./jonli — bir marta yurib, tugallangan holda toʻxtaydi), sarlavha, tushuntirish va «Batafsil».
 * «Oʻtkazib yuborish», klaviatura (← → Esc), xarita tugmalari yonidagi «?» bilan qayta ochiladi.
 * Muharrir kodiga tegmaydi: elementlar id / data-* boʻyicha topiladi; topilmasa varaq markazda chiqadi.
 * Matnlar 10 tilda — ./tour.json (kalit — oʻzbekcha, qiymat — [en, ru, es, pt, fr, az, uk, tr, kk]). Qadam raqami va tugma nomi matnga
 * yozilmaydi: raqam STEPS dan, nom interfeysning oʻz tarjimasidan olinadi (22.12: qadam qoʻshilganda «tekshiruv (11)» eskirib qolgan edi).
 */
import './tour.css';
import TX from './tour.json';
import { getLang, onLang, mark, tr } from '../i18n';
import { STEPS } from './steps';
import { jonli, harakatKam, type Jonli } from './jonli/jonli';
import { soz } from './jonli/soz';

/** Ish tartibi qatori: id — qadam (STEPS), d — nima qilinadi, nom — matndagi ${a}, ${b} oʻrniga keladigan tugma nomlari */
interface Qator { id: string; d: string; nom?: string[] }
/** bolim — 1-qadam panelidagi ochiq boʻlishi kerak boʻlgan boʻlim */
interface Oyna { sel?: string; a: string; t: string; b?: string; yol?: Qator[]; more?: string; bolim?: 'secJoy' | 'secSite'; katta?: boolean }

const OYNA: Oyna[] = [
  { a: 'kirish', katta: true, t: 'Master reja — kvartaldan mikrorayongacha', b: 'Bu yerda joyni tanlab, koʻchalar, dahalar va binolarni loyihalaysiz. Dastur har oʻzgarishda TEP va Oʻzbekiston meʼyorlarini (ShNQ, QMQ, SanQvaN) tekshirib boradi. Tanishtiruv 2 daqiqa oladi.' },
  { sel: 'nav.rail', a: 'qadamlar', t: 'Ish 13 qadamdan iborat', b: 'Chap ustundagi raqamlar — loyiha qadamlari: Joy (1–2), Reja (3–6), Detal (7–11), Natija (12–13). Yuqoridan pastga yurasiz, istalgan qadamga qaytish mumkin.', more: 'Kulrang qadamlar uchastka chizilguncha yopiq — bu xato emas. Faol qadamni yana bossangiz yoki Tab tugmasini bossangiz panel yigʻiladi va xarita kengayadi.' },
  { sel: ':has(> #q)', a: 'joy', bolim: 'secJoy', t: 'Joyni toping', b: 'Manzil, mahalla nomi yoki koordinatani yozing — xarita oʻsha joyga uchadi. Yoki xaritani sichqoncha bilan suring, gʻildirak bilan yaqinlashtiring.', more: 'Juda uzoqlashsangiz dunyo xaritasi ochiladi. Loyiha markazini keyin ham oʻng tugma → «Loyiha markazini shu yerga koʻchirish» bilan oʻzgartirasiz.' },
  { sel: '#ctxLoad, #ctxSt', a: 'yuklash', bolim: 'secJoy', t: 'Atrofni yuklang', b: 'Mavjud binolar, yoʻllar, suv, relyef va sunʼiy yoʻldosh surati yuklanadi. Bepul. Ekran markazi atrofida yuklanadi — shuning uchun avval joyni toping.', more: 'Radius 300 m dan 4 km gacha. Atrof yuklangach kirish yoʻllari, xizmatlar va cheklovlar avtomatik hisoblanadi.' },
  { sel: '#drawSite', a: 'chegara', bolim: 'secSite', t: 'Uchastka chegarasini chizing', b: 'Uch usul: sahnada chizish (burchaklarni bosing, Enter — tugatish), dahani bir bosishda aniqlash yoki eni × boʻyi bilan toʻrtburchak. Tayyor chegara boʻlsa — KML/KMZ, GeoJSON yoki DXF fayldan.', more: 'Chizilgach dastur cheklovlarni (qabriston, ELU, suv, sanoat SMZ) topadi va yaroqli maydonni hisoblaydi. Burchaklarni keyin sudrab tahrirlaysiz. Chizish bepul.' },
  { sel: '.tb', a: 'asbob', t: 'Asboblar va oʻng tugma', b: 'Tanlash (V), Qoʻl (H), Chizgʻich (M), Kesim (S), Uslub nusxasi (I), Bekor qilish va Qaytarish (Ctrl+Z / Ctrl+Shift+Z).', more: 'Koʻp amallar oʻng tugma menyusida: qavat qoʻshish, nusxa, oʻchirish, dahani izolyatsiya qilish. Chizish paytida koʻrinish avtomatik «Reja»ga oʻtadi.' },
  { sel: '.seg:has([data-view])', a: 'korinish', t: 'Koʻrinish va saqlash', b: 'Reja, Aksonometriya, Perspektiva — kamera turi. Loyiha avtomatik saqlanadi, lekin faqat shu brauzerda — zaxira uchun 13-qadamda «Loyiha fayli (JSON)».', more: 'Sodda / Toʻliq — ogʻir sahnada tezlik uchun. Kamera — koʻz sathi va saqlangan koʻrinishlar. Taqdimot — varaqlar va albom. Oʻng yuqoridagi «?» shu tanishtiruvni qayta ochadi.' },
  { sel: '.kpibar', a: 'korsatkich', t: 'Koʻrsatkichlar va meʼyorlar', b: 'Har oʻzgarishda yangilanadi: uchastka, umumiy maydon, UMN, aholi. «Meʼyorlar»: ✓ — hammasi mos, raqam — mos kelmaganlar soni.', more: 'Bosilsa roʻyxat ochiladi: band, qiymat, chegara, natija. «Qayerda» muammoni sahnada koʻrsatadi, ayrim qatorlarda «Tuzatish» tugmasi bor.' },
  { sel: 'nav.rail', a: 'hikoya', t: 'Loyiha qanday quriladi', yol: [
    { id: 'kocha', d: '«${a}», keyin «${b}»', nom: ['Toʻr', 'Toʻrni qoʻllash'] },
    { id: 'parsel', d: 'dahaga funksiya bering' },
    { id: 'hajm', d: 'dahani tanlab, «${a}»', nom: ['Variant taklif qil'] },
    { id: 'tekshiruv', d: 'mos kelmaganini tuzating' },
    { id: 'eksport', d: 'varaqlar, PDF, DXF va IFC' },
  ], more: 'Qolgan qadamlar — chuqurlashtirish uchun, tartib majburiy emas. ${hajm}-qadamda bino tanlansa panel inspektorga aylanadi: qaytish — «← ${hajm}-qadam» yoki Esc.' },
  { sel: '#acctIn, #acctPop', a: 'bepul', t: 'Asosiy ish — bepul', b: 'Loyihalash, chizish va tekshirish uchun hech narsa toʻlamaysiz. Tanga faqat ogʻir hisoblar (haftada 1 tasi sovgʻa) va toza fayllar (DXF, IFC, 3D, Excel) uchun kerak.', more: 'Hech narsa soʻramasdan yechilmaydi: narx tugma izohida oldindan koʻrinadi va har safar tasdiqlaysiz. Bitta loyiha uchun yuqori chegara bor. 1-qadam kirishsiz; davom etish uchun pochta orqali kiring — 6 xonali kod keladi.' },
];

const KEY = 'mr-tour-v1';
const ORDER = ['en', 'ru', 'es', 'pt', 'fr', 'az', 'uk', 'tr', 'kk'];
const T = TX as unknown as Record<string, string[]>;
export function tourText(uz: string, vals: Record<string, string | number> = {}): string {
  const l = getLang(), v = T[uz];
  const qoy = (s: string) => Object.entries(vals).reduce((a, [k, x]) => a.split('${' + k + '}').join(String(x)), s);
  return mark(qoy(l === 'uz' || !v ? uz : v[ORDER.indexOf(l)] || v[0] || uz), () => qoy(uz));
}
const seen = (): boolean => { try { return localStorage.getItem(KEY) === '1'; } catch { return true; } };
const markSeen = (): void => { try { localStorage.setItem(KEY, '1'); } catch { /* xususiy oyna */ } };
/** Qadam raqamlari matn ichida: ${hajm} → 5 */
const RAQAM = Object.fromEntries(STEPS.map(s => [s.id, s.n]));

/** Ekrandagi toʻrtburchak: chap, tepa, en, boʻy */
type Quti = [number, number, number, number];
type Nuqta = [number, number];
/** Umumiy qiyalik — logotipdagidek 58,6° */
const TAN = Math.tan(58.6 * Math.PI / 180);
const QAYTA = '<svg viewBox="0 0 18 18" aria-hidden="true"><path d="M4.1 6.2A5.6 5.6 0 1 1 3.4 9.6"/><path d="M3.6 2.6v3.8h3.8"/></svg>';
/** «3–6» satr oxirida ikkiga boʻlinmasin */
const butun = (s: string): string => s.replace(/(\d)–(\d)/g, '$1\u2060–\u2060$2');
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
const qis = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));

let i = 0, oldingi = 0, root: HTMLElement | null = null, prevFocus: Element | null = null, film: Jonli | null = null, qator: string | null = null, kelgan: string | null = null;
type Tomon = 'ong' | 'chap' | 'tepa' | 'past';
/** hozir ochiq turgan teshik va halqa (yangi joyga surilib boradi); joy — varaq qaysi nishonga qarab, tomon — uning qaysi yoniga qoʻyilgan */
let teshik: Quti | null = null, halqa: Quti | null = null, joy = '', tomon: Tomon | null = null, raf = 0;

const qadamTugma = (id: string): HTMLElement | null => document.querySelector<HTMLElement>(`.rb[data-step="${id}"]`);
const joriyQadam = (): string | null => document.querySelector<HTMLElement>('.rb[data-step][aria-current="step"]')?.dataset.step ?? null;
/** Qidiruv, atrof va chegara — 1-qadam panelida, yigʻiladigan boʻlimlar ichida: panel ham, kerakli boʻlim ham ochiladi */
function openStep1(bolim: string): void {
  const b = qadamTugma('uchastka'); if (!b) return;
  if (!(b.getAttribute('aria-current') === 'step' && b.getAttribute('aria-expanded') === 'true')) b.click();
  const s = document.getElementById(bolim); if (s?.getAttribute('aria-expanded') === 'false') s.click();
}
/** Nishon haqiqatan koʻrinib turibdimi: telefonda chap ustun qadam paneli ostida qoladi — unda varaq halqasiz chiqadi */
function koringan(e: HTMLElement): boolean {
  const r = e.getBoundingClientRect(), x0 = Math.max(0, r.left), x1 = Math.min(window.innerWidth, r.right), y0 = Math.max(0, r.top), y1 = Math.min(window.innerHeight, r.bottom); if (x1 - x0 < 8 || y1 - y0 < 8) return false;
  const u = document.elementsFromPoint((x0 + x1) / 2, (y0 + y1) / 2).find(k => !root?.contains(k)); return !!u && e.contains(u);
}
function target(s: Oyna): HTMLElement | null {
  if (!s.sel) return null;
  for (const one of s.sel.split(',')) { const e = document.querySelector<HTMLElement>(one.trim()); if (e && koringan(e)) return e; }
  return null;
}
/** Nishonni faqat oʻzi suriladigan panel va qatorlar ichida koʻrsatadi: butun sahifa surilib ketmasin. Oldingi oʻrni yopilganda tiklanadi */
const surilgan = new Map<HTMLElement, Nuqta>();
function korsat(e: HTMLElement | null): void {
  const farq = (a: number, b: number, p: number, q: number): number => (a < p ? a - p - 8 : b > q ? Math.min(b - q + 8, a - p - 8) : 0);
  for (let p = e?.parentElement; e && p && p !== document.body; p = p.parentElement) {
    const s = getComputedStyle(p), r = e.getBoundingClientRect(), q = p.getBoundingClientRect(), y = /auto|scroll/.test(s.overflowY) ? farq(r.top, r.bottom, q.top, q.bottom) : 0, x = /auto|scroll/.test(s.overflowX) ? farq(r.left, r.right, q.left, q.right) : 0;
    if (!x && !y) continue; if (!surilgan.has(p)) surilgan.set(p, [p.scrollLeft, p.scrollTop]);
    p.scrollBy({ left: x, top: y, behavior: 'instant' });
  }
}
/** Nishon atrofidagi boʻshliq bilan, ekrandan chiqmagan holda */
function quti(e: HTMLElement | null, pad: number): Quti | null {
  const r = e?.getBoundingClientRect(); if (!r?.width) return null;
  const x = Math.max(3, r.left - pad), y = Math.max(3, r.top - pad); return [x, y, Math.min(window.innerWidth - 3, r.right + pad) - x, Math.min(window.innerHeight - 3, r.bottom + pad) - y];
}

/* ---------- varaq ---------- */
function varaq(s: Oyna): HTMLElement {
  const n = OYNA.length, last = i === n - 1;
  const c = el('section', `tour-card${s.katta ? ' katta' : ''}`); c.setAttribute('role', 'dialog'); c.setAttribute('aria-modal', 'true'); c.setAttribute('aria-labelledby', 'tourT'); c.setAttribute('aria-describedby', 'tourB');
  const chiz = el('div', 'tour-chizgich'), to = el('i'); to.style.width = `${(i + 1) / n * 100}%`; to.style.setProperty('--dan', `${oldingi / n * 100}%`); chiz.append(to);
  const tana = el('div', 'tour-tana'), bosh = el('div', 'tour-bosh'), h = el('h2', '', tourText(s.t, { n: STEPS.length })), nn = el('span', 'tour-n', `${i + 1} / ${n}`); h.id = 'tourT'; nn.setAttribute('aria-label', tourText('Tanishtiruv · ${i} / ${n}', { i: i + 1, n }));
  const qayta = el('button', 'tour-qayta'); qayta.type = 'button'; qayta.innerHTML = QAYTA; qayta.title = soz('Qayta koʻrish'); qayta.setAttribute('aria-label', qayta.title); qayta.onclick = () => film?.qayta();
  bosh.append(h, qayta, nn); tana.append(bosh);
  if (s.b) { const p = el('p', 'tour-b', butun(tourText(s.b))); p.id = 'tourB'; tana.append(p); }
  if (s.yol) {
    const ol = el('ol', 'tour-yol'); ol.id = 'tourB';
    for (const q of s.yol) {
      const st = STEPS.find(x => x.id === q.id); if (!st) continue;
      const li = el('li'), b = el('button'), matn = el('span', 'tour-soz'); b.type = 'button'; b.dataset.id = q.id;
      matn.append(el('b', '', tr(st.title)), ' ', tourText(q.d, { a: tr(q.nom?.[0] ?? ''), b: tr(q.nom?.[1] ?? '') }));
      b.append(el('span', 'tour-r', String(st.n)), matn); b.onclick = () => film?.bosqich(q.id); li.append(b); ol.append(li);
    }
    tana.append(ol);
  }
  if (s.more) { const d = el('details', 'tour-more'); d.append(el('summary', '', tourText('Batafsil')), el('p', '', tourText(s.more, RAQAM))); d.addEventListener('toggle', () => { joyla(); if (d.open) tana.scrollTop = tana.scrollHeight; }); tana.append(d); }
  const foot = el('div', 'tour-foot'), knopka = (cls: string, s2: string, f: () => void): HTMLButtonElement => { const b = el('button', cls, tourText(s2)); b.type = 'button'; b.onclick = f; return b; };
  if (!last) foot.append(knopka('tour-skip', 'Oʻtkazib yuborish', () => close()));
  foot.append(el('span', 'tour-sp'));
  if (i > 0) foot.append(knopka('tour-back', 'Orqaga', () => go(i - 1)));
  foot.append(knopka('tour-next', i === 0 ? 'Boshlash' : last ? 'Tugatish' : 'Keyingi', () => (last ? close() : go(i + 1))));
  const chizma = el('div', 'tour-chizma'); chizma.onclick = () => film?.qayta();
  c.append(chizma, chiz, tana, foot); return c;
}

function render(): void {
  if (!root) return;
  const s = OYNA[i]; if (s.bolim) openStep1(s.bolim);
  film?.yop(); film = null; qator = null; root.removeAttribute('data-qator'); root.querySelector('.tour-card')?.remove();
  const c = varaq(s); root.append(c); if (s.sel) korsat(document.querySelector<HTMLElement>(s.sel));
  joy = ''; kuzat(true);
  film = jonli(c.querySelector<HTMLElement>('.tour-chizma')!, s.a, { kut: .28, tugadi: b => c.toggleAttribute('data-tugadi', b), bosqich: s.yol ? belgila : undefined });
  c.querySelector<HTMLElement>('.tour-next')?.focus({ preventScroll: true });
}
/** Harakat bosqichi almashganda: roʻyxatdagi qatori va chap ustundagi tugmasi ham belgilanadi */
function belgila(id: string | null): void {
  qator = id; if (id) korsat(qadamTugma(id)); root?.toggleAttribute('data-qator', !!id); root?.querySelectorAll<HTMLElement>('.tour-yol button').forEach(b => { if (b.dataset.id === id) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); });
  kuzat();
}

/* ---------- parda, halqa, vinoska ---------- */
const NS = 'http://www.w3.org/2000/svg';
const yumaloq = ([x, y, w, h]: Quti, r: number): string => { const q = Math.min(r, w / 2, h / 2); return `M${x + q} ${y}H${x + w - q}A${q} ${q} 0 0 1 ${x + w} ${y + q}V${y + h - q}A${q} ${q} 0 0 1 ${x + w - q} ${y + h}H${x + q}A${q} ${q} 0 0 1 ${x} ${y + h - q}V${y + q}A${q} ${q} 0 0 1 ${x + q} ${y}Z`; };
function chizParda(): void {
  const f = root?.querySelector('.tour-fon'); if (!f) return;
  f.querySelector('.tour-parda')!.setAttribute('d', `M0 0H${window.innerWidth}V${window.innerHeight}H0Z${teshik && teshik[2] > 1 ? yumaloq(teshik, 12) : ''}`);
  f.querySelector('.tour-halqa')!.setAttribute('d', halqa && halqa[2] > 1 ? yumaloq(halqa, 12) : '');
}
/** Nishon joyini bir muddat kuzatadi: teshik eski joyidan yangisiga suriladi, panel ochilib joyi oʻzgarsa ortidan boradi.
 *  Ish tartibi oynasida teshik butun ustunda qoladi, halqa esa hozirgi qadam tugmasiga oʻtadi — vinoska ham oʻsha tugmadan chiqadi */
function kuzat(yangi = false): void {
  if (!root) return; cancelAnimationFrame(raf);
  const t0 = performance.now(), A = teshik, B = halqa, kam = harakatKam(), ol = (a: Quti | null, b: Quti | null, k: number): Quti | null => (!b ? null : !a ? b : a.map((v, j) => v + (b[j] - v) * k) as Quti);
  if (yangi) root.querySelectorAll('.tour-halqa').forEach(e => { const n = e.cloneNode() as Element; e.replaceWith(n); });   // halqa har oynada qaytadan chiziladi
  let oxirgi = '';
  const qadam = (): void => {
    if (!root) return; const v = performance.now() - t0, k = kam ? 1 : 1 - (1 - Math.min(1, v / 300)) ** 3, e = target(OYNA[i]), P = quti(e, 6), Q = belgi(e);
    const yoq = A && !P ? [A[0] + A[2] / 2, A[1] + A[3] / 2, 0, 0] as Quti : P; teshik = ol(A, yoq, k); halqa = ol(B, Q ?? yoq, k); chizParda();
    const j = P ? P.map(Math.round).join() : '-', h = Q ? Q.map(Math.round).join() : j; if (j !== joy) { joy = j; joyla(); oxirgi = j; } if (h !== oxirgi) { oxirgi = h; vinoska(Q ?? P); }
    if (v < 900) raf = requestAnimationFrame(qadam); else raf = 0;
  };
  qadam();
}
/** Ish tartibi oynasida — hozirgi bosqichning chap ustundagi tugmasi */
const belgi = (e: HTMLElement | null): Quti | null => (qator && e ? quti(e.querySelector<HTMLElement>(`[data-step="${qator}"]`), 3) : null);
/** Varaqni nishon yoniga qoʻyadi: oʻngga, chapga, tepaga yoki pastga — qaysi biri sigʻsa; hech biri sigʻmasa, nishonni eng kam yopadigan burchakka */
function joyla(): void {
  const c = root?.querySelector<HTMLElement>('.tour-card'); if (!c || !root) return;
  const W = window.innerWidth, H = window.innerHeight, w = c.offsetWidth, h = c.offsetHeight, e = 8, n = target(OYNA[i]), r = quti(n, 6);
  let x = (W - w) / 2, y = (H - h) / 2; tomon = null;
  if (r) {
    const [a, b, rw, rh] = r, mx = a + rw / 2, my = b + rh / 2, bosh: [Tomon, number][] = [['ong', W - e - a - rw - w], ['chap', a - e - w], ['tepa', b - e - h], ['past', H - e - b - rh - h]], t = bosh.find(k => k[1] >= 14);
    if (t) {
      const g = Math.min(40, t[1]); tomon = t[0];
      if (tomon === 'ong' || tomon === 'chap') { x = tomon === 'ong' ? a + rw + g : a - g - w; y = qis(my - h / 2, e, H - e - h); } else { y = tomon === 'tepa' ? b - g - h : b + rh + g; x = qis(mx - w / 2, e, W - e - w); }
    } else {
      const yop = ([p, q]: Nuqta): number => Math.max(0, Math.min(p + w, a + rw) - Math.max(p, a)) * Math.max(0, Math.min(q + h, b + rh) - Math.max(q, b));
      [x, y] = ([[W - e - w, H - e - h], [W - e - w, e], [e, H - e - h], [e, e]] as Nuqta[]).reduce((p, q) => (yop(q) < yop(p) - 1 ? q : p));
    }
  }
  c.style.left = `${Math.round(x)}px`; c.style.top = `${Math.round(y)}px`; vinoska(belgi(n) ?? r);
}
/** Nishondan varaqqacha 58,6° chiziq: avval logotipdagi «/» yoʻnalishi, sigʻmasa aksi; ikkalasi ham sigʻmasa — chiziqsiz */
function vinoska(r: Quti | null): void {
  const g = root?.querySelector('.tour-vinoska'), c = root?.querySelector<HTMLElement>('.tour-card'); if (!g || !c) return;
  const n = g.cloneNode() as SVGGElement; g.replaceWith(n); if (!r || !tomon) return;   // chiziq yangi joyda qaytadan yuradi
  const [a, b, w, h] = r, x = parseFloat(c.style.left), y = parseFloat(c.style.top), cw = c.offsetWidth, ch = c.offsetHeight, yon = tomon === 'ong' || tomon === 'chap';
  const u0 = tomon === 'ong' ? a + w : tomon === 'chap' ? a : tomon === 'tepa' ? b : b + h, u1 = tomon === 'ong' ? x : tomon === 'chap' ? x + cw : tomon === 'tepa' ? y + ch : y;
  const d = yon ? (u0 - u1) * TAN : (u0 - u1) / TAN, [s0, s1] = yon ? [b, b + h] : [a, a + w], [k0, k1] = yon ? [y, y + ch] : [x, x + cw];
  for (const o of [d, -d]) {
    const p = Math.max(s0 + 9, k0 + 16 - o), q = Math.min(s1 - 9, k1 - 16 - o); if (p > q) continue; const v = qis((s0 + s1) / 2, p, q), [A, B]: [Nuqta, Nuqta] = yon ? [[u0, v], [u1, v + o]] : [[v, u0], [v + o, u1]];
    const l = document.createElementNS(NS, 'path'), k = document.createElementNS(NS, 'circle'); l.setAttribute('d', `M${A[0]} ${A[1]}L${B[0]} ${B[1]}`); l.setAttribute('pathLength', '1'); k.setAttribute('cx', String(A[0])); k.setAttribute('cy', String(A[1])); k.setAttribute('r', '3.2'); n.append(l, k); return;
  }
}

/* ---------- boshqarish ---------- */
function go(n: number): void { oldingi = i; i = qis(n, 0, OYNA.length - 1); render(); }
function onKey(e: KeyboardEvent): void {
  if (!root) return;
  if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); close(); }
  else if (e.key === 'ArrowRight') { e.preventDefault(); e.stopImmediatePropagation(); if (i < OYNA.length - 1) go(i + 1); else close(); }
  else if (e.key === 'ArrowLeft') { e.preventDefault(); e.stopImmediatePropagation(); if (i > 0) go(i - 1); }
  else if (e.key === 'Tab') {   // fokus varaq ichida qoladi
    const f = [...root.querySelectorAll<HTMLElement>('button, summary')]; if (!f.length) return;
    const k = f.indexOf(document.activeElement as HTMLElement);
    if (e.shiftKey && k <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && k === f.length - 1) { e.preventDefault(); f[0].focus(); }
    e.stopImmediatePropagation();
  }
}
const onResize = (): void => { joy = ''; teshik = halqa = null; kuzat(); };

/** Turni boshlash (yuqoridagi «?» yoki birinchi kirish) */
export function startTour(from = 0): void {
  if (root) close(false);
  prevFocus = document.activeElement; kelgan = joriyQadam(); teshik = halqa = null; i = from;
  root = el('div', 'tour-root'); root.dataset.notr = '';
  root.innerHTML = `<svg class="tour-fon" aria-hidden="true"><path class="tour-parda" fill-rule="evenodd"/><path class="tour-halqa" pathLength="1"/><g class="tour-vinoska"></g></svg>`;
  document.body.append(root);
  window.addEventListener('keydown', onKey, true);
  window.addEventListener('resize', onResize);
  go(from);
}
function close(mark = true): void {
  if (mark) markSeen();
  cancelAnimationFrame(raf); film?.yop(); film = null;
  root?.remove(); root = null;
  window.removeEventListener('keydown', onKey, true);
  window.removeEventListener('resize', onResize);
  surilgan.forEach(([x, y], p) => p.scrollTo({ left: x, top: y, behavior: 'instant' })); surilgan.clear();
  if (kelgan && kelgan !== joriyQadam()) qadamTugma(kelgan)?.click();   // foydalanuvchi qaysi qadamda turgan boʻlsa, oʻshanga qaytadi
  if (prevFocus instanceof HTMLElement && prevFocus.isConnected) prevFocus.focus({ preventScroll: true });
}

/** Xarita tugmalari qatorida (Uslub · Qatlamlar yonida) «?» tugmasi — yuqori panel 1024 px da sigʻishi uchun u yerga qoʻyilmaydi.
 *  Muharrir qayta chizsa — qaytadan qoʻyiladi. 07.12: «Dunyo» «Uslub» menyusiga oʻtdi — «?» endi «Qatlamlar» dan keyin. */
function ensureBtn(): void {
  if (document.getElementById('tourBtn')) return;
  const w = document.getElementById('layPop'); if (!w?.parentElement?.classList.contains('mapctl')) return;
  const b = el('button', 'mapbtn glassbar', '?');
  b.id = 'tourBtn'; b.type = 'button';
  b.setAttribute('aria-label', tourText('Tanishtiruvni qayta ochish')); b.title = tourText('Tanishtiruvni qayta ochish');
  b.onclick = () => startTour(0);
  w.after(b);
}

let inited = false;
export function initTour(): void {
  if (inited || typeof document === 'undefined') return; inited = true;
  window.setInterval(() => {
    if (!location.hash.startsWith('#/p/')) return;
    ensureBtn();
    // avtomatik testlarda (webdriver) oʻzi ochilmaydi
    if (!root && !seen() && !navigator.webdriver && document.querySelector('nav.rail .rb')) { markSeen(); window.setTimeout(() => startTour(0), 600); }
  }, 1200);
  onLang(() => { document.getElementById('tourBtn')?.remove(); if (root) render(); });
}
