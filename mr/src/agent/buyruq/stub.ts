/** Interfeys modullari oʻrniga: xabarlar yigʻiladi, toʻlov soʻralmaydi (prototipda generatsiya bepul) */
export const xabarlar: string[] = [];
export const toast = (m: string): void => { xabarlar.push(m); };
export const useHeavy = async (): Promise<boolean> => true;
export const VARIANT_FREE = 5;
export const fmt = (v: number, d = 0): string => v.toLocaleString('ru-RU', { minimumFractionDigits: d, maximumFractionDigits: d }).replace(/\u00a0/g, ' ');
