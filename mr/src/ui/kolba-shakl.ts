/**
 * «Kolba» — Archemistry yuklanish belgisining shakli (egasi 22.12.2026 da toʻrt yechimdan tanladi). Sof funksiyalar: DOM yoʻq.
 * Logotip sirkul kabi ochiladi → yelkasidan yuqori qismi tiklanib, kimyo kolbasining boʻyniga aylanadi → tomchi tushgan sari suyuqlik koʻtariladi →
 * boʻyin yopiladi, suyuqlik qalin chiziqqa yigʻiladi — yana logotip. Harakatning oʻzi kolba.css da: faqat transform va opacity,
 * shuning uchun sahifa hisob bilan band boʻlsa ham belgi qotib qolmaydi.
 * Birlik — logotip birligi (103,45 × 100); sonlar logotipning oʻz konturidan.
 */
const K = 1.645, AL = Math.atan(1 / K), C = Math.cos(AL), S = Math.sin(AL), PX = 49.33, PY = 22.33, YER = 98.8;
type P = readonly [number, number];
const n = (v: number): number => Math.round(v * 100) / 100;
const yol = (a: readonly P[]): string => 'M' + a.map(p => `${n(p[0])} ${n(p[1])}`).join('L') + 'Z';

/** Kichik belgida ham chiziq 1,1 px dan ingichka boʻlmasin: s — tag va tepa chizigʻi, i — ingichka oyoq, q — qalin oyoq (gorizontal eni) */
export function qalinlik(px: number): { s: number; i: number; q: number; b: number } {
  const b = 100 / Math.max(8, px), k = (v: number, a: number, z: number): number => Math.max(a, Math.min(z, v));
  return { s: k(1.1 * b, 1.2, 5.2), i: k(1.5 * b, 4.8, 8.6), q: k(3.4 * b, 14.7, 20), b };
}
/** Suyuqlik sathi (y): ulush yuzaga mutanosib — konusning tagi keng, shuning uchun balandlik ildiz bilan olinadi. 0 → yer, 1 → 51 */
export function sath(p: number): number {
  const H = YER - 30.3, u = Math.max(0, Math.min(1, p));
  return n(YER - H * (1 - Math.sqrt(1 - u * (1 - ((51 - 30.3) / H) ** 2))));
}
/** Yelka nuqtalari (boʻyin buriladigan joy), boʻyin oʻqi va oyoqlarning haqiqiy qalinligi */
export function yelka(px: number) {
  const g = qalinlik(px), ti = g.i * C, tq = g.q * C, cx = PX + (g.i - g.q) / 4, hn = Math.max(5.6, 1.25 * g.b);
  const xi = cx - hn - ti / 2, xq = cx + hn + tq / 2;
  return { ...g, ti, tq, cx, xi, yi: PY + (PX - xi) * K, xq, yq: PY + (xq - PX) * K };
}

/** SVG ichi. id — clipPath nomlari takrorlanmasin; style — oʻlchamga bogʻliq harakat qiymatlari (svg ga qoʻyiladi) */
export function kolbaIchi(px: number, id: string): { ich: string; style: string; mayda: boolean } {
  const g = yelka(px), mayda = px < 40, lab = Math.max(2.7, g.s * 1.25);
  const chap = (y: number): number => PX - (y - PY) / K + g.i * .3, ong = (y: number): number => PX + (y - PY) / K - g.q * .3, uch = PY + K * .3 * (g.i + g.q) / 2;
  // oyoqlar: yelkadan yergacha qiya, yuqorisi — alohida toʻsin, boʻgʻini doira
  const past = (x: number, y: number, sg: 1 | -1, t: number, w: number): string => { const b = x + sg * (100 - y) / K; return yol([[x + C * t / 2, y - sg * S * t / 2], [b + w / 2, 100], [b - w / 2, 100], [x - C * t / 2, y + sg * S * t / 2]]); };
  const tosin = (y: number, t: number): string => { const L = n(y / C + t / 2 * Math.tan(AL) + 2); return `<path d="M${n(-t / 2)} ${-L}H${n(t / 2)}V0H${n(-t / 2)}Z"/>`; };
  const bogin = (x: number, y: number, t: number): string => `<circle cx="${n(x)}" cy="${n(y)}" r="${n(t / 2)}"/>`;
  const oyoq = (k: 1 | 2, x: number, y: number, t: number): string => `<g transform="translate(${n(x)} ${n(y)})"><g class="kb-u${k}">${tosin(y, t)}</g></g>`;
  // lab: ochiq holatda boʻyin ustida, yopiqda — logotipning tepa chizigʻi
  const lx0 = g.xi - g.ti / 2 - 3.4, lx1 = g.xq + g.tq / 2 + 3.4, le = lx1 - lx0, tx0 = g.xq - g.q / 2 - g.yq / K, tx1 = g.xi + g.i / 2 + g.yi / K, lm = (lx0 + lx1) / 2;
  const tx = n((tx0 + tx1) / 2 - lm), sx = (tx1 - tx0) / le, sy = g.s / lab;
  // suyuqlik: yuzasi yengil toʻlqin; tomchi tushganda yuza silkinadi (kb-sp — faqat sathdan yuqoriga chiqqan qismi koʻrinadi)
  const tolqin = (a: number, l: number, f: number): string => { const h = l / 2, x0 = -l - f; let d = `M${n(x0)} 110V0`; for (let k = 0; x0 + k * h < 112 + l; k++) d += `Q${n(x0 + (k + .5) * h)} ${k % 2 ? 2 * a : -2 * a} ${n(x0 + (k + 1) * h)} 0`; return `${d}V110Z`; };
  const amp = mayda ? 6 : 3.1, silk = 'M-50 0' + Array.from({ length: 21 }, (_, k) => `L${-50 + k * 5} ${n(-amp * Math.cos(2 * Math.PI * k / 20))}`).join('') + 'L50 0Z';
  const R = mayda ? 7 : 3.3, tomchi = `M0 ${n(-1.9 * R)}C${n(.35 * R)} ${n(-1.05 * R)} ${R} ${n(-.55 * R)} ${R} 0A${R} ${R} 0 1 1 ${-R} 0C${-R} ${n(-.55 * R)} ${n(-.35 * R)} ${n(-1.05 * R)} 0 ${n(-1.9 * R)}Z`;
  const belgi = (q: number, k: number): string => { const y = sath(q), x = PX - (y - PY) / K + g.i / 2 - .4, l = k % 2 ? 9.5 : 6, h = Math.max(.9, .85 * g.b) / 2; return yol([[x + h / K, y - h], [x + l, y - h], [x + l, y + h], [x - h / K, y + h]]); };
  const shkala = mayda ? '' : [.25, .5, .75, 1].map((q, k) => belgi(q, k)).join(''), oq = mayda ? '' : [.25, .5, .75].map((q, k) => `<path class="kb-p kb-q${k + 1}" d="${belgi(q, k)}"/>`).join('');
  const pufak = mayda ? '' : [[40, 1.3], [55, 1.6], [47, 1.1], [60, 1.4]].map(([x, r], k) => `<g transform="translate(${x} 0)"><circle class="kb-p kb-b kb-b${k + 1}" r="${r}"/></g>`).join('');
  const ich = `<defs><clipPath id="${id}a"><path d="${yol([[chap(uch), uch], [ong(99.5), 99.5], [chap(99.5), 99.5]])}"/></clipPath><clipPath id="${id}b"><path d="M-40 0H150V80H-40Z"/></clipPath><clipPath id="${id}c"><path d="M0-90H240V190H0Z"/></clipPath></defs>`
    + (mayda ? '' : `<path class="kb-k kb-sh" d="${shkala}"/>`)
    + `<g clip-path="url(#${id}a)"><g transform="translate(${n(g.cx)} 28)"><g class="kb-su" clip-path="url(#${id}c)"><g class="kb-su2"><g transform="translate(${n(-g.cx)} -28)">`
    + `<g class="kb-l kb-w">${mayda ? '' : `<path class="kb-w2" d="${tolqin(1.5, 62, 21)}"/>`}<path class="kb-w1" d="${tolqin(mayda ? 1.6 : .85, 74, 0)}"/><g transform="translate(${n(PX + .15 * (g.i - g.q))} .2)"><path class="kb-sp" d="${silk}"/></g></g>${pufak}</g></g></g></g></g>`
    + (mayda ? '' : `<g class="kb-sh">${oq}</g>`)
    + `<g transform="translate(${n(g.cx)} 0)"><path class="kb-w kb-tom" d="${tomchi}"/></g>`
    + `<g class="kb-o"><path d="${past(g.xi, g.yi, -1, g.ti, g.i)}"/>${bogin(g.xi, g.yi, g.ti)}<g class="kb-ch"><path d="${past(g.xq, g.yq, 1, g.tq, g.q)}"/>${bogin(g.xq, g.yq, g.tq)}</g>`
    + `<g class="kb-t" clip-path="url(#${id}b)"><g class="kb-t2">${oyoq(1, g.xi, g.yi, g.ti)}<g class="kb-ch">${oyoq(2, g.xq, g.yq, g.tq)}</g></g></g>`
    + `<g class="kb-lb"><g transform="translate(${n(lm)} 9)"><path class="kb-lab" d="M${n(-le / 2)} 0H${n(le / 2)}V${n(lab)}H${n(-le / 2)}Z"/></g></g><path class="kb-tag" d="M0 ${n(100 - g.s)}H103.5V100H0Z"/></g>`;
  return { ich, mayda, style: `--kb-lx:${tx}px;--kb-lx2:${n(tx / 2)}px;--kb-sx:${n(sx)};--kb-sx2:${n((1 + sx) / 2)};--kb-sy:${n(sy)};--kb-sy2:${n((1 + sy) / 2)}` };
}
