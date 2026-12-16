/* Belgilab tahrirlash (16.12.2026, prototip): natijaning belgilangan joylari — har biriga alohida izoh, bitta so'rov.
   Model (Nano Banana 3, fal mask_url): oq piksel — tahrirlanadi, qora — saqlanadi; niqob o'lchami asos rasm bilan bir xil.
   Ikkinchi rasm (ixtiyoriy) — «yo'l-yo'riq»: asos ustida raqamli rangli konturlar, model qaysi izoh qaysi joyga ekanini ko'radi.
   Belgilanmagan joy brauzerda asl rasmdan qaytadan qo'yiladi (mr/src/render/belgilab.ts) — model u yerga tegsa ham natijada o'zgarmaydi. */

export const MAX_MARKS = 6;
export const MAX_MARK_TEXT = 240;

export class MarkError extends Error {}

/** Brauzerdan kelgan belgilar → [{ n, text, whole }]; bo'sh yoki ortiqcha — xato.
 *  whole (16.12, egasi): belgi obyektning bir qismi — o'zgarish butun obyektga (binoning butun seksiyasi); berilmasa — false */
export function cleanMarks(raw) {
  if (!Array.isArray(raw) || !raw.length) throw new MarkError('belgi yoʻq');
  if (raw.length > MAX_MARKS) throw new MarkError(`belgi ${MAX_MARKS} tadan koʻp emas`);
  return raw.map((m, i) => {
    const text = String(m?.text ?? '').replace(/\s+/g, ' ').trim().slice(0, MAX_MARK_TEXT);
    if (!text) throw new MarkError(`${i + 1}-belgiga izoh yozilmagan`);
    return { n: i + 1, text, whole: m?.whole === true };
  });
}

/** Belgi rangi nomi (yo'l-yo'riq rasmida shu rang) — brauzerdagi MARK_COLORS bilan bir xil tartib */
export const MARK_COLOR_NAMES = ['red', 'blue', 'yellow', 'green', 'magenta', 'cyan'];

/** Tahrir so'rovi (inglizcha — model uchun). guide: ikkinchi rasm bormi */
export function editPrompt(marks, { guide = true } = {}) {
  const lines = marks.map((m) => `Region ${m.n}${guide ? ` (highlighted in ${MARK_COLOR_NAMES[(m.n - 1) % MARK_COLOR_NAMES.length]} and labelled "${m.n}" in the second image)` : ''}: ${m.text}`
    + (m.whole ? ` — the highlight marks only part of an object: apply this change to the ENTIRE object it belongs to (the whole building or building section, every visible facade and surface of it), not just the highlighted patch.` : ''));
  return [
    'Edit the first image only inside the white areas of the mask. Everything outside the mask must stay pixel-identical: same buildings, geometry, camera, perspective, colours and lighting.',
    guide ? 'The second image is only a guide showing where each region is; do not copy its coloured highlights or numbers into the result.' : '',
    ...lines,
    'Match the existing perspective, scale, light direction, shadows and rendering style so the edit blends seamlessly. People must be at correct human scale with realistic proportions; trees and plants must look botanically realistic with natural leaf detail. No text, labels, outlines or numbers in the result.',
  ].filter(Boolean).join('\n');
}
