import { describe, expect, it } from 'vitest';
import { boglar, etalon, hovli, yuza, type Maydon } from './bog_lib';
import { oqi, yuzaMm, type Yozuv } from './svg_lib';
import { mrCandidates } from '../../src/bogshunos/frommr';
import { buildAlbom, type AlbomSheet } from '../../src/bogshunos/albom';
import type { XY } from '../../src/bogshunos/types';

/**
 * Qabul sinovi: hovli albomi (22.12.2026, 3-bosqich «Albom va smeta»). Tahlildagi kamchiliklar: hovli 1:1 000 da varaqning 4 % ini egallaydi, kesimda uylar yoʻq,
 * shartli belgilarda rejada yoʻq narsa, ichki fayl nomi, bogʻ meʼyorlari hovliga qoʻllanadi, mazmunsiz varaqlar.
 * Oʻlchov chiqqan SVG ning oʻzidan olinadi (svg_lib.ts).
 */
const GOST = [100, 200, 400, 500, 800, 1000, 2000, 5000, 10000, 20000];   // GOST 2.302-68, 3- va 4-bandlar (kichraytirish masshtablari)
const REJA = { w: 277, h: 271 };   // chizma maydoni (mm): ramka ichida, oʻng ustundan qolgan joy, chetidan 8 mm
const RED = '#d62828';
const al = (H: Maydon, v: 'A' | 'B' | 'C' = 'B', til?: 'uz' | 'ru' | 'en'): AlbomSheet[] => buildAlbom({ site: H.site, data: H.data, C: H.C, A: H.A, cls: H.cls, D: H.DO, chosen: v, date: '22.12.2026', ...(til ? { til } : {}) } as Parameters<typeof buildAlbom>[0]);
const top = (a: AlbomSheet[], id: string) => a.find(s => s.id === id)!;
/** hudud chegarasi (qizil) varaqda — eng katta yuzali qizil yopiq chiziq */
const qizil = (svg: string) => oqi(svg).shakl.filter(s => s.stroke === RED && s.pts.length > 3 && s.reja).map(s => s.pts).sort((a, b) => yuzaMm(b) - yuzaMm(a))[0];
const burilgan = (r: XY[], deg: number): [number, number] => { const c = Math.cos(deg * Math.PI / 180), s = Math.sin(deg * Math.PI / 180), X = r.map(p => p[0] * c + p[1] * s), Y = r.map(p => -p[0] * s + p[1] * c); return [Math.max(...X) - Math.min(...X), Math.max(...Y) - Math.min(...Y)]; };

/** Reja varaqda necha daraja burilgan: hovli burchaklari varaqdagi qizil chiziq burchaklariga eng yaqin tushadigan burilish (simmetrik hovlida eng kichigi) */
function ogish(B: XY[], q: [number, number][], N: number): number {
  const m = (r: number[][]) => [r.reduce((s, p) => s + p[0], 0) / r.length, r.reduce((s, p) => s + p[1], 0) / r.length], orta = (r: number[][]) => { const X = r.map(p => p[0]), Y = r.map(p => p[1]); return [(Math.min(...X) + Math.max(...X)) / 2, (Math.min(...Y) + Math.max(...Y)) / 2]; }, c = m(B), k = 1000 / N, L: [number, number][] = [];
  for (let d = -180; d < 180; d++) { const cs = Math.cos(d * Math.PI / 180), sn = Math.sin(d * Math.PI / 180), Z = B.map(p => { const x = p[0] - c[0], y = p[1] - c[1]; return [(x * cs + y * sn) * k, -(y * cs - x * sn) * k]; }), a = orta(Z), b = orta(q); L.push([d, Z.reduce((s, z) => s + Math.min(...q.map(u => Math.hypot(z[0] - a[0] + b[0] - u[0], z[1] - a[1] + b[1] - u[1]))), 0) / Z.length]); }
  const e = Math.min(...L.map(l => l[1])); return L.filter(l => l[1] < e + 1).sort((a, b) => Math.abs(a[0]) - Math.abs(b[0]))[0][0];
}

const HOV: { f: string; id: string; name: string }[] = [];
for (const f of ['etalon-yt', 'etalon-mu', 'etalon-olmaota']) for (const c of mrCandidates(etalon(f)).filter(x => x.id.startsWith('hovli:'))) HOV.push({ f, id: c.id, name: `${f.slice(7)} ${c.name.replace('Hovli · ', '')}` });
const ulush: number[] = [];

describe('Hovli albomi', () => {
  it.each(HOV)('$name', async ({ f, id }) => {
    const H = await hovli(etalon(f), id), A = al(H), B = H.site.boundary, siteM2 = yuza([[B]]);
    // 1. bosh reja: standart masshtabning eng yirigi, varaqning katta qismi, shimol 90° dan ortiq burilmagan
    const q = qizil(top(A, 'bosh').svg), mm2 = yuzaMm(q), N = Math.sqrt(siteM2 / mm2) * 1000, st = GOST.find(g => Math.abs(g / N - 1) < 0.02);
    expect(st, `masshtab 1:${N.toFixed(0)} standartda yoʻq`).toBeTruthy();
    const yirik = GOST.filter(g => g < st!).at(-1), brk = B.map((p, i) => { const n = B[(i + 1) % B.length]; return Math.atan2(n[1] - p[1], n[0] - p[0]) * 180 / Math.PI; });
    if (yirik) for (const d of [0, 90, ...brk, ...brk.map(x => x + 90)]) { const [w, h] = burilgan(B, d); expect(w * 1000 / yirik <= REJA.w && h * 1000 / yirik <= REJA.h, `1:${yirik} ham sigʻardi (${d.toFixed(0)}°)`).toBe(false); }
    ulush.push(mm2 / (420 * 297));
    expect(Math.abs(ogish(B, q, N)), 'shimol ogʻishi').toBeLessThanOrEqual(90.5);
    // 2. har varaqda mazmun: 10 mm katakchalarning yarmidan koʻpi toʻla (kesim — choʻziq chizma, usti osmon: 30 %)
    for (const s of A) { const o = oqi(s.svg), W = 40, Hh = 29, g = new Uint8Array(W * Hh), bel = (x0: number, y0: number, x1: number, y1: number) => { for (let j = Math.max(0, Math.floor(y0 / 10)); j <= Math.min(Hh - 1, Math.floor(y1 / 10)); j++) for (let i = Math.max(0, Math.floor(x0 / 10)); i <= Math.min(W - 1, Math.floor(x1 / 10)); i++) g[j * W + i] = 1; };
      for (const t of o.matn) bel(t.x, t.y, t.x + t.w, t.y + t.h);
      for (const k of o.shakl) { if (!k.pts.length || k.fill === '#fff' || k.fill === '#ffffff') continue; const X = k.pts.map(p => p[0]), Y = k.pts.map(p => p[1]), x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y); if (x1 - x0 > 350 && y1 - y0 > 250 && !k.reja) continue; if (k.fill && k.fill !== 'none' && k.pts.length > 2) bel(x0, y0, x1, y1); else for (let i = 1; i < k.pts.length; i++) { const [p, r] = [k.pts[i - 1], k.pts[i]], n = Math.max(1, Math.ceil(Math.hypot(r[0] - p[0], r[1] - p[1]) / 5)); for (let z = 0; z <= n; z++) { const x = p[0] + (r[0] - p[0]) * z / n, y = p[1] + (r[1] - p[1]) * z / n; bel(x, y, x, y); } } }
      let n = 0; for (const v of g) n += v; expect(n / g.length, `${s.id}: varaqning ${(100 * n / g.length).toFixed(0)} % i toʻla`).toBeGreaterThan(s.id === 'kesim' ? 0.3 : 0.5); }
    // 3. shartli belgilar faqat rejada bor narsadan: belgining rangi chizmada ham uchraydi
    for (const s of A) { const o = oqi(s.svg), bor = new Set(o.shakl.filter(k => !k.leg).flatMap(k => [k.fill, k.stroke])); for (const k of o.shakl.filter(z => z.leg)) for (const c of [k.fill, k.stroke]) if (c && c !== 'none' && c !== '#fff' && c !== '#ffffff') expect(bor.has(c), `${s.id}: belgi rangi ${c} rejada yoʻq`).toBe(true); }
    // 4. ichki fayl nomi va bogʻ meʼyori hovlida chiqmaydi
    const m = A.flatMap(s => oqi(s.svg).matn.map(t => t.s)).join('\n');
    expect(m).not.toMatch(/AUTOCAD|\.dwg/i); expect(m).not.toMatch(/481|490|491|501-band|33-jadval|34-jadval|kishi\/kun|Tashrif|Bogʻ minimal|3,0 ga/); expect(m).not.toMatch(/Koʻl, kanal/);
    // 5. kesim: uylar kesilgan holda, balandligi qavatdan
    const K = top(A, 'kesim'); expect(K, 'kesim varagʻi').toBeTruthy(); const km = oqi(K.svg).matn.map(t => t.s).join('\n');
    if (H.C.uylar?.length) expect(km, 'kesimda uy yoʻq').toMatch(/\d+ qavat/); expect(km).toMatch(/A–A/); expect(km).toMatch(/M 1:(100|200|400|500|800|1 000)\b/);
  }, 60000);
  it('oʻrtacha hovli varaqning kamida 18 % ini egallaydi (oldin 4 %)', () => { expect(ulush.length).toBe(HOV.length); expect(ulush.reduce((a, b) => a + b, 0) / ulush.length).toBeGreaterThan(0.18); });
});

/** Yozuvlar bir-birining ustiga tushmaydi va ramkadan chiqmaydi (reja ichidagi raqamlardan tashqari) */
function toqnash(t: Yozuv[]): string[] {
  const q = t.filter(x => !x.reja && x.s.trim()), out: string[] = [];
  for (const x of q) if (x.x < 19.5 || x.x + x.w > 416 || x.y < 4.5 || x.y + x.h > 293) out.push(`ramkadan tashqari: «${x.s}»`);
  for (let i = 0; i < q.length; i++) for (let j = i + 1; j < q.length; j++) { const a = q[i], b = q[j], ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y); if (ox > 0.6 && oy > 0.2 * Math.min(a.h, b.h)) out.push(`«${a.s}» ustida «${b.s}»`); }
  return out;
}
/** Ekranda (Arial) va PDF da (DejaVu Sans Condensed) yozuv eni har xil: ikkalasi tekshiriladi */
const ustma = (A: AlbomSheet[], nom = ''): string[] => A.flatMap(s => [false, true].flatMap(pdf => toqnash(oqi(s.svg, pdf).matn).map(x => `${nom}${s.id}${pdf ? ' (PDF)' : ''}: ${x}`)));
describe('Yozuvlar ustma-ust tushmaydi', () => {
  it.each(['uz', 'ru', 'en'] as const)('%s', async til => {
    for (const [f, id] of [['etalon-yt', 'hovli:1'], ['etalon-yt', 'hovli:5'], ['etalon-olmaota', 'hovli:2'], ['etalon-mu', 'hovli:3'], ['etalon-olmaota', 'hovli:4'], ['etalon-olmaota', 'hovli:3']]) { const H = await hovli(etalon(f), id); expect(ustma(al(H, 'B', til), `${f} ${id} `)).toEqual([]); }
  }, 60000);
});

describe('Bogʻ albomi', () => {
  it.each(boglar().slice(0, 3))('$name: yozuvlar ustma-ust tushmaydi', ({ yukla }) => { const H = yukla(); for (const til of ['uz', 'ru', 'en'] as const) expect(ustma(al(H, 'B', til), `${til} `)).toEqual([]); }, 60000);
  it.each(boglar().slice(0, 3))('$name: belgilar rejada bor narsadan, ichki fayl nomi yoʻq', ({ yukla }) => {
    for (const s of al(yukla())) { const o = oqi(s.svg), m = o.matn.map(t => t.s).join('\n'); expect(m).not.toMatch(/AUTOCAD|\.dwg/i);
      const bor = new Set(o.shakl.filter(k => !k.leg).flatMap(k => [k.fill, k.stroke])); for (const k of o.shakl.filter(z => z.leg)) for (const c of [k.fill, k.stroke]) if (c && c !== 'none' && c !== '#fff' && c !== '#ffffff' && c !== '#77716c') expect(bor.has(c), `${s.id}: belgi rangi ${c} rejada yoʻq`).toBe(true); }
  }, 60000);
});
