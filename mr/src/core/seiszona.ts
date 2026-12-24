/**
 * 9* ball zonasi — QMQ 2.01.03-19 (24.12.2026; qabul testi: tests/unit/seys_9yulduz.test.ts).
 *  1.1-band: 9 balldan yuqori hududlar ikki xil: «>9» (9 ball va III toifa grunt) va «9*» — magnitudasi 7,1 va undan yuqori zilzila manbai
 *            hosil boʻlishi ehtimoli bor (ZMEB) zona;
 *  1.6-band: SMT xaritasi yoʻq ZMEB punktida qoʻshimcha tadqiqotsiz qurilishga ruxsat yoʻq;
 *  1.8-band: 9* va III toifa grunt — bino qurish taqiqlangan;
 *  3.1-jadval: 9* — alohida, eng qattiq ustun; 2-izoh: shifoxona, maktab va bogʻcha — bir qavat.
 * 1-ilovada bunday 15 punkt bor (Quva, Quvasoy, Shahrixon, Tayloq …; SeisPlace.z). Avval ular oddiy 9 ball deb hisoblanardi.
 * Hujjat sxemasi oʻzgarmaydi: ball 9 boʻlib turadi, zona aholi punktidan aniqlanadi — eski loyihalar ham shu yoʻldan yuradi.
 */
import type { Project } from './doc';
import { projNorm } from './projnorm';
import { pnStar, setStar } from './plannorm';
import { seisByKey, seisForDistrict, type SeisPlace } from './seysmik';

export interface SeisZone { place: SeisPlace | null; /** punkt 9* (ZMEB) zonada */ star: boolean; /** SMT xaritasi bor */ smt: boolean }
/** albomdagi «Oʻqlar» izohi */
export const NOTE_9S = 'Punkt 9* ball zonada: chegaralar — QMQ 2.01.03-19, 3.1-jadvalning 9* ustunidan';
type D = Pick<Project, 'origin' | 'settings'>;
let memo: { k: string; v: SeisZone } | null = null;
/** Loyiha punkti: tanlangani, boʻlmasa — tumandan (muharrirdagi «Aholi punkti (1-ilova)» bilan bir xil tartib). Faqat Oʻzbekiston toʻplamida */
export function seisZone(doc: D): SeisZone {
  const S = doc.settings, k = `${projNorm(doc)}|${S.seisPlace ?? ''}|${S.district}`;
  if (memo?.k === k) return memo.v;
  const place = projNorm(doc) === 'UZ' ? seisByKey(S.seisPlace) ?? seisForDistrict(S.district) : null;
  const v = { place, star: !!place?.z, smt: !!place?.m }; memo = { k, v }; return v;
}
/** Faol loyiha (core/store): chegaralar (seysmik.ts) shu hujjat punktidan, keyingi hujjatgacha */
export const syncZone = (doc: D): void => setStar(seisZone(doc).star);
/** Bitta hisob shu hujjat zonasida; keyin avvalgi holat qaytadi (plannorm.withPN tartibi) */
export function inZone<T>(doc: D, fn: () => T): T { const p = pnStar(); syncZone(doc); try { return fn(); } finally { setStar(p); } }
