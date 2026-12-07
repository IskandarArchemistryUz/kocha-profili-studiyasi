/**
 * «SWOT tahlili» varagʻi (04.12.2026). Hisob — `core/swot.ts`; uslub — «Moliyaviy natija» bilan bir xil:
 *  sarlavha xabar beradi, 2 × 2 kvadrant (har bandda — fakt va raqam, ostida manba va pul oqibati), pastda «Hal qilinadigan masalalar».
 */
import type { SheetInner } from './sheet';
import { SWOT_NAME, type Swot, type SwotItem, type SwotQ } from './swot';
import { inset } from './costsheet';

const n2 = (v: number) => (Math.round(v * 100) / 100).toString();
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const tf2 = (s: string, v: Record<string, unknown> = {}) => s.replace(/\$\{(\w+)\}/g, (_m, e: string) => String(v[e] ?? ''));
const wrap = (s: string, w: number, fs: number): string[] => { const n = Math.max(8, Math.floor(w / (fs * 0.5))), out: string[] = []; let cur = ''; for (const word of s.split(/\s+/)) { if (cur && (cur + ' ' + word).length > n) { out.push(cur); cur = word; } else cur = cur ? cur + ' ' + word : word; } if (cur) out.push(cur); return out; };
const INK = '#1d1d1b', MUT = '#6b6965', RULE = '#d8d6d0';
/** kvadrant belgisi: ichki (S, W) — toʻq kulrang, tashqi (O, T) — och; ijobiy — koʻk, salbiy — toʻq sariq (matn bilan birga, rang yolgʻiz emas) */
const QCOL: Record<SwotQ, string> = { S: '#2a78b5', W: '#d0692e', O: '#2a78b5', T: '#d0692e' };

export type SwotSheetIn = Swot | { err: string } | null;
export const swotText = (x: SwotItem, tr: (s: string) => string) => (x.user ? x.t : tf2(tr(x.t), Object.fromEntries(Object.entries(x.p ?? {}).map(([k, v]) => [k, /[a-zʻʼ]/i.test(v) ? tr(v) : v]))));

export function swotSheet(inp: SwotSheetIn, tr: (s: string) => string): SheetInner {
  const name = 'SWOT tahlili';
  const msg = (t: string): SheetInner => ({ label: 'M —', name, body: (vx, vy, vw, vh) => `<text id="Swot_izoh" x="${n2(vx + vw / 2)}" y="${n2(vy + vh / 2)}" font-size="5" text-anchor="middle" fill="${MUT}">${esc(tr(t))}</text>` });
  if (!inp) return msg('Hisoblanadigan hajm yoʻq: avval bino yoki koʻcha joylang.');
  if ('err' in inp) return msg(inp.err);
  const S = inp;
  const T = (x: number, y: number, s: string, fs: number, q: { a?: 'start' | 'end'; b?: boolean; c?: string } = {}) => `<text x="${n2(x)}" y="${n2(y)}" font-size="${n2(fs)}"${q.a === 'end' ? ' text-anchor="end"' : ''}${q.b ? ' font-weight="700"' : ''} fill="${q.c ?? INK}">${esc(s)}</text>`;
  const hr = (x1: number, x2: number, y: number, c = RULE, w = 0.2) => `<line x1="${n2(x1)}" y1="${n2(y)}" x2="${n2(x2)}" y2="${n2(y)}" stroke="${c}" stroke-width="${w}"/>`;
  const body = (vx: number, vy: number, vw: number, vh: number): string => {
    const o: string[] = [], n = (k: SwotQ) => S.q[k].length;
    o.push('<g id="Swot_sarlavha">',
      T(vx, vy + 5.2, tf2(tr('SWOT: ${s} kuchli va ${o} imkoniyat · ${w} zaif va ${t} tahdid'), { s: n('S'), o: n('O'), w: n('W'), t: n('T') }), 5, { b: true }),
      T(vx, vy + 10, tr('Lab faktlaridan: hisob va tahlil varaqlari; har bandda manba va pul oqibati') + (S.missing?.length ? ' · ' + tf2(tr('hisoblanmagan: ${a}'), { a: S.missing.map(x => tr(x)).join(', ') }) : ''), 2.7, { c: MUT }),
      hr(vx, vx + vw, vy + 13, INK, 0.35), '</g>');
    const gy = vy + 17, issH = S.issues.length ? 8 + S.issues.length * 5.2 : 0, gh = (vh - (gy - vy) - issH - 6) / 2, gw = (vw - 8) / 2;
    const quad = (k: SwotQ, x: number, y: number) => {
      o.push(`<g id="Swot_${k}">`, `<rect x="${n2(x)}" y="${n2(y)}" width="1.2" height="5" fill="${QCOL[k]}"/>`, T(x + 3, y + 4, `${k} · ${tr(SWOT_NAME[k])}`, 3.2, { b: true }),
        T(x + gw, y + 4, tr(k === 'S' || k === 'W' ? 'ichki — loyiha va uchastka' : 'tashqi — bozor, tabiat, meʼyor'), 2.1, { a: 'end', c: MUT }), hr(x, x + gw, y + 6.4, INK, 0.25));
      let yy = y + 10.5;
      if (!S.q[k].length) o.push(T(x, yy, tr('Lab maʼlumotida band yoʻq — oʻzingiz qoʻshing'), 2.4, { c: MUT }));
      for (const it of S.q[k]) {
        const lines = wrap(swotText(it, tr), gw - 6, 2.6);
        if (yy + lines.length * 3.6 + 3 > y + gh) break;
        o.push(`<g data-swot="${it.k}">`, `<circle cx="${n2(x + 1)}" cy="${n2(yy - 0.9)}" r="0.6" fill="${QCOL[k]}"/>`);
        lines.forEach((l, i) => o.push(T(x + 3.5, yy + i * 3.6, l, 2.6)));
        yy += lines.length * 3.6;
        o.push(T(x + 3.5, yy - 0.4, `${tr(it.src)}${it.money ? ` → ${tr(it.money)}` : ''}`, 2, { c: MUT }), '</g>');
        yy += 4.2;
      }
      o.push('</g>');
    };
    quad('S', vx, gy); quad('W', vx + gw + 8, gy); quad('O', vx, gy + gh); quad('T', vx + gw + 8, gy + gh);
    o.push(`<line x1="${n2(vx + gw + 4)}" y1="${n2(gy)}" x2="${n2(vx + gw + 4)}" y2="${n2(gy + 2 * gh - 2)}" stroke="${RULE}" stroke-width="0.2"/>`, hr(vx, vx + vw, gy + gh - 2, RULE, 0.2));
    if (S.issues.length) {
      let y = vy + vh - issH + 2;
      o.push('<g id="Swot_masalalar">', hr(vx, vx + vw, y - 2, INK, 0.3), T(vx, y + 2.6, tr('Hal qilinadigan masalalar'), 3, { b: true }), T(vx + vw, y + 2.6, tr('zaif tomon yoki tahdid → qaysi satrga taʼsir qiladi'), 2.1, { a: 'end', c: MUT }));
      y += 7;
      S.issues.forEach((it, i) => { o.push(`<g data-issue="${it.k}">`, T(vx, y, `${i + 1}.`, 2.5, { b: true }), T(vx + 5, y, wrap(swotText(it, tr), vw * 0.62, 2.5)[0], 2.5), T(vx + vw, y, tr(it.money ?? ''), 2.4, { a: 'end', c: MUT }), hr(vx, vx + vw, y + 1.6, '#ecebe7', 0.12), '</g>'); y += 5.2; });
      o.push('</g>');
    }
    return o.join('');
  };
  const side = (x: number, y: number, w: number, yMax: number): string => {
    const o: string[] = []; let yy = y + 3;
    const head = (s: string) => { o.push(`<text x="${n2(x)}" y="${n2(yy)}" font-size="2.8" font-weight="700" fill="${INK}">${esc(s)}</text>`); yy += 4.4; };
    const line = (s: string, fs = 2.4, col = INK) => { for (const q of wrap(s, w, fs)) { if (yy > yMax) return; o.push(`<text x="${n2(x)}" y="${n2(yy)}" font-size="${fs}" fill="${col}">${esc(q)}</text>`); yy += fs * 1.45; } };
    head(tr('Usul'));
    line(tr('Kuchli va zaif tomonlar — uchastka va loyihaning oʻzi; imkoniyat va tahdid — tashqi omillar. Loyiha qarori imkoniyat emas.'));
    line(tr('Chegaralar meʼyordan, meʼyor boʻlmasa — Lab qoidasidan; maʼlumoti yoʻq omil chiqmaydi.'));
    if (S.hidden) line(tf2(tr('${n} band foydalanuvchi tomonidan yashirilgan.'), { n: S.hidden }), 2.3, MUT);
    yy += 2;
    line(tr('Konsepsiya bosqichidagi baho; smeta va baholash hujjati emas. Diskontlash (NPV, IRR) qilinmagan.'), 2.2, MUT);
    return `<g id="Swot_izohlar">${o.join('')}</g>`;
  };
  return { label: 'M —', name, body: inset(body), side };
}

/** Excel «SWOT» varagʻi */
export function swotXlsxRows(S: Swot, tr: (s: string) => string = s => s): { rows: (string | number)[][]; bold: number[] } {
  const rows: (string | number)[][] = [[tr('Kvadrant'), tr('Band'), tr('Manba'), tr('Pul oqibati')]], bold = [0];
  for (const k of ['S', 'W', 'O', 'T'] as SwotQ[]) for (const it of S.q[k]) rows.push([`${k} · ${tr(SWOT_NAME[k])}`, swotText(it, tr), tr(it.src), it.money ? tr(it.money) : '']);
  if (S.issues.length) { rows.push([]); bold.push(rows.length); rows.push([tr('Hal qilinadigan masalalar')]); S.issues.forEach((it, i) => rows.push([`${i + 1}`, swotText(it, tr), tr(it.src), tr(it.money ?? '')])); }
  return { rows, bold };
}
