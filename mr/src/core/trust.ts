/**
 * 06.12 (B8): «Ishonch» qatori — moliyaviy natija qanchalik manbali (ishonchlilik 9-qoidasi, `claude/master-reja-99-tahlil-06-12.md` 5B).
 * Quruvchi raqamni koʻrganda bir qarashda bilsin: qaysi tayanch manbali (M yoki oʻz raqami), qaysi namuna / taklif (P), qaysi kiritilmagan.
 * Hech narsa hisoblanmaydi — faqat Estimate va Feas dagi belgilar yigʻiladi; daraja qoidasi oddiy va ochiq:
 *  · yuqori — hamma tayanch manbali (smetaning ≥ 70 % i M yoki oʻz narxi, sotuv narxi M/F, yumshoq xarajat kompaniyaniki, yer kiritilgan);
 *  · past — smetaning < 50 % i manbali yoki sotuv narxi yoʻq;
 *  · oʻrta — qolgani.
 */
import type { Estimate } from './cost';
import type { Feas } from './feas';

export type TrustK = 'smeta' | 'date' | 'soft' | 'sale' | 'park' | 'land' | 'stages';
export interface TrustItem { k: TrustK; /** shablon (tarjima kaliti, `${a}`, `${b}` bilan) */ t: string; a?: string; b?: string; ok: boolean }
export interface Trust { level: 'past' | 'oʻrta' | 'yuqori'; items: TrustItem[]; src: number; ok: number; saleOk: boolean }

export const TRUST_GOOD = 0.7, TRUST_BAD = 0.5, STALE_OK = 0.1;

/** Smeta summasining manbali qismi (M yoki foydalanuvchi narxi) — costsheet `sourcedShare` bilan bir xil */
const sourced = (e: Estimate): number => {
  // 08.12: modul boʻyicha — manfiy band (fasad farqi) ulushni 1 dan oshirmasin
  const all = e.lines.reduce((t, l) => t + Math.abs(l.sum?.mid ?? 0), 0);
  return all > 0 ? e.lines.reduce((t, l) => t + (l.sum && (l.user || l.t === 'M') ? Math.abs(l.sum.mid) : 0), 0) / all : 0;
};
const pc = (v: number) => String(Math.round(v * 100));

export function trust(e: Estimate, f: Feas, stagesAuto?: boolean): Trust {
  const src = sourced(e), items: TrustItem[] = [];
  items.push({ k: 'smeta', t: 'Smetaning ${a} % i manbali narxda (M yoki oʻz narxingiz)', a: pc(src), ok: src >= TRUST_GOOD });
  // 06.12 (B7): narx sanasi — eskirgan bandlar smetaning 10 % idan kam boʻlsa ✓
  const st = e.stale ?? { n: 0, share: 0, oldest: null };
  items.push(st.n ? { k: 'date', t: st.share < STALE_OK ? 'Narx sanasi: ${a} band eskirgan, lekin smetaning ${b} % i — taʼsiri kichik' : 'Narx sanasi: ${a} band eskirgan — smetaning ${b} % i', a: String(st.n), b: String(Math.max(1, Math.round(st.share * 100))), ok: st.share < STALE_OK } : { k: 'date', t: 'Narx sanasi: hammasi 6 oydan yangi', ok: true });   // 06.12 (sinov): «✓ … eski» chalkash edi
  const softSample = e.pct.some(p => p.sample) || f.salesSample;
  items.push({ k: 'soft', t: softSample ? 'Yumshoq xarajatlar — namuna foizlar (P)' : 'Yumshoq xarajatlar — kompaniya foizlari', ok: !softSample });
  const res = f.rev.find(r => r.k === 'res');
  items.push(res?.sum
    ? { k: 'sale', t: res.t === 'F' ? 'Sotuv narxi — oʻz narxingiz' : res.t === 'M' ? 'Sotuv narxi — manbali (M)' : 'Sotuv narxi — taxmin (P)', ok: res.t !== 'P' }
    : { k: 'sale', t: 'Sotuv narxi yoʻq', ok: false });
  if (f.park.n > 0) items.push({ k: 'park', t: f.park.sample ? 'Turargoh — yarmi sotiladi deb olingan (P)' : 'Turargoh — oʻz ulushingiz', ok: !f.park.sample });
  // 08.12 (B3): sukut — Toshkent auksionlari oʻrtachasi (P): ✗ — kompaniyaning haqiqiy yer toʻlovi kiritilmagan
  items.push(f.land == null ? { k: 'land', t: 'Yer toʻlovi kiritilmagan — natija yersiz foyda', ok: false } : f.landSample ? { k: 'land', t: 'Yer toʻlovi — namuna: Toshkent auksionlari oʻrtachasi (P)', ok: false } : { k: 'land', t: 'Yer toʻlovi kiritilgan', ok: true });
  const T = grade(items, src, !!res?.sum);
  return stagesAuto == null ? T : withStages(T, stagesAuto);
}
function grade(items: TrustItem[], src: number, saleOk: boolean): Trust {
  const ok = items.filter(x => x.ok).length;
  const level: Trust['level'] = ok === items.length ? 'yuqori' : src < TRUST_BAD || !saleOk ? 'past' : 'oʻrta';
  return { level, items, src, ok, saleOk };
}
/** Navbatlar bandini qoʻshish (pul oqimi maʼlum boʻlganda — varaq va panel) */
export function withStages(T: Trust, auto: boolean): Trust {
  const items = [...T.items.filter(x => x.k !== 'stages'), { k: 'stages' as const, t: auto ? 'Navbatlar — taklif (P)' : 'Navbatlar — belgilangan', ok: !auto }];
  return grade(items, T.src, T.saleOk);
}

/** `${a}` ni qoʻyish (tarjimadan keyin) */
export const trustText = (x: TrustItem, tr: (s: string) => string): string => tr(x.t).replace(/\$\{a\}/g, x.a ?? '').replace(/\$\{b\}/g, x.b ?? '');
