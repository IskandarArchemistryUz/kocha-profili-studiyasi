/**
 * Bogʻshunos — oʻtloq va gulzor tarkiblari (16.12.2026, egasi: «hovli landshaftini koʻrsatish imkoniyatlarini oshir»;
 * namuna — egasi yuborgan bogʻ dasturi videosi: «Compositions» + zichlik dona/m² + oy slayderi).
 * Har tarkib — Toshkent (II-A) iqlimiga mos koʻp yillik oʻtlar va manzarali oʻtlar aralashmasi: tur, balandlik, yoz rangi,
 * gullash oylari va gul rangi, ulush. Zichlik — dona/m² (3D da shu zichlikda tup qoʻyiladi). Turlar roʻyxati — umumiy
 * dendrologik tavsiya (P), mahalliy pitomnik bilan aniqlanadi; ranglar — badiiy tanlov (T).
 */
export interface MixSp { lat: string; uz: string; /** balandlik, m */ h: number; /** yoz rangi */ c: string; /** gullash oylari */ f?: number[]; /** gul rangi */ fc?: string; /** oʻt (tup — konus) yoki gulli koʻp yillik (tup — shar) */ k: 'ot' | 'gul'; share: number; /** doim yashil (qishda ham) */ e?: boolean }
export interface Mix { id: string; name: string; /** dona/m² */ d: number; sp: MixSp[]; note: string }

export const MIXES: Mix[] = [
  { id: 'quruq_otloq', name: 'Quruq oʻtloq', d: 6, note: 'Kam sugʻoriladi; yozda sargʻish-kumush, bahorda koʻk va sariq gullar.', sp: [
    { lat: 'Stipa tenuissima', uz: 'Nozik chalov', h: 0.5, c: '#c9c08a', k: 'ot', share: 0.35 },
    { lat: 'Salvia nemorosa', uz: 'Oʻrmon marmaragi', h: 0.45, c: '#7f9f6a', f: [5, 6, 7], fc: '#6a4fb3', k: 'gul', share: 0.2 },
    { lat: 'Achillea filipendulina', uz: 'Sariq boʻymodaron', h: 0.8, c: '#8aa66a', f: [6, 7, 8], fc: '#e8c43a', k: 'gul', share: 0.15 },
    { lat: 'Nepeta racemosa', uz: 'Mushukoʻt', h: 0.35, c: '#9fb08a', f: [5, 6, 7, 8, 9], fc: '#8f86d6', k: 'gul', share: 0.2 },
    { lat: 'Festuca glauca', uz: 'Koʻk betaga', h: 0.25, c: '#8fa6b0', k: 'ot', share: 0.1, e: true } ] },
  { id: 'gulzor', name: 'Gulzor (koʻp yillik)', d: 8, note: 'Maydan oktabrgacha navbatma-navbat gullaydi; qishda qirqiladi.', sp: [
    { lat: 'Echinacea purpurea', uz: 'Binafsha exinatseya', h: 0.9, c: '#7fa060', f: [7, 8, 9], fc: '#d66a9a', k: 'gul', share: 0.25 },
    { lat: 'Rudbeckia fulgida', uz: 'Rudbekiya', h: 0.7, c: '#7fa060', f: [7, 8, 9, 10], fc: '#f0b429', k: 'gul', share: 0.2 },
    { lat: 'Lavandula angustifolia', uz: 'Lavanda', h: 0.5, c: '#9aa89a', f: [6, 7], fc: '#8a6fd1', k: 'gul', share: 0.25, e: true },
    { lat: 'Iris germanica', uz: 'Gulsapsar', h: 0.7, c: '#8fb08a', f: [4, 5], fc: '#6f5fc9', k: 'gul', share: 0.15 },
    { lat: 'Pennisetum alopecuroides', uz: 'Tulkidum oʻt', h: 0.8, c: '#a9b67a', f: [8, 9, 10], fc: '#d9c7a6', k: 'ot', share: 0.15 } ] },
  { id: 'soyali', name: 'Soyali bogʻ', d: 5, note: 'Daraxtlar tagi va bino shimoli: barg naqshli, oq va och gullar.', sp: [
    { lat: 'Hosta sieboldiana', uz: 'Xosta', h: 0.5, c: '#6f9a7a', f: [7], fc: '#e9e4f2', k: 'gul', share: 0.35 },
    { lat: 'Dryopteris filix-mas', uz: 'Qirqquloq', h: 0.7, c: '#5f8a5a', k: 'ot', share: 0.25 },
    { lat: 'Brunnera macrophylla', uz: 'Brunnera', h: 0.4, c: '#7fa07a', f: [4, 5], fc: '#8fb2e6', k: 'gul', share: 0.2 },
    { lat: 'Carex morrowii', uz: 'Yapon qiyogʻi', h: 0.35, c: '#a6b87a', k: 'ot', share: 0.2, e: true } ] },
  { id: 'yomgir', name: 'Yomgʻir bogʻi', d: 7, note: 'Yomgʻir suvi yigʻiladigan past joy: namga chidamli qiyoq, gulsapsar, miskantus.', sp: [
    { lat: 'Iris pseudacorus', uz: 'Sariq gulsapsar', h: 0.9, c: '#7fa860', f: [5, 6], fc: '#f0d23a', k: 'gul', share: 0.25 },
    { lat: 'Carex acutiformis', uz: 'Botqoq qiyogʻi', h: 0.7, c: '#8fb06a', k: 'ot', share: 0.3 },
    { lat: 'Miscanthus sinensis', uz: 'Miskantus', h: 1.6, c: '#a6b87a', f: [9, 10], fc: '#e6d6c2', k: 'ot', share: 0.2 },
    { lat: 'Lythrum salicaria', uz: 'Qizil choʻpontelpak', h: 1.1, c: '#7fa060', f: [7, 8], fc: '#c94f9a', k: 'gul', share: 0.25 } ] },
  { id: 'sokin', name: 'Sokin bogʻ', d: 5, note: 'Oq va kumush: manzarali oʻtlar, oq gullar — dam olish burchagi uchun.', sp: [
    { lat: 'Calamagrostis × acutiflora', uz: 'Qamishoʻt «Karl Foerster»', h: 1.5, c: '#b5b98a', f: [7, 8, 9], fc: '#d9c9a6', k: 'ot', share: 0.3 },
    { lat: 'Gaura lindheimeri', uz: 'Gaura', h: 0.8, c: '#8fa07a', f: [6, 7, 8, 9, 10], fc: '#f6e4ea', k: 'gul', share: 0.25 },
    { lat: 'Stachys byzantina', uz: 'Kumush quloq', h: 0.3, c: '#b8c2b0', f: [6, 7], fc: '#d9a6c2', k: 'gul', share: 0.25, e: true },
    { lat: 'Anaphalis margaritacea', uz: 'Marvarid oʻt', h: 0.5, c: '#a6b0a0', f: [7, 8], fc: '#f4f1e8', k: 'gul', share: 0.2 } ] },
  { id: 'gullagan_otloq', name: 'Gullagan oʻtloq', d: 10, note: 'Bahor-yoz guli: koʻknori, sariq va oq dala gullari; yiliga 1–2 marta oʻriladi.', sp: [
    { lat: 'Festuca rubra', uz: 'Qizil betaga', h: 0.4, c: '#9fb57a', k: 'ot', share: 0.4 },
    { lat: 'Papaver rhoeas', uz: 'Lolaqizgʻaldoq', h: 0.5, c: '#8fa86a', f: [5, 6], fc: '#e03a2e', k: 'gul', share: 0.15 },
    { lat: 'Leucanthemum vulgare', uz: 'Oq moychechak', h: 0.5, c: '#8fa86a', f: [5, 6, 7], fc: '#f8f6ee', k: 'gul', share: 0.2 },
    { lat: 'Centaurea cyanus', uz: 'Koʻk gulbargak', h: 0.6, c: '#8fa86a', f: [6, 7], fc: '#4f6fd6', k: 'gul', share: 0.15 },
    { lat: 'Coreopsis lanceolata', uz: 'Koreopsis', h: 0.5, c: '#8fa86a', f: [6, 7, 8], fc: '#f2c23a', k: 'gul', share: 0.1 } ] },
];
export const mixById = (id: string): Mix | undefined => MIXES.find(m => m.id === id);
/** Zona turi → sukut boʻyicha tarkib (variant zonalari va Master reja gulzor belgisi) */
export const MIX_OF: Record<string, string> = { otloq: 'quruq_otloq', gulzor: 'gulzor', sokin_bog: 'sokin', yomgir_bogi: 'yomgir', botqoq: 'yomgir', jamoat_bogi: 'gullagan_otloq', gul: 'gulzor' };

/** Tupning oy boʻyicha koʻrinishi: rang va oʻlcham ulushi (0 — yoʻq). Toshkent: qish 12–2 (quruq sarg'ish, qirqilgan), bahor 3–4 oʻsish, kuz 10–11 soʻlish. */
export function mixLook(s: MixSp, month: number): { col: string; k: number } {
  if (s.e) return { col: s.c, k: 1 };
  if (s.f?.includes(month)) return { col: s.fc ? mixCol(s.fc, s.c, 0.3) : s.c, k: 1 };   // gul rangi barg bilan aralash — toʻyinmagan
  if (month === 12 || month <= 2) return { col: s.k === 'ot' ? '#cdbf94' : '#a89a78', k: s.k === 'ot' ? 0.55 : 0.25 };
  if (month === 3) return { col: s.k === 'ot' ? '#b9bb86' : '#8fa878', k: 0.45 };
  if (month === 4) return { col: s.c, k: 0.75 };
  if (month === 10) return { col: s.k === 'ot' ? '#c9b784' : '#9c9a6a', k: 0.95 };
  if (month === 11) return { col: s.k === 'ot' ? '#cdbf94' : '#a0946e', k: 0.7 };
  return { col: s.c, k: 1 };
}
/** ikki #rrggbb rangni aralashtirish (t — ikkinchisining ulushi) */
function mixCol(a: string, b: string, t: number): string { const A = parseInt(a.slice(1), 16), B = parseInt(b.slice(1), 16), ch = (s: number) => Math.round(((A >> s) & 255) * (1 - t) + ((B >> s) & 255) * t); return '#' + ((ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).padStart(6, '0'); }
/** Oy nomlari (adabiy oʻzbekcha) */
export const OYLAR = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'];
