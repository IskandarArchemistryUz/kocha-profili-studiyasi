/**
 * 22.11 (egasi: «Master rejada koʻcha kesimida grafika Koʻchasozdagidek chiroyli emas»): Master rejadagi koʻcha kesimi
 * Koʻchasoz B chizmasining oʻzi bilan chiziladi — alohida soddalashtirilgan chizma emas (bitta grafika, bitta dvigatel).
 * B (boards/b.ts) koʻrinmas joyda bir marta quriladi, kesim SVG si olinadi va bekor qilinadi; natija xotirada saqlanadi.
 *  - ksSectionSvg — toʻliq kesim (panel va katta oyna);
 *  - ksStreet / ksStreetCached — faqat koʻcha qatlamlari (zonalar, daraxtlar, odamlar, mashinalar, mebel, transport) va
 *    B koordinatalari: «Koʻcha profili A–A» varagʻi ularni oʻz masshtabi, binolari va oʻlchamlari ustiga qoʻyadi.
 */
import type { Profile } from '../core/profiles';
import { profileToKs, type KsEl } from './fromMr';
import { getLang } from '../i18n';

export interface KsSecOpts {
  /** chap va oʻng binolar qavati (Koʻchasoz sukuti: 7 va 9) */
  bL?: number; bR?: number;
  /** 0 — rangli, 1 — chizma (oq-qora) */
  gfx?: 0 | 1;
  /** viewBox eni (balandlik 680) */
  vw?: number;
  /** 22.12 (albom): qizil chiziqdan binogacha masofa, m (chap, oʻng) — Koʻchasozning «Fasad oldi» zonasi jihozlari (soyabon, oʻrindiq, gul)
   *  bilan toʻldiriladi; zona plitasini va binoni varaq oʻz oʻrnida chizadi. shop — pastki qavati savdo (soyabonli stollar) */
  front?: [number, number]; shop?: [boolean, boolean];
}
/** zona: turi, eni (m), kodi va rangi — kesim ostidagi belgilar Koʻchasozdagi bilan bir xil boʻlsin */
export interface KsZone { k: string; w: number; code: string; c: string }
/** Koʻcha qatlamlari: `g` — <path> lar B koordinatasida; x0 — chap qizil chiziq (px), px — 1 m, G — yer sathi, rl — qizil chiziqlar orasi (m) */
export interface KsStreet { g: string; x0: number; px: number; G: number; rl: number; /** zona qatlami (FOOTWAY, GREEN, LANE…) → asosiy rangi — varaq legendasi uchun */ fill: Record<string, string>;
  /** 22.12: har zona alohida — yer yuzasi va ustidagilar (daraxt, odam, mashina): Master rejadagi koʻcha lentasi ularni sudrash paytida suradi */ zona: { yer: string; ust: string }[];
  /** zonalar chapdan oʻngga (fasad oldi boʻlaklari bilan) va kodlar nomi (Koʻchasoz legendasidan, joriy tilda) */ zones: KsZone[]; names: Record<string, string> }
interface Drawn { svg: string; street: KsStreet | null }

/** varaqqa olinadigan qatlamlar (qolgani — binolar, oʻlchamlar, yozuvlar, legenda, qizil chiziq — varaqning oʻzida) */
const STREET_LY = /^KS_(ZONE_|TREES$|PEOPLE$|CARS$|FURNITURE$|TRANSPORT$)/;

const memo = new Map<string, Drawn>();
const pending = new Map<string, Promise<Drawn>>();
/** 22.12: chizib boʻlmagan kesimlar (kalit → vaqti): varaqda «chizilmadi» yozuvi turadi, cheksiz «chizilmoqda…» emas; QAYTA ms dan keyin qayta uriniladi */
const failed = new Map<string, number>(), QAYTA = 20_000, KUTISH = 30_000;
const muddat = <T>(p: Promise<T>, ms: number): Promise<T> => { let t: ReturnType<typeof setTimeout> | undefined; return Promise.race([p, new Promise<never>((_, no) => { t = setTimeout(() => no(new Error('timeout')), ms); })]).finally(() => clearTimeout(t)); };
let queue: Promise<unknown> = Promise.resolve();
const ev = typeof EventTarget !== 'undefined' ? new EventTarget() : null;

// til ham kalitda: zona kodlari va nomlari Koʻchasoz tilida keladi
const keyOf = (p: Profile, o: KsSecOpts) => JSON.stringify([getLang(), p.cat, p.parts, p.ks ?? null, o]);

function get(p: Profile, o: KsSecOpts): Promise<Drawn> {
  const key = keyOf(p, o), hit = memo.get(key);
  if (hit) return Promise.resolve(hit);
  const pend = pending.get(key); if (pend) return pend;
  // ketma-ket: bir vaqtda bitta yashirin B
  const job = queue.then(() => muddat(draw(p, o), KUTISH)).catch((e): Drawn => { console.warn('koʻcha kesimi', p.name, e); return { svg: '', street: null }; }).then(d => {
    pending.delete(key);
    if (d.svg) memo.set(key, d); if (d.street?.g) failed.delete(key); else failed.set(key, Date.now());
    ev?.dispatchEvent(new Event('ready'));   // chizilmagan boʻlsa ham: varaq «chizilmoqda» yozuvida qolib ketmasin
    return d;
  });
  queue = job; pending.set(key, job);
  return job;
}

/** Koʻchasoz kesimi SVG matni (xmlns bilan, eni 100 %); chizib boʻlmasa — '' */
export function ksSectionSvg(p: Profile, o: KsSecOpts = {}): Promise<string> { return get(p, o).then(d => d.svg); }
/** Faqat koʻcha qatlamlari (varaq uchun) */
export function ksStreet(p: Profile, o: KsSecOpts = {}): Promise<KsStreet | null> { return get(p, o).then(d => d.street); }
/**
 * Sinxron: tayyor boʻlsa — koʻcha qatlamlari, aks holda null va chizish boshlanadi (brauzerda).
 * Tayyor boʻlganda `onKsReady` chaqiriladi — varaq qayta chiziladi.
 */
export function ksStreetCached(p: Profile, o: KsSecOpts = {}): KsStreet | null {
  const key = keyOf(p, o), hit = memo.get(key);
  if (hit) return hit.street;
  if (typeof document !== 'undefined' && Date.now() - (failed.get(key) ?? 0) > QAYTA) void get(p, o);
  return null;
}
/** kesim chizilmadi (tarmoq uzilgan, sayt yangilangan) va hozir qayta chizilmayapti — varaqda shu yoziladi */
export function ksFailed(p: Profile, o: KsSecOpts = {}): boolean { const key = keyOf(p, o); return failed.has(key) && !pending.has(key); }
/** navbatdagi hamma kesim chizilib boʻlguncha kutish (eksportdan oldin: albomga chala kesim tushmasin) */
export async function ksIdle(): Promise<boolean> { let any = false; while (pending.size) { any = true; await Promise.all([...pending.values()]); } return any; }
export function onKsReady(cb: () => void): () => void {
  if (!ev) return () => {};
  ev.addEventListener('ready', cb); return () => ev.removeEventListener('ready', cb);
}

/** fasad oldi boʻlaklari (binodan qizil chiziqqa): savdo — soyabonli stollar, turar joy — gulzor; keng boʻlsa — oʻrindiq */
function frontEls(w: number, shop: boolean): KsEl[] {
  if (!(w >= 1.5)) return w > 0.05 ? [['front', w, {}]] : [];
  const a = Math.min(w, shop ? 4.5 : 2.5), b = w - a; if (b < 2) return [['front', w, shop ? { kafe: true } : { gul: true }]];
  return [['front', a, shop ? { kafe: true } : { gul: true }], ['front', b, { orin: true }]];
}

async function draw(p: Profile, o: KsSecOpts): Promise<Drawn> {
  const [{ mount }, B, tpl] = await Promise.all([import('./dc'), import('./boards/b'), import('./boards/b.html?raw')]);
  const host = document.createElement('div');
  host.setAttribute('aria-hidden', 'true');
  host.style.cssText = 'position:fixed;left:-30000px;top:0;width:1400px;height:800px;visibility:hidden;pointer-events:none;contain:strict';
  document.body.append(host);
  let m: { destroy: () => void } | null = null;
  try {
    const inst = new B.default({});
    const k = profileToKs(p, p.name), s0 = inst.state as Record<string, unknown>;
    if (o.front) { k.els = [...frontEls(o.front[0], !!o.shop?.[0]), ...k.els, ...frontEls(o.front[1], !!o.shop?.[1]).reverse()]; k.rl = Math.round(k.els.reduce((a, e) => a + e[1], 0) * 100) / 100; }
    inst.state = {
      ...s0, els: k.els, rl: k.rl, sk: k.sk, uk: k.uk, tplName: k.tplName, U: [], PL: [],
      sel: 0, selU: -1,   // sel ≥ 0 shart (B tanlangan zona boʻyicha hisoblaydi); tanlov belgisi pastda olib tashlanadi
      view: 0, gfx: o.gfx ?? 0, vw: o.vw ?? 1100, zm: undefined, bL: o.bL ?? s0.bL, bR: o.bR ?? s0.bR,
    };
    m = mount(host, tpl.default, inst);
    const svg = host.querySelector<SVGSVGElement>('svg[data-xa]');
    if (!svg) return { svg: '', street: null };
    const x0 = parseFloat(svg.dataset.x0 ?? ''), px = parseFloat(svg.dataset.px ?? ''), G = parseFloat(svg.dataset.g ?? '');
    // koʻcha qatlamlari (tozalashdan oldin — data-ly kerak)
    let street: KsStreet | null = null;
    if (Number.isFinite(x0) && px > 0 && Number.isFinite(G)) {
      const fill: Record<string, string> = {}, parts: string[] = [], zona = k.els.map(() => ({ yer: '', ust: '' }));
      for (const e of svg.querySelectorAll('path[data-ly]')) {
        const ly = e.getAttribute('data-ly') ?? ''; if (!STREET_LY.test(ly) || (o.front && ly === 'KS_ZONE_FRONTAGE')) continue;
        // zona rangi: qatlamdagi birinchi rangli yuza (oq, qora va «none» emas)
        const f = (e.getAttribute('fill') ?? '').toLowerCase(), z = ly.replace(/^KS_ZONE_/, '');
        if (ly.startsWith('KS_ZONE_') && !fill[z] && /^#[0-9a-f]{6}$/.test(f) && f !== '#ffffff' && f !== '#141414') fill[z] = f;
        const c = e.cloneNode() as Element; for (const a of ['data-ly', 'data-bk', 'data-zn']) c.removeAttribute(a); const t = c.outerHTML; parts.push(t);
        const zi = zona[Number(/^k(\d+)$/.exec(e.getAttribute('data-zn') ?? '')?.[1] ?? -1)]; if (zi) zi[ly.startsWith('KS_ZONE_') ? 'yer' : 'ust'] += t;
      }
      // zona kodlari (kesim ostidagi doirachalar, chapdan oʻngga) va legenda («kod nomi» juftlari) — chizmaning oʻzidan
      const T = (ly: string) => [...svg.querySelectorAll(`text[data-ly="${ly}"]`)].filter(e => /mono/i.test(e.getAttribute('font-family') ?? '')), chip = [...svg.querySelectorAll('path[data-ly="KS_TEXT"]')];
      const codes = T('KS_TEXT').sort((a, b) => +a.getAttribute('x')! - +b.getAttribute('x')!), cols = chip.map(e => e.getAttribute('fill') ?? '#ffffff'), names: Record<string, string> = {};
      const ok = codes.length === k.els.length && cols.length === k.els.length, zones = k.els.map((e, i): KsZone => ({ k: e[0], w: e[1], code: ok ? (codes[i].textContent ?? '').trim() : '', c: ok ? cols[i] : '#ffffff' }));
      const lg = [...svg.querySelectorAll('text[data-ly="KS_LEGEND"]')].sort((a, b) => +a.getAttribute('x')! - +b.getAttribute('x')!);
      lg.forEach((e, i) => { const nx = lg[i + 1]; if (nx && /mono/i.test(e.getAttribute('font-family') ?? '')) names[(e.textContent ?? '').trim()] = (nx.textContent ?? '').trim(); });
      for (const c of Object.keys(names)) if (!zones.some(z => z.code === c)) delete names[c];   // masshtab chizgʻichi yozuvlari («0», «10 m») kod emas
      street = { g: parts.join(''), x0, px, G, rl: k.rl, fill, zona, zones, names };
    }
    const c = svg.cloneNode(true) as SVGSVGElement;
    // tahrir boshqaruvlari (qavat ±, tutqichlar, tanlov) — chizmaga kirmaydi (io.ts cleanSvg bilan bir xil)
    c.querySelectorAll('[data-ly="UI"], .ks-hnd, .ks-uh, .ks-bb, rect[style*="cursor"]').forEach(e => e.remove());
    c.querySelectorAll('[data-ly], [data-bk], [data-zn]').forEach(e => { for (const a of ['data-ly', 'data-bk', 'data-zn']) e.removeAttribute(a); });
    // tanlangan zona eni koʻk va qalin yoziladi — chizmada hammasi bir xil
    c.querySelectorAll('text[fill="#4c5bd4"]').forEach(e => { e.setAttribute('fill', '#141414'); e.setAttribute('font-weight', '500'); });
    for (const a of ['style', 'data-xa', 'data-xb', 'data-x0', 'data-px', 'data-g', 'data-d1', 'data-d3']) c.removeAttribute(a);
    c.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    c.setAttribute('width', '100%');
    c.setAttribute('role', 'img');
    c.setAttribute('aria-label', p.name);
    return { svg: new XMLSerializer().serializeToString(c), street };
  } finally {
    m?.destroy();
    host.remove();
  }
}
