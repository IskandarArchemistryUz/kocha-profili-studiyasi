/**
 * Xizmat belgilari — «Qalin chiziq» (22.12.2026, egasi tanladi): Archemistry logotipi butun turadi, faqat qalin chizigʻi shu xizmatning
 * oʻz materialidan: koʻcha — yoʻl chizigʻi, bogʻ — daraxtlar, bino — qavatlar, chizma — chizgʻich, tahlil — qatlamlar, render — boʻyalgan yarmi,
 * yer — gorizontallar, dizayn-kod — rang yelpigʻichi. Master reja — logotipning oʻzi, qora.
 * Logotip oʻlchamlari (103,45 × 100): ikki chiziq 58,7° da kesishadi, qalini 14,7, ingichkasi 4,8, tepa va tag soch chiziqlari 1,2.
 * Bu yerda faqat sof geometriya: CSS niqoblari (scripts/belgi-yig.mjs) va sinov ham shundan foydalanadi.
 */
export type BelgiId = 'mr' | 'ks' | 'joy' | 'bg' | 'ys' | 'chz' | 'dk' | 'ren' | 'bin';
export const BELGILAR: readonly BelgiId[] = ['mr', 'ks', 'joy', 'bg', 'ys', 'chz', 'dk', 'ren', 'bin'];

const K = 1.645, n = (v: number): number => Math.round(v * 100) / 100;
type N2 = readonly [number, number];
const P = (a: readonly N2[]): string => `M${a.map(p => `${n(p[0])} ${n(p[1])}`).join('L')}Z`;
interface G { s: number; i: number; q: number; b: number }
/** Kichik oʻlchamda chiziqlar qalinlashadi: ekranda 1,1 px dan ingichka boʻlmasin */
export function qalinlik(px: number): G {
  const b = 48 / px / .4253;
  return { s: Math.max(1.2, Math.min(5.2, 1.15 * b)), i: Math.max(4.8, Math.min(8.6, 1.55 * b)), q: Math.max(14.7, Math.min(21, 3.6 * b)), b };
}
/** Oyoqlarning y balandlikdagi chetlari: qalin — qc…qo, ingichka — ic…io */
const chet = (g: G) => ({ qc: (y: number) => 43.1 - g.q + y / K, qo: (y: number) => 43.1 + y / K, ic: (y: number) => 60.5 - y / K, io: (y: number) => 60.5 + g.i - y / K });
/** Qalin oyoqning a…b balandlikdagi, eni boʻyicha u0…u1 ulushidagi boʻlagi */
function boylab(g: G, a: number, b: number, u0 = 0, u1 = 1): string {
  const X = chet(g), x = (y: number, u: number): number => X.qc(y) + g.q * u; return P([[x(a, u0), a], [x(a, u1), a], [x(b, u1), b], [x(b, u0), b]]);
}
export interface Qism { d: string; o?: number; /** ichi boʻsh joylari bor */ teshik?: boolean }
export interface Belgi { siyoh: string; rang: Qism[] }

/** siyoh — ingichka oyoq va soch chiziqlari (hamma belgida bir xil), rang — qalin oyoq materiali */
export function belgi(id: BelgiId, px: number): Belgi {
  const g = qalinlik(px), X = chet(g), may = g.b > 2.4;   // may — 47 px dan kichik: qismlari kam va yirik
  const siyoh = P([[X.ic(0), 0], [X.io(0), 0], [X.io(100), 100], [X.ic(100), 100]]) + P([[X.qc(0), 0], [X.io(0), 0], [X.io(0), g.s], [X.qc(0), g.s]]) + P([[X.ic(100), 100 - g.s], [X.qo(100), 100 - g.s], [X.qo(100), 100], [X.ic(100), 100]]);
  const R = (): Qism[] => {
    switch (id) {
      case 'mr': return [{ d: boylab(g, 0, 100) }];
      case 'ks': { const N = may ? 3 : 4, d = 100 / N, e = may ? .17 : .1; let s = boylab(g, 0, 100); for (let i = 0; i < N; i++) s += boylab(g, d * (i + .24), d * (i + .76), .5 - e, .5 + e); return [{ d: s, teshik: true }]; }
      case 'joy': { const N = may ? 3 : 4, O = may ? [1, .62, .32] : [1, .7, .46, .26], d = 100 / N, e = may ? 5 : 2.6; return O.map((o, i) => ({ d: boylab(g, 100 - (i + 1) * d + (i === N - 1 ? 0 : e / 2), 100 - i * d - (i ? e / 2 : 0)), o })); }
      case 'bg': { const Y = may ? [13, 38, 63, 88] : [10, 30, 50, 70, 90], r = may ? [12.6, 12.6, 12.6, 12.6] : [10.6, 9.6, 10.8, 9.6, 10.6]; return [{ d: Y.map((y, i) => { const x = X.qc(y) + g.q / 2, q = r[i]!; return `M${n(x - q)} ${y}a${q} ${q} 0 1 0 ${n(q * 2)} 0a${q} ${q} 0 1 0 ${n(-q * 2)} 0Z`; }).join('') }]; }
      case 'bin': { const N = may ? 4 : 5, h = 100 / N; let s = ''; for (let i = 0; i < N; i++) { const y = i * h, x0 = X.qc(y + h / 2) - g.q * .14, x1 = X.qo(y + h / 2) + g.q * .14; s += P([[x0, y], [x1, y], [x1, y + h + .2], [x0, y + h + .2]]); } return [{ d: s }]; }
      case 'chz': { const N = may ? 5 : 7, d = 100 / N, e = may ? .3 : .27, a: N2[] = [[X.qc(0), 0], [X.qo(0), 0]]; for (let i = 0; i < N; i++) { const k = i % 2 ? .46 : .68, y0 = d * (i + .5 - e / 2), y1 = d * (i + .5 + e / 2); a.push([X.qo(y0), y0], [X.qo(y0) - g.q * k, y0], [X.qo(y1) - g.q * k, y1], [X.qo(y1), y1]); } a.push([X.qo(100), 100], [X.qc(100), 100]); return [{ d: P(a) }]; }
      case 'ren': { const w = Math.max(1.5, g.s * .92), dy = g.q * K / 2, y0 = 42, z = w; return [{ d: boylab(g, 0, 100) + P([[X.qc(z) + z * 1.17, z], [X.qo(z) - z * 1.17, z], [X.qo(y0 - dy / 2) - z * 1.17, y0 - dy / 2 + z * .4], [X.qc(y0 + dy / 2) + z * 1.17, y0 + dy / 2 - z * .4]]), teshik: true }]; }
      case 'ys': return ysQism(g, may);
      case 'dk': {   // rang yelpigʻichi: kattada uch ton, kichikda ikki ton (uchtasi 1 px ga tushib, xira boʻlib qoladi)
        const T: [number, number, number][] = may ? [[-.04, .52, 1], [.62, 1.12, .5]] : [[0, .307, 1], [.347, .653, .6], [.693, 1, .28]];
        return T.map(([u0, u1, o]) => ({ d: boylab(g, 0, 100, u0, u1), o }));
      }
    }
  };
  return { siyoh, rang: R() };
}
function ysQism(g: G, may: boolean): Qism[] {
  // gorizontallar: balandlashgan sari zichlashadi — nishab tiklashadi
  const X = chet(g), Y = may ? [0, 9, 21, 39, 64, 100] : [0, 6, 13.5, 23, 35, 50.5, 71, 100], e = may ? 4.4 : 2.4, q = may ? 5 : 4;
  const d = Y.slice(1).map((y1, i) => { const a = Y[i]! + (i ? e / 2 : 0), b = y1 - (i === Y.length - 2 ? 0 : e / 2), ab = i ? q : 0, bb = i === Y.length - 2 ? 0 : q; const xa0 = X.qc(a), xa1 = X.qo(a), xb0 = X.qc(b), xb1 = X.qo(b);
    return `M${n(xa0)} ${n(a)}Q${n((xa0 + xa1) / 2)} ${n(a + ab)} ${n(xa1)} ${n(a)}L${n(xb1)} ${n(b)}Q${n((xb0 + xb1) / 2)} ${n(b + bb)} ${n(xb0)} ${n(b)}Z`; }).join('');
  return [{ d }];
}
/** Belgi 48 × 48 maydonda turadi */
export const RAM = 'translate(2 2.75) scale(.4253)';
/** Material rangi: kunduzgi va tungi (tunda ochroq — ingichka boʻlaklari yoʻqolib ketmasin). Master reja — siyoh */
export const BELGI_RANG: Record<BelgiId, readonly [string, string]> = {
  mr: ['var(--ink,var(--fg))', 'var(--ink,var(--fg))'], ks: ['#4c5bd4', '#8290f2'], joy: ['#c0643a', '#dd8a63'], bg: ['#4f8a3a', '#7ab564'], ys: ['#0f8aa0', '#3fb3c8'],
  chz: ['#8b4a9c', '#bb82cb'], dk: ['#0f8a7e', '#3fb5a8'], ren: ['#c08a1e', '#dba63e'], bin: ['#c2416b', '#dc6a90'],
};
/** Material qanday yigʻiladi: qaysi tomondan va necha boʻlakda (0 — uzluksiz): yoʻl yuriladi, daraxtlar birma-bir, qavat va qatlamlar pastdan */
export const BELGI_HARAKAT: Record<BelgiId, readonly ['tepa' | 'tag', number]> = {
  mr: ['tepa', 0], ks: ['tepa', 0], joy: ['tag', 3], bg: ['tepa', 4], ys: ['tag', 5], chz: ['tepa', 5], dk: ['tepa', 0], ren: ['tag', 0], bin: ['tag', 4],
};
