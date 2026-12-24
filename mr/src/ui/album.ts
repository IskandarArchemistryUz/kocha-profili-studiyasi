/**
 * Qavat albomi — toʻliq ekran (dizayn: «Kvartiralar C · Kesim navigatori»): chapda genplan va binoning qavat kesimi
 * (har qavat — kvartira turlari tasmasi), markazda katta reja (← → qavatlar), oʻngda qavat maʼlumoti va tahrir.
 * Tahrir tipik qavatda: tanlash (A, B) → birlashtirish, boʻlish, devorni surish, xonalar soni, texnik; «Devor chizish» —
 * magnitli devor (modul chegarasiga tortiladi) va ikki tomondagi masofalar. Tahrir barcha turar qavatlarga qoʻllanadi.
 */
import { h, toast, fmt, svgIcon, IC } from './dom';
import { kutYoz } from './kolba';
import { tr, tf as tfm } from '../i18n';
import { range } from './controls';
const CH_L = '<path d="M15 6l-6 6 6 6"/>', CH_R = '<path d="M9 6l6 6-6 6"/>';
import { MOD_W, atFloor, type SecPlan, type SecVariant } from '../core/apartments';
import { devMode } from './dev';
import { floorPlanSvg, floorGroups, floorTypeOf, buildingFloorsSvg, allPlansSvg, FLOOR_NAME, ROOM_LABEL, APT_FILL, type PlanOpts } from '../core/floorplan';
import { gridChecks } from '../core/axes';
import { withPN } from '../core/plannorm';
import { editMerge, editSplit, editSplitAt, editShift, editRooms, editKind, editRoomToApt, floorVariant, wallPreview, planChecks, planMix, type RulePlan, type EditResult, type RoomKind } from '../core/sectionplan';
import { centroid, type XY } from '../core/geo';
import { floorInsol, insolH, matchMods, type AptInsol, type InsolStatus } from '../core/insolplan';
import polygonClipping, { type Polygon } from 'polygon-clipping';
import { buildingSection, type SecBld } from '../core/bldsection';

/** V5: «Kvartiralar» qadamidagi derazalar hisobi — bino, qavat (1 dan), modul → uzluksiz quyosh, soat */
export interface InsolView {
  date: string; at: (bid: string, floor: number, m: number) => number | null;
  /** tanlangan mahalliy soatda quyosh (balandlik > 3° boʻlsa); date — «MM-DD» (animatsiya uchun boshqa kun), berilmasa — hisob sanasi */ sun?: (hour: number, date?: string) => { alt: number; az: number } | null;
  /** shu soatda derazalarga quyosh tushadimi (atrof soyasi bilan) */ lit?: (bid: string, floor: number, mods: number[], st: { alt: number; az: number }) => boolean[];
}
/** deraza ochilmasi (real dogʻ uchun): eni 1,5 m, podokonnik 0,9 m, tepasi 2,3 m */
const WIN = { w: 1.5, sill: 0.9, head: 2.3 };
type AlbView = 'reja' | 'olcham' | 'insol' | 'variantlar' | 'kesim';
const ST_COL: Record<InsolStatus, string> = { ok: '#3fa66b', edge: '#e0a526', bad: '#d9534f', na: '#8e8a82' };
const ST_FILL: Record<InsolStatus, string> = { ok: '#d3eadb', edge: '#f5e6c4', bad: '#f4d3d0', na: '#e9e6e0' };
const hCol = (x: number, q: { need: number; edge: number }) => (x >= q.need - 1e-6 ? ST_COL.ok : x >= q.edge - 1e-6 ? ST_COL.edge : ST_COL.bad);
const h1 = (x: number) => (Math.round(x * 10) / 10).toFixed(1).replace('.', ',');

export interface AlbumOpts {
  plans: SecPlan[]; bid: string; floor: number | null; fh: number; size: 'S' | 'M' | 'L'; docName: string;
  name: (pl: SecPlan, i: number) => string; opt: (pl: SecPlan) => Partial<PlanOpts>;
  onSave: (bid: string, plan: RulePlan | null) => void; onClose: (bid: string, floor: number) => void;
  /** hujjatdagi hozirgi rejalar: saqlangandan keyin pogʻonali binoda yuqori qavatlar tahrirdan qayta moslanadi (22.12), insolyatsiya shularning derazalarida hisoblanadi */ fresh: () => SecPlan[];
  /** 23.12: variantlar — har biri saqlangandan keyingi koʻrinishda (oʻz zina-lifti, derazalari, oʻqlari va pogʻonalari bilan) */ variants: (pl: SecPlan, mix: number[], size: 'S' | 'M' | 'L') => SecVariant[];
  /** 23.12: binoning tahrirsiz (generator) rejasi — «Asl reja» */ original: (bid: string) => SecPlan | undefined;
  download: (name: string, text: string, mime: string) => void;
  /** kvartira miksi (hujjat sozlamasi) — variantlar uchun boshlangʻich maqsad */ mix: number[];
  /** ochilganda koʻrinish (V5: «Insolyatsiya» — derazalar hisobidan) */ view?: AlbView;
  insol?: InsolView | null; runInsol?: () => Promise<InsolView | null>;
  /** 05.11: konstruktiv tizim oʻzgartirish (devor-pilonli ↔ karkas) — hujjat sozlamasi, albom qayta ochiladi */ onConstruct?: (sys: 'monolit' | 'karkas', bid: string, floor: number, view: AlbView) => void;
  /** «Kesim» koʻrinishi (31.10): seksiya va atrofdagi binolar (mahalliy metr, balandlik) va kenglik */ section?: (bid: string) => { sel: SecBld; others: SecBld[]; lat: number } | null;
}
const ROOM_COL: Record<RoomKind, string> = { texnik: '#cfcbc3', ombor: '#d9cdb5', savdo: '#9fc0e3', velo: '#c5d9b0', zal: '#e2bcd6', tozalash: '#cfcbc3' };
const pin = (p: XY, r: XY[]) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > p[1]) !== (r[j][1] > p[1]) && p[0] < (r[j][0] - r[i][0]) * (p[1] - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };

/** Reja uslubi (31.10): oq-qora va umumiy — har foydalanuvchida eslab qolinadi. 22.12 (egasi): mebel va xonalar Binokorga oʻtdi, bu yerda qavat faqat kvartiralarga boʻlinadi */
const LOOK: { mono: boolean; gen: boolean } = (() => { try { const v = JSON.parse(localStorage.getItem('mr-plan-look') ?? '{}'); return { mono: v.mono === true, gen: v.gen === true }; } catch { return { mono: false, gen: false }; } })();
const saveLook = () => { try { localStorage.setItem('mr-plan-look', JSON.stringify(LOOK)); } catch { /* */ } };

/** bir xil boʻlinish: kvartiralar soni, xonalari, maydoni va oʻrni mos */
const sameSplit = (a: RulePlan, b: RulePlan): boolean => a === b || a.apts.length === b.apts.length && a.apts.every(x => { const c = centroid(x.ring);
  return b.apts.some(y => { const d = centroid(y.ring); return y.rooms === x.rooms && Math.abs(y.area - x.area) < 0.5 && Math.hypot(c[0] - d[0], c[1] - d[1]) < 0.2; }); });

export function openAlbum(o: AlbumOpts): void {
  const ua = o.plans.some(p => p.ns === 'UA'), DEV = devMode();
  document.getElementById('album')?.remove();
  let bid = o.bid, sel: number[] = [], selRoom = -1, mode: 'tanlash' | 'devor' = 'tanlash', msg = '', msgBad = false, closeArmed = false;
  let view: AlbView = o.view ?? 'reja', insol: InsolView | null = o.insol ?? null, insolBusy = false, hiApt = -1, insolHour = 12;
  /** animatsiya (31.10): tanlangan kun, ijro holati, faqat quyosh dogʻi qatlamini qayta chizish */
  let animDate: string | null = null, animT = 0, paint: (() => void) | null = null;
  const stopAnim = () => { if (animT) { clearInterval(animT); animT = 0; } };
  // V3 variantlar: maqsadli aralashma (mahalliy, hujjatga yozilmaydi), oʻlcham andozasi, hisoblangan variantlar va tanlangani
  let varMix: number[] = [...o.mix], varSize: 'S' | 'M' | 'L' = o.size, vars: SecVariant[] | null = null, varSel = -1;
  const work = new Map<string, RulePlan>(), hist = new Map<string, { plan: RulePlan; sec: SecPlan }[]>(), dirty = new Set<string>(), gens = new WeakSet<RulePlan>();
  /** insolyatsiya shu rejalarning derazalarida hisoblangan */ let insolPlans = o.plans;
  const secOf = () => o.plans.find(p => p.bid === bid) ?? o.plans[0];
  /** variant yoki «Asl reja»: butun seksiya almashadi (zina-lift, derazalar, oʻqlar, pogʻonalar). o.plans — planApartments natijasi, joyida oʻzgartirilmaydi */
  const setSec = (s: SecPlan) => { if (s !== secOf()) o.plans = o.plans.map(p => (p.bid === s.bid ? s : p)); };
  const push = () => { (hist.get(bid) ?? hist.set(bid, []).get(bid)!).push({ plan: planOf(secOf()), sec: secOf() }); };
  const take = (s: SecPlan, p: RulePlan) => { setSec(s); work.set(bid, p); dirty.add(bid); sel = []; };
  /** qavat derazalarining insolyatsiya hisobidagi raqami */
  const insolIdx = (pl: SecPlan) => matchMods(pl.layout.mods, atFloor(insolPlans.find(p => p.bid === pl.bid) ?? pl, floor).layout.mods);
  const typFloor = (pl: SecPlan) => (floorGroups(pl).find(g => g.type === 'typical') ?? floorGroups(pl).slice(-1)[0]).from;
  let floor = Math.max(1, Math.min(secOf().f1, o.floor ?? typFloor(secOf())));
  if (view === 'insol' && !['typical', 'first'].includes(floorTypeOf(secOf(), floor))) floor = typFloor(secOf());   // insolyatsiya — turar qavatdan
  /** 22.12: asosiy rejadan moslangan qavat (pogʻona yoki konturi boshqa noturar qavat) — avtomatik, qoʻlda tahrir faqat asosiy rejada */
  const isUp = (pl: SecPlan) => !o.plans.includes(pl);
  const planOf = (pl: SecPlan) => (isUp(pl) ? undefined : work.get(pl.bid)) ?? pl.layout.plan!;
  const genOf = (pl: SecPlan) => pl.genPlan ?? pl.layout.plan!;
  o.plans.forEach(p => gens.add(genOf(p)));   // «Asl reja» — saqlanganda tahrir oʻchiriladi

  const ov = h('div', { class: 'alb', id: 'album', role: 'dialog', 'aria-label': 'Qavat albomi' });
  const side = h('aside', { class: 'alb-side' }), bar = h('div', { class: 'alb-bar' }), host = h('div', { class: 'alb-plan', id: 'albPlan' }), info = h('section', { class: 'alb-info' }), varsBox = h('div', { class: 'alb-vars', id: 'albVars', style: 'display:none' });
  const prevB = h('button', { class: 'btn icon-btn', 'aria-label': tr('Pastki qavat'), id: 'albPrev', onclick: () => go(-1) }, svgIcon(CH_L)), nextB = h('button', { class: 'btn icon-btn', 'aria-label': tr('Yuqori qavat'), id: 'albNext', onclick: () => go(1) }, svgIcon(CH_R));
  const sheet = h('div', { class: 'alb-sheet' }, host, info);
  ov.append(side, h('main', { class: 'alb-main' }, bar, h('div', { class: 'alb-book' }, prevB, sheet, varsBox, nextB)));
  document.body.append(ov);

  function go(d: number): void { const pl = secOf(); floor = Math.max(1, Math.min(pl.f1, floor + d)); sel = []; selRoom = -1; msg = ''; render(); }
  function apply(r: EditResult, keepSel = false): void {
    if (!r.ok) { msg = `Bajarilmadi: ${r.why}`; msgBad = true; render(); return; }
    push(); work.set(bid, r.plan); dirty.add(bid); if (!keepSel) { sel = []; selRoom = -1; } msg = ''; render();
  }
  function save(): void {
    const ids = [...dirty], pog = ids.some(b => o.plans.find(p => p.bid === b)?.up);
    for (const b of ids) { const w = work.get(b)!; o.onSave(b, gens.has(w) ? null : w); }
    dirty.clear(); closeArmed = false;
    const np = pog ? o.fresh() : []; if (np.length) { o.plans = np; np.forEach(p => gens.add(genOf(p))); ids.forEach(b => work.delete(b)); insol = null; }
    toast('Reja saqlandi — barcha turar qavatlarga qoʻllandi'); render();
  }
  const close = () => { if (dirty.size && !closeArmed) { closeArmed = true; msg = 'Saqlanmagan tahrir bor: «Saqlash» yoki yana × — bekor qilish'; msgBad = true; render(); return; } ov.remove(); document.removeEventListener('keydown', onKey); o.onClose(bid, floor); };
  const onKey = (e: KeyboardEvent) => { if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
    if (e.key === 'Escape') close(); else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') go(-1); else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') go(1); };
  document.addEventListener('keydown', onKey);

  /** qavat tasmasi: kvartiralar (turi rangida, maydonga mutanosib) va xonalar */
  const variant = (p0: SecPlan, f: number) => { const pl = atFloor(p0, f); return floorVariant(planOf(pl), floorTypeOf(pl, f), pl.layout.mods, o.size); };
  const segs = (p: RulePlan) => [...p.apts.map(a => ({ m: a.area, c: APT_FILL[Math.min(4, a.rooms)] })), ...p.rooms.filter(q => q.kind === 'savdo' || q.kind === 'zal' || q.kind === 'velo').map(q => ({ m: Math.abs(q.ring.reduce((s, a, i) => { const b = q.ring[(i + 1) % q.ring.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) / 2), c: ROOM_COL[q.kind] }))];

  const genplan = () => genplanSvg(o.plans, bid, o.name, b2 => { if (b2 !== bid) vars = null; bid = b2; if (view === 'variantlar' && !vars) computeVars(); floor = Math.max(1, Math.min(secOf().f1, floor)); sel = []; selRoom = -1; msg = ''; render(); });

  function render(): void {
    const pB = secOf(), si = o.plans.indexOf(pB), pl = view === 'variantlar' ? pB : atFloor(pB, floor), ft = floorTypeOf(pl, floor), editable = ft === 'typical' && !isUp(pl) && view === 'reja' && !LOOK.gen, P = planOf(pl), V = variant(pl, floor);
    sheet.style.display = view === 'variantlar' ? 'none' : ''; varsBox.style.display = view === 'variantlar' ? '' : 'none';
    const iM = view === 'insol' && insol ? insolIdx(pl) : [], FI = view === 'insol' && insol ? floorInsol(V, pl.layout.mods, m => insol!.at(pl.bid, floor, iM[m])) : null;
    // chap: genplan + kesim
    const stack = h('div', { class: 'alb-stack', id: 'albStack' });
    let full = 0; const totals: [HTMLElement, number][] = [];
    for (let f = pl.f1; f >= 1; f--) {
      const sg = segs(variant(pB, f)), tot = sg.reduce((t, x) => t + x.m, 0) || 1; full = Math.max(full, tot); const bar = h('span', { class: 'alb-fbar' }, ...sg.map(x => h('i', { style: `flex:${(x.m / tot).toFixed(3)};background:${x.c}` }))); totals.push([bar, tot]);
      stack.append(h('button', { class: 'alb-floor', 'aria-pressed': f === floor, 'aria-label': `${f}-qavat`, 'data-floor': f, onclick: () => { floor = f; sel = []; selRoom = -1; msg = ''; render(); } },
        h('span', { class: 'num' }, f), bar,
        h('span', { class: 'alb-fmark', style: `background:${dirty.has(pl.bid) && floorTypeOf(pl, f) === 'typical' ? '#f0b323' : (pl.edited === 'ok' || pl.edited === 'binokor') && floorTypeOf(pl, f) === 'typical' ? '#0a84ff' : 'transparent'}` })));
    }
    // pogʻonali bino: tasma eni qavat maydoniga mutanosib — kesimda torayish koʻrinadi
    if (pB.up) for (const [el, t] of totals) el.style.maxWidth = `${Math.round(t / full * 100)}%`;
    side.replaceChildren(
      h('div', { class: 'alb-head' }, h('button', { class: 'btn icon-btn btn-sm', 'aria-label': tr('Sahnaga qaytish'), onclick: close }, svgIcon(CH_L)), h('div', {}, h('span', { class: 't-small' }, tr('9-qadam')), h('br'), h('b', {}, tr('Kvartiralar')))),
      h('div', { class: 'group flat alb-gpbox' }, genplan()),
      h('div', { class: 'glabel' }, h('span', {}, `${o.name(pl, si)} — ${tr('kesim')}`), h('span', {}, `${pl.f1} ${tr('qavat')}`)),
      stack,
      h('div', { class: 'leg alb-legend' }, ...[1, 2, 3, 4].map(k => h('div', {}, h('i', { style: `background:${APT_FILL[k]}` }), h('span', {}, `${k}x`))), h('div', {}, h('i', { style: `background:${ROOM_COL.savdo}` }), h('span', {}, tr('savdo'))), h('div', {}, h('i', { style: `background:${ROOM_COL.velo}` }), h('span', {}, tr('yashovchilar')))));
    // yuqori panel
    const groups = floorGroups(pB), tf = typFloor(pB);
    bar.replaceChildren(
      h('b', { class: 'alb-title' }, tr('Qavat albomi')), h('span', { class: 'chip' }, o.name(pl, si)), h('span', { class: 't-small' }, `${tr('Varaq')} ${floor} / ${pl.f1} · ${tr(FLOOR_NAME[ft])}`),
      h('span', { class: 'spacer' }),
      h('div', { class: 'seg sm', role: 'group', id: 'albView', 'aria-label': tr('Koʻrinish') }, ...([['reja', 'Reja'], ['olcham', 'Oʻlchamlar'], ['insol', 'Insolyatsiya'], ['variantlar', 'Variantlar'], ...(o.section ? [['kesim', 'Kesim']] as const : [])] as const).map(([k, t]) => h('button', { 'aria-pressed': view === k, 'data-view': k, onclick: () => { view = k; sel = []; selRoom = -1; hiApt = -1; msg = ''; if (k === 'variantlar' && !vars) computeVars(); render(); } }, tr(t)))),
      editable ? h('div', { class: 'seg sm', role: 'group', 'aria-label': tr('Asbob') }, ...([['tanlash', 'Tanlash'], ['devor', 'Devor chizish']] as const).map(([k, t]) => h('button', { 'aria-pressed': mode === k, id: `albMode-${k}`, onclick: () => { mode = k; sel = []; selRoom = -1; msg = ''; render(); } }, tr(t)))) : '',
      h('div', { class: 'seg sm', role: 'group', id: 'albLook', 'aria-label': tr('Uslub') },
        h('button', { 'aria-pressed': LOOK.mono, id: 'albMono', title: tr('Oq-qora chizma (rangsiz)'), onclick: () => { LOOK.mono = !LOOK.mono; saveLook(); render(); } }, tr('Oq-qora')),
        // 04.11 (egasi): katta master reja uchun — kvartiralarsiz umumiy seksiya rejasi
        h('button', { 'aria-pressed': LOOK.gen, id: 'albGen', title: tr('Umumiy seksiya rejasi: kvartiralarsiz (katta master reja uchun)'), onclick: () => { LOOK.gen = !LOOK.gen; saveLook(); render(); } }, tr('Umumiy'))),
      h('button', { class: 'btn btn-sm', id: 'albSvg', onclick: () => o.download(`${o.docName}_bino${si + 1}_q${floor}.svg`, res.svg, 'image/svg+xml'), title: tr('Reja — SVG') }, 'SVG'),
      h('button', { class: 'btn btn-sm', id: 'albFloors', onclick: () => o.download(`${o.docName}_bino${si + 1}_qavatlar.svg`, buildingFloorsSvg(pB, 200, o.name(pB, si), { ...o.opt(pB), mono: LOOK.mono, general: LOOK.gen, plan: planOf(pB) }), 'image/svg+xml'), title: tr('Barcha qavatlar') }, tr('Qavatlar')),
      h('button', { class: 'btn btn-sm', id: 'albAll', onclick: () => { const s = allPlansSvg(o.plans, floor, 200, o.name, pl2 => ({ ...o.opt(pl2), mono: LOOK.mono, general: LOOK.gen, plan: planOf(pl2) })); if (s) o.download(`${o.docName}_rejalar_q${floor}.svg`, s, 'image/svg+xml'); }, title: tr('Hamma binolar') }, tr('Binolar')),
      h('button', { class: 'btn icon-btn btn-sm btn-ghost', id: 'albClose', 'aria-label': tr('Yopish'), onclick: close }, svgIcon(IC.x)));
    prevB.toggleAttribute('disabled', floor <= 1); nextB.toggleAttribute('disabled', floor >= pl.f1);
    if (view === 'kesim' && o.section) {
      // bino koʻndalang kesimi: qavatlar, qoʻshni binolar, tush payti quyosh nurlari va 2·H masofa
      const S = o.section(pl.bid);
      if (S) {
        const r = buildingSection(S.sel, S.others, { lat: S.lat, title: `${o.name(pl, si)} · ${tr('koʻndalang kesim')}`, scale: 200, label: tr });
        host.innerHTML = r.svg.replace(/width="[^"]*mm" height="[^"]*mm"/, 'width="100%" height="100%"'); host.dataset.mode = 'view';
        info.replaceChildren(h('div', { class: 'glabel' }, h('span', {}, tr('Tush payti quyosh'))),
          h('div', { class: 'group' }, ...r.suns.map(x => h('div', { class: 'li' }, h('span', { class: 'k' }, x.date, h('span', { class: 'sub' }, `${tr('balandlik')} ${Math.round(x.alt)}° · ${tr('kesimda')} ${Math.round(x.app)}°${x.shadeZ != null ? ` · ${tr('janubiy fasadda soya')} ${fmt(x.shadeZ, 1)} m` : ''}`))))),
          h('div', { class: 'glabel' }, h('span', {}, tr('Qarama-qarshi binogacha')), h('span', {}, ua ? tr('2·H — AMALIYOT') : 'ShNQ 2.07.01-23, 79')),
          r.gaps.length ? h('div', { class: 'group' }, ...r.gaps.map(g => h('div', { class: 'li' }, h('span', { class: 'k' }, tr(g.side < 0 ? 'janubda' : 'shimolda'), h('span', { class: 'sub' }, `${fmt(g.d, 0)} m · 2·H = ${fmt(g.need, 0)} m`)), h('span', { class: g.ok ? 'chip ok' : 'chip bad' }, g.ok ? '✓' : '✗')))) : h('div', { class: 'note' }, tr('Kesim chizigʻida boshqa bino yoʻq')),
          h('span', { class: 't-small' }, tr(ua ? 'Tush payti (quyosh vaqti 12:00) — tez koʻrsatkich; kvartira boʻyicha tekshiruv — «Insolyatsiya» koʻrinishida (ДБН В.2.2-15:2019, 10.2)' : 'Tush payti (quyosh vaqti 12:00) — tez koʻrsatkich; 2 soat uzluksiz tekshiruvi — «Insolyatsiya» koʻrinishida (SanQvaN 0102-25, 95-band)')));
      }
      return;
    }
    // reja
    const tint = FI ? { fill: FI.apts.map(a => ST_FILL[a.status]), stroke: FI.apts.map((a, i) => (i === hiApt ? '#0a84ff' : ST_COL[a.status])), sub: FI.apts.map(a => (a.status === 'na' ? '—' : `${a.ok}/${a.need} ${a.status === 'ok' ? '✓' : '✗'}`)) } : undefined;
    const res = floorPlanSvg(pB, { scale: 100, lab: 0.85, dims: view === 'olcham', title: `${o.name(pl, si)} · ${floor}-qavat`, floor, ...o.opt(pl), mono: LOOK.mono && !FI, general: LOOK.gen && !FI, plan: planOf(pB), sel: editable ? sel : [], selRoom: editable ? selRoom : -1, ...(FI ? { tint, num: true } : {}) });
    host.innerHTML = res.svg.replace(/^<\?xml[^>]*>\s*/, '').replace(/width="[^"]*mm" height="[^"]*mm"/, 'width="100%" height="100%"');
    host.dataset.mode = editable ? mode : 'view';
    const svg = host.querySelector('svg') as SVGSVGElement;
    if (FI) insolOverlay(svg, res.toSvg, pl, V, FI.apts);
    if (FI) svg.addEventListener('click', e => { const t = (e.target as Element).closest('[data-apt]'); hiApt = t ? Number(t.getAttribute('data-apt')) : -1; render(); });
    const toPlan = (e: MouseEvent): XY => { const pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY; const q = pt.matrixTransform(svg.getScreenCTM()!.inverse()); return res.toPlan(q.x, q.y); };
    if (editable && mode === 'tanlash') svg.addEventListener('click', e => {
      const t = (e.target as Element).closest('[data-apt],[data-room]'); if (!t) { sel = []; selRoom = -1; msg = ''; render(); return; }
      const a = t.getAttribute('data-apt');
      if (a != null) { const i = Number(a), k = sel.indexOf(i); selRoom = -1; if (k >= 0) sel.splice(k, 1); else { sel.push(i); if (sel.length > 2) sel.shift(); } }
      else { selRoom = Number(t.getAttribute('data-room')); sel = []; }
      msg = ''; render();
    });
    if (editable && mode === 'devor') {
      const ns = 'http://www.w3.org/2000/svg', g = document.createElementNS(ns, 'g'); g.setAttribute('pointer-events', 'none'); svg.append(g);
      let last: { i: number; U: XY; t: number } | null = null;
      svg.addEventListener('mousemove', e => {
        const p = toPlan(e), i = P.apts.findIndex(a => pin(p, a.ring)); g.replaceChildren(); last = null; if (i < 0) return;
        const w = wallPreview(P, i, p, pl.layout.mods, pl.grid); if (!w) return; last = { i, U: w.U, t: w.t };
        const [a, b] = w.line.map(res.toSvg), ln = document.createElementNS(ns, 'path');
        ln.setAttribute('d', `M${a[0]} ${a[1]}L${b[0]} ${b[1]}`); ln.setAttribute('stroke', w.snapped ? '#0a84ff' : '#ff9f0a'); ln.setAttribute('stroke-width', '0.8'); ln.setAttribute('stroke-dasharray', '1.2 0.8'); g.append(ln);
        const mid: XY = [(w.line[0][0] + w.line[1][0]) / 2, (w.line[0][1] + w.line[1][1]) / 2];
        for (const [s, val] of [[-1, w.w1], [1, w.w2]] as const) {
          const q = res.toSvg([mid[0] + w.U[0] * s * Math.min(val / 2, 2.2), mid[1] + w.U[1] * s * Math.min(val / 2, 2.2)]), bg = document.createElementNS(ns, 'rect'), tx = document.createElementNS(ns, 'text');
          bg.setAttribute('x', String(q[0] - 5)); bg.setAttribute('y', String(q[1] - 2.6)); bg.setAttribute('width', '10'); bg.setAttribute('height', '3.6'); bg.setAttribute('rx', '1'); bg.setAttribute('fill', '#141414');
          tx.setAttribute('x', String(q[0])); tx.setAttribute('y', String(q[1])); tx.setAttribute('font-size', '2.4'); tx.setAttribute('text-anchor', 'middle'); tx.setAttribute('fill', '#fff'); tx.textContent = `${fmt(val, 2)} m`;
          g.append(bg, tx);
        }
      });
      svg.addEventListener('mouseleave', () => g.replaceChildren());
      svg.addEventListener('click', () => { if (last) apply(editSplitAt(P, last.i, last.U, last.t, pl.layout.mods, o.size)); });
    }
    // oʻng: maʼlumot va tahrir
    const k = [1, 2, 3, 4].map(n => V.apts.filter(a => Math.min(4, a.rooms) === n).length);
    const allApts = groups.reduce((t, g) => t + (g.to - g.from + 1) * variant(pB, g.from).apts.length, 0);
    const small = groups.reduce((t, g) => t + (g.to - g.from + 1) * variant(pB, g.from).apts.filter(a => a.rooms <= 2).length, 0);
    const pC = pl.pog ? pl : pB;   // noturar qavatning oʻz konturi boʻlsa ham — qoida va oʻqlar asosiy rejaniki
    const ch = planChecks(planOf(pC), (pl.z0 + pl.f1 - 1) * o.fh, pC.layout.mods), bad = ch.filter(c => c.ok === false);
    const one = sel.length === 1, two = sel.length === 2, sa = one ? P.apts[sel[0]] : null;
    const btn = (id: string, t: string, on: () => void, dis = false, title = '') => h('button', { class: 'btn btn-sm', id, disabled: dis, title: tr(title), onclick: on }, tr(t));
    if (view === 'variantlar') { renderVars(pl, si); msgBad = false; return; }
    if (view === 'insol') { info.replaceChildren(...insolInfo(ft, FI)); msgBad = false; return; }
    info.replaceChildren(
      h('div', { class: 'glabel' }, h('span', {}, tr('Shu qavatda'))),
      h('div', { class: 'row2 alb-counts' }, ...[1, 2, 3, 4].map(n => h('div', { class: 'group flat', style: 'padding:9px 12px' }, h('div', { class: 'kpi' }, h('b', {}, h('i', { style: `background:${APT_FILL[n]}` }), String(k[n - 1])), h('span', {}, `${n} ${tr('xonali')}`))))),
      V.rooms.length ? h('div', { class: 'opts' }, h('b', {}, `${tr('Xonalar')}:`), ' ' + V.rooms.map(q => tr(ROOM_LABEL[q.kind])).filter((x, i, a) => a.indexOf(x) === i).join(' · ')) : '',
      h('div', { class: 'glabel' }, h('span', {}, tr('Tahrir'))),
      pl.pog ? h('div', { class: 'note' }, `${floor}-qavat rejasi shu qavat konturiga moslangan. Devorlar hozircha faqat pastki qavatlarda tahrirlanadi.`) : !editable ? h('div', { class: 'note' }, `${floor}-qavat rejasi tipik qavatdan kelib chiqadi (${FLOOR_NAME[ft]}). Tahrir uchun ${tf}-qavatni oching.`, h('button', { class: 'btn btn-sm', style: 'margin-top:6px;display:flex', onclick: () => { floor = tf; render(); } }, `${tf}-${tr('qavatga')}`))
        : mode === 'devor' ? h('div', { class: 'note' }, tr(pl.grid ? 'Kvartira ustida yuring: devor koʻk — konstruktiv oʻq yoki yarim oraliqqa tortildi, toʻq sariq — erkin (0,1 m qadam). Bosing — kvartira ikkiga boʻlinadi. Ikki tomondagi masofa koʻrsatiladi.' : 'Kvartira ustida yuring: devor koʻk — modul chegarasiga tortildi, toʻq sariq — erkin (0,1 m qadam). Bosing — kvartira ikkiga boʻlinadi. Ikki tomondagi masofa koʻrsatiladi.'))
        : h('div', { class: 'alb-edit' },
          sa ? h('div', { class: 'alb-selc' }, h('i', { style: `background:${APT_FILL[Math.min(4, sa.rooms)]}` }), h('b', {}, `${sa.rooms} xonali`), h('span', { class: 'num' }, `${fmt(sa.area * 0.85, 1)} m² · ${sa.mods.length} deraza`)) : two ? h('div', { class: 'alb-selc' }, h('b', {}, tr('A va B tanlandi'))) : h('div', { class: 'note' }, tr('Kvartirani bosing: ikkiga boʻlish yoki xonalar sonini oʻzgartirish mumkin. Ikkinchisini ham bossangiz, A va B orasidagi devor suriladi.')),
          sa || two ? h('div', { class: 'glabel' }, h('span', {}, tr('Kvartira chegaralari'))) : '',
          h('div', { class: 'row2' }, btn('albMerge', 'Birlashtirish', () => apply(editMerge(P, sel[0], sel[1], pl.layout.mods, o.size)), !two), btn('albSplit', 'Ikkiga boʻlish', () => apply(editSplit(P, sel[0], pl.layout.mods, o.size)), !one)),
          h('div', { class: 'row2' }, btn('albToB', 'Devor → B', () => apply(editShift(P, sel[0], sel[1], MOD_W, pl.layout.mods, o.size)), !two, 'A bir modulga kattalashadi'), btn('albToA', 'Devor → A', () => apply(editShift(P, sel[1], sel[0], MOD_W, pl.layout.mods, o.size)), !two, 'B bir modulga kattalashadi')),
          h('div', { class: 'row4' }, ...[1, 2, 3, 4].map(n => btn(`albR${n}`, `${n}x`, () => apply(editRooms(P, sel[0], n, pl.layout.mods)), !one))), h('div', { class: 'row2' }, btn('albTex', 'Texnik', () => apply(editKind(P, sel[0], 'texnik', pl.layout.mods, o.size)), !one), btn('albApt', 'Kvartiraga', () => apply(editRoomToApt(P, selRoom, pl.layout.mods, o.size)), selRoom < 0))),
      msg ? h('div', { class: msgBad ? 'note warn' : 'note', id: 'albMsg' }, msg) : bad.length && !DEV ? '' : h('div', { class: bad.length ? 'note bad' : 'note ok', id: 'albMsg' }, bad.length ? `${tr('Qoida buzilgan')}: ${bad.map(c => c.title.toLowerCase()).join('; ')}` : tr('Qoidalar bajarilgan: har kvartiraga koridordan eshik, deraza, yorugʻlik.')),
      h('div', { class: 'glabel' }, h('span', {}, tr('Bino jami'))),
      h('div', { class: 'group' }, h('div', { class: 'li' }, h('span', { class: 'k' }, tr('Kvartiralar')), h('span', { class: 'v' }, fmt(allApts))), h('div', { class: 'li' }, h('span', { class: 'k' }, tr('1–2 xonali ulushi')), h('span', { class: 'v' }, `${allApts ? Math.round(small / allApts * 100) : 0} %`)), h('div', { class: 'li' }, h('span', { class: 'k' }, tr('Seksiyalar')), h('span', { class: 'v' }, String(P.sections.length)))),
      ...axesBox(pC),
      h('span', { class: 'spacer' }),
      h('div', { class: 'row' },
        btn('albUndo', 'Orqaga', () => { const p = hist.get(bid)?.pop(); if (p) { take(p.sec, p.plan); render(); } }, !(hist.get(bid)?.length)),
        btn('albReset', 'Asl reja', () => { push(); const g = (pB.genPlan && o.original(bid)) || pB; gens.add(genOf(g)); take(g, genOf(g)); render(); }, isUp(pl)),
        h('button', { class: 'btn btn-primary btn-sm grow', id: 'albSave', disabled: !dirty.size, onclick: save }, dirty.size ? `Saqlash (${dirty.size})` : 'Saqlangan')));
    msgBad = false;
  }
  /**
   * 05.11: «Oʻqlar» — konstruktiv toʻr (core/axes): tizim (devor-pilonli / karkas — seg), boʻlmalar, chok eni, qadamlar, T1–T7 tekshiruvlari.
   * Oʻqlar chizmada «Oʻlchamlar» koʻrinishida; tizim oʻzgarsa albom qayta ochiladi (reja va toʻr qayta hisoblanadi).
   */
  function axesBox(pl: SecPlan): HTMLElement[] {
    const g = pl.grid; if (!g) return [];
    const P = planOf(pl), ch = withPN(pl.ns, () => gridChecks(g, P, pl.layout.mods, pl.f1, pl.pog)), bad = ch.filter(c => c.ok === false), rev = ch.filter(c => c.ok === null);
    const steps = g.blocks.map(b => b.steps.map(s => String(Math.round(s * 1000))).join('–')).join(' | ');
    const sysSeg = h('div', { class: 'seg sm', role: 'group', id: 'albAxSys', 'aria-label': tr('Konstruktiv tizim') }, ...([['monolit', 'Devor-pilonli'], ['karkas', 'Karkas']] as const).map(([k, t]) => h('button', { 'aria-pressed': g.system === (k === 'karkas' ? 'frame' : 'wall'), 'data-sys': k, disabled: !o.onConstruct, onclick: () => o.onConstruct?.(k, bid, floor, view) }, tr(t))));
    return [
      h('div', { class: 'glabel' }, h('span', {}, tr('Oʻqlar'))),
      h('div', { class: 'group', id: 'albAxes' },
        h('div', { class: 'li' }, h('span', { class: 'k' }, tr('Konstruktiv tizim'), h('span', { class: 'sub' }, g.system === 'frame' ? tr('karkas: qadam 6,0–7,2 m, kvartira yarim oraliq aniqligida') : tr('devor-pilonli: qadam 3,0–4,2 m, kvartira = butun oraliqlar'))), sysSeg),
        h('div', { class: 'li' }, h('span', { class: 'k' }, tr('Seysmik boʻlmalar'), h('span', { class: 'sub' }, (g.seisBlocks ?? g.blocks).length > 1 ? tfm(ua ? 'chok ${w} mm (ДБН В.1.1-12:2025, Г.1.8)' : 'chok ${w} mm (QMQ 2.01.03-19, 3.1.4)', { w: g.jointMm }) : tr('bitta boʻlma — chok yoʻq'))), h('span', { class: 'v' }, String((g.seisBlocks ?? g.blocks).length))),
        h('div', { class: 'li' }, h('span', { class: 'k' }, tr('Qadamlar, mm'), h('span', { class: 'sub', id: 'albAxSteps' }, steps)), h('span', { class: 'v' }, `${g.seismic} ${tr('ball')}`)),
        ...g.notes.map(n => h('div', { class: 'note warn' }, tr(n))),
        h('div', { class: bad.length ? 'note bad' : rev.length ? 'note warn' : 'note ok', id: 'albAxChk' }, bad.length ? `${tr('Buzilgan')}: ${bad.map(c => tr(c.title)).join('; ')}` : rev.length ? `${tr('Koʻrib chiqish')}: ${rev.map(c => tr(c.title)).join('; ')}` : tr('T1–T7 tekshiruvlari oʻtdi')),
        h('div', { class: 'note' }, tr('Oʻqlar va oʻlcham zanjiri — «Oʻlchamlar» koʻrinishida; devor rejimida devor oʻq yoki yarim oraliqqa yopishadi.'))),
    ];
  }
  /** V5: derazalar ustida soat belgisi va ramziy «quyosh dogʻi» (xona ichiga, uzunligi soatga mutanosib — sxema, nur yoʻnalishi emas) */
  function insolOverlay(svg: SVGSVGElement, toSvg: (p: XY) => [number, number], pl: SecPlan, V: RulePlan, apts: AptInsol[]): void {
    const ns = 'http://www.w3.org/2000/svg', gP = document.createElementNS(ns, 'g'), gB = document.createElementNS(ns, 'g');
    gP.setAttribute('pointer-events', 'none'); gB.setAttribute('pointer-events', 'none'); gP.setAttribute('data-sunpatch', '');
    const living = new Set(apts.flatMap(a => a.living));
    const el = (tag: string, at: Record<string, string | number>) => { const e = document.createElementNS(ns, tag); for (const [k, v] of Object.entries(at)) e.setAttribute(k, String(v)); return e; };
    // real quyosh dogʻi (egasi 30.10): tanlangan soatda deraza ochilmasi quyosh yoʻnalishi boʻylab polga proyeksiya qilinadi;
    // devordan sill/tg α dan head/tg α gacha, yon tomonga azimut boʻyicha; kvartira konturiga kesiladi; atrof soyasi — lit()
    const iM = insolIdx(pl), modsAll = pl.layout.mods.map((_, i) => i).filter(i => !pl.layout.mods[i].blind), modsLit = modsAll.filter(i => iM[i] >= 0);
    const inApt = (p: XY) => V.apts.find(a => pin(p, a.ring));
    // quyosh dogʻlari: soat (va animatsiyada kun) oʻzgarganda faqat shu qatlam qayta chiziladi
    paint = () => {
      gP.replaceChildren();
      const st = insol!.sun?.(insolHour, animDate ?? undefined) ?? null;
      const litArr = st && insol!.lit ? insol!.lit(pl.bid, floor, modsLit.map(m => iM[m]), st) : [], litSet = new Set(modsLit.filter((_, i) => litArr[i]));
      const sv: XY | null = st ? [Math.sin(st.az * Math.PI / 180), Math.cos(st.az * Math.PI / 180)] : null, tanA = st ? Math.tan(st.alt * Math.PI / 180) : 1;
      for (const m of modsAll) {
        const md = pl.layout.mods[m], n: XY = [Math.sin(md.az * Math.PI / 180), Math.cos(md.az * Math.PI / 180)], t: XY = [n[1], -n[0]];
        const mid: XY = [(md.a[0] + md.b[0]) / 2, (md.a[1] + md.b[1]) / 2], host = inApt([mid[0] - n[0] * 0.6, mid[1] - n[1] * 0.6]);
        if (!(sv && host && litSet.has(m) && sv[0] * n[0] + sv[1] * n[1] > 0.03 && tanA > 0.03)) continue;
        const d0 = Math.min(40, WIN.sill / tanA), d1 = Math.min(40, WIN.head / tanA), w = WIN.w / 2;
        const A0: XY = [mid[0] - t[0] * w, mid[1] - t[1] * w], B0: XY = [mid[0] + t[0] * w, mid[1] + t[1] * w];
        const q: XY[] = [[A0[0] - sv[0] * d0, A0[1] - sv[1] * d0], [B0[0] - sv[0] * d0, B0[1] - sv[1] * d0], [B0[0] - sv[0] * d1, B0[1] - sv[1] * d1], [A0[0] - sv[0] * d1, A0[1] - sv[1] * d1]];
        try {
          const cut = polygonClipping.intersection([q] as Polygon, [host.ring] as Polygon);
          for (const poly of cut) for (const ring of poly) gP.append(el('path', { d: ring.map((p, i) => { const s2 = toSvg(p as XY); return `${i ? 'L' : 'M'}${s2[0]} ${s2[1]}`; }).join('') + 'Z', fill: '#f6c445', 'fill-opacity': 0.5, stroke: '#e0a526', 'stroke-width': 0.15 }));
        } catch { /* kesishmadi */ }
      }
      gP.setAttribute('data-hour', String(insolHour));
    };
    paint();
    for (const m of modsAll) {
      const md = pl.layout.mods[m], hh = insol!.at(pl.bid, floor, iM[m]);
      const n: XY = [Math.sin(md.az * Math.PI / 180), Math.cos(md.az * Math.PI / 180)];
      const mid: XY = [(md.a[0] + md.b[0]) / 2, (md.a[1] + md.b[1]) / 2];
      const c = toSvg([mid[0] + n[0] * 1.1, mid[1] + n[1] * 1.1]), txt = hh == null ? '—' : h1(hh);
      const g = el('g', { 'data-win': m });
      g.append(el('rect', { x: c[0] - 3.4, y: c[1] - 1.8, width: 6.8, height: 3.6, rx: 1.8, fill: hh == null ? '#8e8a82' : hCol(hh, insolH(ua)), 'fill-opacity': living.has(m) ? 1 : 0.6 }));
      const tx = el('text', { x: c[0], y: c[1] + 0.85, 'font-size': 2.3, 'font-weight': 600, 'text-anchor': 'middle', fill: '#fff', 'font-family': 'IBM Plex Mono, monospace' }); tx.textContent = txt; g.append(tx);
      gB.append(g);
    }
    svg.append(gP, gB);
    // deraza belgilari fasaddan tashqarida — chizma maydoni kengaytiriladi (kesilmasin)
    const vb = svg.getAttribute('viewBox')?.split(/[ ,]+/).map(Number);
    if (vb && vb.length === 4 && vb.every(Number.isFinite)) svg.setAttribute('viewBox', `${vb[0] - 10} ${vb[1] - 10} ${vb[2] + 20} ${vb[3] + 20}`);
  }
  /** V5: oʻng panel — qavat natijasi, talab matni, «Mos emas» roʻyxati va yechim izohi */
  function insolInfo(ft: string, FI: ReturnType<typeof floorInsol> | null): (HTMLElement | string)[] {
    const dateT = insol?.date === '09-22' ? tr('22 sentabr') : tr('22 mart');
    const req = h('div', { class: 'note', id: 'albInsolReq' }, tr(ua ? 'Talab: 22.03–22.09, xonada kamida 2,5 soat (soat raqami amaldagi matnda tasdiqlanmagan); 1–3 xonalida ≥ 1 xona, 4–5 xonalida ≥ 2 xona.' : 'Talab: 22.03–22.09, xonada kamida 2 soat uzluksiz; 1–3 xonalida ≥ 1 xona, 4–5 xonalida ≥ 2 xona.'), h('br'), h('span', { class: 't-small mono' }, ua ? 'ДБН В.2.2-15:2019, 10.2' : 'SanQvaN 0102-25 · 94–95-bandlar'));
    const head = h('div', { class: 'glabel' }, h('span', {}, `${tr('Insolyatsiya')} · ${floor}-${tr('qavat')}`), h('span', {}, dateT));
    if (!insol) return [head, req, h('div', { class: 'note warn', id: 'albInsolNone' }, tr('Derazalar insolyatsiyasi hali hisoblanmagan yoki loyiha oʻzgargan — hisoblang (atrofdagi binolar bilan).')),
      h('button', { class: 'btn btn-primary btn-sm', id: 'albInsolGo', disabled: insolBusy || !o.runInsol, onclick: async () => { insolBusy = true; render(); try { insol = (await o.runInsol?.()) ?? null; insolPlans = o.fresh(); } finally { insolBusy = false; render(); } } }, insolBusy ? kutYoz(tr('Hisoblanmoqda…')) : tr('Derazalar insolyatsiyasi'))];
    if (!FI || !FI.total) return [head, req, h('div', { class: 'note' }, ft === 'typical' || ft === 'first' ? tr('Bu qavatda hisoblangan deraza yoʻq.') : tr('Noturar qavat — kvartiralar yoʻq.'))];
    const badA = FI.apts.filter(a => a.status === 'bad' || a.status === 'edge').sort((a, b) => a.best - b.best);
    const north = badA.filter(a => a.north).length;
    return [head,
      h('div', { class: 'alb-insol-kpi', id: 'albInsolKpi' }, h('b', { class: 'num' }, `${FI.ok} / ${FI.total}`), h('span', {}, tr('kvartira talabga mos'))),
      req,
      badA.length ? h('div', { class: 'glabel' }, h('span', {}, tr('Mos emas')), h('span', {}, String(badA.length))) : h('div', { class: 'note ok' }, tr('Bu qavatdagi barcha kvartiralar talabga mos.')),
      badA.length ? h('div', { class: 'group', id: 'albInsolBad', style: 'flex:none' }, ...badA.map(a => h('button', { class: 'li', 'aria-pressed': hiApt === a.i, 'data-apt-row': a.i, onclick: () => { hiApt = hiApt === a.i ? -1 : a.i; render(); } },
        h('span', { class: 'k' }, h('i', { class: 'dot', style: `background:${ST_COL[a.status]}` }), h('b', {}, `№ ${a.i + 1} · ${a.rooms}x`), h('span', { class: 'sub' }, `${tr('eng koʻpi')} ${h1(a.best)} ${tr('soat')}`)), h('span', { class: 'v num' }, `${a.ok}/${a.need}`)))) : '',
      north ? h('div', { class: 'note warn', id: 'albInsolHint' }, tr('Shimoliy qatordagi kvartiralarning derazasi faqat shimolga qaraydi. Yechim: shimolga bir tomonlama kvartira qoʻymaslik — seksiyani ikki tomonga chiquvchi kvartiralar bilan rejalash yoki binoni burish.')) : '',
      h('span', { class: 'spacer' }),
      hourRow(),
      h('div', { class: 'leg' }, ...([['ok', 'mos'], ['edge', ua ? 'chegarada (2–2,5 soat)' : 'chegarada (1,5–2 soat)'], ['bad', 'mos emas']] as const).map(([k, t]) => h('div', {}, h('i', { style: `background:${ST_COL[k]}` }), h('span', {}, tr(t)))),
        h('div', {}, h('i', { style: 'background:#f6c445;opacity:.7' }), h('span', {}, tr('quyosh dogʻi (tanlangan soatda)')))),
      h('span', { class: 't-small' }, tr('Deraza belgisidagi raqam — kun boʻyi uzluksiz quyosh, soat (yashash xonalari — toʻliq rangda). Dogʻ — tanlangan soatda deraza (1,5 × 1,4 m, podokonnik 0,9 m) orqali polga tushgan quyosh, atrof binolari soyasi bilan. Sana va atrof — «Kvartiralar» qadamidagi hisobdan.'))];
  }
  /** V3: variantlar — generator maqsadli aralashmaga yaqin 3 ta reja; «Joriy» — hozirgi (tahrirlangan boʻlsa shu) */
  function computeVars(): void {
    const pl = secOf();
    try { vars = o.variants(pl, varMix, varSize); } catch { vars = []; }
    varSel = -1;
  }
  function renderVars(pl: SecPlan, si: number): void {
    const vf = atFloor(pl, floor) === pl ? floor : typFloor(pl);   // variantlar — asosiy qavat rejasi, yuqori pogʻona ochiq turgan boʻlsa ham
    const cur = planOf(pl), list: { id: string; title: string; sub: string; plan: RulePlan; sec: SecPlan; cur: boolean; best: boolean; dev: number }[] = [];
    const want = varMix.reduce((t, v) => t + v, 0) || 1, wantN = varMix.map(v => v / want);
    const devOf = (p: RulePlan) => planMix(p).reduce((t, v, i) => t + Math.abs(v - (wantN[i] ?? 0)), 0) / 2;
    list.push({ id: 'A', title: tr('Joriy'), sub: dirty.has(bid) || pl.edited === 'ok' ? tr('Qoʻlda tahrirlangan reja') : pl.edited === 'binokor' ? tr('Reja Binokorda oʻzgartirilgan') : tr('Generator bergan reja'), plan: cur, sec: pl, cur: true, best: false, dev: devOf(cur) });
    const alts = (vars ?? []).filter(v => !sameSplit(v.plan, cur));   // 23.12: joriy rejaning oʻzi variant sifatida takrorlanmaydi
    alts.forEach((v, i) => { const k4 = v.mix[3] > 0.001, k = planMix(v.plan); list.push({ id: 'BCDE'[i] ?? String(i), title: v.mixDev < 0.08 ? tr('Aralashmaga yaqin') : k4 ? tr('4 xonali bilan') : k[0] > k[2] ? tr('Koʻproq kichik kvartira') : tr('Koʻproq katta kvartira'), sub: `${tr('Maqsaddan farq')} ${Math.round(v.mixDev * 100)} p.p.`, plan: v.plan, sec: v.sec, cur: false, best: false, dev: v.mixDev }); });
    const bestI = list.reduce((b, x, i) => (x.dev < list[b].dev - 1e-6 ? i : b), 0); list[bestI].best = list.length > 1;
    const slider = (k: number) => { const lbl = h('b', { class: 'num', style: 'min-width:3em;text-align:right' }, `${Math.round(varMix[k - 1])} %`);
      return h('div', { class: 'alb-mix' }, h('span', { class: 'k' }, h('i', { style: `background:${APT_FILL[k]}` }), `${k}x`), h('div', { style: 'flex:1;min-width:0' }, range({ min: 0, max: 100, step: 5, value: varMix[k - 1], 'aria-label': `${k} ${tr('xonali')}`, oninput: v => { varMix[k - 1] = v; lbl.textContent = `${v} %`; } })), lbl); };
    const head = h('div', { class: 'alb-vars-head' },
      h('div', { class: 'col', style: 'gap:2px;flex:1 1 320px;min-width:0' }, h('b', {}, tr('Maqsadli aralashma')), h('span', { class: 't-small' }, tr('Generator shu ulushlarga eng yaqin joylashuvlarni taklif qiladi; tanlangach devorlarni qoʻlda tuzatish mumkin.'))),
      h('div', { class: 'alb-mixes' }, ...[1, 2, 3, 4].map(slider)),
      h('div', { class: 'row', style: 'align-items:center;gap:8px;flex:none' }, h('span', { class: 't-small' }, tr('Oʻlcham andozasi')),
        h('div', { class: 'seg sm', role: 'group' }, ...(['S', 'M', 'L'] as const).map(z => h('button', { 'aria-pressed': varSize === z, 'data-vsize': z, onclick: () => { varSize = z; computeVars(); render(); } }, z))),
        h('button', { class: 'btn btn-primary btn-sm', id: 'albVarsGo', onclick: () => { computeVars(); render(); } }, tr('Variantlarni yangilash'))));
    const cards = list.map((x, i) => {
      const res = floorPlanSvg(x.sec, { scale: 200, lab: 0.85, dims: false, title: '', floor: vf, ...o.opt(pl), plan: x.plan, bare: true });
      const k = [1, 2, 3, 4].map(n => x.plan.apts.filter(a => Math.min(4, a.rooms) === n).length), n = x.plan.apts.length || 1;
      const area = x.plan.apts.reduce((t, a) => t + a.area * 0.85, 0), eff = x.plan.apts.reduce((t, a) => t + a.area, 0) / (Math.abs(x.sec.ring.reduce((s2, p, j) => { const q = x.sec.ring[(j + 1) % x.sec.ring.length]; return s2 + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2 || 1);
      const bad = planChecks(x.plan, (pl.z0 + pl.f1 - 1) * o.fh, x.sec.layout.mods).filter(c => c.ok === false).length;
      const row = (kk: string, v: string, cls = '') => h('div', { class: 'li' }, h('span', { class: 'k' }, tr(kk)), h('span', { class: `v num ${cls}` }, v));
      return h('section', { class: 'alb-var', 'aria-pressed': varSel === i, 'data-var': x.id, onclick: () => { varSel = i; render(); } },
        h('div', { class: 'row', style: 'align-items:center;gap:8px' }, h('b', { style: 'font-size:15px' }, `${x.id} · ${x.title}`), x.cur ? h('span', { class: 'chip' }, tr('Joriy')) : '', x.best ? h('span', { class: 'chip ok', 'data-s': 'pass' }, h('i'), tr('Tavsiya')) : ''),
        h('span', { class: 't-small' }, x.sub),
        h('div', { class: 'alb-var-th', html: res.svg.replace(/^<\?xml[^>]*>\s*/, '').replace(/width="[^"]*mm" height="[^"]*mm"/, 'width="100%"') }),
        h('div', { class: 'alb-mixbar' }, ...[1, 2, 3, 4].map(nn => h('i', { style: `flex:${(k[nn - 1] / n).toFixed(3)};background:${APT_FILL[nn]}` }))),
        h('div', { class: 'row', style: 'gap:6px;flex-wrap:wrap' }, ...[1, 2, 3, 4].map(nn => h('span', { class: 'chip', style: k[nn - 1] ? `background:${APT_FILL[nn]};color:#141414` : 'opacity:.5' }, `${nn}x · ${k[nn - 1]}`))),
        h('div', { class: 'group flat' }, row('Kvartiralar', fmt(x.plan.apts.length)), row('Oʻrtacha maydon', `${fmt(area / n, 1)} m²`), row('Maqsaddan farq', `${Math.round(x.dev * 100)} p.p.`, x.dev < 0.1 ? 'ok' : 'warn'),
          row('Kvartiralar maydoni', `${fmt(area)} m² · ${Math.round(eff * 100)} %`), row('Tekshiruv', bad ? `${bad} ${tr('qoida buzilgan')}` : tr('mos'), bad ? 'bad' : 'ok')),
        h('span', { class: 'spacer' }),
        h('div', { class: 'row', style: 'gap:6px' },
          h('button', { class: `btn btn-sm ${x.cur ? '' : 'btn-primary'}`, 'data-var-apply': x.id, disabled: x.cur, onclick: (e: Event) => { e.stopPropagation(); push(); take(x.sec, x.plan); view = 'reja'; msg = ''; render(); } }, tr('Qoʻllash')),
          h('button', { class: 'btn btn-sm', onclick: (e: Event) => { e.stopPropagation(); o.download(`${o.docName}_bino${si + 1}_variant${x.id}.svg`, floorPlanSvg(x.sec, { scale: 200, dims: true, title: `${o.name(pl, si)} · ${x.id}`, floor: vf, ...o.opt(pl), plan: x.plan }).svg, 'image/svg+xml'); } }, 'SVG')));
    });
    varsBox.replaceChildren(head, h('div', { class: 'alb-vars-grid' }, ...cards), vars && !alts.length ? h('div', { class: 'note warn' }, tr('Generator boshqa variant topa olmadi — aralashmani oʻzgartirib qayta urinib koʻring.')) : '');
  }
  /**
   * V5: soat slayderi — real dogʻ uchun; 31.10 (egasi): kunni tanlab tezlashtirilgan kunlik animatsiya —
   * quyosh chiqishidan botishigacha 15 daqiqa qadam bilan (~6 s), mijoz quyosh xonalarga qachon tushishini koʻradi.
   */
  function hourRow(): HTMLElement {
    const fmtH = (x: number) => `${Math.floor(x)}:${String(Math.round((x % 1) * 60)).padStart(2, '0')}`;
    const date = animDate ?? insol?.date ?? '03-22', st = insol?.sun?.(insolHour, animDate ?? undefined) ?? null;
    const lbl = h('b', { class: 'num', id: 'albHourLbl', style: 'min-width:3.4em;text-align:right' }, fmtH(insolHour));
    const pos = h('span', { class: 't-small mono', id: 'albSunPos' }, st ? `${tr('quyosh')}: ${tr('balandlik')} ${Math.round(st.alt)}°, ${tr('azimut')} ${Math.round(st.az)}°` : tr('quyosh ufq ostida'));
    // render() dan keyin ham ishlasin: elementlar id boʻyicha olinadi
    const upd = () => {
      const L = document.getElementById('albHourLbl'), Pz = document.getElementById('albSunPos'), I = document.getElementById('albHour') as HTMLInputElement | null;
      if (L) L.textContent = fmtH(insolHour);
      const s2 = insol?.sun?.(insolHour, animDate ?? undefined) ?? null; if (Pz) Pz.textContent = s2 ? `${tr('quyosh')}: ${tr('balandlik')} ${Math.round(s2.alt)}°, ${tr('azimut')} ${Math.round(s2.az)}°` : tr('quyosh ufq ostida');
      if (I) { I.value = String(insolHour); const box = I.parentElement!, pc = (Number(I.value) - Number(I.min)) / (Number(I.max) - Number(I.min) || 1) * 100; const em = box.querySelector('em') as HTMLElement | null, kn = box.querySelector('i') as HTMLElement | null; if (em) em.style.width = `${pc}%`; if (kn) kn.style.left = `${pc}%`; }
      paint?.();
    };
    // kun oraligʻi: quyosh balandligi > 3° boʻlgan soatlar
    const span = (): [number, number] => { let a = 12, b = 12; for (let x = 12; x >= 4; x -= 0.25) { if (insol?.sun?.(x, date)) a = x; else break; } for (let x = 12; x <= 21; x += 0.25) { if (insol?.sun?.(x, date)) b = x; else break; } return [a, b]; };
    const [h0, h1] = span();
    const inp = range({ min: Math.floor(h0 * 2) / 2, max: Math.ceil(h1 * 2) / 2, step: 0.25, value: insolHour, id: 'albHour', 'aria-label': tr('Soat'),
      oninput: v => { stopAnim(); insolHour = v; upd(); } }) as HTMLElement;
    const DATES: [string, string][] = [['03-22', '22.03'], ['06-22', '22.06'], ['12-22', '22.12'], ['04-22', '22.04'], ['08-22', '22.08']];
    const play = h('button', { class: animT ? 'btn btn-sm btn-primary' : 'btn btn-sm', id: 'albPlay', 'aria-pressed': !!animT, onclick: () => {
      if (animT) { stopAnim(); render(); return; }
      insolHour = h0;
      animT = window.setInterval(() => {
        if (!document.getElementById('albPlay')) { stopAnim(); return; }   // albom yopildi yoki boshqa koʻrinish
        insolHour = Math.round((insolHour + 0.25) * 4) / 4;
        if (insolHour > h1) { stopAnim(); render(); return; }
        upd();
      }, 160);
      render(); upd();
    } }, tr(animT ? 'Toʻxtatish' : '▶ Kun animatsiyasi'));
    return h('div', { class: 'col', style: 'gap:6px', id: 'albAnim' },
      h('div', { class: 'seg sm', id: 'albDate', role: 'group', 'aria-label': tr('Kun') }, ...DATES.map(([d, n]) => h('button', { 'aria-pressed': date === d, 'data-date': d, title: d === '03-22' ? '22.03 = 22.09' : n, onclick: () => { stopAnim(); animDate = d === (insol?.date ?? '03-22') ? null : d; render(); } }, n))),
      h('div', { class: 'row', style: 'align-items:center;gap:8px' }, h('span', { class: 't-small', style: 'width:54px' }, tr('Soat')), h('div', { style: 'flex:1;min-width:0' }, inp), lbl),
      h('div', { class: 'row', style: 'align-items:center;gap:8px;flex-wrap:wrap' }, play, h('span', { class: 't-small' }, `${tr('quyosh chiqishi–botishi')}: ${fmtH(h0)}–${fmtH(h1)}`)),
      pos,
      animDate ? h('span', { class: 't-small', id: 'albAnimNote' }, tr('Derazalardagi soatlar — hisob kuni (22.03) boʻyicha; tanlangan kunda faqat quyosh dogʻi koʻrsatiladi.')) : '');
  }
  render();
}

/** Turar joy binolari genplani (kichik): bosilganda bino tanlanadi */
export function genplanSvg(plans: SecPlan[], bid: string, name: (pl: SecPlan, i: number) => string, pick: (bid: string) => void, houses: { bid: string; ring: XY[]; name: string }[] = []): SVGSVGElement {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const r of [...plans.map(pl => pl.ring), ...houses.map(q => q.ring)]) for (const p of r) { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); }
  const W = 272, H = 150, k = Math.min((W - 16) / (x1 - x0 || 1), (H - 16) / (y1 - y0 || 1)), ox = (W - (x1 - x0) * k) / 2, oy = (H - (y1 - y0) * k) / 2;
  const ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg'); svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', 'Genplan: binoni tanlang');
  // seksiyalar va (1.11) past qavatli uylar — uy bosilsa oʻsha uyning rejasi ochiladi
  const add = (ring: XY[], id: string, label: string, house: boolean) => {
    const g = document.createElementNS(ns, 'path'), on = id === bid;
    g.setAttribute('d', ring.map((p, j) => `${j ? 'L' : 'M'}${(ox + (p[0] - x0) * k).toFixed(1)} ${(oy + (y1 - p[1]) * k).toFixed(1)}`).join('') + 'Z');
    g.setAttribute('fill', on ? 'var(--sel)' : house ? '#e9e4da' : '#fff'); g.setAttribute('stroke', on ? 'var(--sel)' : '#8e8a82'); g.setAttribute('stroke-width', '1');
    g.setAttribute('data-bld', id); if (house) g.setAttribute('data-house', '1'); g.style.cursor = 'pointer';
    const t = document.createElementNS(ns, 'title'); t.textContent = label; g.append(t);
    g.addEventListener('click', () => pick(id));
    svg.append(g);
  };
  plans.forEach((pl, i) => add(pl.ring, pl.bid, name(pl, i), false));
  houses.forEach(q => add(q.ring, q.bid, q.name, true));
  return svg;
}
