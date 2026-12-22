/**
 * Chizmadon avto-joylashtirish (bitta oyna, 2026-10-19). «Loyihadan» kelgan materiallar → maket oilasining varaq turlari.
 * Har varaq turi materiallar bilan sinab toʻldiriladi (tryFill), keyin nur qidiruvi (beam) eng arzon ketma-ketlikni tanlaydi:
 *   narx = varaqlar × 60 − ball + joysiz materiallar (asosiy 500, kichik 45).
 * Strukturaviy varaqlar (mundarija, boʻlim ajratgich, chetgacha render) sahifalashda ishtirok etmaydi.
 * Foydalanuvchi i-varaq turini majburlashi (force) va materialni katakka sudrashi (applyOv) mumkin.
 * Bu modul DOM ga bogʻliq emas — faqat maʼlumot va hisob.
 */
import { LAYOUTS, type LFamily, type LPage, type LRole, type LSlot } from './layouts';
import { MUQOVA_ID, XULOSA_ID, albomRank, HUDUD_ID } from './albom/tartib';

/** Material roli — qaysi katak turlariga tushishi shundan aniqlanadi */
/** plan — loyiha xaritasi (bosh reja, Varaqlardan); image — render, foto, sahna rasmi */
export type MRole = 'title' | 'locator' | 'legend' | 'table' | 'chart' | 'text' | 'image' | 'plan' | 'axon' | 'section' | 'page';
/** 18.11: axon — aksonometriya (sahnadan), section — koʻcha profili / kesim va fasad, page — boshqa xizmatdan kelgan tayyor varaq (Joyshunos hisoboti va h.k.) */

/** Chizish konteksti: varaq birligi (u, mm), palitra va h.k. — render.ts beradi */
export interface MatCtx { u: number; P: Record<string, string>; [k: string]: unknown }
export interface Rect { x: number; y: number; w: number; h: number }

/** «Loyihadan» material: Master reja qadamlari, Joyshunos, xarita oynalari, TIK jadvali, kesim va h.k. */
export interface Material {
  id: string; role: MRole; name: string; title: string;
  visible: boolean; accent: string | null; scale: number;
  /** joylashuv xaritasi darajasi: 0 — davlat, 1 — viloyat, 2 — tuman */
  level?: number;
  /** juft material: shu id dagi reja bilan bitta varaqda (masalan, kvartirografiya — reja chapda, eksplikatsiya oʻng panelda) */
  pair?: string;
  /** 18.11: erkin juft — «Loyiha albomi»da shu id dagi reja bilan bitta varaqda (yer / yashil balansi jadvali) */
  near?: string;
  /** joysiz qolsa kam jarima (juft bezak materiallari — vaziyat sxemasi) */
  minor?: boolean;
  kind?: string;
  /** qoʻlda tahrirlangan matn (null — avtomatik) */
  text?: string | null;
  /** katakni chizish (mm, SVG boʻlagi); yoʻq boʻlsa — render.ts namunasi */
  render?: (r: Rect, ctx: MatCtx, bare?: boolean) => string;
  /** foydalanuvchi rasmi bilan almashtirilgan */
  own?: boolean;
  /** 16.12: maʼlumoti bormi (masalan relyef yuklanmagan — yoʻq); albom darajasi tanlanganda maʼlumotsizi yoqilmaydi */
  has?: () => boolean;
  /** 22.12: maʼlumoti hali yuklanmagan (atrof, xizmat obyektlari, shamol) — albom darajasi uni yoqadi, varagʻi maʼlumot kelgach chiqadi */
  kut?: () => boolean;
  /** 22.12: tanlangan, lekin hozircha mazmuni yoʻq (maʼlumot kelmagan yoki obyekt topilmagan): «Loyiha albomi»da boʻsh varaq chiqmaydi */
  skip?: boolean;
  /** katak ichidagi koʻrinish (kesish, kattalashtirish) — xarita va rasmlar */
  view?: { z: number; cx: number; cy: number } | null;
  /** qavat rejasi: qoʻlda tanlangan masshtab (1:N), null — avtomatik */
  ms?: number | null;
}

/** Katak roli → qabul qiladigan material rollari (birinchisi — afzal) */
export const ACCEPT: Partial<Record<LRole, MRole[]>> = {
  title: ['title'], figure: ['image', 'plan', 'axon', 'section', 'page', 'locator', 'chart', 'table'], render: ['image', 'axon'], photo: ['image'],
  locator: ['locator'], map: ['plan', 'locator', 'axon', 'section', 'page'], map_small: ['locator', 'chart', 'plan'], module: ['chart', 'locator', 'plan', 'table', 'text'],
  chart: ['chart'], table: ['table', 'page'], kpi: ['table'], checklist: ['table', 'text'], lead: ['text'], text: ['text', 'legend'],
  note: ['text', 'legend'], caption: ['text'], legend: ['legend'], section: ['section', 'image'], axon: ['axon', 'image'],
};
/** Bezak kataklari — toʻldirilmaydi va boʻsh hisoblanmaydi */
export const NEUTRAL: Partial<Record<LRole, 1>> = { field: 1, chapter: 1, stamp: 1, shifr: 1, toc: 1 };
/** Joysiz qolsa kam jarima oladigan kichik materiallar */
export const MINOR: Partial<Record<MRole, 1>> = { legend: 1, text: 1 };

export const accepts = (slotRole: LRole, matRole: MRole): boolean => (ACCEPT[slotRole] ?? []).includes(matRole);

/** Katak maydoni toʻr birligida (foizli kataklar 12×8 toʻrga keltiriladi) */
export const cells = (s: LSlot): number => (s.fx != null ? (s.fw ?? 0) * (s.fh ?? 0) * 96 / 10000 : (s.cs ?? 1) * (s.rs ?? 1));
const isTitleSlot = (s: LSlot, fam: LFamily) => s.role === 'title' && fam.chrome !== 'poster';

export interface Fill {
  page: LPage;
  /** katak raqami → material */
  assign: Map<number, Material>;
  /** toʻldirilmagan (lekin toʻldirilishi mumkin boʻlgan) kataklar */
  empty: Set<number>;
  used: Set<string>;
  score: number;
  /** shu oʻringa muqobil varaq turlari (ball boʻyicha, ≤ 6) */
  alts?: Fill[];
  /** 06.11: oʻz katagi topilmagan shartli belgilar — shu katakdagi material yonida (katak ichidan ajratiladi, chizma ustiga tushmaydi) */
  att?: Map<number, Material>;
  /** 22.12: shu varaq oʻz ichiga olgan materiallar («Hudud va iqlim» ← joylashuv xaritalari, quyosh yoʻli, pasport, xulosa) — alohida chizilmaydi */
  incl?: string[];
}

/** Bitta varaq turini materiallar bilan sinab toʻldirish. Katta kataklar birinchi. */
/** 05.12 (egasi: «Moliyaviy natija kichraytirilmasin va kesilmasin»): tayyor sahifa (Moliya, Sezgirlik, SWOT, Joyshunos hisoboti) faqat
 *  varaqning deyarli hammasini egallaydigan katakka — oiladagi eng katta katakning ≥ 85 % i (mr: «Rivojlanish matritsasi», la: «Tayyor varaq») */
const bigMax = new WeakMap<LFamily, number>();
const bigSlot = (s: LSlot, fam: LFamily): boolean => {
  let m = bigMax.get(fam);
  if (m == null) { m = Math.max(1, ...fam.pages.flatMap(p => p.slots.filter(q => q.role === 'map' || q.role === 'figure' || q.role === 'table').map(cells))); bigMax.set(fam, m); }
  return cells(s) >= 0.85 * m;
};
export function tryFill(page: LPage, pool: Material[], fam: LFamily, paired: Set<string> = new Set(pool.filter(e => e.visible).map(e => e.id))): Fill {
  const used = new Set<string>(), assign = new Map<number, Material>(), empty = new Set<number>();
  const order = page.slots.map((s, k) => [s, k] as const).sort((a, b) => cells(b[0]) - cells(a[0]));
  const famPairs = fam.pages.some(p => p.pairs), partnered = (e: Material) => pool.some(q => q.pair === e.id && q.role === 'locator');   // 02.11: kvartirografiya rejasi — vaziyat sxemasi jufti bor; faqat jadvalli (yer balansi) — oddiy reja
  for (const [s, k] of order) {
    if (NEUTRAL[s.role] || isTitleSlot(s, fam)) continue;
    const acc = ACCEPT[s.role];
    if (!acc) { empty.add(k); continue; }
    let best: Material | undefined;
    // juftli material faqat oʻz rejasi bilan bitta varaqda (reja koʻrinmasa — erkin); juft shu varaqda boʻlsa — birinchi navbatda
    // paired — albomdagi koʻrinadigan materiallar: juftining rejasi albomda boʻlsa, jadval faqat shu reja bilan bitta varaqda
    const pairOk = (e: Material) => !e.pair || used.has(e.pair) || !paired.has(e.pair);
    best = pool.find(e => !used.has(e.id) && !!e.pair && used.has(e.pair) && acc.includes(e.role));
    if (!best) for (const role of acc) {
      const ok = (e: Material) => !used.has(e.id) && e.role === role && pairOk(e) && (s.role !== 'map_small' || role !== 'locator' || (e.level ?? 0) > 0) && (role !== 'page' || bigSlot(s, fam) || (e.id === HUDUD_ID && page.id === 'la-hudud'));
      // juftli reja (kvartirografiya) — oila «Kvartirografiya» varagʻiga ega boʻlsa, faqat oʻsha varaqda (u yerda birinchi navbatda);
      // aks holda (oilada bunday varaq yoʻq) — oddiy reja kabi
      if (role === 'plan' && page.pairs) best = pool.find(e => ok(e) && partnered(e));
      best ??= pool.find(e => ok(e) && !(role === 'plan' && famPairs && !page.pairs && partnered(e)));
      if (best) break;
    }
    // joylashuv darajasi: katta katakka — davlat (0), kichigiga — tuman (eng katta daraja)
    if (best?.role === 'locator' && !best.pair) {
      const locs = pool.filter(e => !used.has(e.id) && e.role === 'locator' && !e.pair && (s.role !== 'map_small' || (e.level ?? 0) > 0)).sort((a, b) => (a.level ?? 0) - (b.level ?? 0));
      if (locs.length) best = cells(s) >= 20 ? locs[0] : locs[locs.length - 1];
    }
    if (best) { used.add(best.id); assign.set(k, best); } else empty.add(k);
  }
  // 22.12 (albom qayta tekshiruvi): bir varaqdagi kichik joylashuv kataklari chapdan oʻngga — yirikdan maydaga (Davlat → Viloyat → Tuman).
  // Yuqoridagi tanlov birinchi kichik katakka tumanni, keyingisiga viloyatni qoʻyardi: tartib Davlat → Tuman → Viloyat boʻlib qolardi
  const smallLoc = [...assign].filter(([k, e]) => e.role === 'locator' && !e.pair && cells(page.slots[k]) < 20)
    .sort(([a], [b]) => (page.slots[a].r ?? page.slots[a].fy ?? 0) - (page.slots[b].r ?? page.slots[b].fy ?? 0) || (page.slots[a].c ?? page.slots[a].fx ?? 0) - (page.slots[b].c ?? page.slots[b].fx ?? 0));
  if (smallLoc.length > 1) { const els = smallLoc.map(([, e]) => e).sort((a, b) => (a.level ?? 0) - (b.level ?? 0)); smallLoc.forEach(([k], i) => assign.set(k, els[i])); }
  // ball: toʻlgan maydon ulushi − boʻsh maydon jarimasi + toʻlgan kataklar soni
  const W: Partial<Record<LRole, number>> = { caption: 0, note: 0, legend: 0.2, lead: 0.35 };
  let tot = 0, fc = 0, ec = 0;
  page.slots.forEach((s, k) => {
    if (NEUTRAL[s.role] || isTitleSlot(s, fam)) return;
    const wt = W[s.role] ?? 1, c = cells(s);
    tot += c * (assign.has(k) ? 1 : wt);
    if (assign.has(k)) fc += c; else if (empty.has(k)) ec += c * wt;
  });
  const score = tot ? fc / tot * 100 - ec / tot * 120 + assign.size * 6 : -999;
  return { page, assign, empty, used, score };
}

/** Sahifalashda ishtirok etmaydigan varaqlar: mundarija, boʻlim, chetgacha render (muqova) */
export const structural = (p: LPage): boolean => p.slots.some(q => q.role === 'toc' || q.role === 'chapter' || (q.role === 'render' && !!q.bleed));

export interface PState { seq: Fill[]; pool: Material[]; score: number }
export const cost = (st: PState): number => st.seq.length * 60 - st.score + st.pool.reduce((a, e) => a + (MINOR[e.role] || e.minor ? 45 : 500), 0);

export interface Paginated { pages: Fill[]; left: Material[]; titleEl: Material | null }

/**
 * Sahifalash: nur qidiruvi. force[i] = varaq turi id si — i-oʻringa majburan shu tur.
 * Plakat oilasi (poster) — bitta varaq; boshqalar ≤ 6 varaq chuqurlikda qidiriladi.
 */
export function paginate(fam: LFamily, mats: Material[], force: Record<number, string> = {}): Paginated {
  // 22.12: tushuntiradigan xaritasi ham, quyosh yoʻli ham yoʻq albomda «Shartli belgilar» chiqmaydi («Joy topilmadi» ham emas)
  if (!mats.some(e => e.visible && !e.skip && BELGILI.has(e.id))) mats = mats.filter(e => e.role !== 'legend');
  if (fam.seq) return paginateSeq(fam, mats, force);
  // 18.12: albom muqovasining pastki qismi (mundarija) — faqat «Loyiha albomi»da; boshqa maketlarda katakka tushmaydi
  // 22.12: «Hudud va iqlim» sahifasi ham — boshqa maketlarda joylashuv xaritalari, quyosh yoʻli va pasport oʻz kataklarida turadi
  let pool0 = mats.filter(e => e.visible && e.id !== MUQOVA_ID && e.id !== HUDUD_ID);
  const titleEl = pool0.find(e => e.role === 'title') ?? null;
  if (fam.chrome !== 'poster') pool0 = pool0.filter(e => e.role !== 'title'); // sarlavha varaq tepasida (chrome)
  const pages = fam.pages.filter(p => !structural(p)), vis = new Set(pool0.map(e => e.id));
  // 02.11 (egasi: albomga sukut boʻyicha barcha rejalar): sahifalar soni materiallarga qarab (avval 6 bilan cheklangan — qolganlari «Joy topilmadi»)
  const maxDepth = fam.chrome === 'poster' ? 1 : Math.min(30, Math.max(6, Math.ceil(pool0.length / 2) + 2)), BEAM = 10, EXP = 7;
  let beam: PState[] = [{ seq: [], pool: pool0, score: 0 }];
  let done: PState[] = [];
  if (!pool0.length) return { pages: [], left: [], titleEl };
  for (let d = 0; d < maxDepth && beam.length; d++) {
    const next: PState[] = [];
    for (const st of beam) {
      const forced = force[st.seq.length];
      let cands = pages.map(p => tryFill(p, st.pool, fam, vis)).filter(c => c.assign.size > 0).sort((a, b) => b.score - a.score);
      if (forced) { const f = cands.find(c => c.page.id === forced); if (f) cands = [f]; }
      if (!cands.length) { done.push(st); continue; }
      const alts = cands.slice(0, 6);
      for (const c of cands.slice(0, EXP)) {
        const ns: PState = { seq: st.seq.concat([{ ...c, alts }]), pool: st.pool.filter(e => !c.used.has(e.id)), score: st.score + c.score };
        (ns.pool.length ? next : done).push(ns);
        if (ns.pool.length && ns.pool.every(e => MINOR[e.role] || e.minor)) done.push(ns);
      }
    }
    next.sort((a, b) => cost(a) - cost(b)); beam = next.slice(0, BEAM);
  }
  done = done.concat(beam).sort((a, b) => cost(a) - cost(b));
  const best = done[0] ?? { seq: [], pool: pool0, score: 0 };
  // 05.12 (egasi: «boʻsh + kataklar togʻrilansin»): boʻsh katakli varaq — shu materiallar boʻsh kataksiz sigʻadigan varaq turi boʻlsa, oʻshanga
  best.seq = best.seq.map((f, i) => {
    if (!f.empty.size || force[i]) return f;
    const ms = pool0.filter(e => f.used.has(e.id));
    const c = pages.map(p => tryFill(p, ms, fam, vis)).filter(c => !c.empty.size && c.used.size === ms.length).sort((a, b) => b.score - a.score)[0];
    return c ? { ...c, alts: f.alts } : f;
  });
  // majburlangan muqobil har doim roʻyxatda koʻrinsin
  return { pages: best.seq, left: best.pool, titleEl };
}

/** Materialni katakka sudrash natijasi (pagination ustidan qoʻyiladi) */
export interface Ov { a: string; pi: number; k: number }

/**
 * Sudrab qoʻyishlarni qoʻllash (joyida). Mos rol boʻlsa material katakka oʻtadi; katakdagi eski material
 * — mos boʻlsa — boʻshagan joyga, aks holda joysizlar roʻyxatiga. Mos kelmaydigan yoki eskirgan amallar tashlanadi.
 * Qaytadi: saqlanib qolgan amallar.
 */
export function applyOv(PG: Paginated, ov: Ov[], mats: Material[]): Ov[] {
  const keep: Ov[] = [];
  for (const op of ov) {
    const pk = PG.pages[op.pi]; if (!pk) continue;
    const s = pk.page.slots[op.k], a = mats.find(e => e.id === op.a);
    if (!s || !a || !a.visible || !accepts(s.role, a.role)) continue;
    let from: [number, number] | null = null;
    PG.pages.forEach((q, qi) => q.assign.forEach((el, kk) => { if (el.id === a.id) from = [qi, kk]; }));
    const b = pk.assign.get(op.k);
    const f = from as [number, number] | null;
    if (f && f[0] === op.pi && f[1] === op.k) { keep.push(op); continue; }
    if (f) {
      const fq = PG.pages[f[0]], fs = fq.page.slots[f[1]];
      fq.assign.delete(f[1]);
      if (b && accepts(fs.role, b.role)) fq.assign.set(f[1], b);
      else { fq.empty.add(f[1]); if (b) PG.left.push(b); }
    } else {
      PG.left = PG.left.filter(e => e.id !== a.id);
      if (b) PG.left.push(b);
    }
    pk.assign.set(op.k, a); pk.empty.delete(op.k); keep.push(op);
  }
  return keep;
}

/** Sudrab qoʻyish oldidan tekshiruv: mos boʻlsa null, aks holda katak roli nomi (xabar uchun) */
export function dropReject(slot: LSlot, m: Material): string | null {
  return accepts(slot.role, m.role) ? null : LAYOUTS.roles[slot.role][0];
}

/** «Shartli belgilar» (materials.ts) tushuntiradigan materiallar: davlat, viloyat, tuman chegaralari va quyosh yoʻli chiziqlari */
const BELGILI = new Set(['loc0', 'loc1', 'loc2', 'sun']);
/**
 * 06.11 (03.11 roʻyxati: «Chizmadon «Shartli belgilar» joy topmaydi»): maket oilasida boʻsh legenda/izoh katagi qolmasa,
 * shartli belgilar joysiz qolardi (kichik material — qoʻshimcha varaq ochilmaydi). Endi u oʻzi tushuntiradigan materialning
 * katagiga biriktiriladi — joylashuv xaritasi yoki quyosh yoʻli, eng katta katakdagisiga. Chizishda katak ichidan alohida tasma
 * ajratiladi (album.ts) — xarita ustiga tushmaydi. 22.12: begona diagramma, reja yoki rasmga biriktirilmaydi (aholi yosh tarkibi ostida chiqib qolgan edi).
 */
export function attachLeft(PG: Paginated): void {
  PG.pages.forEach(pk => { delete pk.att; });
  for (const L of PG.left.filter(e => e.role === 'legend')) {
    let best: { pi: number; k: number; sc: number } | null = null;
    PG.pages.forEach((pk, pi) => pk.assign.forEach((el, k) => {
      if (pk.att?.has(k) || !BELGILI.has(el.id)) return;
      const sc = cells(pk.page.slots[k]);
      if (!best || sc > best.sc) best = { pi, k, sc };
    }));
    const b = best as { pi: number; k: number } | null;
    if (!b) continue;
    (PG.pages[b.pi].att ??= new Map()).set(b.k, L);
    PG.left = PG.left.filter(e => e.id !== L.id);
  }
}

/** Material qaysi varaq va katakda: id → {pi, k} */
export function placements(PG: Paginated): Record<string, { pi: number; k: number }> {
  const out: Record<string, { pi: number; k: number }> = {};
  PG.pages.forEach((pk, pi) => { pk.assign.forEach((el, k) => { out[el.id] = { pi, k }; }); pk.att?.forEach((el, k) => { out[el.id] ??= { pi, k }; }); pk.incl?.forEach(id => { out[id] ??= { pi, k: [...pk.assign.keys()][0] }; }); });
  return out;
}

export const familyById = (id: string): LFamily => LAYOUTS.families.find(f => f.id === id) ?? LAYOUTS.families[0];

/** «Loyiha albomi» (18.11): har material oʻz varaq turida, mantiqiy tartibda */
export const SITE_IDS = new Set(['loc0', 'loc1', 'loc2', 'legend', 'pass', 'sun', 'izoh', 'day', 'temp']);
const ANALYSIS = /^p:plan:(insol|relyef|shamol|issiq|hand|twi|svc:|cheklov|navbat)/;
/** Tartib: rejalar → aksonometriya → kesimlar → tahlil → kvartirografiya → jadvallar → renderlar → boshqa xizmat varaqlari */
export function seqRank(m: Material): number {
  // 18.12 (albom): Joylashuv va Huquqiy rejim — rejalardan oldin; qolgan yangi sahifalar — tayyor varaqlardan keyin, Meʼyorlar oxirida
  const ar = albomRank(m.id);
  if (ar != null) return ar;
  if (m.role === 'plan') return m.id.startsWith('p:apt') || m.kind === 'floor' ? 5 : ANALYSIS.test(m.id) ? 4 : m.id.startsWith('i:') ? 1.5 : 1;
  return ({ axon: 2, section: 3, table: 6, chart: 6.5, image: 7, page: 8, text: 9, locator: 9, legend: 9.5 } as Partial<Record<MRole, number>>)[m.role] ?? 9;
}
/**
 * Ketma-ket sahifalash (fam.seq): 1) hudud varagʻi — joylashuv (davlat, viloyat, tuman), quyosh yoʻli, kun uzunligi, pasport, xulosa;
 * 2) har reja, aksonometriya, kesim, render — alohida varaqda katta; reja jufti (eksplikatsiya, vaziyat sxemasi, balans jadvali) — shu varaqda.
 * force[i] — i-varaq turini almashtirish (mos kelsa).
 */
export function paginateSeq(fam: LFamily, mats: Material[], force: Record<number, string> = {}): Paginated {
  let pool = mats.filter(e => e.visible && !e.skip);
  const titleEl = pool.find(e => e.role === 'title') ?? null;
  pool = pool.filter(e => e.role !== 'title');
  const pg = (id: string) => fam.pages.find(p => p.id === id);
  const vis = new Set(pool.map(e => e.id)), used = new Set<string>(), out: Fill[] = [];
  const put = (pageId: string, sub: Material[], free = false, own = false) => {
    // own — varaq turi almashtirilmaydi (boshqa turda pastki kataklar yoʻq, materiallar yoʻqolardi)
    const forced = own ? '' : force[out.length], P = (forced && pg(forced)) || pg(pageId); if (!P) return;
    // free — juft jadval oʻz varagʻida: jufti (boshqa varaqda) uni bogʻlamaydi
    const f = tryFill(P, sub.filter(e => !used.has(e.id)), fam, free ? new Set<string>() : vis);
    if (!f.assign.size) return;
    f.used.forEach(id => used.add(id)); out.push({ ...f, alts: [f] });
  };
  // muqova — birinchi render (yoʻq boʻlsa — fasadli aksonometriya)
  const cover = pool.find(e => e.role === 'image') ?? pool.find(e => e.id === 'p:axo:fasad');
  // 18.12 (albom, TIA): muqova pastida nom, koʻrsatkichlar, qurilish izi va mundarija; undan keyin darhol «Qisqa xulosa»
  const info = pool.find(e => e.id === MUQOVA_ID);
  if (info) put('la-muqova', cover ? [cover, info] : [info]);
  else if (cover) put('la-cover', [cover]);
  const xul = pool.find(e => e.id === XULOSA_ID);
  // 22.12 (albom tahlili): albomning oʻz sahifalari — umumiy sarlavha, raqam va pastki satr bilan (oldin ramkasiz, raqamsiz alohida uslub edi)
  if (xul) put('la-sahifa', [xul]);
  const site = pool.filter(e => SITE_IDS.has(e.id)), hud = pool.find(e => e.id === HUDUD_ID), xar = (e: Material) => e.role === 'locator' || e.role === 'chart';
  // 22.12 (egasi: «hudud, tuman, respublika geometriyasi bir-birining ichiga tushmayapti»): ustida — ichma-ich xaritalar sahifasi, ostida — quyosh yoʻli,
  // pasport va xulosa oʻz kataklarida (tanlash, almashtirish, xulosani varaqda tahrirlash saqlanadi). Joylashuv xaritalari va ularning belgilari sahifa ichida
  if (hud && force[out.length] !== 'la-site') {
    put('la-hudud', [hud, ...site.filter(e => e.role !== 'locator' && e.role !== 'legend')], false, true);
    // sahifa ichidagilari: joylashuv xaritalari, belgilar va quyosh yoʻli bilan birga kun uzunligi; sigʻmagan diagramma (harorat) — oʻz varagʻida
    if (used.has(hud.id)) {
      const ichida = site.filter(e => !used.has(e.id) && (e.role === 'locator' || e.role === 'legend' || (e.id === 'day' && used.has('sun'))));
      out[out.length - 1].incl = ichida.map(e => e.id); ichida.forEach(e => used.add(e.id));
      for (const e of site) if (e.role === 'chart' && !used.has(e.id)) put('la-sahifa', [e]);
    }
  } else if (site.some(xar)) {
    put('la-site', site);
    // egasi eski hudud varagʻini oʻzgartirib qoʻygan albom: oʻsha varaq qoladi, yangi sahifa ikkinchi marta qoʻshilmaydi
    if (hud && site.some(e => used.has(e.id))) { out[out.length - 1].incl = [hud.id]; used.add(hud.id); }
  }
  const rest = pool.filter(e => !used.has(e.id) && !SITE_IDS.has(e.id)).map((e, i) => [e, i] as const).sort((a, b) => seqRank(a[0]) - seqRank(b[0]) || a[1] - b[1]).map(x => x[0]);
  for (const m of rest) {
    if (used.has(m.id) || (m.pair && vis.has(m.pair)) || (m.near && vis.has(m.near) && !used.has(m.near))) continue;
    const mates = pool.filter(e => e.pair === m.id || e.near === m.id);
    if (m.role === 'plan') put(mates.some(e => e.role === 'locator') ? 'la-apt' : mates.length ? 'la-plan-t' : 'la-plan', [m, ...mates]);
    else if (m.role === 'axon') put('la-axon', [m]);
    else if (m.role === 'section') put('la-sec', [m]);
    else if (m.role === 'image') put('la-image', [m]);
    else if (m.role === 'page') put(m.id.startsWith('p:page:a:') ? 'la-sahifa' : 'la-page', [m]);
    else if (m.role === 'table') put('la-table', [m]);
    else if (m.role === 'chart') {
      const ch = rest.filter(e => e.role === 'chart' && !used.has(e.id)), tabs = pool.filter(e => e.role === 'table' && !used.has(e.id) && ch.some(c => e.near === c.id));
      put(ch.length > 1 ? 'la-chart' : 'la-sahifa', ch);   // 22.12: bitta diagramma varaqning yarmini boʻsh qoldirmaydi
      // 05.12 (qayta sinov): diagramma bilan juft jadval (Yiriklashtirilgan smeta ↔ Xarajat tuzilmasi) — «Joy topilmadi» boʻlmasin, oʻz varagʻida
      for (const t of tabs) put('la-table', [t], true);
    }
    // 05.12: jufti (near) boʻlgan jadval asosiy material varagʻiga sigʻmasa — oʻz varagʻida (masalan «Ijtimoiy ehtiyoj» ↔ «Moliyaviy natija»)
    if (m.role !== 'plan') for (const t of mates) if (t.role === 'table' && !used.has(t.id)) put('la-table', [t], true);
  }
  // qolgan shartli belgilar — tegishli varaqqa (attachLeft); qolganlar — joysiz
  // harorat — namuna (ERA5 ulanmagan): hudud varagʻiga sigʻmasa albomga kirmaydi, «joy topilmadi» deb koʻrsatilmaydi
  return { pages: out, left: pool.filter(e => !used.has(e.id) && e.role !== 'title' && e.id !== 'temp'), titleEl };
}
