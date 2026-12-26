/* Foydalanish xaritasi (egasi, 25.12.2026: «Faqat hudud nomi, hisobsiz»): qaysi hududda loyihalar koʻp, tanga nimaga sarflanadi,
   qanday fayllar olinadi. Yoziladi: oy, hudud nomi (davlat, viloyat yoki tuman), nima va soni. Kimniki ekani, loyiha raqami,
   koordinata va aniq vaqt yozilmaydi, shuning uchun yozuvni hisobga qaytarib bogʻlab boʻlmaydi.
   Nom faqat data/hudud.json roʻyxatidan qabul qilinadi (mr/scripts/hudud-royxat.mjs): bu maydon orqali boshqa matn saqlanmaydi. */
import { readFileSync } from 'node:fs';

const ROYXAT = new Set(JSON.parse(readFileSync(new URL('./data/hudud.json', import.meta.url), 'utf8')));
/** Lab ishga tushgan oy: bundan oldingi sana — buzuq fayl */
const BIRINCHI_OY = '2026-10';

export const hududNomi = (h) => (typeof h === 'string' && ROYXAT.has(h) ? h : null);
/** Toshkent vaqti boʻyicha oy: «2026-12» */
export const oyi = (d) => d.toLocaleDateString('sv-SE', { timeZone: 'Asia/Tashkent' }).slice(0, 7);

async function qosh(db, oy, hudud, tur, nima, tanga = 0) {
  await db.query(`INSERT INTO hudud_oy (oy, hudud, tur, nima, soni, tanga) VALUES ($1, $2, $3, $4, 1, $5)
    ON CONFLICT (oy, hudud, tur, nima) DO UPDATE SET soni = hudud_oy.soni + 1, tanga = hudud_oy.tanga + EXCLUDED.tanga`, [oy, hudud, tur, nima, tanga]);
}

/** Yangi loyiha: oy — loyiha ochilgan oy (brauzerdan); notoʻgʻri boʻlsa joriy oy */
export async function loyihaYoz(db, h, oy, now) {
  const hudud = hududNomi(h); if (!hudud) return;
  const joriy = oyi(now), yaroqli = typeof oy === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(oy) && oy >= BIRINCHI_OY && oy <= joriy;
  await qosh(db, yaroqli ? oy : joriy, hudud, 'loyiha', '');
}

/** Tanga sarfi va toza fayl: r — hamyon javobi. Bepul va takroriy amal sarf emas; r.yangi — shu holat birinchi marta olindi */
export async function sarfYoz(db, h, nima, r, now, fayl = false) {
  const hudud = hududNomi(h); if (!hudud || r.owner) return;
  const oy = oyi(now);
  if (r.charged > 0) await qosh(db, oy, hudud, 'tanga', nima, r.charged);
  if (fayl && r.yangi) await qosh(db, oy, hudud, 'fayl', nima);
}

const n = (v) => Number(v ?? 0);
/** Egasi paneli: hudud — xarita yozuvlari; jami — hamma sarf va fayllar (hududi nomaʼlumlari bilan), farqi «joyi nomaʼlum» */
export async function hududHisobi(db, now) {
  const hudud = (await db.query(`SELECT oy, hudud, tur, nima, soni, tanga FROM hudud_oy ORDER BY oy, hudud, tur, nima`)).rows;
  // Qaytarilgan tanga (render_refund, agent_refund) sarfdan ayiriladi; 'refund' — toʻlovni qaytarish, sarf emas
  const tanga = (await db.query(`SELECT to_char(created_at AT TIME ZONE 'Asia/Tashkent', 'YYYY-MM') AS oy,
      CASE WHEN reason IN ('export', 'trial') THEN split_part(ref, '@', 1) ELSE replace(reason, '_refund', '') END AS nima,
      sum(CASE WHEN delta < 0 THEN 1 ELSE -1 END) AS soni, -sum(delta) AS tanga
      FROM ledger WHERE (delta < 0 AND reason <> 'refund') OR reason IN ('render_refund', 'agent_refund') GROUP BY 1, 2 HAVING sum(delta) < 0 ORDER BY 1, 2`)).rows;
  const fayl = (await db.query(`SELECT to_char(created_at AT TIME ZONE 'Asia/Tashkent', 'YYYY-MM') AS oy, bundle AS nima, count(*) AS soni
      FROM exports WHERE bundle <> 'mr.site' GROUP BY 1, 2 ORDER BY 1, 2`)).rows;
  return {
    at: now.toISOString(), oy: oyi(now),
    hudud: hudud.map((r) => ({ oy: r.oy, h: r.hudud, tur: r.tur, nima: r.nima, soni: n(r.soni), tanga: n(r.tanga) })),
    jami: [...tanga.map((r) => ({ oy: r.oy, tur: 'tanga', nima: r.nima, soni: n(r.soni), tanga: n(r.tanga) })),
      ...fayl.map((r) => ({ oy: r.oy, tur: 'fayl', nima: r.nima, soni: n(r.soni), tanga: 0 }))],
  };
}
