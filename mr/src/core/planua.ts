/**
 * Reja tekshiruvlari — Ukraina (DBN) toʻplami (19.12.2026, egasi: «kvartira ichki rejasi DBN boʻyicha»).
 * Geometriya hisobi bitta (sectionplan.planChecks); bu yerda faqat chegaralar, matn va manbalar DBN ga almashtiriladi.
 * Manba: ДБН В.2.2-15:2019 «Житлові будинки» (Зм. 1) — asl matn boʻyicha. DBN da raqami yoʻq joy ochiq yoziladi (AMALIYOT).
 */
import type { PlanCheck } from './sectionplan';

const D = 'ДБН В.2.2-15:2019', f1 = (v: number) => v.toFixed(1).replace('.', ',');
export interface UaPlanCtx {
  /** shartli balandlik (yuqori qavat poli), m */ h: number;
  /** seksiya qavatidagi kvartiralar maydoni, m² */ big: number[];
  /** seksiyadagi zinalar soni */ stairs: number[];
  /** zinasiz seksiyalar */ noStair: number;
  /** umumiy yoʻlak eni, oʻqlarda, m */ corridorW: number;
  /** eng uzoq kvartira eshigidan zinagacha, m */ far: number;
  secMax: number | null;
  /** yoʻlagi 12 m dan uzun seksiyalar; ulardan derazasiz (yoki derazasi kam) */ longCorr: number; darkCorr: number;
  hasMods: boolean;
}
export function uaPlanChecks(list: PlanCheck[], c: UaPlanCtx): PlanCheck[] {
  const tall = c.h > 26.5 + 1e-6, clear = Math.round((c.corridorW - 0.2) * 100) / 100;
  const two = c.big.filter((A, k) => A >= 500 && c.stairs[k] < 2).length;
  const P: Record<string, Partial<PlanCheck> | null> = {
    berk: { source: `Rejalash qoidasi (egasi, 07.12); ${D}, 10.4` },
    win: { source: `${D}, 10.4` },
    light: { source: `Rejalash qoidasi (AMALIYOT — DBN da xona chuqurligi raqami yoʻq); ${D}, 10.4` },
    sec: { norm: `bitta zina-lift yadroli seksiya ≤ ${c.secMax ? f1(c.secMax) : '—'} m (eshikdan zinagacha 25 m + chetki kvartira); ≤ 8 kvartira — tavsiya`, source: `${D}, 8.6, 4-jadval; Strelka katalogi (≤ 8 kvartira — tavsiya)` },
    liftn: { norm: 'yuqori turar qavat poli 1-qavat polidan ≥ 12 m — lift majburiy (> 8 m — tavsiya); 9 qavatgacha — 1; 10–19 — 2; 20–25 — 3–4; > 47 m — yongʻin lifti ≥ 1000 kg' },
    corr: { ok: clear >= 1.8 - 1e-6, value: `sof ≈ ${f1(clear)} m`, norm: '≥ 1,8 m (sof)', source: `${D}, 5.7` },
    lift: { ok: c.corridorW >= 1.6 ? true : null, norm: '≥ 1,6 m (AMALIYOT; aniq oʻlcham ДСТУ ISO 4190-1 boʻyicha — matni tekshirilmagan)', source: `${D}, 7.9` },
    stairs: {
      ok: two || c.noStair ? false : true,
      value: `${c.noStair ? `${c.noStair} seksiyada zina yoʻq; ` : ''}seksiya qavatida kvartiralar ≈ ${c.big.map(A => Math.round(A)).join(' / ')} m²`,
      norm: tall ? '< 500 m² — bitta Н1 zina; ≥ 500 m² — kamida 2 ta tutunsiz zina, yarmi Н1; 3-qavatdan kvartirada ikkinchi chiqish' : '< 500 m² — 1 ta zina (3-qavatdan kvartirada ikkinchi chiqish); ≥ 500 m² — kamida 2 ta (qavatda ≤ 4 kvartira boʻlsa 600 m² gacha)',
      source: tall ? `${D}, 8.13, 8.14` : `${D}, 8.10, 8.12`,
    },
    len: null,   // ShNQ dagi 60 m li toʻsiq — DBN da bunday talab shu bobda yoʻq; yoʻlak uzunligi 8.6 va 10.5 orqali
    h28: { ok: tall ? null : true, norm: tall ? '> 26,5 m — tutunsiz zina (Н1) kerak' : '≤ 26,5 m — oddiy zina (СК1)', source: `${D}, 8.10, 8.13` },
    evac: {
      ok: c.far > 25.05 ? false : c.far > 12.05 && c.darkCorr > 0 ? null : true,
      norm: c.far > 12.05 && c.darkCorr > 0 ? '≤ 25 m (boshi berk yoʻlak, I–II daraja); 12 m dan uzun derazasiz yoʻlakda tutun chiqarish tizimi kerak' : '≤ 25 m (boshi berk yoʻlak, I–II daraja)',
      source: `${D}, 8.6, 4-jadval; 8.16`,
    },
    'zina-n2': { norm: '> 26,5 m: bitta zina boʻlsa — faqat Н1; ikki va koʻp boʻlsa — kamida yarmi Н1, qolgani bosimli (Н2, Н4) boʻlishi mumkin', source: `${D}, 8.13, 8.14` },
    stairlight: { norm: 'zina katagi tashqi devorda (СК2 va Н4 turlaridan tashqari)', source: `${D}, 5.8` },
    corrlight: {
      ok: !c.hasMods ? null : c.darkCorr ? null : true,
      value: !c.hasMods ? 'fasad modullari berilmagan' : !c.longCorr ? 'seksiya turi — markaziy zina-lift, derazasiz yoʻlakka ruxsat' : c.darkCorr ? 'uzun yoʻlakda deraza yoʻq yoki kam — yorugʻlik choʻntagi yoki tutun chiqarish' : 'uzun yoʻlak derazali',
      norm: 'markaziy zina-liftli seksiyada derazasiz yoʻlakka ruxsat; yoʻlakli turda uzunlik: bir uchidan yorugʻ ≤ 24 m, ikki uchidan ≤ 48 m',
      source: `${D}, 10.4, 10.5`,
    },
    chainext: { source: 'Rejalash qoidasi (egasi qarori 08.12)' },
    chaindrop: { source: 'Rejalash qoidasi (egasi qarori 09.12)' },
  };
  return list.flatMap(x => { const p = P[x.id];
    if (x.id === 'liftn' && /ShNQ/.test(x.source)) return [{ ...x, ...p, source: `${D}, 7.4, 7.6, Б.1-jadval` }];   // minora: jadval bilan solishtirilmagan
    return p === null ? [] : p ? [{ ...x, ...p }] : [x]; });
}
