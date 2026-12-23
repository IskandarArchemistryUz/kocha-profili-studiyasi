/**
 * 05.12 (egasi): «hech qachon sukut boʻyicha seksiya rejalari qoʻyilmasin — umumiy blokdagi seksiyalar plani bilan koʻrsatilsin:
 * bitta blokda 6 ta seksiya boʻlsa, oʻsha 6 seksiya plani, lekin detal emas — faqat 1-2-3-4-5-studio xonalilarga boʻlinishi».
 * Daha (blok) boʻyicha tipik qavat sxemasi: kvartiralar xonalar soni rangida, zina-lift va koridor kulrang, xona ichi yoʻq.
 * Birlik — metr (mahalliy, shimol tepada); 1 m = 1 mm boʻlganda masshtab 1:1000.
 */
import type { XY } from './geo';
import { atFloor, typicalFloor, type SecPlan } from './apartments';
import { APT_FILL } from './floorplan';

export const STUDIO_FILL = '#fbe8b6', BIG_FILL = '#b8a6d9', CORE_FILL = '#dcd8d0';
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const n = (v: number) => (Math.round(v * 100) / 100).toString();

export interface BlockAptMap { svg: string; vb: [number, number, number, number]; w: number; h: number; scale: number; legend: { type: string; fill?: string; stroke?: string; label: string }[]; counts: Record<string, number> }

/** rooms → toifa kaliti va rangi (studiya — 1 xonali, ichki «studio» belgisi bilan) */
export function aptCat(rooms: number, studio?: boolean): { k: string; fill: string } {
  if (studio) return { k: 'S', fill: STUDIO_FILL };
  const r = Math.max(1, Math.round(rooms));
  return r >= 5 ? { k: '5', fill: BIG_FILL } : { k: String(r), fill: APT_FILL[r] ?? APT_FILL[4] };
}

/** plans — shu dahadagi seksiyalar (planApartments), block — daha chegarasi (mahalliy). Tipik qavati yoʻq seksiya faqat konturda */
export function blockAptSvg(plans: SecPlan[], block: XY[] | null, tr: (s: string) => string = s => s): BlockAptMap | null {
  if (!plans.length) return null;
  const pts = [...plans.flatMap(p => p.ring), ...(block ?? [])];
  const x0 = Math.min(...pts.map(p => p[0])) - 6, x1 = Math.max(...pts.map(p => p[0])) + 6, y0 = Math.min(...pts.map(p => p[1])) - 6, y1 = Math.max(...pts.map(p => p[1])) + 6;
  const P = (q: XY) => `${n(q[0])} ${n(-q[1])}`, path = (r: XY[]) => `M${r.map(P).join('L')}Z`;
  const o: string[] = [], counts: Record<string, number> = {};
  if (block) o.push(`<path d="${path(block)}" fill="none" stroke="#9a978f" stroke-width="0.5" stroke-dasharray="2 1.2"/>`);
  for (const p0 of plans) {
    const sp = atFloor(p0, typicalFloor(p0)), pl = sp.layout.plan;   // 22.12: pogʻonali binoda — tipik qavatning oʻz rejasi
    if (sp.ring !== p0.ring) o.push(`<path d="${path(p0.ring)}" fill="none" stroke="#9a978f" stroke-width="0.25"/>`);
    o.push(`<path d="${path(sp.ring)}" fill="#ffffff" stroke="none"/>`);
    if (pl) {
      for (const r of [...pl.mop, ...pl.stairs, ...pl.lifts, ...pl.rest]) if (r.length >= 3) o.push(`<path d="${path(r)}" fill="${CORE_FILL}" stroke="#ffffff" stroke-width="0.15"/>`);
      for (const a of pl.apts) {
        if (a.ring.length < 3) continue;
        const c = aptCat(a.rooms, !!(a as { inner?: { studio?: boolean } }).inner?.studio);
        counts[c.k] = (counts[c.k] ?? 0) + 1;
        const cx = a.ring.reduce((t, q) => t + q[0], 0) / a.ring.length, cy = a.ring.reduce((t, q) => t + q[1], 0) / a.ring.length;
        o.push(`<path d="${path(a.ring)}" fill="${c.fill}" stroke="#ffffff" stroke-width="0.3"/>`,
          `<text x="${n(cx)}" y="${n(-cy + 0.6)}" font-size="1.7" font-weight="600" text-anchor="middle" fill="#1d1d1b">${c.k === 'S' ? 'S' : c.k}</text>`);
      }
    }
    o.push(`<path d="${path(sp.ring)}" fill="none" stroke="#1d1d1b" stroke-width="0.45"/>`);
  }
  const L: BlockAptMap['legend'] = [];
  const name: Record<string, string> = { S: tr('Studiya'), 1: `1 ${tr('xonali')}`, 2: `2 ${tr('xonali')}`, 3: `3 ${tr('xonali')}`, 4: `4 ${tr('xonali')}`, 5: `5+ ${tr('xonali')}` };
  for (const k of ['S', '1', '2', '3', '4', '5']) if (counts[k]) L.push({ type: 'fill', fill: k === 'S' ? STUDIO_FILL : k === '5' ? BIG_FILL : APT_FILL[+k], label: `${name[k]} · ${counts[k]}` });
  L.push({ type: 'fill', fill: CORE_FILL, label: tr('Zina-lift tuguni va koridor') });
  const w = x1 - x0, h = y1 - y0;
  // ichki mazmun (tashqi <svg> siz) — Chizmadon oʻz oynasiga vb bilan joylaydi (mapOnly kabi)
  return { svg: `<g font-family="Archivo, Helvetica, Arial, sans-serif"><title>${esc(tr('Kvartirografiya'))}</title>${o.join('')}</g>`, vb: [x0, -y1, w, h], w, h, scale: 1000, legend: L, counts };
}
