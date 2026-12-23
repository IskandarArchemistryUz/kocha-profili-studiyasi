/**
 * Meʼyor izohlari hisobotda har tilda toʻliq tarjima qilinadi (22.12.2026).
 * Sabab: `${a}, lekin ${b}.` andozasi (19.12, #1089 — albom xulosasi uchun) ikki gapli har qanday izohga ham mos kelib, uni «lekin» dan boʻlib
 * yuborardi: ruscha hisobotda 7-izoh satri yarim oʻzbekcha chiqardi. UA toʻplamining besh qoidasida esa tarjima umuman yoʻq edi.
 */
import { describe, it, expect } from 'vitest';
// @ts-ignore — node tiplari mr/ da ulanmagan (etalon.test.ts bilan bir xil)
import * as fs from 'node:fs';
import { importJSON } from '../../src/storage/db';
import { blankProject, type LngLat, type Project } from '../../src/core/doc';
import { derive } from '../../src/core/derive';
import { frame } from '../../src/core/geo';
import { RULES } from '../../src/norms/rules';
import { uaResults } from '../../src/norms/ua';
import { LANGS, setLang, tr } from '../../src/i18n/index';

(globalThis as any).document ??= { documentElement: {} };
/** e2e `hisobot_til` dagi belgilar + jadval atamalari */
const UZ = /[ʻʼ]|\b(bilan|uchun|emas|talab|binolar|uylar|qavat|kvartira|hovli|maydon|aholi|taxmin|kishi|joy|soni|qism|ichida|orasi|yetmaydi|bor|lekin|jadval|izoh|uchastka|juft|daraja|kattalar|kamida)\b/i;
async function left(notes: string[]): Promise<string[]> {
  const bad: string[] = [];
  try { for (const l of LANGS) { if (l.id === 'uz') continue; await setLang(l.id); for (const s of new Set(notes)) { const o = tr(s); if (UZ.test(o)) bad.push(`${l.id}: ${o}`); } } } finally { await setLang('uz'); }
  return bad;
}
const uaDoc = (): Project => { const p = importJSON(fs.readFileSync(new URL('../fixtures/ua/ua-namuna.archemistry.json', import.meta.url), 'utf8'), () => 'p_ua_t'); return { ...p, settings: { ...p.settings, normSet: 'UA' } }; };

describe('meʼyor izohlari — tarjima', () => {
  it('oraliq masofa, 7-izoh: bir necha gapli izoh «lekin» dan boʻlinmaydi', async () => {
    const d0 = blankProject('t'), fr = frame(d0.origin), box = (x: number, y: number, w: number, h: number): LngLat[] => ([[x, y], [x + w, y], [x + w, y + h], [x, y + h]] as [number, number][]).map(fr.toGeo);
    const doc: Project = { ...d0, buildings: [0, 1].map(i => ({ id: `b${i}`, footprint: box(0, i * 30, 45, 14), floors: 4, use: 'turar', nonRes: 0 })) as Project['buildings'] };
    const note = RULES.find(r => r.id === 'spacing-79')!.evaluate(derive(doc), doc).note!;
    expect(note).toContain('7-izoh'); expect(note).toContain('Seysmik 8+');
    expect(await left([note])).toEqual([]);
  });
  it('UA toʻplami: namuna, boʻsh loyiha va koʻp qavatli uylar bilan', async () => {
    const a = uaDoc(), b: Project = { ...a, buildings: [], streets: [], blocks: {}, site: null } as Project, c: Project = { ...a, buildings: a.buildings.map(x => ({ ...x, floors: 9, use: 'turar' as const, gen: undefined })) };
    const KUTADI = new Set(['ua-fire-152']);   // PR #1123: matni yangilanadi va tarjimasi bilan keladi
    expect(await left([a, b, c].flatMap(d => uaResults(derive(d), d).filter(r => !KUTADI.has(r.id)).flatMap(r => [r.title, r.note ?? ''])))).toEqual([]);
  });
});
