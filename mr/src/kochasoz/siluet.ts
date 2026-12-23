/**
 * Tayyor kesimning kichik surati (22.12.2026, egasi: «Koʻchasozda profillar umuman yoʻqolib ketdimi»): roʻyxatda har profil oʻz siluetlari
 * bilan koʻrinadi — daraxt, chiroq, mashina, avtobus, tramvay, odam. Birligi — metr, yer sathi y = 0, tepasi — manfiy; masshtabni
 * chaqiruvchi beradi, shuning uchun 8 m li oʻtish yoʻli va 70 m li magistral yonma-yon haqiqiy nisbatda turadi.
 * Master rejadagi profil tanlovi (ui/profiltanlov.ts) va Koʻchasozning chap paneli (boards/b.html) shu bitta suratni ishlatadi.
 */
export type SiluetZona = readonly [string, number, Record<string, unknown>?];
export interface Siluet { /** jami eni, m */ w: number; /** daraxt tojlari */ d: string; /** tana, chiroq, soyabon — faqat chiziq */ c: string; /** transport */ m: string; /** odamlar */ o: string }
/** Suratning balandligi, m: tojning tepasi va tramvay simi sigʻadi */
export const SILUET_H = 7.8;

const n = (v: number): string => String(Math.round(v * 100) / 100);
/** Nisbiy buyruqlardagi yoʻl: boshlangʻich nuqta mutlaq, qolgani — nisbiy */
const toj = (x: number, r: number): string => `M${n(x - r)} -3.9c0 -2 ${n(r * .5)} -3.7 ${n(r)} -3.7s${n(r)} 1.7 ${n(r)} 3.7c0 1.2 ${n(-r * .45)} 1.8 ${n(-r)} 1.8s${n(-r)} -.6 ${n(-r)} -1.8z`;
const odam = (x: number, y = 0): string => `M${n(x - .24)} ${n(y - 1.72)}a.24 .24 0 1 0 .48 0a.24 .24 0 1 0 -.48 0M${n(x - .3)} ${n(y - 1.36)}h.6l-.1 .72v.64h-.4v-.64z`;
const mashina = (x: number): string => `M${n(x - .9)} -.28v-.56l.2 -.12l.24 -.54h.92l.24 .54l.2 .12v.56zM${n(x - .78)} -.28v.28h.3v-.28M${n(x + .48)} -.28v.28h.3v-.28`;
const avtobus = (x: number): string => `M${n(x - 1.2)} -.35v-2.35q0 -.3 .3 -.3h1.8q.3 0 .3 .3v2.35zM${n(x - .9)} -1.4h1.8v-1.1h-1.8zM${n(x - 1)} -.35v.35h.4v-.35M${n(x + .6)} -.35v.35h.4v-.35`;
const tramvay = (x: number): string => `M${n(x - 1.2)} -.2v-2.7q0 -.45 .45 -.45h1.5q.45 0 .45 .45v2.7zM${n(x - .85)} -1.35h1.7v-1.5h-1.7zM${n(x)} -3.35v-.9M${n(x - .7)} -4.25h1.4`;

export function siluet(els: readonly SiluetZona[]): Siluet {
  let x = 0; const s: Siluet = { w: 0, d: '', c: '', m: '', o: '' };
  for (const [t, w, f = {}] of els) {
    const c = x + w / 2;
    if ((t === 'yash' || t === 'med') && f.daraxt) {
      // keng xiyobonda daraxtlar ikki qator, tor tasmada — bitta; toj qoʻshni zonaga bir oz chiqadi
      const q = w >= 9 ? [x + w * .25, x + w * .75] : [c], r = Math.max(1.3, Math.min(2.3, w / 2 / q.length + .7));
      for (const k of q) { s.d += toj(k, r); s.c += `M${n(k)} 0v-3.4`; }
    } else if (f.fonar) s.c += `M${n(c)} 0v-6.2M${n(c - .9)} -6.2h1.8`;
    if (t === 'qat' && f.mashina !== false) s.m += mashina(c);
    if (t === 'park') s.m += mashina(c);
    if (t === 'bus') s.m += avtobus(c);
    if (t === 'tram') s.m += tramvay(c);
    if (t === 'velo') { s.c += `M${n(c)} 0v-.75`; s.o += odam(c, -.4); }
    if (t === 'piy') for (const k of w >= 5 ? [x + w * .3, x + w * .7] : [c]) s.o += odam(k);
    if (t === 'front' && f.kafe) s.c += `M${n(c)} 0v-2.5M${n(c - 1.1)} -2.1l1.1 -.6l1.1 .6z`;
    x += w;
  }
  s.w = Math.round(x * 100) / 100; return s;
}
/** Chizish tartibi: [klass, yoʻl] — klasslar ui/profiltanlov.css da (.pf-s) */
export const siluetYollar = (s: Siluet): [string, string][] => ([['d', s.d], ['c', s.c], ['m', s.m], ['o', s.o]] as [string, string][]).filter(q => q[1]);
