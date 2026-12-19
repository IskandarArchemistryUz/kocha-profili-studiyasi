/** Me'yorlar to'plami: loyiha va xizmatlar uchun yagona, yozuvsiz o'qish qatlami. */
import { placeOf } from './place';
import { scoped } from './projctx';
import type { NormSet } from '../norms/sets';

type Store = Pick<Storage, 'getItem' | 'setItem'>;
type StoredNorm = { v: 1; set: NormSet; by: 'user' | 'auto'; t: number };
export type NormSource = 'project' | 'legacy' | 'pref' | 'place' | 'default';

const ID_RE = /^[A-Za-z0-9_-]{4,64}$/;
const PREF_KEY = 'kps_norm_pref';

/** To'plam nomi ruxsat etilganmi. */
export function isNormSet(x: unknown): x is NormSet { return x === 'UZ' || x === 'intl' || x === 'UA'; }

const validId = (x: unknown): x is string => typeof x === 'string' && ID_RE.test(x);
const browserStore = (): Store | null => { try { return typeof localStorage === 'undefined' ? null : localStorage; } catch { return null; } };
const getStore = (store?: Store): Store | null => store ?? browserStore();

/** Eski yalang'och satr ham avvalgi qo'lda tanlov deb o'qiladi. */
function stored(raw: string | null): StoredNorm | null {
  if (isNormSet(raw)) return { v: 1, set: raw, by: 'user', t: 0 };
  if (!raw) return null;
  try {
    const x: unknown = JSON.parse(raw);
    if (!x || typeof x !== 'object') return null;
    const v = x as Partial<StoredNorm>;
    return v.v === 1 && isNormSet(v.set) && (v.by === 'user' || v.by === 'auto') && typeof v.t === 'number' && Number.isFinite(v.t)
      ? { v: 1, set: v.set, by: v.by, t: v.t } : null;
  } catch { return null; }
}

function read(key: string, store?: Store): StoredNorm | null {
  try { return stored(getStore(store)?.getItem(key) ?? null); } catch { return null; }
}

/** Koordinatadan joy tavsiya qiladigan to'plam; xato koordinata Toshkentga aylanmaydi. */
export function suggestNorm(lngLat: unknown): NormSet | null {
  if (!Array.isArray(lngLat) || lngLat.length < 2) return null;
  const [lng, lat] = lngLat;
  if (typeof lng !== 'number' || typeof lat !== 'number' || !Number.isFinite(lng) || !Number.isFinite(lat) || lng < -180 || lng > 180 || lat < -90 || lat > 90) return null;
  return placeOf(lng, lat).norms;
}

function legacyNorm(x: unknown): NormSet | null {
  if (isNormSet(x)) return x;
  if (!x || typeof x !== 'object') return null;
  const o = x as { settings?: { normSet?: unknown }; normSet?: unknown };
  return isNormSet(o.settings?.normSet) ? o.settings.normSet : isNormSet(o.normSet) ? o.normSet : null;
}

/** Ustuvorlik: loyiha tanlovi, eski hujjat, bosh sahifa, joy, so'ng sukut. */
export function resolveNorm({ projectId, legacy, origin, store }: { projectId?: string | null; legacy?: unknown; origin?: unknown; store?: Store }): { set: NormSet; source: NormSource } {
  const project = validId(projectId) ? read(scoped('norm', projectId), store) : null;
  if (project) return { set: project.set, source: 'project' };
  const old = legacyNorm(legacy);
  if (old) return { set: old, source: 'legacy' };
  const pref = read(PREF_KEY, store);
  if (pref) return { set: pref.set, source: 'pref' };
  const place = suggestNorm(origin);
  return place ? { set: place, source: 'place' } : { set: 'UZ', source: 'default' };
}

/** Loyiha tanlovini saqlash; avtomatik yozuv qo'lda tanlanganini almashtirmaydi. */
export function writeNorm(projectId: string, set: NormSet, by: 'user' | 'auto', store?: Store, now = Date.now()): boolean {
  if (!validId(projectId) || !isNormSet(set) || (by !== 'user' && by !== 'auto')) return false;
  const s = getStore(store); if (!s) return false;
  const key = scoped('norm', projectId);
  try {
    if (by === 'auto' && read(key, s)?.by === 'user') return false;
    s.setItem(key, JSON.stringify({ v: 1, set, by, t: Number.isFinite(now) ? now : Date.now() } satisfies StoredNorm));
    return true;
  } catch { return false; }
}

/** Tanlangan to'plam joy tavsiyasidan farq qilsa, to'smaydigan ogohlantirish uchun. */
export function normMismatch(set: NormSet, origin: unknown): { suggested: NormSet } | null {
  const suggested = suggestNorm(origin);
  return suggested && suggested !== set ? { suggested } : null;
}
