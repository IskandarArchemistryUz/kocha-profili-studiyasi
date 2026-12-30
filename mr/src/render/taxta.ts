import { endShapes } from '../core/streetends';
/**
 * Bosh reja taxtasi — PROTOTIP (11.12.2026, egasi: «D5 Arco dagi master reja taxtasi kabi»).
 * Master reja hujjatidan «akvarel 2.5D» uslubidagi taqdimot taxtasi (SVG). Rasm modeli ishlatilmaydi:
 *  - geometriya hujjatdan: uchastka, dahalar (computePlan), koʻchalar (sahna bilan bir xil — projectStreetsGeo), hovlilar (landscape), binolar;
 *  - soya quyosh holatidan (core/sun) va bino balandligidan — «2.5D» taʼsiri shundan;
 *  - yozuv va raqamlar deriveMemo dan — haqiqiy matn (oʻqiladi, tahrirlanadi), rasm ichidagi bezak emas.
 * Saytga ulanmagan: Render sahifasi bu faylni hali chaqirmaydi.
 */
import type { Project } from '../core/doc';
import { frame, area, centroid, type XY } from '../core/geo';
import { computePlan } from '../core/plan';
import { landscape } from '../core/landscape';
import { profileById } from '../core/profiles';
import { projectStreetsGeo, inRings, CURB_R, CURB_R_RECON } from '../scene/streets3d';
import { deriveMemo } from '../core/derive';
import { useDef, USES } from '../core/uses';
import { insetRobust } from '../core/offset';
import { sunPosition, localToUtcAt } from '../core/sun';
import { inYangiToshkent } from '../core/yangitoshkent';
import { limitZones, hatchSegs, isActive } from '../core/limits';
import type { SheetCtx } from '../core/sheet';
import { binoMaydoni } from '../core/tiers';

export type TaxtaPalette = 'sokin' | 'qum' | 'kulrang' | 'albom';
export interface TaxtaOpts {
  /** sarlavha (sukut — loyiha nomi) va uning ostidagi qator */
  title?: string; sub?: string;
  palette?: TaxtaPalette;
  /** soya: quyosh sanasi va mahalliy soati; 'badiiy' — shimoli-gʻarbdan, uzunligi 1,4 × balandlik */
  sun?: { month: number; day: number; hour: number } | 'badiiy';
  /** qatlam: 'all' — hammasi; 'plan' — yozuvsiz (AI bilan boyitish uchun kirish, joylashuvi 'all' bilan bir xil); 'text' — faqat yozuv qatlami (shaffof fonda, 'plan' ustiga aynan tushadi) */
  layer?: 'all' | 'plan' | 'text';
  /** reja butun taxtani egallaydi (yozuv ustuni va sarlavhasiz) */
  full?: boolean;
  /** binolar ustida qavatlar soni (sukut — bor) */
  floors?: boolean;
  /** 16.12: bino ustida nima yoziladi — 'qavat' (sukut), 'raqam' (tartib raqami + «Binolar roʻyxati» ekspilikatsiyasi), 'yoq'. Berilsa floors dan ustun */
  marks?: 'qavat' | 'raqam' | 'yoq';
  /** burish, ° (soat yoʻnalishiga teskari); sukut 0 — shimol tepada */
  rot?: number;
  /** atrof: uchastka chetidan tashqarida necha metr koʻrinadi (sukut 0 — reja uchastkaga zich) */
  around?: number;
  /** cheklovlar (qurib boʻlmaydigan joy shtrixi, kanal, ELU oʻqi, SMZ chegarasi) — sukut: bor */
  limits?: boolean;
  date?: Date;
  tr?: (s: string) => string;
}
export interface TaxtaResult { svg: string; width: number; height: number; /** 1 m necha px */ k: number; sun: { alt: number; az: number } | null; legend: string[]; rows: [string, string][]; /** 16.12: binolar roʻyxati (marks 'raqam'): raqamlar, vazifa va qavat, maydon */ expl: [string, string, string][] }

type Cat = 'res' | 'soc' | 'pub' | 'com' | 'ind' | 'green' | 'plaza';
const CAT: Record<string, Cat> = {
  turar: 'res', yakka: 'res', aralash: 'res', maktab: 'soc', mtm: 'soc', poliklinika: 'pub', ijtimoiy: 'pub', mamuriy: 'pub', madaniyat: 'pub',
  savdo: 'com', ofis: 'com', mehmonxona: 'com', sport: 'green', yashil: 'green', himoya: 'green', maydon: 'plaza',
  logistika: 'ind', sanoat: 'ind', kommunal: 'ind', transport: 'ind', avtoturargoh: 'ind', texnik: 'ind',
};
interface Pal { paper: string; panel: string; vig: string; ctx: string; ctxB: string; street: string; walk: string; road: string; green: string; tree: string; play: string; water: string; ink: string; white: string; red: string;
  bld: Record<Exclude<Cat, 'green' | 'plaza'>, [string, string]>; block: Record<Cat, string>;
  /** 16.12 «Albom»: oq qogʻoz, toʻq yozuv, akvarel izlarisiz (tiniq chizma), raqamli doirachalar aksent rangda — Chizmadon albomi uslubi */
  flat?: boolean; text?: string; acc?: string }
const PALS: Record<TaxtaPalette, Pal> = {
  sokin: { paper: '#aab59b', panel: '#7d8c72', vig: '#5d6a53', ctx: '#b4bea4', ctxB: '#a3ae93', street: '#e9e1d0', walk: '#efe8da', road: '#d9cfbb', green: '#93a583', tree: '#7f9372', play: '#e6d6b4', water: '#9fb4b6', ink: '#2e2924', white: '#fbf8f1', red: '#8b5a48',
    bld: { res: ['#c98d78', '#d7a28e'], soc: ['#c9a765', '#d9bd83'], pub: ['#a5838f', '#b79aa6'], com: ['#838d93', '#9aa3a8'], ind: ['#9a8f80', '#b0a595'] },
    block: { res: '#dcbfb1', soc: '#e4d3ad', pub: '#d7c3c9', com: '#cfd2cf', ind: '#d4cbbd', green: '#93a583', plaza: '#e9e1d0' } },
  qum: { paper: '#d6cab2', panel: '#a8977a', vig: '#8a7758', ctx: '#dccfb8', ctxB: '#c9bba1', street: '#f3ecdf', walk: '#f7f1e6', road: '#e4d9c6', green: '#a9b08a', tree: '#8f9a70', play: '#ecdcb6', water: '#8aa6b4', ink: '#33291f', white: '#fffaf0', red: '#8f4a35',
    bld: { res: ['#b7745a', '#c98c72'], soc: ['#c29a55', '#d4b274'], pub: ['#9a7a86', '#b0939e'], com: ['#7d8890', '#97a1a8'], ind: ['#93856f', '#aa9d88'] },
    block: { res: '#e3c7b4', soc: '#ead9b3', pub: '#dccbd0', com: '#d6d8d4', ind: '#d9cfbe', green: '#a9b08a', plaza: '#f3ecdf' } },
  kulrang: { paper: '#c4c7c3', panel: '#8f9490', vig: '#6a6f6b', ctx: '#cdd0cc', ctxB: '#b9bdb9', street: '#f2f2ef', walk: '#f7f7f4', road: '#dfe0dc', green: '#aab3a3', tree: '#8d9886', play: '#e6e2d6', water: '#a9b8c2', ink: '#26282a', white: '#ffffff', red: '#5d6266',
    bld: { res: ['#6f7478', '#8a8f93'], soc: ['#9a927c', '#b3ab95'], pub: ['#857c86', '#9f97a0'], com: ['#5f6a72', '#7b868e'], ind: ['#7c7870', '#96928a'] },
    block: { res: '#dadbd8', soc: '#e3dfd2', pub: '#dcd8dc', com: '#d3d7d9', ind: '#d8d5cf', green: '#aab3a3', plaza: '#f2f2ef' } },
  // 16.12: albom tokenlari (albom-16-12/gen: qogʻoz #fdfdfc, siyoh #1c1c1a, soʻnik yashil #c3cfb4, suv #86b6ca, yagona aksent #f0b323)
  albom: { paper: '#fdfdfc', panel: '#fdfdfc', vig: '#fdfdfc', ctx: '#f1f1ee', ctxB: '#e4e4df', street: '#ecece8', walk: '#f4f4f1', road: '#d3d4cd', green: '#c3cfb4', tree: '#a7b897', play: '#f3ecd8', water: '#86b6ca', ink: '#1c1c1a', white: '#ffffff', red: '#b23a2e',
    bld: { res: ['#ffffff', '#f6f6f3'], soc: ['#f0b323', '#f5c85e'], pub: ['#e9e9e5', '#f2f2ef'], com: ['#e2e3df', '#ededea'], ind: ['#dcdcd7', '#e8e8e4'] },
    block: { res: '#f1f1ee', soc: '#f7eccd', pub: '#eeeeea', com: '#ebebe7', ind: '#e8e8e4', green: '#c3cfb4', plaza: '#ecece8' }, flat: true, text: '#1c1c1a', acc: '#f0b323' },
};

const n1 = (v: number) => (Math.round(v * 10) / 10).toString();
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
/** oʻzbekcha son: mingliklar boʻsh joy bilan, kasr vergul bilan */
export const uzNum = (v: number, d = 0): string => { const s = Math.abs(v).toFixed(d), [a, b] = s.split('.'); return (v < 0 ? '−' : '') + a.replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + (b ? ',' + b : ''); };
const hash = (p: XY) => { const t = Math.sin(p[0] * 12.9898 + p[1] * 78.233) * 43758.5453; return t - Math.floor(t); };
/** rangni biroz ochartirish (t > 0) yoki toʻqlashtirish (t < 0) — «qoʻlda boʻyalgan» notekislik */
const tint = (hex: string, t: number) => '#' + [1, 3, 5].map(i => { const v = parseInt(hex.slice(i, i + 2), 16), w = Math.round(t > 0 ? v + (255 - v) * t : v * (1 + t)); return Math.max(0, Math.min(255, w)).toString(16).padStart(2, '0'); }).join('');
/** uchastka chegarasi rangi — hamma rang toʻplamida bir xil qizil */
const SITE_RED = '#c8372d';
const SUN0 = { month: 6, day: 21, hour: 15.5 };

export function taxtaSvg(doc: Project, ctx: SheetCtx | null, o: TaxtaOpts = {}): TaxtaResult {
  const tr = o.tr ?? ((s: string) => s), C = PALS[o.palette ?? 'sokin'], layer = o.layer ?? 'all';
  const W = 1400, H = 990, COL = 370, full = !!o.full, withText = layer !== 'plan' && !full, withPlan = layer !== 'text' || full;
  const fr = frame(doc.origin), fh = doc.settings.floorHeight;
  const site = doc.site?.rings.map(r => r.map(fr.toLocal)) ?? null;
  const plan = computePlan(doc);
  const blds = doc.buildings.map(b => ({ b, r: b.footprint.map(fr.toLocal) as XY[], h: (b.hall ?? b.floors * fh) + (b.z0 ?? 0) * fh }));
  const axes = doc.streets.map(s => ({ s, axis: s.axis.map(fr.toLocal) as XY[], prof: profileById(s.profile) }));

  // --- oʻlcham: uchastka (yoʻq boʻlsa binolar va koʻchalar) reja maydoniga sigʻadi ---
  const rot = (o.rot ?? 0) * Math.PI / 180, cr = Math.cos(rot), sr = Math.sin(rot);
  const R = (p: XY): XY => [p[0] * cr - p[1] * sr, p[0] * sr + p[1] * cr];
  const fit: XY[] = (site?.[0] ?? [...blds.flatMap(x => x.r), ...axes.flatMap(x => x.axis)]).map(R);
  if (!fit.length) fit.push([-100, -100], [100, 100]);
  const xs = fit.map(p => p[0]), ys = fit.map(p => p[1]);
  const ar = Math.max(0, Math.min(2000, o.around ?? 0));
  const bx0 = Math.min(...xs) - ar, bx1 = Math.max(...xs) + ar, by0 = Math.min(...ys) - ar, by1 = Math.max(...ys) + ar;
  const ax0 = 46, ax1 = W - (full ? 46 : COL + 30), ay0 = full ? 46 : 196, ay1 = H - (full ? 46 : 78);
  const k = Math.min((ax1 - ax0) / ((bx1 - bx0) * 1.06), (ay1 - ay0) / ((by1 - by0) * 1.06));
  const mx = (bx0 + bx1) / 2, my = (by0 + by1) / 2, ox = (ax0 + ax1) / 2, oy = (ay0 + ay1) / 2;
  const V = (p: XY): XY => { const q = R(p); return [ox + (q[0] - mx) * k, oy - (q[1] - my) * k]; };
  const P = (p: XY) => { const v = V(p); return `${n1(v[0])},${n1(v[1])}`; };
  const ringD = (r: XY[]) => (r.length ? 'M' + r.map(P).join('L') + 'Z' : '');
  const polyD = (rings: XY[][]) => rings.map(ringD).join('');
  const mpD = (mp: XY[][][]) => mp.map(polyD).join('');
  const inSite = (p: XY) => !site || inRings(p, site);

  // --- soya vektori (metrda, sharq/shimol) : bino balandligi × f ---
  let sun: { alt: number; az: number } | null = null, sv: XY;
  if (o.sun === 'badiiy') sv = [Math.SQRT1_2 * 1.4, -Math.SQRT1_2 * 1.4];
  else {
    const s = o.sun ?? SUN0;
    sun = sunPosition(localToUtcAt((o.date ?? new Date()).getFullYear(), s.month, s.day, s.hour, doc.origin[1], doc.origin[0]), doc.origin[1], doc.origin[0]);
    const alt = Math.max(18, sun.alt) * Math.PI / 180, az = sun.az * Math.PI / 180, f = 1 / Math.tan(alt);
    sv = [-Math.sin(az) * f, -Math.cos(az) * f];
  }
  const shadow: string[] = [];
  const cast = (r: XY[], h: number) => {
    const q = r.map(p => [p[0] + sv[0] * h, p[1] + sv[1] * h] as XY);
    shadow.push(`<path d="${ringD(q)}"/>`);
    for (let i = 0; i < r.length; i++) { const j = (i + 1) % r.length; shadow.push(`<path d="${ringD([r[i], r[j], q[j], q[i]])}"/>`); }
  };

  type Item = { label: string; fill: string; at: XY | null; mark?: 'hatch' | 'line' | 'dash' | 'zone' | 'site' };
  const out: string[] = [], legend: Item[] = [];
  // hovlilar: shartli belgilar yozuv qatlamida ham kerak — hisob qatlamdan qatʼi nazar
  const yards = doc.settings.yards ? landscape(doc) : [];
  if (site) legend.push({ label: tr('Uchastka chegarasi'), fill: SITE_RED, at: null, mark: 'site' });
  if (yards.some(y => y.green.length)) legend.push({ label: tr('Hovli koʻkalamzori'), fill: C.green, at: null });
  if (yards.some(y => y.play.length)) legend.push({ label: tr('Bolalar va sport maydonchalari'), fill: C.play, at: null });
  // cheklovlar (1-qadam «Mavjud holat va cheklovlar»): zonalar uchastka bilan kesishgan (limitZones), oʻqlar — hujjatdan
  const lim = o.limits !== false && (doc.limits ?? []).some(isActive) ? limitZones(doc) : null;
  const act = lim ? (doc.limits ?? []).filter(isActive) : [];
  const suvAx = act.filter(l => l.kind === 'suv' && !l.rings?.length && l.axis && l.axis.length > 1).map(l => l.axis!.map(fr.toLocal) as XY[]);
  const eluAx = act.filter(l => l.kind === 'elu' && l.axis && l.axis.length > 1).map(l => ({ pts: l.axis!.map(fr.toLocal) as XY[], poles: (l.poles ?? []).map(fr.toLocal) as XY[] }));
  // faqat reja maydonida koʻrinadiganlari shartli belgilarga kiradi
  const vis = (p: XY) => { const v = V(p); return v[0] > 0 && v[0] < (full ? W : W - COL - 22) && v[1] > 0 && v[1] < H; };
  const visLine = (l: XY[]) => l.some((p, i) => vis(p) || (i > 0 && vis([(p[0] + l[i - 1][0]) / 2, (p[1] + l[i - 1][1]) / 2])));
  if (lim?.hard.length) legend.push({ label: tr('Qurib boʻlmaydigan joy'), fill: C.ctx, at: null, mark: 'hatch' });
  if (suvAx.some(visLine)) legend.push({ label: tr('Kanal, ariq'), fill: C.water, at: null, mark: 'line' });
  if (eluAx.some(e => visLine(e.pts))) legend.push({ label: tr('ELU oʻqi'), fill: C.red, at: null, mark: 'dash' });
  if (lim?.soft.length) legend.push({ label: tr('Sanitariya-muhofaza zonasi'), fill: C.red, at: null, mark: 'zone' });
  if (ctx?.buildings.some(q => q.rings[0]?.length && !inSite(centroid(q.rings[0])) && vis(centroid(q.rings[0])))) legend.push({ label: tr('Atrofdagi mavjud binolar'), fill: tint(C.paper, 0.3), at: null });
  const CB = tint(C.paper, 0.3);   // atrofdagi binolar: qogʻozdan ochroq — loyiha binolari (rangli) bilan aralashmaydi
  const g = (body: string, attr = '') => { if (body) out.push(`<g${attr ? ' ' + attr : ''}>${body}</g>`); };
  const rough = C.flat ? '' : 'filter="url(#txRough)"', rough2 = C.flat ? '' : 'filter="url(#txRough2)"';
  const treeDots: string[] = [], treeSh: string[] = [];
  const tree = (t: XY, r: number) => { const v = V(t), rr = r * k * (0.82 + hash(t) * 0.4); treeSh.push(`<circle cx="${n1(v[0] + sv[0] * 3.2 * k)}" cy="${n1(v[1] - sv[1] * 3.2 * k)}" r="${n1(rr)}"/>`); treeDots.push(`<circle cx="${n1(v[0])}" cy="${n1(v[1])}" r="${n1(rr)}"/>`); };

  if (withPlan) {
    // 1. atrof (OSM yuklangan boʻlsa): yashil, suv, yoʻllar, binolar — xira
    // reja maydoni qirqimi: atrof va soyalar yozuv ustuni ostiga oʻtmaydi
    if (!full) out.push(`<clipPath id="txPlan"><rect x="0" y="0" width="${W - COL - 22}" height="${H}"/></clipPath>`);
    const clipA = full ? '' : ' clip-path="url(#txPlan)"';
    const ctxSh: string[] = [], c0 = out.length;
    if (ctx) {
      const major = (c: string) => /^(motorway|trunk|primary|secondary|tertiary)/.test(c), lineD = (pts: XY[]) => 'M' + pts.map(P).join('L');
      g(ctx.green.map(q => `<path d="${polyD(q.rings)}" fill="${C.green}" fill-opacity=".45" fill-rule="evenodd"/>`).join(''), rough2);
      g(ctx.water.map(q => `<path d="${polyD(q)}" fill="${C.water}" fill-rule="evenodd"/>`).join('') + ctx.waterways.map(q => `<path d="${lineD(q.pts)}" fill="none" stroke="${C.water}" stroke-width="${n1(Math.max(1.2, q.w * k))}" stroke-linecap="round" stroke-linejoin="round"/>`).join(''), rough2);
      // yoʻllar: avval chet (trotuar bilan), keyin qatnov qismi — yirik koʻchalar aniqroq
      const rd = [...ctx.roads].sort((a, b) => a.w - b.w);
      g(rd.filter(q => q.w >= 4).map(q => `<path d="${lineD(q.pts)}" fill="none" stroke="${C.road}" stroke-opacity="${major(q.cls) ? '.95' : '.7'}" stroke-width="${n1(Math.max(1.6, (q.w + (major(q.cls) ? 6 : 2)) * k))}" stroke-linecap="round" stroke-linejoin="round"/>`).join('')
        + rd.map(q => `<path d="${lineD(q.pts)}" fill="none" stroke="${C.street}" stroke-opacity="${major(q.cls) ? '1' : q.w >= 4 ? '.85' : '.6'}" stroke-width="${n1(Math.max(0.8, q.w * k))}" stroke-linecap="round" stroke-linejoin="round"${q.w < 4 ? ' stroke-dasharray="4 3"' : ''}/>`).join(''));
      if (ctx.rails.length) g(ctx.rails.map(q => `<path d="${lineD(q)}" fill="none" stroke="${C.ink}" stroke-opacity=".55" stroke-width="1.4" stroke-dasharray="7 4"/>`).join(''));
      const cb = ctx.buildings.filter(q => q.rings[0]?.length >= 3 && !inSite(centroid(q.rings[0])));
      cb.forEach(q => { const h = Math.max(3, Math.min(60, q.h || 4)), r = q.rings[0], sh = r.map(p => [p[0] + sv[0] * h, p[1] + sv[1] * h] as XY);
        ctxSh.push(`<path d="${ringD(sh)}"/>`); for (let i = 0; i < r.length; i++) { const j = (i + 1) % r.length; ctxSh.push(`<path d="${ringD([r[i], r[j], sh[j], sh[i]])}"/>`); } });
      if (ctxSh.length) out.push(`<g fill="#1c241f" opacity=".2" filter="url(#txSoft)">${ctxSh.join('')}</g>`);
      g(cb.map(q => `<path d="${polyD(q.rings)}" fill="${CB}" stroke="${C.white}" stroke-opacity=".75" stroke-width=".6" fill-rule="evenodd"/>`).join(''), rough);
      ctx.trees.filter(t => !inSite(t)).forEach(t => tree(t, 2.2));
      const body = out.splice(c0).join(''); if (body) out.push(`<g${clipA}>${body}</g>`);
    }
    // 2. uchastka: koʻcha asosi, dahalar
    if (site) g(`<path d="${polyD(site)}" fill="${C.street}" fill-rule="evenodd"/>`, rough);
    g(plan.blocks.map(b => `<path d="${polyD(b.rings)}" fill="${C.block[CAT[b.use] ?? 'res']}" fill-rule="evenodd"/>`).join(''), rough);
    if (site) out.push(`<clipPath id="txSite"><path d="${polyD(site)}" clip-rule="evenodd"/></clipPath>`);
    const clipS = site ? ' clip-path="url(#txSite)"' : '';
    // 2b. cheklovlar: qurib boʻlmaydigan joy (shtrix) va saqlanadigan kanal — koʻchalar ostida (koʻcha ustidan oʻtadi)
    if (lim?.hard.length) {
      g(lim.hard.map(pp => `<path d="${polyD(pp)}" fill="${C.ctx}" fill-rule="evenodd"/>`).join(''), rough);
      g(`<path d="${hatchSegs(lim.hard, 7 / k).map(([a, b]) => `M${P(a)}L${P(b)}`).join('')}" fill="none" stroke="${C.ink}" stroke-opacity=".3" stroke-width=".7"/>`);
    }
    if (suvAx.length) out.push(`<g${clipS}>${suvAx.map(l => `<path d="M${l.map(P).join('L')}" fill="none" stroke="${C.water}" stroke-width="${n1(Math.max(2.2, 3 * k))}" stroke-linecap="round" stroke-linejoin="round"/>`).join('')}</g>`);
    // 3. koʻchalar — sahna bilan bir xil geometriya (uchburchaklar: x, h, −y)
    if (axes.length || doc.rounds?.length || (site && ctx?.roads?.length)) {
      const osmR = (ctx?.roads ?? []).map(r => ({ pts: r.pts, cls: r.cls, w: r.w }));
      const sg = projectStreetsGeo(axes.map(x => ({ id: x.s.id, axis: x.axis, parts: x.prof.parts })), () => 0, osmR, { site: site ?? undefined, rounds: endShapes(doc), curbR: doc.settings.recon ? CURB_R_RECON : CURB_R });
      const triD = (arr: number[] | undefined) => {
        if (!arr?.length) return '';
        const d: string[] = [];
        for (let i = 0; i + 8 < arr.length; i += 9) {
          let a: XY = [arr[i], -arr[i + 2]], b: XY = [arr[i + 3], -arr[i + 5]]; const c: XY = [arr[i + 6], -arr[i + 8]];
          const cx = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); if (Math.abs(cx) < 1e-6) continue;
          if (cx < 0) [a, b] = [b, a];
          d.push(`M${P(a)}L${P(b)}L${P(c)}Z`);
        }
        return d.join('');
      };
      const col: Record<string, string> = { trotuar: C.walk, yashil: C.green, velo: C.block.res, parkovka: C.road, avtobus: C.road, tramvay: C.road, qatnov: C.road };
      const body = ['trotuar', 'yashil', 'velo', 'parkovka', 'qatnov', 'avtobus', 'tramvay'].map(key => { const d = triD(sg.layers[key]); return d ? `<path d="${d}" fill="${col[key]}"/>` : ''; }).join('')
        + (() => { const d = triD(sg.layers.chiziq); return d ? `<path d="${d}" fill="${C.white}" fill-opacity=".9"/>` : ''; })();
      out.push(`<g${clipS}>${body}</g>`);
      sg.trees.filter(inSite).forEach(t => tree(t, 2.7));
    }
    // 4. hovlilar: qoplama, maysa, yoʻlaklar, maydonchalar, sport
    if (yards.length) {
      g(yards.map(y => `<path d="${mpD(y.green)}" fill="${C.green}" fill-rule="evenodd"/>`).join(''), rough);
      g(yards.map(y => `<path d="${mpD(y.paths)}" fill="${C.walk}" fill-rule="evenodd"/>`).join(''));
      g(yards.flatMap(y => y.play).map(q => `<path d="${ringD(q.ring)}" fill="${C.play}" stroke="${C.white}" stroke-width=".8"/>`).join('')
        + yards.flatMap(y => y.sport ?? []).map(q => `<path d="${ringD(q.ring)}" fill="${C.green}" stroke="${C.white}" stroke-width=".9"/>` + q.lines.map(l => `<path d="M${l.map(P).join('L')}" fill="none" stroke="${C.white}" stroke-width=".7"/>`).join('')).join(''));
      yards.flatMap(y => y.trees).forEach(t => tree(t, 2.4));
    }
    // 5. yer usti avtoturargohi (joylari bilan)
    g(doc.garages.filter(q => q.kind === 'yer_usti').map(q => `<path d="${ringD(q.ring.map(fr.toLocal))}" fill="${C.road}" stroke="${C.white}" stroke-width=".7"/>` + (q.stalls ?? []).map(s => `<path d="${ringD(s.map(fr.toLocal))}" fill="none" stroke="${C.white}" stroke-width=".5" stroke-opacity=".8"/>`).join('')).join(''));
    // 6. soyalar, daraxtlar, binolar
    blds.forEach(x => cast(x.r, x.h));
    out.push(`<g${clipA}><g fill="#1f2a22" opacity="${C.flat ? '.12' : '.28'}" filter="url(#txSoft)">${treeSh.join('')}</g><g fill="#1c241f" opacity="${C.flat ? '.16' : '.34'}" filter="url(#txSoft)">${shadow.join('')}</g></g>`);
    g(treeDots.join(''), `fill="${C.tree}" fill-opacity=".9" stroke="${C.white}" stroke-width=".55"`);
    g(blds.map(x => { const c = C.bld[(CAT[x.b.use] ?? 'res') as keyof Pal['bld']] ?? C.bld.res, ins = insetRobust(x.r, Math.min(1.6, 4 / k), 4), t = (hash(centroid(x.r)) - 0.5) * 0.14;
      return `<path d="${ringD(x.r)}" fill="${tint(c[0], t)}" stroke="${C.ink}" stroke-width=".8" stroke-linejoin="round"/>` + (ins ? `<path d="${ringD(ins)}" fill="${tint(c[1], t)}" stroke="${C.white}" stroke-width=".7" stroke-opacity=".9" stroke-linejoin="round"/>` : ''); }).join(''));
    // 6b. cheklovlar: SMZ chegarasi va ELU oʻqi (tayanchlari bilan) — binolar ustida
    if (lim?.soft.length) g(lim.soft.map(z => `<path d="${polyD(z.rings)}" fill="${C.red}" fill-opacity=".08" stroke="${C.red}" stroke-width="1.1" stroke-dasharray="6 4" fill-rule="evenodd"/>`).join(''));
    if (eluAx.length) out.push(`<g${clipA}>${eluAx.map(e => `<path d="M${e.pts.map(P).join('L')}" fill="none" stroke="${C.red}" stroke-width="1.3" stroke-dasharray="11 4 2 4"/>` + e.poles.filter(vis).map(p => { const v = V(p); return `<rect x="${n1(v[0] - 2.6)}" y="${n1(v[1] - 2.6)}" width="5.2" height="5.2" fill="${C.white}" stroke="${C.red}" stroke-width="1"/>`; }).join('')).join('')}</g>`);
    // 7. uchastka chegarasi
    // 16.12 (egasi): uchastka chegarasi — qizil shtrix-punktir (hamma rang toʻplamida)
    if (site) g(`<path d="${polyD(site)}" fill="none" stroke="${SITE_RED}" stroke-width="1.8" stroke-dasharray="14 4 3 4" stroke-linejoin="round"/>`);
  }

  // --- shartli belgilar: dahalar funksiyasi boʻyicha (USES tartibida), koʻchalar ---
  const uses: Item[] = [];
  for (const u of USES) {
    const bs = plan.blocks.filter(b => b.use === u.id); if (!bs.length) continue;
    const cat = CAT[u.id] ?? 'res', big = bs.reduce((a, b) => (b.area > a.area ? b : a));
    uses.push({ label: `${tr(useDef(u.id).name)} · ${bs.length} ${tr('ta daha')}`, fill: cat === 'green' || cat === 'plaza' ? C.block[cat] : C.bld[cat][0], at: big.centroid });
  }
  if (axes.length) { const a = axes.reduce((p, q) => (q.axis.length && len(q.axis) > len(p.axis) ? q : p)); uses.push({ label: `${tr('Koʻchalar')} · ${axes.length} ${tr('ta')}`, fill: C.road, at: mid(a.axis) }); }
  const items = [...uses, ...legend];
  const D = withText ? deriveMemo(doc) : null;   // ogʻir hisob (kvartiralar) — faqat yozuv qatlami kerak boʻlsa
  const rows: [string, string][] = !D ? [] : [
    [tr('Hudud'), `${uzNum(D.siteHa, 2)} ga`], [tr('Dahalar va binolar'), `${D.blocks} / ${D.buildings}`], [tr('Umumiy maydon'), `${uzNum(D.gfa)} m²`], [tr('Turar joy maydoni'), `${uzNum(D.resGfa)} m²`],
    [tr('Xonadonlar'), uzNum(D.apartments)], [tr('Aholi'), `${uzNum(D.population)} ${tr('kishi')}`], [tr('Aholi zichligi'), `${uzNum(D.density)} ${tr('kishi/ga')}`], [tr('Oʻrtacha qavatlilik'), uzNum(D.avgFloors, 1)], [tr('Hovli koʻkalamzori'), `${uzNum(D.yardGreen)} m²`],
  ];

  // --- 16.12: bino raqamlari va «Binolar roʻyxati». Raqamlash daha boʻyicha (dahalar shimoldan janubga, gʻarbdan sharqqa),
  //     daha ichida markazi atrofida soat yoʻnalishida shimoli-gʻarbdan — rejada raqamlar ketma-ket oʻqiladi va har daha raqamlari uzluksiz.
  //     Roʻyxat: har daha bitta qator (raqamlar oraligʻi, asosiy vazifa, qavatlar oraligʻi, umumiy maydon) ---
  const marks = o.marks ?? (o.floors === false ? 'yoq' : 'qavat');
  const bc = blds.map(x => centroid(x.r)), band = 40;
  const top = (b: { rings: XY[][] }) => Math.max(...b.rings[0].map(p => p[1])), lft = (b: { rings: XY[][] }) => Math.min(...b.rings[0].map(p => p[0]));
  const bOrd = plan.blocks.filter(b => b.rings[0]?.length).map((b, i) => ({ b, i, t: top(b), l: lft(b) })).sort((p, q) => Math.round((q.t - p.t) / band) || p.l - q.l);
  const blkOf = bc.map(c => { const j = bOrd.findIndex(e => inRings(c, e.b.rings)); return j < 0 ? bOrd.length : j; });
  const ang = (c: XY, m: XY) => { const t = Math.atan2(c[0] - m[0], c[1] - m[1]); return (t + Math.PI * 2.375) % (Math.PI * 2); };   // 0 — gʻarbi-shimoli-gʻarb (burchakdagi bino birinchi), soat yoʻnalishida
  const order = blds.map((_, i) => i).sort((p, q) => blkOf[p] - blkOf[q] || (() => { const m = bOrd[blkOf[p]]?.b.centroid ?? [0, 0] as XY; return ang(bc[p], m) - ang(bc[q], m); })());
  const num = new Map<number, number>(); order.forEach((i, n) => num.set(i, n + 1));
  const expl: [string, string, string][] = [];
  if (marks === 'raqam' && blds.length) {
    type G = { a: number; b: number; m2: Record<string, number>; f0: number; f1: number; tot: number };
    const gs: G[] = []; let cur = -1;
    order.forEach((i, n) => { const x = blds[i], m2 = binoMaydoni(x.b, x.r);
      if (blkOf[i] !== cur || !gs.length) { gs.push({ a: n + 1, b: n + 1, m2: {}, f0: x.b.floors, f1: x.b.floors, tot: 0 }); cur = blkOf[i]; }
      const g = gs[gs.length - 1]; g.b = n + 1; g.m2[x.b.use] = (g.m2[x.b.use] ?? 0) + m2; g.tot += m2; g.f0 = Math.min(g.f0, x.b.floors); g.f1 = Math.max(g.f1, x.b.floors); });
    // dahalar juda koʻp boʻlsa (> 12) — qoʻshnilari birlashadi (qatorlar ustunga sigʻsin)
    while (gs.length > 12) { let k2 = 0; for (let j = 1; j < gs.length - 1; j++) if (gs[j].tot + gs[j + 1].tot < gs[k2].tot + gs[k2 + 1].tot) k2 = j;
      const p = gs[k2], q = gs.splice(k2 + 1, 1)[0]; p.b = q.b; p.tot += q.tot; p.f0 = Math.min(p.f0, q.f0); p.f1 = Math.max(p.f1, q.f1); for (const [u, v] of Object.entries(q.m2)) p.m2[u] = (p.m2[u] ?? 0) + v; }
    for (const g of gs) { const us = Object.entries(g.m2).sort((p, q) => q[1] - p[1]), u0 = tr(useDef(us[0][0] as never).name);
      expl.push([g.a === g.b ? `${g.a}` : `${g.a}–${g.b}`, `${us.length > 1 ? `${u0} ${tr('va b.')}` : u0} · ${g.f0 === g.f1 ? g.f0 : `${g.f0}–${g.f1}`} ${tr('qav.')}`, `${uzNum(g.tot)} m²`]); }
  }

  // --- yozuv qatlami: haqiqiy matn (AI chizmaydi) ---
  let txt = '';
  if (withText) {
    const T = C.text ?? C.white, AC = C.acc ?? C.white, LX = W - COL + 4, RX = W - 54, F = `font-family="Archivo,'Golos Text',Helvetica,Arial,sans-serif" fill="${T}"`;
    const cap = (x: number, y: number, s: string) => `<text x="${x}" y="${y}" font-size="12.5" font-weight="600" letter-spacing="2.6">${esc(s.toUpperCase())}</text>`;
    const scale = Math.round(1000 / (k * (420 / W)));   // A3 (420 mm) ga bosilganda
    txt += `<g ${F}>`;
    txt += C.flat ? `<line x1="${W - COL - 22}" y1="56" x2="${W - COL - 22}" y2="${H - 56}" stroke="${T}" stroke-width=".6" opacity=".25"/>` : `<rect x="${W - COL - 22}" y="0" width="${COL + 22}" height="${H}" fill="${C.panel}" opacity=".42"/>`;
    // atrof chizilganda sarlavha va masshtab chizgʻichi ostida yumshoq toʻq tasma — yozuv yoʻl va binolar ustida ham oʻqiladi
    if (C.flat) txt += `<rect x="40" y="56" width="${Math.min(W - COL - 90, 640)}" height="${o.sub ? 126 : 104}" fill="${C.paper}" opacity=".9"/>`;
    if (ctx && !C.flat) txt += `<rect x="0" y="0" width="${W - COL - 22}" height="230" fill="url(#txTop)"/><rect x="0" y="${H - 130}" width="${W - COL - 22}" height="130" fill="url(#txBot)"/>`;
    txt += cap(64, 86, `${tr('Bosh reja')} · M 1:${uzNum(Math.round(scale / 50) * 50)}`);
    const title = o.title ?? doc.name, tfs = Math.max(26, Math.min(54, Math.floor((W - COL - 120) / (Math.max(1, title.length) * 0.54))));
    txt += `<text x="62" y="140" font-size="${tfs}" font-weight="${C.flat ? 400 : 700}" letter-spacing="${n1(-tfs * 0.03)}">${esc(title)}</text>`;
    if (o.sub) txt += `<text x="64" y="168" font-size="14.5" opacity=".95">${esc(o.sub)}</text>`;
    txt += cap(LX, 86, tr('Shartli belgilar'));
    const showFloors = marks !== 'yoq' && blds.length > 0, ex = expl.length ? expl.length + 2.4 : 0;
    // 16.12: roʻyxat boʻlsa «Joylashuv» oʻrni ham qatorlarga beriladi (koordinata pastki izohga koʻchadi)
    const lh = Math.max(ex ? 19 : 22, Math.min(31, Math.floor((ex ? 642 : 492) / Math.max(1, items.length + rows.length + ex))));   // belgilar koʻpaysa qatorlar zichlashadi
    const sw = (it: Item, x: number, y: number) => it.mark === 'site' ? `<line x1="${x}" y1="${y}" x2="${x + 22}" y2="${y}" stroke="${it.fill}" stroke-width="1.8" stroke-dasharray="7 2 2 2"/>`
      : it.mark === 'line' ? `<line x1="${x}" y1="${y}" x2="${x + 22}" y2="${y}" stroke="${it.fill}" stroke-width="4" stroke-linecap="round"/>`
      : it.mark === 'dash' ? `<line x1="${x}" y1="${y}" x2="${x + 22}" y2="${y}" stroke="${it.fill}" stroke-width="1.6" stroke-dasharray="8 3 2 3"/>`
      : it.mark === 'zone' ? `<rect x="${x}" y="${y - 7}" width="22" height="14" rx="2" fill="${it.fill}" fill-opacity=".12" stroke="${it.fill}" stroke-width="1.1" stroke-dasharray="4 3"/>`
      : `<rect x="${x}" y="${y - 7}" width="22" height="14" rx="2" fill="${it.fill}" stroke="${C.flat ? C.ink : C.white}" stroke-opacity="${C.flat ? '.35' : '1'}" stroke-width="${C.flat ? '.6' : '.8'}"/>` + (it.mark === 'hatch' ? `<path d="M${x + 2},${y + 7}l14,-14M${x + 9},${y + 7}l13,-13M${x + 16},${y + 7}l6,-6" stroke="${C.ink}" stroke-opacity=".55" stroke-width=".8" fill="none"/>` : '');
    items.forEach((it, i) => { const y = 120 + i * lh;
      txt += (it.at ? `<circle cx="${LX + 11}" cy="${y}" r="11" fill="${AC}"/><text x="${LX + 11}" y="${y + 4.2}" text-anchor="middle" font-size="11.5" font-weight="700" fill="${C.ink}">${i + 1}</text>` : '')
        + sw(it, LX + 34, y) + `<text x="${LX + 68}" y="${y + 5}" font-size="14.5">${esc(it.label)}</text>`; });
    if (showFloors) txt += `<text x="${LX + 34}" y="${120 + items.length * lh + 2}" font-size="12.5" opacity=".92">${tr('Bino ustidagi raqam')}: ${marks === 'raqam' ? tr('binolar roʻyxatidagi tartib raqami') : tr('qavatlar soni')}</text>`;
    const ky = 120 + items.length * lh + (showFloors ? (ex ? 48 : 62) : 44);
    txt += cap(LX, ky, tr('Koʻrsatkichlar'));
    rows.forEach((r, i) => { const y = ky + 32 + i * lh; txt += `<text x="${LX}" y="${y}" font-size="14">${esc(r[0])}</text><text x="${RX}" y="${y}" font-size="15.5" font-weight="700" text-anchor="end">${esc(r[1])}</text><line x1="${LX}" y1="${y + 10}" x2="${RX}" y2="${y + 10}" stroke="${T}" stroke-width=".6" opacity="${C.flat ? '.25' : '.55'}"/>`; });
    // joylashuv: koordinata, shimol
    const jy = Math.min(H - 250, ky + 32 + rows.length * lh + 34), lat = doc.origin[1], lng = doc.origin[0];
    const where = `${inYangiToshkent(lng, lat) ? tr('Yangi Toshkent') + ' · ' : ''}${uzNum(lat, 4)}° ${tr('sh. k.')}, ${uzNum(lng, 4)}° ${tr('shq. u.')}`;
    if (ex) {
      const ey = ky + 32 + rows.length * lh + (lh < 24 ? 26 : 34);
      txt += cap(LX, ey, tr('Binolar roʻyxati'));
      expl.forEach((r, i) => { const y = ey + 30 + i * lh;
        txt += `<text x="${LX}" y="${y}" font-size="13" font-weight="700">${esc(r[0])}</text><text x="${LX + 52}" y="${y}" font-size="13">${esc(r[1])}</text><text x="${RX}" y="${y}" font-size="13.5" font-weight="700" text-anchor="end">${esc(r[2])}</text><line x1="${LX}" y1="${y + 8}" x2="${RX}" y2="${y + 8}" stroke="${T}" stroke-width=".5" opacity="${C.flat ? '.2' : '.45'}"/>`; });
    } else {
      txt += cap(LX, jy, tr('Joylashuv (taxta)'));
      txt += `<text x="${LX}" y="${jy + 30}" font-size="14">${where}</text>`;
      if (sun) txt += `<text x="${LX}" y="${jy + 52}" font-size="12.5" opacity=".92">${tr('Soya (taxta)')}: ${fmtSun(o.sun as { month: number; day: number; hour: number } | undefined, tr)} · ${tr('quyosh balandligi')} ${uzNum(sun.alt)}°</text>`;
    }
    const na = -(o.rot ?? 0);
    const bar0 = [10, 20, 25, 50, 100, 200, 250, 500].reduce((a, b) => (b * k <= 150 ? b : a), 10);
    txt += `<g transform="translate(${ex ? n1(64 + bar0 * k * 2 + 70) : RX - 22},${ex ? H - 62 : H - 150})"><circle r="20" fill="none" stroke="${T}" stroke-width="1"/><g transform="rotate(${n1(na)})"><path d="M0,-15 L6,10 L0,5 L-6,10Z" fill="${T}"/><text y="-25" text-anchor="middle" font-size="11" font-weight="700">${tr('Sh')}</text></g></g>`;
    // masshtab chizgʻichi
    const bar = [10, 20, 25, 50, 100, 200, 250, 500].reduce((a, b) => (b * k <= 150 ? b : a), 10), bw = bar * k;
    txt += `<g transform="translate(64,${H - 66})"><rect width="${n1(bw)}" height="5" fill="${T}"/><rect x="${n1(bw)}" width="${n1(bw)}" height="5" fill="none" stroke="${T}" stroke-width="1"/><text y="22" font-size="11.5">0</text><text x="${n1(bw)}" y="22" font-size="11.5" text-anchor="middle">${bar}</text><text x="${n1(bw * 2)}" y="22" font-size="11.5" text-anchor="middle">${bar * 2} m</text></g>`;
    const dt = (o.date ?? new Date()).toISOString().slice(0, 10).split('-').reverse().join('.');
    if (ex) txt += `<text x="${LX}" y="${H - 64}" font-size="10.5" opacity=".9">${where}</text>`;
    txt += `<text x="${LX}" y="${H - 48}" font-size="10.5" opacity=".9">${tr('Manba')}: ${tr('Master reja loyihasi')} · ${dt}</text><text x="${LX}" y="${H - 32}" font-size="10.5" opacity=".9">${tr('Geometriya va raqamlar loyihadan')} · Archemistry Lab</text>`;
    // qavatlar soni — bino ustida
    if (showFloors) { const fs = Math.max(6.5, Math.min(10.5, k * 3.3));
      txt += `<g font-size="${n1(fs)}" font-weight="700" text-anchor="middle" opacity=".95">` + blds.filter(x => area(x.r) * k * k > fs * fs * (marks === 'raqam' ? 2 : 5)).map(x => { const v = V(centroid(x.r)); return `<text x="${n1(v[0])}" y="${n1(v[1] + fs * 0.36)}">${marks === 'raqam' ? num.get(blds.indexOf(x)) : x.b.floors}</text>`; }).join('') + '</g>'; }
    // rejadagi raqamli belgilar
    items.forEach((it, i) => { if (!it.at) return; const v = V(it.at); txt += `<g transform="translate(${n1(v[0])},${n1(v[1])})"><circle r="11" fill="${AC}" stroke="${C.flat ? AC : C.ink}" stroke-width=".8"/><text y="4.2" text-anchor="middle" font-size="11.5" font-weight="700" fill="${C.ink}">${i + 1}</text></g>`; });
    txt += '</g>';
  }

  const defs = `<defs>
<filter id="txRough" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="3" seed="4" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="4" xChannelSelector="R" yChannelSelector="G"/></filter>
<filter id="txRough2" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".02" numOctaves="2" seed="9" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="9" xChannelSelector="R" yChannelSelector="G"/></filter>
<filter id="txSoft"><feGaussianBlur stdDeviation="1.6"/></filter>
<filter id="txStain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".0055 .008" numOctaves="4" seed="21"/><feColorMatrix values="0 0 0 0 .22  0 0 0 0 .26  0 0 0 0 .18  0 0 0 -1.9 1.05"/></filter>
<filter id="txBloom" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".004 .006" numOctaves="3" seed="77"/><feColorMatrix values="0 0 0 0 1  0 0 0 0 .98  0 0 0 0 .9  0 0 0 1.7 -.78"/></filter>
<filter id="txGrain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" seed="3"/><feColorMatrix values="0 0 0 0 .2  0 0 0 0 .18  0 0 0 0 .14  0 0 0 -1.5 .82"/></filter>
<filter id="txFiber" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".9 .12" numOctaves="2" seed="11"/><feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 .96  0 0 0 1.2 -.62"/></filter>
<linearGradient id="txTop" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.vig}" stop-opacity=".72"/><stop offset=".62" stop-color="${C.vig}" stop-opacity=".42"/><stop offset="1" stop-color="${C.vig}" stop-opacity="0"/></linearGradient>
<linearGradient id="txBot" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="${C.vig}" stop-opacity=".6"/><stop offset="1" stop-color="${C.vig}" stop-opacity="0"/></linearGradient>
<radialGradient id="txVig" cx="38%" cy="52%" r="75%"><stop offset=".55" stop-color="${C.vig}" stop-opacity="0"/><stop offset="1" stop-color="${C.vig}" stop-opacity=".38"/></radialGradient>
</defs>`;
  const rc = `<rect width="${W}" height="${H}"`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${defs}`
    + (withPlan ? `${rc} fill="${C.paper}"/>${out.join('')}` + (C.flat ? '' : `${rc} filter="url(#txStain)" style="mix-blend-mode:multiply" opacity=".42"/>${rc} filter="url(#txBloom)" style="mix-blend-mode:soft-light" opacity=".7"/>${rc} fill="url(#txVig)"/>`) : '')
    + txt
 + (withPlan && !C.flat ? `${rc} filter="url(#txGrain)" style="mix-blend-mode:multiply" opacity=".5"/>${rc} filter="url(#txFiber)" style="mix-blend-mode:soft-light" opacity=".5"/>` : '')
    + '</svg>';
  return { svg, width: W, height: H, k, sun, legend: items.map(i => i.label), rows, expl };
}

const len = (l: XY[]) => { let t = 0; for (let i = 1; i < l.length; i++) t += Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]); return t; };
const mid = (l: XY[]): XY => { const L = len(l) / 2; let t = 0; for (let i = 1; i < l.length; i++) { const d = Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]); if (t + d >= L && d > 0) { const f = (L - t) / d; return [l[i - 1][0] + (l[i][0] - l[i - 1][0]) * f, l[i - 1][1] + (l[i][1] - l[i - 1][1]) * f]; } t += d; } return l[0] ?? [0, 0]; };
const OY = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'];
const fmtSun = (s: { month: number; day: number; hour: number } | undefined, tr: (s: string) => string) => { const v = s ?? SUN0, hh = Math.floor(v.hour), mm = Math.round((v.hour - hh) * 60); return `${v.day}-${tr(OY[v.month - 1])}, ${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`; };
/** dahalar maydoni yigʻindisi (sinov uchun) */
export const taxtaBlockArea = (doc: Project): number => computePlan(doc).blocks.reduce((t, b) => t + b.rings.reduce((u, r, i) => u + (i ? -area(r) : area(r)), 0), 0);
