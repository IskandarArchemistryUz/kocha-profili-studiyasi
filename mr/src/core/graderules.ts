/**
 * Vertikal rejalashtirish — meʼyoriy reyestr qatorlari (02.12.2026). 10-qadam natijasidan (gradeplan.ts) 11-qadam jadvaliga.
 * Hisob ~1 s va relyef talab qiladi — shuning uchun derive / RULES ichida emas, natija bor boʻlsa (yoki yoʻqligi aytiladi).
 *  - grade-601: ShNQ 2.07.01-23, 601-band — «yer massalarining nolli balans muvozanati». Farq ≤ 5 % — nolli balans
 *    (darslik amaliyoti, meʼyor matnida son yoʻq — TALQIN), oshsa «koʻrib chiqish», «mos emas» emas.
 *  - grade-55: 601-band, 55-jadval — sath nishabi (tuproq × yillik yogʻin). Jadval birligi matnda «foiz», ilovada ‰ (TALQIN) — shu sabab
 *    oshgan joylar «koʻrib chiqish».
 *  - grade-street: koʻcha boʻylama qiyaligi — eng kami 4 ‰ (ShNQ 2.07.06-24, 112, 114-band: yon ariq va yopiq suv chetlatuvchi);
 *    eng kattasi toifa boʻyicha (ShNQ 2.07.01-23, 20-jadval) hisobda taʼminlanadi. Tekis joyda arrasimon profil va
 *    yomgʻir qabul qilgich bilan yechiladi — «koʻrib chiqish».
 * Loyiha hujjati: claude/vertikal-reja-holat.md.
 */
import type { Result, Source } from '../norms/rules';
import type { GradeResult } from './gradeplan';

const S01: Omit<Source, 'clause'> = { doc: 'ShNQ 2.07.01-23', edition: '2023', verified: true };
const S06: Omit<Source, 'clause'> = { doc: 'ShNQ 2.07.06-24', edition: '2024', verified: true };
export const GRADE_RULE_IDS = ['grade-601', 'grade-55', 'grade-street'] as const;
const BASE: Record<(typeof GRADE_RULE_IDS)[number], Pick<Result, 'id' | 'title' | 'source'>> = {
  'grade-601': { id: 'grade-601', title: 'Yer massalarining nolli balansi', source: { ...S01, clause: '601-band' } },
  'grade-55': { id: 'grade-55', title: 'Hudud sathi nishabi', source: { ...S01, clause: '601-band, 55-jadval' } },
  'grade-street': { id: 'grade-street', title: 'Koʻchalar boʻylama qiyaligi (suv oqishi)', source: { ...S06, clause: '112, 114-band; ShNQ 2.07.01-23, 20-jadval' } },
};
const STALE = 'Loyiha hisobdan keyin oʻzgargan — 10-qadamda qayta hisoblang.';

/**
 * r — 10-qadam natijasi (yoʻq — hisoblanmagan); stale — loyiha keyin oʻzgargan (natija «mos» boʻlsa ham «koʻrib chiqish»);
 * why — hisoblanmagan sabab (uchastka / relyef yoʻq). Qiymatlar: balans — %, nishab va qiyalik — ‰.
 */
export function gradeRules(r: GradeResult | null, stale = false, why = 'Vertikal reja hisoblanmagan — 10-qadam «Muhandislik tayyorlash» → «Hisoblash».'): Result[] {
  if (!r) return GRADE_RULE_IDS.map(id => ({ ...BASE[id], status: 'na' as const, note: why }));
  const o = r.out, k = r.set.compact, tot = o.cut + o.fill;
  const diff = tot > 1 ? Math.abs(o.fill * k - o.cut) / (o.fill * k + o.cut) * 100 : 0;
  const steep = o.warns.filter(w => w.kind === 'surf-steep'), flat = o.warns.filter(w => w.kind === 'street-flat');
  const unitNote = r.set.unit === 'foiz' ? '55-jadval qiymatlari foiz deb olingan (sozlama).' : '55-jadval qiymatlari promille deb olingan (matnda «foiz» — TALQIN, 10-qadamda almashtiriladi).';
  const n0 = (v: number) => String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  const lim = (v: number) => String(Math.round(v * (r.set.unit === 'foiz' ? 100 : 1000) * 10) / 10).replace('.', ',');
  const st = (ok: boolean): Result['status'] => ok && !stale ? 'pass' : 'review';
  const tail = (n: string) => stale ? `${STALE} ${n}` : n;
  const out: Result[] = [
    { ...BASE['grade-601'], status: tot < 1 ? (stale ? 'review' : 'pass') : st(diff <= 5), value: Math.round(diff * 10) / 10, digits: 1, unit: '%', limit: '≤ 5',
      note: tail([k > 1 ? `Qazish ${n0(o.cut)} m³, toʻkish ${n0(o.fill)} m³ (zichlanish ×${String(k).replace('.', ',')}).` : `Qazish ${n0(o.cut)} m³, toʻkish ${n0(o.fill)} m³.`,
        'Nolli balans — farq 5 % gacha (amaliyot; band matnida son yoʻq).', r.set.balance ? '' : 'Balans 10-qadamda oʻchirilgan.'].filter(Boolean).join(' ')) },
    { ...BASE['grade-55'], status: st(!steep.length), value: steep.length ? Math.round(Math.max(...steep.map(w => w.v)) * 1000) : undefined, unit: '‰',
      limit: `${lim(r.limits.min)}–${lim(r.limits.max)} ${r.set.unit === 'foiz' ? '%' : '‰'}`,
      note: tail(`${unitNote} Tuproq va yogʻin — 10-qadam sozlamasi (andoza: geologik izlanish bilan aniqlanadi, 590-band).`),
      ...(steep.length ? { where: { pts: steep.map(w => w.at) } } : {}) },
    { ...BASE['grade-street'], status: st(!flat.length), value: flat.length, unit: 'boʻlak', limit: '≥ 4 ‰',
      note: tail(flat.length ? 'Tekis joyda lotokda arrasimon profil va yomgʻir qabul qilgichlar kerak. Eng katta qiyalik toifa boʻyicha hisobda taʼminlangan.' : 'Barcha boʻlaklarda qiyalik 4 ‰ dan kam emas. Eng katta qiyalik toifa boʻyicha hisobda taʼminlangan.'),
      ...(flat.length ? { where: { pts: flat.map(w => w.at) } } : {}) },
  ];
  return out;
}
