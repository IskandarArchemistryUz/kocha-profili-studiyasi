/**
 * 11.12 (albom tekshiruvi 9-A, egasi 14:14): iqtisodiyot varaqlarining yon ustuni — «Hisob uchun boshlangʻich maʼlumotlar».
 * Usul, manba belgilari (M/P/F), ishonch va dastur matnlari mijoz albomida yoʻq; oʻrniga — loyiha qaysi qiymatlar bilan hisoblangani
 * (sotuv narxlari, turargoh ulushi, yer toʻlovi, sotuv xarajati, soliq, QQS, kurs) va «Smetaga kirmagan» roʻyxati.
 * Namuna qiymatlar shu yerda belgisiz koʻrinadi — mijoz oʻz raqamini aytishi mumkin; ogohlantirish ilovada (albomda emas).
 */
import { sp, priceC, uCur, bigUsd } from './costsheet';

export interface InputsIn {
  cur?: number;
  cls?: string;
  /** soʻm / m² */
  res?: { lo: number; hi: number } | null; com?: { lo: number; hi: number } | null;
  park?: { n: number; sold: number } | null;
  /** null — kiritilmagan va namuna yoʻq (yersiz foyda), 0 — hisobga olinmagan */
  land?: number | null;
  salesPct?: number | null; tax?: number | null; vatOn?: boolean;
  /** 11.12 (#1008): sotuvdagi QQS — null: xorij (qoʻllanmaydi) */
  vatSale?: { on: boolean; rate: number } | null;
  rate?: number; rateAt?: string; region?: number; target?: number | null;
  budget?: { investor: number; budget: number } | null;
  /** smetaga kirmagan bandlar (nomlari, tarjima qilinadi) */
  missing?: string[];
}

const n2 = (v: number) => (Math.round(v * 100) / 100).toString();
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const wrap = (s: string, w: number, fs: number): string[] => {
  const n = Math.max(8, Math.floor(w / (fs * 0.5))), out: string[] = []; let cur = '';
  for (const word of s.split(/\s+/)) { if (cur && (cur + ' ' + word).length > n) { out.push(cur); cur = word; } else cur = cur ? cur + ' ' + word : word; }
  if (cur) out.push(cur);
  return out;
};
const tf2 = (s: string, v: Record<string, unknown>) => s.replace(/\$\{(\w+)\}/g, (_m, e: string) => String(v[e]));
const bigS = (v: number, tr: (s: string) => string): string => { const a = Math.abs(v); return a >= 1e9 ? `${sp(v / 1e9, a >= 1e11 ? 0 : a >= 1e10 ? 1 : 2)} ${tr('mlrd soʻm')}` : `${sp(v / 1e6, a >= 1e8 ? 0 : 1)} ${tr('mln soʻm')}`; };

export function inputsSide(inp: InputsIn, tr: (s: string) => string, id = 'Boshlangich_malumotlar'): (x: number, y: number, w: number, yMax: number) => string {
  const INK = '#1d1d1b', MUT = '#6b6965', c = inp.cur;
  const B = (v: number) => (c ? bigUsd(v / c, tr) : bigS(v, tr));
  const rng = (p: { lo: number; hi: number }) => `${p.lo === p.hi ? priceC(p.lo, c) : `${priceC(p.lo, c)}–${priceC(p.hi, c)}`} ${uCur(c, tr)}/m²`;
  return (x: number, y: number, w: number, yMax: number): string => {
    const o: string[] = []; let yy = y + 3;
    const head = (s: string) => { if (yy > yMax) return; o.push(`<text x="${n2(x)}" y="${n2(yy)}" font-size="2.8" font-weight="700" fill="${INK}">${esc(s)}</text>`); yy += 4.6; };
    const kv = (k: string, v: string | string[]) => {
      if (yy + 5 > yMax) return;
      for (const q of wrap(k, w, 2.2)) { o.push(`<text x="${n2(x)}" y="${n2(yy)}" font-size="2.2" fill="${MUT}">${esc(q)}</text>`); yy += 2.9; }
      for (const q of (Array.isArray(v) ? v : [v]).flatMap(s => wrap(s, w, 2.6))) { o.push(`<text x="${n2(x)}" y="${n2(yy + 0.4)}" font-size="2.6" font-weight="700" fill="${INK}">${esc(q)}</text>`); yy += 3.5; }
      o.push(`<line x1="${n2(x)}" y1="${n2(yy - 1.6)}" x2="${n2(x + w)}" y2="${n2(yy - 1.6)}" stroke="#d8d6d0" stroke-width="0.12"/>`); yy += 1.8;
    };
    head(tr('Hisob uchun boshlangʻich maʼlumotlar'));
    if (inp.cls) kv(tr('Uy-joy sinfi'), tr(inp.cls));
    if (inp.res) kv(tr('Turar joy sotuv narxi'), rng(inp.res));
    if (inp.com) kv(tr('Tijorat maydoni sotuv narxi'), rng(inp.com));
    if (inp.park && inp.park.n > 0) kv(tr('Turargoh joylari'), tf2(tr('${n} joydan ${p} % sotiladi'), { n: sp(inp.park.n, 0), p: sp(inp.park.sold, 0) }));
    if (inp.land !== undefined) kv(tr('Yer toʻlovi'), inp.land ? B(inp.land) : tr('hisobga olinmagan'));
    if (inp.salesPct != null) kv(tr('Sotuv va reklama xarajati'), `${sp(inp.salesPct, inp.salesPct % 1 ? 1 : 0)} % ${tr('tushumdan')}`);
    if (inp.tax != null) kv(tr('Foyda soligʻi, %'), sp(inp.tax, 0));
    if (inp.vatOn !== undefined) kv(tr('QQS'), tr(inp.vatOn ? 'smetaga qoʻshilgan (12 %)' : 'narxlar QQS bilan'));
    if (inp.vatSale) kv(tr('QQS (sotuvdan)'), inp.vatSale.on ? `${sp(inp.vatSale.rate, 0)} %` : tr('hisobga olinmagan'));
    if (inp.target != null) kv(tr('Maqsad marja (foyda ÷ tushum), %'), sp(inp.target, 1));
    if (inp.rate) kv(tr('Dollar kursi, soʻm'), `${sp(inp.rate, Number.isInteger(inp.rate) ? 0 : 2)}${inp.rateAt ? ` · ${inp.rateAt.split('-').reverse().join('.')}` : ''}`);
    if (inp.region != null && inp.region !== 1) kv(tr('Hudud koeffitsiyenti'), sp(inp.region, 2));
    if (inp.budget && inp.budget.budget > 0) kv(tr('Majburiyatlar taqsimoti'), [`${tr('Investor ulushi')}: ${B(inp.budget.investor)}`, `${tr('Byudjet ulushi')}: ${B(inp.budget.budget)}`]);   // har ulush — oʻz qatorida
    const miss = [...new Set(inp.missing ?? [])];
    if (miss.length) {
      yy += 1.5; head(tr('Smetaga kirmagan'));
      for (const m of miss) for (const [i, q] of wrap(`${tr(m)}`, w - 3, 2.3).entries()) { if (yy > yMax) break; o.push(`<text x="${n2(x + (i ? 2.4 : 0))}" y="${n2(yy)}" font-size="2.3" fill="${INK}">${esc(i ? q : `— ${q}`)}</text>`); yy += 3.2; }
    }
    return `<g id="${id}">${o.join('')}</g>`;
  };
}
