/**
 * Albom tarkibini tanlash (10.12, egasi: «varaqlarda boshida qandaydir oyna chiqsada odam oʻzi tanlasa qaysi listlarni qoʻshmoqchi,
 * hozir oʻzi sukut boʻyicha chiqib qolganiga baʼzida qotib ancha vaqtni olyapti»; 21:04 — prototipdan «A · Ixcham oyna» tanlandi).
 * Toza funksiyalar (DOM yoʻq): varaq imzosi, guruh, maʼlumoti yoʻq varaq sababi, tayyor toʻplamlar va joriy albom bilan birlashtirish.
 * Oyna — ui/albumpick.ts, chaqiruvchi — ui/sheets.ts.
 */
import type { Project, SheetDoc } from './doc';
import { USES } from './uses';
import { limitZones, isActive } from './limits';
import { prodChecks } from './prodcheck';

export type AlbumGroup = 'asosiy' | 'tahlil' | 'xizmat' | 'tabiiy' | 'muhandis' | 'bino' | 'navbat' | 'iqtisod' | 'kesim';
export const ALBUM_GROUPS: { id: AlbumGroup; name: string }[] = [
  { id: 'asosiy', name: 'Asosiy rejalar' }, { id: 'tahlil', name: 'Tahlil va meʼyorlar' }, { id: 'xizmat', name: 'Xizmat radiuslari' },
  { id: 'tabiiy', name: 'Tabiiy sharoit' }, { id: 'muhandis', name: 'Muhandislik tayyorlash' }, { id: 'bino', name: 'Binolar' },
  { id: 'navbat', name: 'Qurilish navbatlari' }, { id: 'iqtisod', name: 'Iqtisodiyot' }, { id: 'kesim', name: 'Kesim va fasadlar' },
];
export type AlbumPreset = 'taqdimot' | 'asosiy' | 'toliq';
export const ALBUM_PRESETS: { id: AlbumPreset; name: string }[] = [{ id: 'taqdimot', name: 'Taqdimot' }, { id: 'asosiy', name: 'Asosiy albom' }, { id: 'toliq', name: 'Toʻliq' }];

/** Tahlil natijasi bormi — muharrir holatidan, hisob ishga tushirilmaydi (tanlash oynasi tez ochilishi uchun) */
export interface AlbumHas {
  wind: boolean; heat: boolean; relief: boolean; insol: boolean; /** 11.12: 1-qadam qatlamlari */ genplan?: boolean; kadastr?: boolean;
  /** 11.12 (albom tekshiruvi 5): xizmat turi → obyekt bormi (yoʻq — nomaʼlum, varaq «bor» deb hisoblanadi) */
  svc?: Record<string, boolean>;
  /** bekat yoki metro (OSM yoki qoʻlda), loyihada ijtimoiy bino, belgilangan cheklov */
  stops?: boolean; social?: boolean; limits?: boolean;
}
export const HAS_ALL: AlbumHas = { wind: true, heat: true, relief: true, insol: true, genplan: true, kadastr: true };

const SOC = new Set(USES.filter(u => u.group === 'Ijtimoiy').map(u => u.id as string));
/** 11.12: hujjatdan bilinadigan qism — ijtimoiy bino va cheklov bormi (varaqlardagi shart bilan bir xil: core/sheet.ts «ijtimoiy», «cheklov») */
export function docHas(doc: Project): Pick<AlbumHas, 'social' | 'limits'> {
  const social = doc.buildings.some(b => SOC.has(b.use));
  let limits = (doc.limits ?? []).some(l => l.kind === 'elu' && isActive(l) && !!l.axis && l.axis.length > 1);
  if (!limits) { try { const z = limitZones(doc); limits = !!(z.soft.length || z.hard.length || z.water.length || z.qab.length || prodChecks(doc).zones.length); } catch { limits = true; } }
  return { social, limits };
}

/** Katalogdagi bitta varaq: imzo, guruh, tayyor sozlama; off — maʼlumot yoʻq (sabab), lock — albomdan olib boʻlmaydi (kesim chizigʻi bor) */
export interface AlbumItem { sig: string; group: AlbumGroup; doc: SheetDoc; off: string | null; lock: boolean }

type O = { mode?: string; kind?: string; svc?: string; cut?: string; sec?: string; stamp?: { sheet?: string }; plan?: { floor?: number; grp?: number | string }; shx?: { scope?: string; bi?: number; insol?: boolean } };

/** Varaq imzosi — bir turdagi varaqni taniydi (raqam, masshtab, format, uslub hisobga olinmaydi) */
export function sheetSig(opts: Record<string, unknown>): string {
  const x = opts as O, m = x.mode ?? 'reja';
  if (m === 'siluet') return `siluet|${x.sec ?? ''}`;
  if (m === 'kesim') return `kesim|${x.cut ?? ''}`;
  if (m === 'shaxmatka') return `shaxmatka|${x.shx?.scope ?? 'bino'}:${x.shx?.bi ?? 0}:${x.shx?.insol ? 1 : 0}`;
  if (m === 'qavat' || m === 'uy') return `${m}|${x.plan?.floor ?? 1}:${x.plan?.grp ?? ''}`;
  if (m !== 'reja') return m;
  return `reja|${x.kind ?? ''}|${x.stamp?.sheet ?? ''}|${x.kind === 'xizmat' ? x.svc ?? '' : ''}`;
}

const KIND_G: Record<string, AlbumGroup> = {
  bosh: 'asosiy', zona: 'asosiy', parsel: 'asosiy', figura: 'asosiy', landshaft: 'asosiy', qavat: 'asosiy', vaziyat: 'asosiy',
  xizmat: 'xizmat', shamol: 'tabiiy', issiq: 'tabiiy', hand: 'tabiiy', twi: 'tabiiy', relyef: 'muhandis', vertikal: 'muhandis', kartogramma: 'muhandis', navbat: 'navbat',
};
export function groupOf(opts: Record<string, unknown>): AlbumGroup {
  const x = opts as O, m = x.mode ?? 'reja';
  if (m === 'qavat' || m === 'uy' || m === 'shaxmatka') return 'bino';
  if (m === 'fazalar') return 'navbat';
  if (m === 'smeta' || m === 'moliya' || m === 'sezgirlik' || m === 'swot' || m === 'tia') return 'iqtisod';
  if (m === 'kesim' || m === 'siluet') return 'kesim';
  return KIND_G[x.kind ?? ''] ?? 'tahlil';
}

/** Maʼlumoti yoʻq varaq — sababi (mavjud matnlar; varaq ochilsa ham shu yozuv chiqadi); bor boʻlsa — null */
export function offReason(opts: Record<string, unknown>, has: AlbumHas): string | null {
  const x = opts as O; if ((x.mode ?? 'reja') !== 'reja') return null;
  switch (x.kind) {
    case 'shamol': return has.wind ? null : 'Shamol: 6-qadamda iqlim maʼlumoti yuklanmagan';
    case 'issiq': return has.heat ? null : 'Yuza qizishi hisoblanmagan — Qatlamlar → Yer sathi xaritasi → Yuza qizishi';
    case 'insol': return has.insol ? null : 'Insolyatsiya hisoblanmagan — 6-qadam «Quyosh va shamol»';
    case 'hand': case 'twi': case 'relyef': case 'vertikal': case 'kartogramma': return has.relief ? null : 'Relyef yuklanmagan — 1-qadamda atrofni yuklang (relyef qatlami bilan)';
    // 11.12 (Qizgʻaldoq sinovi): bosh reja koʻchirmasi va kadastr xaritasi katalogda yoʻq edi — oynada koʻrinmasdi, qoʻshib boʻlmasdi
    case 'genplan': return has.genplan === false ? 'Shahar bosh rejasi qatlami yuklanmagan — 1-qadamda yuklang' : null;
    case 'qizil': return has.genplan === false ? 'Shahar bosh rejasi qatlami yuklanmagan — 1-qadamda yuklang' : has.kadastr === false ? 'Yer uchastkalari (kadastr) qatlami yuklanmagan — 1-qadamda yuklang' : null;
    case 'kadastr': return has.kadastr === false ? 'Yer uchastkalari (kadastr) qatlami yuklanmagan — 1-qadamda yuklang' : null;
    // 11.12 (albom tekshiruvi 5, egasi): obyekti yoʻq xizmat radiusi, bekatsiz transport, ijtimoiy binosiz va cheklovsiz varaqlar ham — «maʼlumot yoʻq»
    case 'xizmat': return has.svc?.[x.svc ?? 'mtm'] === false ? 'obyekt topilmadi: atrofni yuklang yoki qoʻlda belgilang' : null;
    case 'transport': return has.stops === false ? 'Bekatlar yoʻq — atrofni yuklang yoki 9-qadamda qoʻlda belgilang' : null;
    case 'ijtimoiy': return has.social === false ? 'Loyihada ijtimoiy bino yoʻq — «Hajmlar» qadamida funksiyani belgilang' : null;
    case 'cheklov': return has.limits === false ? 'Cheklov belgilanmagan (1-qadam «Mavjud holat va cheklovlar»)' : null;
  }
  return null;
}

/**
 * 11.12 (albom tekshiruvi 5, egasi «ok» maketga): «Yuklab toʻldirish» — maʼlumoti yoʻq varaqni nima toʻldiradi.
 * load — internetdan (1-qadam atrofi va relyefi, 9-qadam atrof obyektlari, 6-qadam iqlimi); calc — kompyuterda hisob;
 * manual — avtomatik emas, foydalanuvchi oʻzi belgilaydi. Toʻldirib boʻlmagan varaq PDF albomga kirmaydi (ui/sheets.ts pdfAll).
 */
export type FillKind = 'ctx' | 'poi' | 'wind' | 'layers' | 'insol' | 'heat';
export type FillNeed = FillKind | 'social' | 'limits';
export type FillHow = 'load' | 'calc' | 'manual';
/** ok — toʻldi; none — yuklandi, lekin topilmadi; skip — foydalanuvchi rad etdi (kirish, tanga); err — xato */
export type FillRes = 'ok' | 'none' | 'skip' | 'err';
export const FILL_ROWS: { k: FillNeed; how: FillHow; name: string; note: string }[] = [
  { k: 'ctx', how: 'load', name: 'Atrof va relyef', note: '1-qadamdagi «Atrofni yuklash»: atrofdagi binolar, yoʻllar va relyef — sahna ogʻirlashadi' },
  { k: 'poi', how: 'load', name: 'Atrofdagi obyektlar', note: 'Maktab, bogʻcha, poliklinika, bekatlar — sahnaga faqat belgilar tushadi. Yaqinda topilmasa — 9-qadamda oʻzingiz belgilaysiz' },
  { k: 'wind', how: 'load', name: 'Shamol', note: 'Iqlim maʼlumoti — sahnaga taʼsir qilmaydi' },
  // 11.12 (egasi «ok»): bosh reja va kadastr ham avtomatik — 1-qadamdagi ikki tugma bilan bir xil yuklash
  { k: 'layers', how: 'load', name: 'Bosh reja va kadastr qatlamlari', note: '1-qadamdagi «Shahar bosh rejasini yuklash» va «Kadastr uchastkalarini yuklash»: zonalar, qizil chiziqlar, yer uchastkalari. Bosh reja — faqat portalda bor shaharlarda. Maʼlumot uchun, rasmiy koʻchirma emas' },
  { k: 'insol', how: 'calc', name: 'Insolyatsiya', note: 'Ogʻir hisob (haftalik bepul yoki tanga); sahnada faqat qatlam yoqilganda koʻrinadi' },
  { k: 'heat', how: 'calc', name: 'Yuza qizishi', note: 'Sahnada faqat qatlam yoqilganda koʻrinadi' },
  { k: 'social', how: 'manual', name: 'Ijtimoiy binolar', note: 'Qaysi bino maktab yoki bogʻcha — «Hajmlar» qadamida' },
  { k: 'limits', how: 'manual', name: 'Cheklovlar', note: 'Qizil chiziq, himoya zonalari — 1-qadamda' },
];
/** varaq turi → uni nima toʻldiradi */
export function needOf(opts: Record<string, unknown>): FillNeed | null {
  const x = opts as O; if ((x.mode ?? 'reja') !== 'reja') return null;
  switch (x.kind) {
    case 'hand': case 'twi': case 'relyef': case 'vertikal': case 'kartogramma': return 'ctx';
    case 'xizmat': case 'transport': return 'poi';
    case 'shamol': return 'wind';
    case 'insol': return 'insol';
    case 'issiq': return 'heat';
    case 'ijtimoiy': return 'social';
    case 'cheklov': return 'limits';
    case 'genplan': case 'kadastr': case 'qizil': return 'layers';
  }
  return null;
}
/** «Yuklab toʻldirish» roʻyxati: maʼlumoti yoʻq varaqlari bor qatorlar (FILL_ROWS tartibida) */
export function fillPlan(items: AlbumItem[]): { k: FillNeed; how: FillHow; name: string; note: string; items: AlbumItem[] }[] {
  return FILL_ROWS.map(r => ({ ...r, items: items.filter(i => i.off && needOf(i.doc.opts) === r.k) })).filter(r => r.items.length);
}

/** Nomzod varaqlardan katalog (takror imzo — birinchisi qoladi) */
export function catalogItems(cands: SheetDoc[], has: AlbumHas): AlbumItem[] {
  const seen = new Set<string>(), out: AlbumItem[] = [];
  for (const d of cands) {
    const sig = sheetSig(d.opts); if (seen.has(sig)) continue; seen.add(sig);
    const group = groupOf(d.opts);
    out.push({ sig, group, doc: d, off: offReason(d.opts, has), lock: group === 'kesim' });
  }
  return out;
}

/** Taqdimot: bosh reja, funksional, landshaft, qavatlar soni, vaziyat, insolyatsiya, transport va moliyaviy natija (TIA rejimida — model) */
const TAQDIMOT = new Set(['reja|bosh||', 'reja|bosh|Funksional reja|', 'reja|landshaft||', 'reja|qavat||', 'reja|vaziyat||', 'reja|insol||', 'reja|transport||']);
const ASOSIY: AlbumGroup[] = ['asosiy', 'tahlil', 'xizmat', 'navbat', 'iqtisod'];
/** Tayyor toʻplam: maʼlumoti yoʻq varaqlar kirmaydi, kesim varaqlari doim bor */
export function presetSel(p: AlbumPreset, items: AlbumItem[]): Set<string> {
  const ok = items.filter(i => !i.off), lock = items.filter(i => i.lock).map(i => i.sig);
  if (p === 'toliq') return new Set([...ok.map(i => i.sig), ...lock]);
  if (p === 'asosiy') return new Set([...ok.filter(i => ASOSIY.includes(i.group)).map(i => i.sig), ...lock]);
  const eco = ok.find(i => i.sig === 'moliya') ?? ok.find(i => i.sig === 'tia');
  return new Set([...ok.filter(i => TAQDIMOT.has(i.sig)).map(i => i.sig), ...(eco ? [eco.sig] : []), ...lock]);
}
/** Tanlov qaysi tayyor toʻplamga aynan teng (yoʻq — null, «Oʻzim tanlayman») */
export function presetOf(sel: Set<string>, items: AlbumItem[]): AlbumPreset | null {
  for (const p of ALBUM_PRESETS) { const s = presetSel(p.id, items); if (s.size === sel.size && [...s].every(k => sel.has(k))) return p.id; }
  return null;
}
/** Joriy albomdagi katalog varaqlari (tanlov boshlangʻichi) */
export function selOf(cur: SheetDoc[], items: AlbumItem[]): Set<string> {
  const cat = new Set(items.map(i => i.sig));
  return new Set([...cur.map(s => sheetSig(s.opts)).filter(k => cat.has(k)), ...items.filter(i => i.lock).map(i => i.sig)]);
}

/**
 * Tanlovni albomga qoʻllash: katalogda yoʻq varaqlar (foydalanuvchi qoʻshgani, nusxa, akso) va tanlanganlari oʻz oʻrnida qoladi;
 * belgisi olingan katalog varaqlari olib tashlanadi; yangi tanlanganlari katalog tartibida — oʻzidan oldingi katalog varagʻidan keyin.
 */
export function mergeAlbum(cur: SheetDoc[], items: AlbumItem[], sel: Set<string>): { sheets: SheetDoc[]; added: number; removed: number } {
  const pos = new Map(items.map((it, k) => [it.sig, k]));
  const keep = (s: SheetDoc) => { const k = sheetSig(s.opts), p = pos.get(k); return p == null || sel.has(k) || items[p].lock; };
  const out = cur.filter(keep), removed = cur.length - out.length;
  const have = new Set(out.map(s => sheetSig(s.opts)));
  let added = 0;
  items.forEach((it, k) => {
    if (!sel.has(it.sig) || have.has(it.sig)) return;
    let at = -1; out.forEach((s, j) => { const q = pos.get(sheetSig(s.opts)); if (q != null && q < k) at = j; });
    out.splice(at + 1, 0, it.doc); have.add(it.sig); added++;
  });
  return { sheets: out, added, removed };
}
