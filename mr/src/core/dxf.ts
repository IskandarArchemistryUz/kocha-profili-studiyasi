/**
 * DXF (R12, ASCII) eksport — AutoCAD, ArchiCAD, QGIS ochadi.
 * Koordinatalar — mahalliy metr (X sharq, Y shimol), loyiha markazidan; markaz WGS84 da «_MARKAZ» qatlamidagi matnda.
 * Binolar — yopiq POLYLINE, balandligi (38) va qalinligi (39) bilan: 3D koʻrinishda hajm boʻlib chiqadi.
 */
import type { Project } from './doc';
import { bLevels } from './levels';
import { frame, centroid, type XY } from './geo';
import { computePlan } from './plan';
import { useDef } from './uses';

const LAYERS: [string, number][] = [['_MARKAZ', 7], ['UCHASTKA', 1], ['QIZIL_CHIZIQ', 1], ['KOCHA_OQI', 8], ['KVARTAL', 3], ['BINO', 7], ['BINO_NOTURAR', 30], ['BINO_YOZUV', 7], ['SAQLANADI', 5]];
/** 14.12 (egasi: «interfeysim inglizchada boʻlsa export ham inglizchada»): qatlam nomlari — oʻzbekcha kalit (tarjima lugʻatida);
 *  oʻzbek tilida — avvalgi nomlar (UCHASTKA, KVARTAL_TURAR …) oʻzgarmaydi: foydalanuvchilarning CAD shablonlari buzilmasin */
const LAYER_KEY: Record<string, string> = { _MARKAZ: 'Markaz', UCHASTKA: 'Uchastka', QIZIL_CHIZIQ: 'Qizil chiziq', KOCHA_OQI: 'Koʻcha oʻqi', KVARTAL: 'Yer uchastkasi', BINO: 'Bino', BINO_NOTURAR: 'Bino noturar', BINO_YOZUV: 'Bino yozuv', SAQLANADI: 'Saqlanadigan bino' };
/** ASCII qatlam nomi: harflar (lotin, kirill), raqam, _ ; boshqasi — _ */
const asLayer = (s: string) => s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[ʻʼ'’`]/g, '').replace(/[^A-Za-z0-9_\u0400-\u04FF]+/g, '_').replace(/^_+|_+$/g, '').toUpperCase();

export function toDxf(doc: Project, kept: { rings: XY[][]; h: number }[] = [], t?: (s: string) => string): string {
  const fr = frame(doc.origin), out: string[] = [];
  /** t berilmasa (yoki oʻzbekcha) — avvalgi nomlar */
  const T = (s: string) => (t ? t(s) : s);
  const nm = (code: string): string => { if (!t) return code; const m = /^KVARTAL_(.+)$/.exec(code); return m ? `${asLayer(t('Yer uchastkasi'))}_${asLayer(t(useDef(m[1]).name))}` : asLayer(t(LAYER_KEY[code] ?? code)); };
  const w = (...kv: (string | number)[]) => { for (let i = 0; i < kv.length; i += 2) out.push(String(kv[i]), typeof kv[i + 1] === 'number' ? fmtN(kv[i + 1] as number) : String(kv[i + 1])); };
  const layer = (n: string) => { const v = nm(n); return /[^\x00-\x7f]/.test(v) ? v.replace(/[^\x00-\x7f]/g, ch => '\\U+' + ch.charCodeAt(0).toString(16).toUpperCase().padStart(4, '0')) : v.replace(/[^A-Z0-9_]/gi, '_').toUpperCase(); };
  const poly = (L: string, pts: XY[], closed: boolean, elev = 0, thick = 0) => {
    w(0, 'POLYLINE', 8, layer(L), 66, 1, 10, 0, 20, 0, 30, elev, 70, closed ? 1 : 0); if (thick) w(39, thick);
    for (const p of pts) w(0, 'VERTEX', 8, layer(L), 10, p[0], 20, p[1], 30, elev);
    w(0, 'SEQEND', 8, layer(L));
  };
  const text = (L: string, p: XY, h: number, s: string, z = 0) => w(0, 'TEXT', 8, layer(L), 10, p[0], 20, p[1], 30, z, 40, h, 1, s.replace(/[^\x00-\x7f]/g, ch => '\\U+' + ch.charCodeAt(0).toString(16).toUpperCase().padStart(4, '0')));
  const uses = [...new Set(computePlan(doc).blocks.map(b => `KVARTAL_${b.use}`))];
  // sarlavha va qatlamlar jadvali
  w(0, 'SECTION', 2, 'HEADER', 9, '$ACADVER', 1, 'AC1009', 9, '$INSUNITS', 70, 6, 0, 'ENDSEC');
  w(0, 'SECTION', 2, 'TABLES', 0, 'TABLE', 2, 'LAYER', 70, LAYERS.length + uses.length);
  for (const [n, c] of [...LAYERS, ...uses.map((u, i) => [u, 40 + i * 10] as [string, number])]) w(0, 'LAYER', 2, layer(n), 70, 0, 62, c, 6, 'CONTINUOUS');
  w(0, 'ENDTAB', 0, 'ENDSEC', 0, 'SECTION', 2, 'ENTITIES');
  text('_MARKAZ', [0, 0], 2, `Archemistry Lab: ${doc.name}. ${T('Markaz')} (0,0) = WGS84 ${doc.origin[1].toFixed(6)}, ${doc.origin[0].toFixed(6)}. ${T('Birlik: metr.')}`);
  doc.site?.rings.forEach(r => poly('UCHASTKA', r.map(fr.toLocal), true));
  doc.streets.forEach(s => poly('KOCHA_OQI', s.axis.map(fr.toLocal), false));
  const plan = computePlan(doc);
  plan.corridors.forEach(mp => mp.forEach(r => poly('QIZIL_CHIZIQ', r, true)));
  plan.blocks.forEach(b => { b.rings.forEach(r => poly(`KVARTAL_${b.use}`, r, true)); text('BINO_YOZUV', b.centroid, 3, T(useDef(b.use).name)); });
  for (const b of doc.buildings) {
    const r = b.footprint.map(fr.toLocal), L = bLevels(doc.settings, b), z0 = L.z0, nr = Math.min(b.nonRes, b.floors);
    if (nr > 0) poly('BINO_NOTURAR', r, true, z0, L.at(nr) - z0);
    if (b.floors > nr) poly('BINO', r, true, L.at(nr), L.top - L.at(nr));
    text('BINO_YOZUV', centroid(r), 1.8, `${b.floors} ${T('q.')}`, L.top);
  }
  kept.forEach(k => k.rings.slice(0, 1).forEach(r => poly('SAQLANADI', r, true, 0, k.h)));
  w(0, 'ENDSEC', 0, 'EOF');
  return out.join('\r\n') + '\r\n';
}

const fmtN = (v: number) => Number.isInteger(v) ? String(v) : v.toFixed(3);
