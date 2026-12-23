/**
 * Tugma izohlari (06.11.2026, tanishtiruv — A qism): sichqoncha 0,4 s tursa yoki klaviatura fokusida
 * tugma yonida karta chiqadi: nomi (tugmaning oʻz title/aria-label matni), bir gap izoh, narx (tanga) va yopiq boʻlsa — sababi.
 * Planshetda — uzoq bosish (0,5 s). Brauzerning oddiy title izohi bu tugmalarda chiqmaydi (title → data-tip-t).
 * 22.12: natijasini koʻrsatish foydali tugmalarda kartaning tepasida chizma bor — harakat bir marta yurib, tugallangan holda toʻxtaydi (./jonli).
 * Izoh matnlari 10 tilda — ./tips.json (kalit — oʻzbekcha matn, qiymat — [en, ru, es, pt, fr, az, uk, tr, kk]).
 * Muharrir kodiga tegmaydi: tugmalar id / data-* boʻyicha topiladi (topilmasa — izohsiz qoladi).
 */
import './tips.css';
import TX from './tips.json';
import { getLang, onLang, tr } from '../i18n';
import { priceTag, heavyPrice, itemPrice, onPrices, type Heavy } from '../account/pay';
import { jonli, type Jonli } from './jonli/jonli';
import { buyruqYoqiq } from '../agent/buyruq/yoqiq';

type Price = 'free' | { heavy: Heavy } | { item: string; only?: boolean };
/** d — izoh; berilmasa, tugmaning oʻz title matni izoh boʻladi, sarlavha — tugma yozuvi.
 *  a — tugma nima qilishini koʻrsatadigan harakat (jonli/tugmalar.ts), «id» yoki «id:variant»; bir marta yurib, natijasi bilan toʻxtaydi */
interface Tip { sel: string; d?: string; p?: Price; a?: string }

const TIPS: Tip[] = [
  /* yuqori panel */
  { sel: '#back', d: 'Loyihalar roʻyxatiga qaytish. Loyiha avtomatik saqlangan.' },
  { sel: 'input.pname', d: 'Loyiha nomi: oʻzgartiring va Enter bosing.' },
  { sel: '.save[data-s]', d: 'Loyiha shu brauzerda avtomatik saqlanadi. Boshqa kompyuter uchun — 13-qadamda «Loyiha fayli (JSON)».' },
  { sel: '[data-view="plan"]', d: 'Yuqoridan koʻrinish. Chizish shu rejimda ishlaydi.', a: 'korinish_:plan' },
  { sel: '[data-view="axo"]', d: 'Hajmlarni burchakdan, perspektivasiz koʻrish.', a: 'korinish_:axo' },
  { sel: '[data-view="persp"]', d: 'Inson koʻzi kabi koʻrinish. Koʻz sathi — «Kamera» menyusida.', a: 'korinish_:persp' },
  { sel: '#liteSeg [data-lite]', d: '«Sodda» uzoqdagi derazalar va daraxtlarni yashiradi — sahna tezroq. Eksport doim toʻliq.' },
  { sel: '#camPop', d: 'Obyektiv, koʻz sathi, 2 nuqtali perspektiva, kadr va saqlangan koʻrinishlar.' },
  { sel: '#buyruqBtn, #buyruqTb', d: 'Rejani jumla bilan oʻzgartirish. Taklif avval sahnada koʻrinadi, qabulni siz qilasiz.', a: 'buyruq' },
  { sel: '#presPop', d: 'Varaq ramkasini xaritaga qoʻyish va Chizmadon taqdimot albomi.', a: 'taqdimot' },
  { sel: '#tourBtn', d: 'Master reja boʻyicha 2 daqiqalik tanishtiruv.' },
  { sel: '#prefPop', d: 'Til (10 ta) va tungi rejim.' },
  { sel: '#acctIn, #homeIn', d: 'Pochta orqali kirish: parol kerak emas, 6 xonali kod keladi. 1-qadamdan keyin kerak.' },
  { sel: '#acctPop', d: 'Hisob: tanga balansi, xarid va sarf tarixi.' },
  { sel: '#acctBuy, #homeBuy', d: 'Tanga paketlari: Payme, Click yoki Multicard orqali.' },
  /* xarita */
  { sel: '#stylePop', d: 'Fon xaritasi va sahna uslubi. Hisobga taʼsir qilmaydi.' },
  { sel: '#layPop', d: 'Atrof qatlamlari, yozuvlar, oʻz GeoJSON qatlamlaringiz va yer sathi xaritalari.' },
  { sel: '#worldBtn', d: 'Butun dunyo xaritasi — boshqa shahar yoki mamlakatga tez oʻtish.' },
  /* qadamlar */
  { sel: '.rb[data-step="uchastka"]', d: 'Joyni topish, atrofni yuklash va uchastka chegarasini chizish. Bepul, kirishsiz.' },
  { sel: '.rb[data-step="kocha"]', d: 'Koʻcha oʻqlari va profillari; qizil chiziq, trotuar va daraxtlar avtomatik.' },
  { sel: '.rb[data-step="parsel"]', d: 'Dahalarga funksiya berish, mavjud binolarni saqlash yoki buzish.' },
  { sel: '.rb[data-step="yashil"]', d: 'Koʻkalamzorlik balansi (kamida 30 %), hovli va maydonchalar.' },
  { sel: '.rb[data-step="hajm"]', d: 'Binolarni generatsiya qilish yoki qoʻlda chizish.', p: { heavy: 'gen' } },
  { sel: '.rb[data-step="quyosh"]', d: 'Jonli soyalar, insolyatsiya xaritasi va piyoda sathida shamol.' },
  { sel: '.rb[data-step="fasad"]', d: 'Material, derazalar, balkonlar va tom.' },
  { sel: '.rb[data-step="kvartira"]', d: 'Kvartirografiya, poetaj rejalar va derazalar insolyatsiyasi.' },
  { sel: '.rb[data-step="xizmat"]', d: 'Bogʻcha, maktab, poliklinika va bekatlargacha piyoda masofa.' },
  { sel: '.rb[data-step="muhandis"]', d: 'Vertikal rejalashtirish: loyiha otmetkalari, yer ishlari hajmi va balansi.' },
  { sel: '.rb[data-step="iqtisod"]', d: 'Navbatlar, xarajat, tushum, foyda va SWOT.' },
  { sel: '.rb[data-step="tekshiruv"]', d: 'Barcha meʼyorlar bitta jadvalda: band, qiymat, chegara, natija.' },
  { sel: '.rb[data-step="eksport"]', d: 'Varaqlar, PDF, DXF, 3D model va IFC.' },
  /* pastki asboblar */
  buyruqYoqiq() ? { sel: '[data-tool="select"]', d: 'Bino, koʻcha yoki dahani tanlash. Bosib tursangiz, faqat oʻshanga buyruq berasiz.', a: 'tanla' } : { sel: '[data-tool="select"]', d: 'Bino, koʻcha yoki dahani tanlash. Koʻchani bosib tursangiz, Koʻchasozda ochiladi.' },
  { sel: '[data-tool="hand"]', d: 'Xaritani surish. Boʻsh joyda sudrash ham suradi.' },
  { sel: '[data-tool="measure"]', d: 'Masofa va maydonni oʻlchash. Ikki marta bosish — tugatish.', a: 'olcha' },
  { sel: '[data-tool="section"]', d: 'Gorizontal yoki chizilgan vertikal kesim.', a: 'kesim' },
  { sel: '[data-tool="pipette"]', d: 'Fasad uslubini koʻchirish: avval namuna binoni, keyin boshqalarini bosing.', a: 'pipetka' },
  { sel: '#undo', d: 'Oxirgi amalni bekor qilish.' },
  { sel: '#redo', d: 'Bekor qilinganni qaytarish.' },
  /* koʻrsatkichlar */
  { sel: '#kSite', d: 'Chegara ichidagi umumiy maydon.' },
  { sel: '#kUsable', d: 'Cheklovlar (SMZ, qabriston, ELU) chiqarilgandan keyingi maydon.' },
  { sel: '#kGfa', d: 'Barcha binolarning umumiy qavat maydoni.' },
  { sel: '#kUmn', d: 'Umumiy maydon / uchastka maydoni. Rang — meʼyor holati.' },
  { sel: '#kPop', d: 'Turar maydon va uy-joy normasidan hisoblangan aholi.' },
  { sel: '#kAll', d: 'FAR, qurilish zichligi, oʻrtacha qavat, zichlik va ish oʻrinlari.' },
  { sel: '#kMore', d: '✓ — hammasi mos; raqam — mos kelmagan meʼyorlar. Bosing: roʻyxat, «Qayerda» va «Tuzatish».', a: 'meyor' },
  { sel: '#scaleChip', d: 'Ekrandagi taxminiy masshtab.' },
  /* 1-qadam */
  { sel: '#qGo', d: 'Manzil, joy nomi yoki koordinata (41.31, 69.28).' },
  { sel: '#ctxLoad', d: 'Ekran markazi atrofidagi binolar, yoʻllar, suv, relyef va sunʼiy yoʻldosh surati (OpenStreetMap).', p: 'free', a: 'atrofni' },
  { sel: '#drawSite', d: 'Burchaklarni ketma-ket bosing. Enter — tugatish, Backspace — oxirgi nuqta, Esc — bekor.', p: 'free', a: 'chegara_' },
  { sel: '#pickBlock', d: 'Koʻchalar bilan oʻralgan dahani bir bosishda chegara qilish.', p: 'free', a: 'dahani' },
  { sel: '#rectSite', d: 'Ekran markaziga berilgan oʻlchamdagi toʻrtburchak uchastka.', p: 'free' },
  { sel: '#siteFile', d: 'KML/KMZ, GeoJSON yoki DXF fayldan chegara.', p: 'free' },
  { sel: '#limOsm', d: 'Uchastkadagi cheklovlarni (qabriston, ELU, suv, sanoat) OSM dan aniqlash.', p: 'free' },
  /* 2-qadam */
  { sel: '#gridApply', d: 'Tanlangan modul boʻyicha uchastkaga koʻcha toʻri.', p: 'free', a: 'tor' },
  { sel: '#gridBest', d: 'Toʻrni insolyatsiya uchun eng yaxshi burchakka burish.', a: 'burish' },
  { sel: '#drawStreet', d: 'Koʻcha oʻqini nuqtalab chizing; profil — tanlangan karta.', p: 'free', a: 'kocha' },
  { sel: '#adoptOsm', d: 'Mavjud (OSM) yoʻlni loyiha koʻchasiga aylantirish.' },
  { sel: '#stKs', d: 'Koʻcha kesimini Koʻchasoz vositasida batafsil ochish.' },
  /* 3–4-qadam */
  { sel: '#keepAll', d: 'Uchastkadagi barcha mavjud binolarni saqlash.' },
  { sel: '#dropAll', d: 'Barcha mavjud binolarni buzishga belgilash — koʻchirish xarajati hisoblanadi.' },
  { sel: '#pSplit', d: 'Dahani berilgan oʻlcham va burchak boʻyicha yer uchastkalariga boʻlish.', p: 'free', a: 'bolish' },
  { sel: '#isoGo', d: 'Faqat shu dahani koʻrsatish.' },
  { sel: '#yardsOn', d: 'Hovlilarda oʻyin, sport va dam olish maydonchalarini avtomatik joylash (ShNQ 2.07.01-23, 90-band).' },
  /* 5-qadam */
  { sel: '#genGo', d: 'Tanlangan dahaga seksiyalarni meʼyorlar asosida joylashtiradi: chekinish, insolyatsiya, yongʻin yoʻllari.', p: { heavy: 'gen' }, a: 'joyla' },
  { sel: '#genAll', d: 'Barcha dahalarni bir hisobda generatsiya qilish.', p: { heavy: 'gen' }, a: 'hammasi' },
  { sel: '#genClear', d: 'Dahadagi binolarni olib tashlash.' },
  { sel: '#gFar', d: 'Generatsiya shu zichlikka (UMN) intiladi.' },
  { sel: '#drawBld', d: 'Ikki qarama-qarshi burchakni bosing: toʻrtburchak bino.', p: 'free', a: 'qolda:tort' },
  { sel: '#drawPoly', p: 'free', a: 'qolda:erkin' },
  { sel: '#drawAxis', p: 'free', a: 'qolda:fasad' },
  { sel: '#drawStrip', p: 'free', a: 'qolda:chiziq' },
  /* 6, 8, 9-qadam */
  { sel: '#insolGo', d: 'Uchastka insolyatsiyasi (SanQvaN 0102-25). Loyiha oʻzgarsa — qayta bosing.', p: { heavy: 'sun' }, a: 'quyosh' },
  { sel: '#windGo', d: 'Piyoda sathida shamol qulayligi (Lawson). Loyiha oʻzgarsa — qayta bosing.', p: { heavy: 'wind' }, a: 'shamol' },
  { sel: '#sunTime', d: 'Soyalarni kun davomida koʻrish.', p: 'free' },
  { sel: '#aptGo', d: 'Har derazaning insolyatsiya davomiyligi.', p: { heavy: 'flats' }, a: 'deraza' },
  { sel: '#planEditBtn', d: 'Poetaj rejalar albomini ochish.' },
  { sel: '#poiAdd', d: 'Xaritada yoʻq xizmat obyektini qoʻlda belgilash.' },
  /* 13-qadam — taqdimot va eksport */
  { sel: '#exPdf', d: 'Hisobot brauzer chop etish oynasi orqali PDF boʻladi.', p: 'free' },
  { sel: '#exJson', d: 'Toʻliq zaxira — boshqa kompyuterda ochish uchun.', p: 'free' },
  { sel: '#exXlsx', d: 'TEP va meʼyorlar reyestri Excel jadvalda.', p: { item: 'mr.tik', only: true } },
  { sel: '#exPng', d: 'Joriy koʻrinish rasmi.', p: { item: 'mr.png' }, a: 'fayl:PNG' },
  { sel: '#exGx', d: 'Bosh reja, zonalash va aksonometriya varaqlari, albom.' },
  { sel: '#exCh', d: 'Chizmadon: taqdimot albomi.' },
  { sel: '#exAi', d: 'Qatlamli bosh reja Illustrator uchun.', p: { item: 'mr.sheet' }, a: 'fayl:AI' },
  { sel: '#exDxf', d: 'Reja va hajmlar AutoCAD uchun, qatlamlar bilan.', p: { item: 'mr.dxf', only: true } },
  { sel: '#exGlb, #exObj, #exGlbCtx', d: '3D model (Blender, SketchUp, Rhino).', p: { item: 'mr.glb', only: true } },
  { sel: '#exIfc', d: 'BIM model (IFC4) — ArchiCAD, Revit.', p: { item: 'mr.ifc', only: true } },
  { sel: '#exJoy', d: 'Diagramma uchun Joyshunos vositasiga yuborish.' },
  { sel: '#exRen', d: 'Joriy kadrni Render studiyasiga yuborish.' },
  /* varaqlar oynasi */
  { sel: '#shAlbum, #gxAlbum', d: 'Barcha varaqlar bitta PDF albomda.', p: { item: 'mr.album' } },
  { sel: '#gxPdf', d: 'Joriy varaq.', p: { item: 'mr.sheet' }, a: 'fayl:PDF' },
  { sel: '#gxSvg', d: 'Joriy varaq.', p: { item: 'mr.sheet' }, a: 'fayl:SVG' },
  { sel: '#gxAi', d: 'Joriy varaq.', p: { item: 'mr.sheet' }, a: 'fayl:AI' },
  { sel: '#gxPng, #gxPng3', d: 'Joriy varaq.', p: { item: 'mr.sheet' }, a: 'fayl:PNG' },
  { sel: '#gxDxf', d: 'Varaq chiziqlari AutoCAD uchun.', p: { item: 'mr.dxf', only: true } },
  /* bosh sahifa */
  { sel: '#sampleP', d: 'Tayyor misol: Yangi Toshkent, 80A lot (3,95 ga) — koʻcha, ikki daha, 6 qavatli turar joy, bogʻcha va park, yer osti avtoturargoh. Nusxasi ochiladi.' },
  { sel: '#newP', d: 'Boʻsh loyiha — 1-qadamdan boshlaysiz.' },
  { sel: '#openFile', d: 'Avval saqlangan loyiha fayli (JSON).' },
  { sel: 'button[data-del]', d: 'Loyihani butunlay oʻchirish — qaytarib boʻlmaydi.' },
];

/* ---------- matnlar (10 til) ---------- */
const ORDER = ['en', 'ru', 'es', 'pt', 'fr', 'az', 'uk', 'tr', 'kk'];
const T = TX as unknown as Record<string, string[]>;
/** Izoh matni joriy tilda (yoʻq boʻlsa — inglizcha, u ham yoʻq boʻlsa — oʻzbekcha) */
export function tipText(uz: string, vals: Record<string, string | number> = {}): string {
  const l = getLang(), v = T[uz];
  let s = l === 'uz' || !v ? uz : v[ORDER.indexOf(l)] || v[0] || uz;
  for (const [k, x] of Object.entries(vals)) s = s.replace('${' + k + '}', String(x));
  return s;
}

/* ---------- koʻrsatish ---------- */
const SEL = TIPS.map(t => t.sel).join(',');
const DELAY = 400, LONG = 500;
let timer = 0, cur: HTMLElement | null = null, box: HTMLElement | null = null, film: Jonli | null = null;

function find(el: EventTarget | null): { e: HTMLElement; t: Tip } | null {
  if (!(el instanceof Element)) return null;
  const e = el.closest<HTMLElement>(SEL); if (!e) return null;
  const t = TIPS.find(x => e.matches(x.sel)); return t ? { e, t } : null;
}
/** Hodisa qaysi tugmada: bosilganda ikonkaning ichki chiziqlari almashishi mumkin, shuning uchun yoʻl hodisa paytidagi holatidan olinadi */
const topil = (ev: Event): { e: HTMLElement; t: Tip } | null => find(ev.composedPath().find(x => x instanceof HTMLElement) ?? null);
/** Oddiy brauzer izohini oʻchirish: title → data-tip-t (matn sarlavha sifatida ishlatiladi) */
function stash(e: HTMLElement): void { const t = e.getAttribute('title'); if (t) { e.dataset.tipT = t; e.removeAttribute('title'); } }

const chip = (cls: string, s: string) => { const c = document.createElement('span'); c.className = `tip-chip ${cls}`; c.textContent = s; return c; };
function priceRow(p: Price): HTMLElement | null {
  const row = document.createElement('div'); row.className = 'tip-price';
  if (p === 'free') { row.append(chip('ok', tipText('Bepul'))); return row; }
  if ('heavy' in p) {
    const tag = priceTag(p.heavy); if (!tag) return null;   // egasi / hisob oʻchiq yoki narx hali yuklanmagan
    const rule = p.heavy === 'gen' ? 'Har loyihada 3 ta generatsiya bepul' : 'Haftada 1 ta ogʻir hisob bepul';
    if (tag === tr('bepul')) row.append(chip('ok', tipText('Hozir bepul')));
    else row.append(chip('coin', tipText('≈ ${n} tanga', { n: heavyPrice(p.heavy) ?? '' })));
    row.append(chip('', tipText(rule)));
    return row;
  }
  const n = itemPrice(p.item); if (n == null) return null;
  if (p.only) row.append(chip('coin', tipText('≈ ${n} tanga', { n })), chip('', tipText('Faqat toza fayl')));
  else row.append(chip('ok', tipText('Belgi bilan — bepul')), chip('coin', tipText('Toza — ≈ ${n} tanga', { n })));
  return row;
}

/** Tugmaning koʻrinadigan yozuvi (narx belgisi, holat belgisi, ikonkasiz); tugma boʻlmasa — boʻsh */
function label(e: HTMLElement): string {
  if (e.tagName !== 'BUTTON') return '';
  const c = e.cloneNode(true) as HTMLElement; c.querySelectorAll('.ptag,.kst,svg').forEach(x => x.remove());
  return (c.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60);
}
function build(e: HTMLElement, t: Tip): HTMLElement {
  const b = document.createElement('div'); b.className = 'tip-card'; b.id = 'mr-tip'; b.setAttribute('role', 'tooltip'); b.dataset.notr = '';
  if (t.a) { const q = document.createElement('div'); q.className = 'tip-chizma'; b.append(q); }
  const s = document.createElement('div'); s.className = 'tip-soz'; b.append(s);
  const qosh = (cls: string, matn: string): void => { const x = document.createElement('div'); x.className = cls; x.textContent = matn; s.append(x); };
  const title = e.dataset.tipT || e.getAttribute('title') || '', aria = e.getAttribute('aria-label') || '';
  const lines = title.split('\n').map(x => x.trim()).filter(Boolean), yozuv = t.d ? '' : label(e);
  const head = yozuv || (aria.length > (lines[0]?.length ?? 0) && !aria.includes(' — ') ? aria : lines[0]) || aria || label(e);   // nomi boʻlmasa (koʻrsatkichlar) — faqat izoh
  if (head) qosh('tip-h', head);
  if (t.d) qosh('tip-d', tipText(t.d)); else if (yozuv && lines[0]) qosh('tip-d', lines[0]);
  for (const w of lines.slice(1)) qosh('tip-warn', w);
  if (t.p) { const r = priceRow(t.p); if (r) s.append(r); }
  return b;
}

/** Karta joyi: chap ustun va qadam panelida — panelning oʻng tomonida (pastdagi tugmalarni yopmaydi), sarlavhada — uning tagida, pastki panellarda — tepasida;
 *  sigʻmasa — toʻliq sigʻadigan birinchi tomonda */
function place(b: HTMLElement, e: HTMLElement): void {
  const r = e.getBoundingClientRect(), P = e.closest('nav.rail, .panel')?.getBoundingClientRect(), Q = e.closest('.top, .tb, .kpibar')?.getBoundingClientRect() ?? r, W = window.innerWidth, w = b.offsetWidth, h = b.offsetHeight, g = 8, mx = r.left + r.width / 2 - w / 2, my = r.top + r.height / 2 - h / 2;
  const K = document.querySelector('.kpibar')?.getBoundingClientRect(), H = P && K && K.height && K.top - g - h > g ? K.top : window.innerHeight;   // panel yonidagi karta pastdagi koʻrsatkichlarni yopmaydi
  const J: { side: string; x: number; y: number; bor: boolean }[] = [
    { side: 'right', x: (P?.right ?? 0) + g, y: my, bor: !!P && P.right + 2 * g + w <= W },
    { side: 'bottom', x: mx, y: Q.bottom + g, bor: Q.bottom + 2 * g + h <= H },
    { side: 'top', x: mx, y: Q.top - g - h, bor: Q.top - 2 * g - h >= 0 },
    { side: 'right', x: r.right + g, y: my, bor: r.right + 2 * g + w <= W },
    { side: 'left', x: r.left - g - w, y: my, bor: r.left - 2 * g - w >= 0 },
  ];
  const j = J.find(x => x.bor) ?? J[1]; b.dataset.side = j.side;
  b.style.left = `${Math.round(Math.max(g, Math.min(W - w - g, j.x)))}px`;
  b.style.top = `${Math.round(Math.max(g, Math.min(H - h - g, j.y)))}px`;
}

function show(e: HTMLElement, t: Tip): void {
  hide(); cur = e;
  const b = build(e, t); b.style.visibility = 'hidden'; document.body.append(b); place(b, e); b.style.visibility = '';
  box = b; e.setAttribute('aria-describedby', 'mr-tip');
  const q = b.querySelector<HTMLElement>('.tip-chizma'); if (q && t.a) film = jonli(q, t.a);
}
function hide(): void {
  clearTimeout(timer); film?.yop(); film = null;
  if (cur && cur.getAttribute('aria-describedby') === 'mr-tip') cur.removeAttribute('aria-describedby');
  box?.remove(); box = null; cur = null;
}
function schedule(e: HTMLElement, t: Tip, ms: number, keyin?: () => void): void { clearTimeout(timer); timer = window.setTimeout(() => { if (e.isConnected) { show(e, t); keyin?.(); } }, ms); }

/* 22.11: bosilgandan keyin sichqoncha joyidan qoʻzgʻalmaguncha izoh qayta chiqmaydi — rail qayta chizilganda
   (yangi tugma kursor ostida) qora izoh qadam sarlavhasini yopib turar edi */
let quiet: { x: number; y: number } | null = null, uzoq: HTMLElement | null = null;
/** Sichqoncha bosilgan joydan qoʻzgʻaldimi (tez siljiganda pointerover pointermove dan oldin keladi, shuning uchun ikkalasida ham tekshiriladi) */
function jildi(ev: PointerEvent): boolean {
  if (quiet && Math.hypot(ev.clientX - quiet.x, ev.clientY - quiet.y) > 6) quiet = null;
  return !quiet;
}
let inited = false;
export function initTips(): void {
  if (inited || typeof document === 'undefined') return; inited = true;
  document.addEventListener('pointerover', ev => {
    if (ev.pointerType === 'touch') return;
    if (quiet && !jildi(ev)) return;
    const m = topil(ev); if (!m) return;
    stash(m.e);
    if (m.e === cur) return;
    if (box) show(m.e, m.t); else schedule(m.e, m.t, DELAY);   // bitta izoh ochiq boʻlsa — qoʻshni tugmaga darhol oʻtadi
  }, true);
  document.addEventListener('pointerout', ev => {
    if (ev.pointerType === 'touch') return;
    const m = topil(ev); if (!m) return;
    const to = ev.relatedTarget; if (to instanceof Node && m.e.contains(to)) return;
    clearTimeout(timer); if (m.e === cur) hide();
  }, true);
  document.addEventListener('pointerdown', ev => {
    hide(); uzoq = null;
    if (ev.pointerType !== 'touch') { quiet = { x: ev.clientX, y: ev.clientY }; return; }
    const m = topil(ev); if (!m) return;
    stash(m.e); schedule(m.e, m.t, LONG, () => { uzoq = m.e; });   // planshet: uzoq bosish
  }, true);
  document.addEventListener('click', ev => {   // uzoq bosib izohni oʻqigan odam barmogʻini koʻtarganda tugma ishga tushib ketmaydi (ogʻir hisob tangali)
    if (uzoq && ev.composedPath().includes(uzoq)) { ev.preventDefault(); ev.stopImmediatePropagation(); } uzoq = null;
  }, true);
  document.addEventListener('pointermove', ev => {
    jildi(ev);
  }, true);
  document.addEventListener('pointerup', ev => { if (ev.pointerType === 'touch' && !box) clearTimeout(timer); }, true);
  document.addEventListener('pointercancel', () => clearTimeout(timer), true);
  document.addEventListener('focusin', ev => {
    const m = topil(ev); if (!m || !m.e.matches(':focus-visible')) return;
    stash(m.e); show(m.e, m.t);
  });
  document.addEventListener('focusout', () => hide());
  document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && box) hide(); }, true);
  window.addEventListener('scroll', () => hide(), true);
  window.addEventListener('resize', () => hide());
  onLang(hide);
  onPrices(() => { const m = box && find(cur); if (!m?.t.p) return; const r = priceRow(m.t.p); box!.querySelector('.tip-price')?.remove(); if (r) { box!.querySelector('.tip-soz')!.append(r); place(box!, m.e); } });
}
