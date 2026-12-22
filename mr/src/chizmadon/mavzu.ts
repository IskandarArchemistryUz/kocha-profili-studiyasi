/**
 * 17.12 (egasi): kirish oynasidagi «Loyihadan tayyor» roʻyxati mavzular boʻyicha yigʻiladigan guruhlarda
 * (avval 120+ qator bitta roʻyxat edi). Mavzu — material id sidan; nomlar — tarjima kalitlari.
 */
export type ThemeId = 'hudud' | 'reja' | 'tahlil' | 'transport' | 'iqtisod' | 'kvartira' | 'hajm' | 'xizmat' | 'boshqa';
export const THEMES: { id: ThemeId; name: string }[] = [
  { id: 'hudud', name: 'Joylashuv va hudud' },
  { id: 'reja', name: 'Bosh reja va zonalar' },
  { id: 'tahlil', name: 'Tahlil va cheklovlar' },
  { id: 'transport', name: 'Transport va xizmat radiuslari' },
  { id: 'iqtisod', name: 'Aholi, iqtisod va meʼyorlar' },
  { id: 'kvartira', name: 'Kvartiralar va uylar' },
  { id: 'hajm', name: 'Aksonometriya va kesimlar' },
  { id: 'xizmat', name: 'Boshqa xizmatlardan' },
  { id: 'boshqa', name: 'Boshqa materiallar' },
];
const REJA = new Set(['p:plan:bosh', 'p:plan', 'p:plan:fn', 'p:plan:qavat', 'p:plan:figura', 'p:plan:landshaft', 'p:plan:navbat', 'p:navbatlar']);
const TAHLIL = new Set(['p:plan:cheklov', 'p:balans', 'p:plan:yashil', 'p:yashilbal', 'p:plan:insol', 'p:plan:relyef', 'p:plan:vertikal', 'p:plan:kartogramma', 'p:yermassa', 'p:plan:shamol', 'p:plan:issiq', 'p:plan:hand', 'p:plan:twi']);
const HUDUD = new Set(['p:page:a:hud', 'p:plan:vaziyat', 'loc0', 'loc1', 'loc2', 'legend', 'pass', 'sun', 'day', 'temp', 'izoh']);
export function themeOf(id: string): ThemeId {
  if (id.startsWith('i:')) return 'xizmat';
  if (HUDUD.has(id)) return 'hudud';
  if (REJA.has(id)) return 'reja';
  if (TAHLIL.has(id)) return 'tahlil';
  if (id === 'p:plan:transport' || id === 'p:transportbal' || id.startsWith('p:plan:svc:')) return 'transport';
  if (/^p:(chart|page):/.test(id) || id === 'p:ehtiyoj' || id === 'p:smeta' || id === 'p:tik' || id === 'p:norm') return 'iqtisod';
  if (/^p:(apt\w*|uy):/.test(id)) return 'kvartira';
  if (/^p:(axo|cut|sec):/.test(id) || id === 'p:scene') return 'hajm';
  return 'boshqa';
}
/** materiallarni mavzular tartibida guruhlash (boʻsh mavzu tushib qoladi; mavzu ichidagi tartib saqlanadi) */
export function byTheme<T extends { id: string }>(mats: T[]): { id: ThemeId; name: string; mats: T[] }[] {
  return THEMES.map(t => ({ ...t, mats: mats.filter(m => themeOf(m.id) === t.id) })).filter(g => g.mats.length);
}
