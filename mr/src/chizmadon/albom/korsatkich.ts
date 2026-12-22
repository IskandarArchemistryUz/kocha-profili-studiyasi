/**
 * Albom (TIA): «Koʻrsatkichlar» sahifasi (17.12, albom kanvasidagi 14-sahifa, egasi «ok» degan uslubda).
 * Chapda qisqa matn va hudud balansi; oʻngda butun mavze aksonometriyasi — qavat guruhlari va bogʻcha chiqarma yozuvlar bilan;
 * pastda «Meʼyorga mos emas» izohlari va uchta klassik TIK jadvali (meʼyorga yetmagan qator — yuqori indeks raqami).
 * Raqamlar Lab hisobidan: core/tep.tepRows, meʼyor tekshiruvi (Result), core/sheet.balanceRows.
 */
import { tf } from '../../i18n';
import type { TepRow } from '../../core/tep';
import type { BalanceRow } from '../../core/sheet';
import { INK, MUT, PH, PW, n2, num, tx, tw, para, ktable, lead, hit, lineBoxes, type Box } from './uslub';
import { siteAxo, type AxoIn } from './axo';

export interface KRule { id: string; title: string; status: string; value?: number; digits?: number; unit?: string; limit?: string; clause?: string; doc?: string }
export interface KorIn { tep: TepRow[]; rules: KRule[]; bal: BalanceRow[]; axo: AxoIn | null }

/** meʼyor qoidasi → TIK qatori (yuqori indeks shu qatorga qoʻyiladi) */
const LINK: Record<string, string> = {
  'housing-82': 'Uy-joy fondi zichligi', school: 'Maktab oʻrinlari (binosi bor parsellar)', mtm: 'MTM oʻrinlari (binosi bor parsellar)',
  'green-36': 'Yashil zona, kishi boshiga', parking: 'Avtoturargoh taʼminoti', 'density-84': 'Aholi zichligi', 'umn-66': 'UMN (66-band, turar joy uchastkalari)',
  'green-86': 'Yashillik darajasi (86-band)', 'play-89': 'Hovli maydonchalari',
};
/** uch jadval: sarlavha va TIK qatorlari (Lab nomi; «  » — ichki qator); uchinchisiga xizmat radiusi qatorlari (hisoblangan boʻlsa) qoʻshiladi */
const COLS: [string, string[]][] = [
  ['Qurilish', ['Uchastka maydoni', 'Binolar (seksiyalar) soni', 'Qurilish dogʻi', 'Qurilish zichligi (GSI)', 'Umumiy qavatlar maydoni (GFA, yer usti)', '  Turar joy GFA', '  Noturar GFA', 'FAR (brutto, butun uchastka)', 'UMN (66-band, turar joy uchastkalari)', 'Oʻrtacha qavatlar']],
  ['Turar joy va aholi', ['Kvartiralar soni', '  1 xonali', '  2 xonali', '  3 xonali', '  4 xonali', 'Kvartiralar umumiy maydoni (netto)', 'Oʻrtacha kvartira (netto)', 'Aholi', 'Aholi zichligi', 'Uy-joy fondi zichligi', 'Ish oʻrinlari (taxmin)']],
  ['Ijtimoiy, yashil, transport', ['Maktab oʻrinlari (binosi bor parsellar)', 'MTM oʻrinlari (binosi bor parsellar)', 'Yashil zona, kishi boshiga', 'Hovli maydonchalari', 'Hovlilar maysasi', 'Hovli daraxtlari', 'Yashillik darajasi (86-band)', 'Avtoturargoh taʼminoti']],
];
/** jadval katagiga sigʻmaydigan uzun TIK nomlari — qisqa nomi (mavjud tarjima kalitlari) */
const SHORT: Record<string, string> = { 'Maktab oʻrinlari (binosi bor parsellar)': 'Maktab oʻrinlari', 'MTM oʻrinlari (binosi bor parsellar)': 'MTM (bogʻcha) oʻrinlari' };
const DEC: Record<string, number> = { ga: 2, '%': 1, '': 2, qavat: 1, 'm²/kishi': 1 };
const fmt = (r: TepRow, tr: (s: string) => string): string => {
  if (typeof r.v !== 'number') return r.v == null ? '—' : tr(String(r.v));
  const d = r.unit === 'm²' && Math.abs(r.v) < 100 && !Number.isInteger(r.v) ? 1 : (DEC[r.unit] ?? 0);
  return num(r.v, d);
};

export function korPage(K: KorIn, tr: (s: string) => string): string {
  const o: string[] = [], row = (n: string) => K.tep.find(r => r.name === n), v = (n: string) => { const r = row(n); return typeof r?.v === 'number' ? r.v : null; };
  // jadvaldagi qatorga bogʻlangan izohlar oldin (jadval tartibida) — ular sahifaga albatta sigʻsin; qolganlari keyin
  const ORD = COLS.flatMap(c => c[1].map(n => n.trim())), pos = (r: KRule) => { const t = LINK[r.id]; const i = t ? ORD.indexOf(t) : -1; return i < 0 ? 1e3 : i; };
  const fails = K.rules.filter(r => r.status === 'fail').map((r, i) => ({ r, i })).sort((a, b) => pos(a.r) - pos(b.r) || a.i - b.i).map(x => x.r);
  const LW = 300, RX = 330, RW = PW - RX;
  /* chap: matn */
  const ha = v('Uchastka maydoni'), nb = v('Binolar (seksiyalar) soni'), na = v('Kvartiralar soni'), pop = v('Aholi'), far = v('FAR (brutto, butun uchastka)'), af = v('Oʻrtacha qavatlar');
  const parts: string[] = [];
  if (ha != null && nb != null) parts.push(na != null && pop != null ? tf(tr('${ha} ga uchastkada ${b} bino, ${x} xonadon va ${p} kishi.'), { ha: num(ha, 2), b: num(nb), x: num(na), p: num(pop) }) : tf(tr('${ha} ga uchastkada ${b} bino.'), { ha: num(ha, 2), b: num(nb) }));
  if (far != null && af != null) parts.push(tf(tr('Zichlik koeffitsiyenti ${f}, oʻrtacha ${q} qavat.'), { f: num(far, 2), q: num(af, 1) }));
  parts.push(fails.length ? tf(tr('${n} koʻrsatkich meʼyorga mos emas: ular jadvalda raqam bilan belgilangan.'), { n: fails.length }) : tr('Hisoblangan koʻrsatkichlar meʼyorga mos.'));
  const L = para(0, 0, LW, parts.join(' '), { fs: 13, lh: 19 }); o.push(L.svg);
  /* chap: hudud balansi */
  let ly = Math.max(L.h + 28, 132);
  if (K.bal.length) {
    const site = K.bal[0]?.v ?? 0, rows = K.bal.map(b => [b.t, num(b.v ?? 0, 2), site > 0 ? num(((b.v ?? 0) / site) * 100, 1) : '']);
    const T = ktable(0, ly, LW, tr('Hudud balansi'), rows, { heads: [tr('ga'), '%'], c3: 44, ink2: true, bold: K.bal.map((b, i) => (b.b ? i : -1)).filter(i => i >= 0) }); o.push(T.svg); ly += T.h + 8;
  }
  /* oʻng: aksonometriya va chiqarma yozuvlar */
  const AH = 400, axId = 'kor' + Math.random().toString(36).slice(2, 7);
  if (K.axo) {
    const A = siteAxo(K.axo, RW - 40, AH - 40, axId), ox = RX + 20 + (RW - 40 - A.w) / 2, oy = 22 + (AH - 40 - A.h) / 2;
    o.push(`<g transform="translate(${n2(ox)} ${n2(oy)})">${A.svg}</g>`);
    const roofs = A.roof.map(p => [p[0] + ox, p[1] + oy] as [number, number]), boxes: Box[] = A.box.map(b => ({ x0: b.x0 + ox, y0: b.y0 + oy, x1: b.x1 + ox, y1: b.y1 + oy })), edge = lineBoxes(A.edge.map(p => [p[0] + ox, p[1] + oy] as [number, number]), 2);
    // qavat guruhlari: turar joy binolari qavati boʻyicha; eng koʻp 3 guruh + eng baland, bogʻcha alohida
    const by = new Map<number, number[]>();
    K.axo.blds.forEach((b, i) => { if (!b.soc && b.res !== false && b.fl) by.set(b.fl, [...(by.get(b.fl) ?? []), i]); });
    const gs = [...by.entries()].sort((a, b) => b[1].length - a[1].length), pick = gs.slice(0, 3);
    const top = [...by.keys()].sort((a, b) => b - a)[0];
    if (top != null && !pick.some(g => g[0] === top)) pick.push([top, by.get(top)!]);
    const labs: { idx: number[]; l1: string; l2: string }[] = pick.sort((a, b) => b[0] - a[0]).map(([fl, idx]) => ({ idx, l1: tf(tr('${n} qavat'), { n: fl }), l2: idx.length > 1 ? tf(tr('${n} bino'), { n: idx.length }) : '' }));
    const soc = K.axo.blds.map((b, i) => (b.soc ? i : -1)).filter(i => i >= 0);
    if (soc.length) { const mb = v('MTM oʻrinlari (binosi bor parsellar)'); labs.push({ idx: soc, l1: tf(tr('Bogʻcha, ${n} qavat'), { n: K.axo.blds[soc[0]].fl ?? 1 }), l2: mb != null ? tf(tr('${n} oʻrin'), { n: num(mb) }) : '' }); }
    const placed: Box[] = [], X0 = RX, X1 = PW, Y0 = 0, Y1 = AH;
    for (const lb of labs) {
      const w = Math.max(tw(lb.l1, 10, 500), tw(lb.l2, 9)) + 4;
      let best: { s: number; ax: number; ay: number; x: number; y: number; a: 'start' | 'end' } | null = null;
      for (const i of lb.idx) {
        const [ax, ay] = roofs[i];
        for (let y = 12; y <= Y1 - 22; y += 8) for (const a of ['start', 'end'] as const) {
          if (Math.abs(y + 4 - ay) < 10) continue;
          const x = a === 'start' ? ax + 8 : ax - 8, bx: Box = a === 'start' ? { x0: x - 2, y0: y - 11, x1: x + w, y1: y + 17 } : { x0: x - w, y0: y - 11, x1: x + 2, y1: y + 17 };
          let s = 0;
          if (bx.x0 < X0 || bx.x1 > X1 || bx.y0 < Y0 || bx.y1 > Y1) s += 1000;
          for (const p of placed) if (hit(bx, p, 6)) s += 200;
          for (const b of boxes) if (hit(bx, b)) { const ov = (Math.min(bx.x1, b.x1) - Math.max(bx.x0, b.x0)) * (Math.min(bx.y1, b.y1) - Math.max(bx.y0, b.y0)); s += ov / 40; }
          for (const e of edge) if (hit(bx, e)) s += 25;   // asos chizigʻi matn ustidan oʻtmasin
          // chiqarma chizigʻi boshqa yorliqni kesmasin
          for (const p of placed) if (ax > p.x0 && ax < p.x1 && Math.min(ay, y) < p.y1 && Math.max(ay, y) > p.y0) s += 150;
          s += Math.abs(ay - y) / 30;
          if (!best || s < best.s) best = { s, ax, ay, x, y, a };
        }
      }
      if (!best) continue;
      placed.push(best.a === 'start' ? { x0: best.x - 2, y0: best.y - 11, x1: best.x + w, y1: best.y + 17 } : { x0: best.x - w, y0: best.y - 11, x1: best.x + 2, y1: best.y + 17 });
      o.push(lead(best.ax, best.ay, best.x, best.y, lb.l1, lb.l2, best.a));
    }
    o.push(tx(PW, AH + 4, tr('Aksonometriya janubi-gʻarbdan.') + (soc.length ? ' ' + tr('Bogʻcha va uning parseli sariq.') : ''), { fs: 9.5, c: MUT, a: 'end' }));
  }
  /* pastda: meʼyorga mos emas (loyiha qiymati va meʼyor) + 3 jadval */
  const TY = AH + 26, nOf = new Map<string, number>();
  fails.forEach((f, i) => { const t = LINK[f.id]; if (t && !nOf.has(t)) nOf.set(t, i + 1); });
  if (fails.length) {
    o.push(tx(0, TY + 11, tr('Meʼyorga mos emas'), { fs: 11, w: 600 }) + `<line x1="0" y1="${n2(TY + 17)}" x2="${LW}" y2="${n2(TY + 17)}" stroke="${INK}" stroke-width=".8"/>`);
    let yy = TY + 24;
    for (let i = 0; i < fails.length; i++) {
      // «Uy-joy fondi zichligi: 9 355 m²/ga, meʼyor 4 200–6 000. 82-band» — ikki qatordan oshsa band raqami tushiriladi
      const f = fails[i], u = f.unit ? ' ' + tr(f.unit) : '';
      const head = tr(f.title) + (f.value != null && Number.isFinite(f.value) ? `: ${num(f.value, f.digits ?? 0)}${u}` : '') + (f.limit ? `, ${tf(tr('meʼyor ${r.limit}'), { 'r.limit': f.value != null ? f.limit : f.limit + u })}` : '');
      const cl0 = (f.clause ?? '').split(/[;(]/)[0].trim(), cl = /^\d/.test(cl0) ? cl0 : '';   // bandi yoʻq qoida («qizil chiziq ichida…») — manbasiz
      let P = para(14, yy, LW - 14, head + (cl ? `. ${tr(cl)}` : ''), { fs: 9.5, lh: 12.5 });
      if (P.h > 25) P = para(14, yy, LW - 14, head, { fs: 9.5, lh: 12.5 });
      if (yy + P.h > PH + 6) { o.push(tx(14, yy + 10, tf(tr('va yana ${n} ta'), { n: fails.length - i }), { fs: 9.5, c: MUT })); break; }
      o.push(tx(0, yy + 9.5, String(i + 1), { fs: 9.5, c: MUT }) + P.svg);
      yy += P.h + 5;
    }
  }
  const gap = 24, cw = (RW - 2 * gap) / 3;
  COLS.forEach(([title, names], ci) => {
    const rows: (string | number | undefined)[][] = [];
    const list: [boolean, TepRow][] = names.flatMap(nm => { const r = row(nm.trim()); return r ? [[nm.startsWith('  '), r] as [boolean, TepRow]] : []; });
    if (ci === 2) for (const r of K.tep) if (r.g === 'Xizmatlar') list.push([false, r]);
    const sub: number[] = [];
    for (const [sb, r] of list.slice(0, 11)) { if (sb) sub.push(rows.length); rows.push([tr(SHORT[r.name] ?? r.name), r.unit ? tr(r.unit) : '', fmt(r, tr), nOf.get(r.name)]); }
    if (rows.length) o.push(ktable(RX + ci * (cw + gap), TY, cw, tr(title), rows, { c3: 56, sub }).svg);
  });
  return o.join('');
}
