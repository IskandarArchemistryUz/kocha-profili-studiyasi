/**
 * Fasad qoplamasining yonuvchanligi — ShNQ 2.01.02-04, 6.191-band (vazir buyrugʻi 01/2-11, 18.03.2026; AV № 391, 27.03.2026):
 * «Binolarning fasadlari, xonalari va evakuatsiya yoʻllarida quyidagi yonuvchanlik darajasiga ega qurilish materiallaridan
 *  foydalanishga yoʻl qoʻyilmaydi: YO2-YO4 — balandligi 28 m gacha boʻlgan binolarning fasadlarini pardozlash va qoplashda;
 *  YO1-YO4 — balandligi 28 m va undan yuqori boʻlgan binolarning …; YO1-YO4 — balandligidan qatʼiy nazar taʼlim va tibbiyot
 *  tashkilotlari obyektlarining fasadlarini pardozlash hamda qoplashda; …» (lex.uz/docs/8107278).
 * Materialning sinfi — sertifikat xossasi; bu yerda material turi boʻyicha TAXMIN (izohda aytiladi). Issiqlik izolyatsiyasi bandda nomlanmagan.
 */
import { projNorm } from './projnorm';
import { bLevels } from './levels';
import type { Building, Project } from './doc';
import type { Mat } from './roof';

export type Fire = 'NG' | 'YO1' | 'YO2' | 'YO3' | 'YO4';
/** Alyuminiy kompozit panel yadrosi: PE — polietilen, FR — mineral toʻldirilgan (yongʻinga chidamli), A2 — mineral > 90 % */
export type AcpCore = 'pe' | 'fr' | 'a2';
export const ACP_CORES: { id: AcpCore; name: string; fire: Fire; note: string }[] = [
  { id: 'pe', name: 'PE yadro', fire: 'YO4', note: 'polietilen — yonuvchan' },
  { id: 'fr', name: 'FR yadro', fire: 'YO1', note: 'mineral toʻldirilgan — kam yonuvchan' },
  { id: 'a2', name: 'A2 yadro', fire: 'NG', note: 'mineral > 90 % — yonmaydigan (sertifikat bilan)' },
];
export const isAcp = (v: unknown): v is AcpCore => ACP_CORES.some(c => c.id === v);
/** Material turi boʻyicha taxminiy sinf (TAXMIN; yogʻoch — ishlov berilmagan, YO3–YO4) */
const MAT_FIRE: Record<Mat, Fire> = { suvoq: 'NG', gisht: 'NG', keramogranit: 'NG', tosh: 'NG', kompozit: 'YO1', fibrotsement: 'NG', metall: 'NG', shisha: 'NG', beton: 'NG', yogoch: 'YO3', terrakota: 'NG', koshin: 'NG' };
export function fireOf(b: Pick<Building, 'mat' | 'acp'>): Fire {
  if (b.mat === 'kompozit') return ACP_CORES.find(c => c.id === (b.acp ?? 'fr'))!.fire;
  return MAT_FIRE[b.mat ?? 'suvoq'];
}
/** Taʼlim va tibbiyot tashkilotlari — balandligidan qatʼiy nazar faqat yonmaydigan */
export const EDU_MED = ['maktab', 'mtm', 'poliklinika'] as const;
export interface FireRow { id: string; fire: Fire; h: number; strict: boolean; status: 'pass' | 'review' | 'fail'; why: string }
export function facadeFire(doc: Project): FireRow[] {
  if (projNorm(doc) === 'UA') return [];   // DBN havola qiladi (ДБН В.2.6-33), qiymati toʻplamda yoʻq — tekshirilmaydi
  return doc.buildings.map(b => {
    // 08.12: asos (podium) materiali ham — ikkalasidan yomonrogʻi (6.191 butun fasadga)
    const h = bLevels(doc.settings, b).top, edu = (EDU_MED as readonly string[]).includes(b.use), strict = h >= 28 || edu;
    const fs = [fireOf(b), ...(b.base && b.floors >= 2 ? [fireOf({ mat: b.base.mat, acp: b.acp })] : [])], RANK: Fire[] = ['NG', 'YO1', 'YO2', 'YO3', 'YO4'];
    const f = fs.reduce((a, x) => (RANK.indexOf(x) > RANK.indexOf(a) ? x : a), 'NG' as Fire), kp = b.mat === 'kompozit' || (b.base?.mat === 'kompozit' && b.floors >= 2);
    const why = edu ? 'taʼlim/tibbiyot — faqat yonmaydigan' : h >= 28 ? '28 m va undan baland — faqat yonmaydigan' : '28 m gacha — yonmaydigan yoki YO1';
    const status = f === 'NG' ? (kp ? 'review' : 'pass') : strict || f !== 'YO1' ? 'fail' : 'review';
    return { id: b.id, fire: f, h, strict, status, why };
  });
}
