/** Hisob: sessiya (HttpOnly cookie api.archemistry.uz da), /me, kod soʻrash va tasdiqlash, Google, chiqish */
import { apiBase } from './config';
import { getLang } from '../i18n';
import { syncAcctOwner } from '../core/wm';
import { hududNomi } from '../core/hudud';

export interface Me { id: number; email: string | null; phone: string | null; name: string | null; balance: number; trialsLeft: number; owner?: boolean; notices?: { id: number; coins: number; kind: string; at: string }[] }
export interface AuthCfg { email: boolean; phone: boolean; google: string | null }
export class ApiError extends Error { constructor(public code: string, msg: string, public status = 0, public details?: { need?: number; balance?: number }) { super(msg); } }

let me: Me | null = null, checked: Promise<Me | null> | null = null;
const subs = new Set<(m: Me | null) => void>();
export const onAuth = (f: (m: Me | null) => void): (() => void) => { subs.add(f); return () => subs.delete(f); };
const set = (m: Me | null) => { me = m; subs.forEach(f => f(m)); };
export const current = (): Me | null => me;

async function call<T>(path: string, body?: unknown): Promise<T> {
  let r: Response;
  try {
    r = await fetch(apiBase() + path, { method: body === undefined ? 'GET' : 'POST', credentials: 'include', headers: body === undefined ? {} : { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
  } catch { throw new ApiError('offline', 'Server bilan aloqa yoʻq. Internetni tekshiring yoki birozdan keyin urinib koʻring.'); }
  const j = await r.json().catch(() => ({})) as { error?: string; message?: string; need?: number; balance?: number };
  if (!r.ok) throw new ApiError(j.error ?? 'server', j.message ?? 'Server xatosi', r.status, { need: j.need, balance: j.balance });
  return j as T;
}

/** Sessiya bormi (bir marta soʻraladi; xato — kirilmagan deb hisoblanadi) */
export function check(force = false): Promise<Me | null> {
  if (!checked || force) checked = call<Me>('/me').then(m => { syncAcctOwner(!!m.owner); set(m); giftNotes(m); return m; }, (e: unknown) => { if (e instanceof ApiError && e.status === 401) syncAcctOwner(false); set(null); return null; });
  return checked;
}
/** Sovgʻa xabari (account/notices.ts) — faqat koʻrilmagan sovgʻa boʻlsa yuklanadi */
function giftNotes(m: Me): void {
  if (!m.notices?.length) return;
  void import('./notices').then(x => x.showNotices(m.notices!, (upTo) => call('/me/notices/seen', { upTo }))).catch(() => { /* */ });
}
export const ownerGiftSignup = (): Promise<{ credited: number; coins: number }> => call('/owner/gift-signup', {});
export const config = (): Promise<AuthCfg> => call<AuthCfg>('/auth/config');
export const requestCode = (target: string): Promise<{ sent: boolean; kind: string }> => call('/auth/code', { target, lang: getLang() });
export async function verifyCode(target: string, code: string): Promise<Me | null> { await call('/auth/verify', { target, code }); return check(true); }
export async function google(credential: string): Promise<Me | null> { await call('/auth/google', { credential }); return check(true); }
export async function logout(): Promise<void> { try { await call('/auth/logout', {}); } finally { syncAcctOwner(false); checked = Promise.resolve(null); set(null); } }

/* ---------- toʻlov: tanga toʻplamlari (Payme / Click) ---------- */
export interface Pack { id: string; coins: number; uzs: number; usd: number }
export interface PayCfg { payme: boolean; click: boolean; multicard?: boolean; packs: Pack[] }
export interface Order { id: number; pack: string; coins: number; amount: number; provider: string; state: 'new' | 'paid' | 'cancelled' | 'refunded'; balance: number; kind?: 'coins' | 'pass' | 'file'; project?: string | null; tier?: string | null }
export const payConfig = (): Promise<PayCfg> => call<PayCfg>('/pay/config');
export const createOrder = (pack: string, provider: 'payme' | 'click' | 'multicard', opt: { project?: string; areaHa?: number; back?: string } = {}): Promise<{ orderId: number; amount: number; coins: number; url: string }> => call('/pay/order', { pack, provider, ...opt });
/** 18.12: Loyiha paketi narxi (server hisobi) */
export interface PassQuote { project: string; ha: number; tier: string; maxHa?: number | null; list?: number; founder?: boolean; foundersLeft?: number; credit?: number; uzs?: number; days?: number; renderCoins?: number; upgrade?: { from: string; paid: number; expiresAt: string } | null; renew?: { expiredAt: string; paid: number } | null; file?: { uzs: number; days: number }; have?: boolean; expiresAt?: string }
export const passQuote = (project: string, areaHa = 0): Promise<PassQuote> => call('/pass/quote', { project, areaHa });
export const orderStatus = (id: number): Promise<Order> => call<Order>(`/pay/order/${id}`);

/* ---------- tanga sarfi: narx, toza eksport, haftalik sinov, tarix (account/pay.ts) ---------- */
export const quote = (items: string[], areaHa = 0): Promise<{ coins: number; k: number; items: string[] }> => call('/quote', { items, areaHa });
export const exportTicket = (items: string[], areaHa: number, stateHash: string, project?: string | null): Promise<{ ticket: string; price: number; charged: number; balance: number; repeat: boolean; capped?: boolean; pass?: 'pass' | 'file'; filesLeft?: number; siteHa?: number }> => hududNomi().then(hudud => call('/export/ticket', { hudud, items, areaHa, stateHash, project: project ?? undefined }));
export const useTrial = (kind: string, ref?: string, project?: string | null, areaHa = 0): Promise<{ free: boolean; left: number; charged: number; balance: number; price?: number; capped?: boolean }> => hududNomi().then(hudud => call('/trial', { hudud, kind, ref, project: project ?? undefined, areaHa }));
/** 09.12: atrof hududi — narx maydondan serverda (bir hudud bir marta) */
export const ctxAreaCharge = (areaHa: number, ref: string, project?: string | null): Promise<{ free: boolean; charged: number; price: number; balance: number; already?: boolean; capped?: boolean }> => hududNomi().then(hudud => call('/ctx/area', { hudud, areaHa, ref, project: project ?? undefined }));
export interface ProjInfo { spent: number; cap: number; k: number; genFree: number; siteHa?: number; ha?: number;
  pass?: { tier: string; maxHa: number | null; expiresAt: string; covers: boolean } | null; passExpired?: { tier: string; expiredAt: string } | null; filesLeft?: number }
export const projectInfo = (project: string, areaHa = 0): Promise<ProjInfo> => call('/project/info', { project, areaHa });
export interface Prices { items: Record<string, { coins: number; mr: boolean }>; trials: Record<string, { coins: number; mr: boolean }>; trialsPerWeek: number; genFree: number }
export const prices = (): Promise<Prices> => call<Prices>('/prices');
export interface HistItem { delta: number; reason: string; ref: string | null; created_at: string }
export const history = (): Promise<HistItem[]> => call<{ items: HistItem[] }>('/me/history').then(r => r.items);

/** Egasi paneli (faqat OWNER_EMAILS dagi hisob) */
export interface OwnerStats {
  at: string;
  users: { total: number; d1: number; d7: number; d30: number; google: number; email: number; phone: number; active7: number; active30: number };
  signups: { day: string; c: number }[];
  countries?: { users: { country: string; c: number }[]; active30: { country: string; c: number }[]; unknown: number };
  people?: { uid?: number; country?: string | null; at: string | null; who: string | null; method: 'google' | 'email' | 'phone'; balance: number; seen: string | null }[];
  payments: { paid: number; revenue: number; revenue30: number; buyers: number; open: number; cancelled: number;
    byPack: { pack: string; c: number; s: number }[]; byPs: { ps: string; c: number; s: number }[];
    recent: { id: number; uid?: number; pack: string; coins: number; amount: number; ps: string; state: string; at: string; who: string | null }[] };
  coins: { bought: number; granted: number; spent: number; spend30: { reason: string; item: string; c: number; coins: number }[]; exports30: { bundle: string; c: number }[];
    grants?: { uid?: number; coins: number; note: string; at: string; who: string | null }[] };
  projects: { n: number; spent: number; gen: number };
}
export const ownerStats = (): Promise<OwnerStats> => call<OwnerStats>('/owner/stats');
/** «Koʻrsatish»: shu id lar uchun toʻliq pochta/telefon (roʻyxat sukut boʻyicha yashirin) */
export interface OwnerContact { email: string | null; phone: string | null; name: string | null }
export const ownerReveal = (ids: number[]): Promise<{ contacts: Record<string, OwnerContact> }> => call('/owner/reveal', { ids });
/** Foydalanuvchi kartochkasi */
export interface OwnerUser {
  id: number; email: string | null; phone: string | null; name: string | null; lang: string; country: string | null; method: 'google' | 'email' | 'phone'; at: string | null;
  coins: { balance: number; bought: number; granted: number; spent: number };
  sessions: { at: string | null; country: string | null; city: string | null }[];
  countries: { country: string; c: number }[];
  spendByItem: { item: string; reason: string; c: number; coins: number }[];
  ledger: { delta: number; reason: string; item: string; note: string; at: string | null }[];
  orders: { id: number; pack: string; coins: number; amount: number; state: string; ps: string; at: string | null }[];
  projects: { project: string; spent: number; gen: number; at: string | null }[];
  exports: { bundle: string; c: number }[];
}
/** Foydalanish: voronka, qaytish, eng koʻp harakatlar (server events jadvali) */
export interface OwnerUsage {
  since: string | null; anons30: number;
  funnel: { key: 'open' | 'step1' | 'login' | 'step3' | 'paid'; c: number }[];
  daily: { d: string; who: number }[];
  services: { svc: string; who: number; c: number }[];
  top: { svc: string; name: string; c: number; who: number }[];
  cohorts: { wk: string; size: number; w: (number | null)[] }[];
  sources?: { s: string; who: number; login: number }[];
  campaigns?: { s: string; c: string; who: number }[];
  devices?: { k: 'desktop' | 'tablet' | 'phone'; who: number; touch: number }[];
  errors?: { name: string; svc: string; m: string; src: string; c: number; who: number; last: string }[];
}
export const ownerUsage = (): Promise<OwnerUsage> => call<OwnerUsage>('/owner/usage');
export const ownerUser = (id: number): Promise<OwnerUser> => call<OwnerUser>(`/owner/user/${id}`);
/** Sinov kirishi: pochta boʻyicha tanga berish (sotuv emas). key — bir martalik kalit: ikki marta bosilsa ham bir marta yoziladi */
export interface GrantRes { applied: boolean; balance: number; isNew: boolean; who: string | null; coins: number }
export const ownerGrant = (email: string, coins: number, note: string, key: string): Promise<GrantRes> => call<GrantRes>('/owner/grant', { email, coins, note, key });
/** Foydalanish xaritasi (server/src/hudud.js): oy va hudud boʻyicha jami. jami — hududi nomaʼlum sarf va fayllar bilan birga */
export type HududTur = 'loyiha' | 'tanga' | 'fayl';
export interface HududQator { oy: string; h: string; tur: HududTur; nima: string; soni: number; tanga: number }
export interface OwnerHudud { at: string; oy: string; hudud: HududQator[]; jami: Omit<HududQator, 'h'>[] }
export const ownerHudud = (): Promise<OwnerHudud> => call<OwnerHudud>('/owner/hudud');
