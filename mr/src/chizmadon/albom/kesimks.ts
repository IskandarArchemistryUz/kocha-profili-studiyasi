/**
 * Koʻchasoz siluetlari (daraxt, odam) — albomning «Hovli landshafti» va «Qisqa xulosa» sahifalari uchun: Koʻchasozning oʻz ua.json i
 * (alohida boʻlak, uaLoad). Koʻcha kesimi bu yerda CHIZILMAYDI — u doim Koʻchasoz dvigatelidan (kskesim.ts, 22.12 egasining qoidasi).
 */
type Ua = Record<string, { d: (string | boolean)[][]; w: number; h: number; ox: number; oy: number }>;
let UA: Ua | null = null, uaP: Promise<void> | null = null;
/** Koʻchasoz siluetlarini yuklash (bir marta; sahifa chizilishidan oldin boshlanadi) */
export function uaLoad(): Promise<void> {
  return (uaP ??= import('../../kochasoz/boards/ua.json').then(m => { const v = m as unknown as { default?: Ua }; UA = v.default ?? (m as unknown as Ua); }, () => { uaP = null; }));
}

/** Koʻchasoz siluetining oʻlchami (boshqa sahifalar uchun; yuklanmagan boʻlsa null) */
export const uaSil = (nm: string): { w: number; h: number } | null => UA?.[nm] ?? null;
/** ishlatilgan siluetlar — <defs> boʻlagi (id: uid-nom; <use href="#uid-nom"> bilan, asos pastki markazda). Siljish ICHKI qatlamda: id li
 *  qatlamning oʻzida boʻlsa, svg2pdf qolip chegarasini siljishsiz hisoblab, siluetni butunlay kesardi — PDF da daraxt va odamlar yoʻq edi (22.12) */
export function uaDefs(uid: string, used: Iterable<string>): string {
  return [...used].filter(nm => UA?.[nm]).map(nm => { const a = UA![nm]; return `<g id="${uid}-${nm}"><g transform="translate(${-a.ox} ${-a.oy})">${a.d.map(p => `<path d="${p[0]}"${p[1] ? ' fill="#fff"' : ''}/>`).join('')}</g></g>`; }).join('');
}
