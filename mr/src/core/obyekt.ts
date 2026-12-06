/**
 * Obyekt almashinuvi reyestri — «Zanjir», 1-bosqich (06.12.2026, egasi: «dizayndan oldingi qismni qilaver»).
 * Tahlil: loyiha hujjati `claude/xizmatlar-ulash-node-tahlil-06-12.html` (Variant A, Hypar uslubi — simsiz ulanish).
 *
 * Nima: xizmatlar orasida nima, qachon, qaysi holatda oʻtganining yozuvi. Ekranda hali hech narsa koʻrinmaydi (panel —
 * sayt dizaynidan keyin). Mavjud ulanishlar (Koʻchasoz oynasi, Render kadri, Chizmadon varagʻi, Joyshunos uchastkasi)
 * xulqini oʻzgartirmaydi — faqat shu yerga yozadi.
 *
 * Kalit `zanjir@<loyiha id>` (localStorage) — boshqa xizmat kalitlari kabi loyiha bilan bulutga ketadi (storage/svcstate.collectSvc).
 * Har yozuv: tur · qaysi xizmatdan · qaysi xizmatga · nom · sana · versiya (yuborilgan maʼlumot izi, FNV-1a).
 * «Eskirgan» = hozirgi maʼlumot izi yozuvdagidan farq qiladi (`eskirgan()`); panel shu bilan ⚠ koʻrsatadi.
 */
export type ObTur = 'uchastka' | 'kocha_profil' | 'daha' | 'bino_seksiya' | 'tahlil_xulosa' | 'kadr' | 'model_3d' | 'render_natija' | 'varaq';
export type ObXizmat = 'mr' | 'ks' | 'joy' | 'bg' | 'ren' | 'chz' | 'bin';
export interface ObYozuv {
  tur: ObTur;
  /** qaysi xizmatdan chiqdi */
  dan: ObXizmat;
  /** qaysi xizmatga kirdi */
  ga: ObXizmat;
  /** koʻrsatiladigan nom (koʻcha, rakurs, varaq nomi) */
  nom: string;
  /** obyektning oʻz id si (koʻcha id, rakurs id) — bir xil obyektning yangi yozuvi eskisini almashtiradi */
  obj?: string;
  sana: string;
  /** yuborilgan maʼlumot izi */
  versiya: string;
}
export type ObKirish = Omit<ObYozuv, 'sana' | 'versiya'> & { /** iz shundan olinadi (versiya berilmasa) */ payload?: unknown; versiya?: string };

export const K_ZANJIR = 'zanjir';
/** bitta loyihada saqlanadigan yozuvlar soni (eng yangilari qoladi) */
export const ZANJIR_MAX = 200;
export const OB_TURLAR: readonly ObTur[] = ['uchastka', 'kocha_profil', 'daha', 'bino_seksiya', 'tahlil_xulosa', 'kadr', 'model_3d', 'render_natija', 'varaq'];

type KV = Pick<Storage, 'getItem' | 'setItem'>;
const ls = (): KV | null => { try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch { return null; } };
/** projctx.scoped bilan bir xil shakl (`kalit@<id>`); bu yerda alohida — projctx shu modulni import qiladi (seedSite) */
export const zanjirKey = (p: string | null | undefined): string => (p ? `${K_ZANJIR}@${p}` : K_ZANJIR);

/** Maʼlumot izi (FNV-1a, JSON ustidan). undefined → '' */
export function obHash(v: unknown): string {
  const s = v === undefined ? '' : typeof v === 'string' ? v : JSON.stringify(v);
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(36);
}

export function zanjirList(p: string | null | undefined, store: KV | null = ls()): ObYozuv[] {
  if (!store) return [];
  try {
    const a = JSON.parse(store.getItem(zanjirKey(p)) || '[]');
    return Array.isArray(a) ? a.filter(x => x && typeof x.tur === 'string' && typeof x.dan === 'string' && typeof x.ga === 'string') : [];
  } catch { return []; }
}

/** Yozuv qoʻshish; bir xil (tur, dan, ga, obj) ning eskisi almashtiriladi. Xotira yopiq boʻlsa — null, ish davom etadi */
export function zanjirYoz(p: string | null | undefined, y: ObKirish, store: KV | null = ls(), now: Date = new Date()): ObYozuv | null {
  if (!store) return null;
  const { payload, versiya, ...rest } = y;
  const it: ObYozuv = { ...rest, nom: String(rest.nom ?? '').slice(0, 120), sana: now.toISOString(), versiya: versiya ?? obHash(payload) };
  const same = (x: ObYozuv) => x.tur === it.tur && x.dan === it.dan && x.ga === it.ga && (x.obj ?? '') === (it.obj ?? '');
  const all = [it, ...zanjirList(p, store).filter(x => !same(x))].slice(0, ZANJIR_MAX);
  try { store.setItem(zanjirKey(p), JSON.stringify(all)); return it; } catch { return null; }
}

/** Oxirgi yozuv (tur, yoʻnalish va obyekt boʻyicha) */
export function zanjirOxirgi(p: string | null | undefined, q: { tur: ObTur; dan?: ObXizmat; ga?: ObXizmat; obj?: string }, store: KV | null = ls()): ObYozuv | null {
  return zanjirList(p, store).find(x => x.tur === q.tur && (!q.dan || x.dan === q.dan) && (!q.ga || x.ga === q.ga) && (q.obj === undefined || (x.obj ?? '') === q.obj)) ?? null;
}

/** Yuborilgan obyekt eskirganmi — hozirgi maʼlumot izi yozuvdagidan farq qiladi */
export const eskirgan = (y: ObYozuv, payload: unknown): boolean => y.versiya !== obHash(payload);

/** Xizmatlar kesimida qisqa holat: har (tur, dan, ga) juftligi uchun oxirgi yozuv — panel va sinov uchun */
export function zanjirXulosa(p: string | null | undefined, store: KV | null = ls()): ObYozuv[] {
  const seen = new Set<string>(), out: ObYozuv[] = [];
  for (const x of zanjirList(p, store)) { const k = `${x.tur}|${x.dan}|${x.ga}`; if (seen.has(k)) continue; seen.add(k); out.push(x); }
  return out;
}
