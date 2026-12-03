/**
 * Qatlam koʻrinishi (27.10): har qatlam uchun uslub, intensivlik va rang shkalasi.
 * UI — faqat faol qatlam kartasida, bitta «Koʻrinish» tugmasi ortida (yigʻiq): tugmalar koʻpaymasin.
 */
import { h } from '../ui/dom';
import { tr } from '../i18n';
import { isDark } from '../ui/theme';

export interface LayerView { st?: string; k?: number; p?: number }
export interface ViewDef { /** uslublar guruhi sarlavhasi (yoʻq — «Uslub») */ stLabel?: string; styles?: [string, string][]; pals?: [string, string[]][]; /** sukut palitra indeksi (yoʻq — 0); palitralar tartibi oʻzgarmaydi — saqlangan tanlovlar indeks boʻyicha */ p0?: number; k?: boolean;
  /** Bir necha mustaqil tanlov (12.11, «Uy narxlari»): st = har oʻqdagi qiymatlar «|» bilan, masalan «ijara|kvartira|yangi» */
  axes?: [string, [string, string][]][] }

/** Rang shkalalari: past → yuqori */
export const VIEW: Record<string, ViewDef> = {
  relyef: { styles: [['topo', 'Topo chiziqlar'], ['soya', 'Faqat soya'], ['gips', 'Gipsometriya']], pals: [['Qum', ['#f4ecd8', '#e2cfa3', '#c9a46e', '#9c7448', '#6e4f33']], ['Yashil-jigar', ['#e6efd6', '#c8d9a7', '#d8c48c', '#b38b5a', '#7d5a3a']], ['Kulrang', ['#f2f2f0', '#d6d5d1', '#b0aea8', '#86847e', '#5c5a55']]], k: true },
  nishab: { styles: [['toifa', 'Toifalar'], ['strelka', 'Strelkalar bilan']], k: true },
  issiqlik: { styles: [['sirt', 'Sirt'], ['jurnal', 'Jurnal'], ['binolar', 'Binolar'], ['doglar', 'Issiq dogʻlar'], ['kochalar', 'Koʻchalar va tomlar'], ['izoterma', 'Izotermalar'], ['geks', 'Geksagon']], pals: [['Klassik', ['#2c6fb0', '#79b0d6', '#cfe3ee', '#f4f1e6', '#f7c9a0', '#ee8a5a', '#c43b2e']], ['Magma', ['#fcfdbf', '#fec488', '#fc8961', '#e85362', '#b73779', '#721f81', '#2c115f']], ['Faqat issiq', ['#fff5eb', '#fee6ce', '#fdd0a2', '#fdae6b', '#fd8d3c', '#e6550d', '#a63603']]], k: true },
  // 03.12 (egasi, maket V4-Joy-Shovqin): «Nuqtalar» — mayda zich nuqta toʻri (kattalik va rang daraja bilan oʻsadi); «Bir tusli» — bitta tus, tungi rejimda teskari yorugʻlik (PAL_DARK); egasi roziligi bilan sukut palitra (p0)
  shovqin: { styles: [['zona', 'Zonalar'], ['nyc', 'Binolar bilan'], ['kontur', 'Konturlar'], ['65', '≥ 65 dB'], ['nuqta', 'Nuqtalar']], pals: [['ISO 1996', ['#e9f0e4', '#d6e7b8', '#f3dd8a', '#f0a85c', '#d9603f', '#8e2c4f']], ['Pushti', ['#fde0ef', '#f9bcd8', '#f4a6c9', '#e0609c', '#c2416b', '#7a0f3c']], ['Bir tusli', ['#f1e9ec', '#e6d3da', '#d9b0be', '#c98299', '#ad4c6c', '#74203f']]], p0: 2, k: true },
  shamol: { styles: [['maydon', 'Tezlik'], ['oqim', 'Oqim chiziqlari'], ['roza', 'Faqat shamol guli']], pals: [['Yashil', ['#bfe3cf', '#5fb38a', '#2f8a66', '#145c40']], ['Moviy', ['#cfe3f5', '#7fb3e0', '#3a7fc2', '#16467e']], ['Toʻq sariq', ['#fde2bf', '#f6ad5f', '#e0782a', '#9c4512']]], k: true },
  xizmat: { styles: [['ikonka', 'Ikonkalar'], ['nuqta', 'Nuqtalar'], ['pufak', 'Pufakchalar'], ['qamrov', 'Qamrov radiusi']] },
  raqobat: { styles: [['nuqta', 'Nuqtalar'], ['zichlik', 'Zichlik'], ['ikonka', 'Ikonkalar']], k: true },
  uylar: { stLabel: 'Koʻrsatish', styles: [['aholi', 'Aholi zichligi'], ['yosh', 'Uylar yoshi'], ['seysmik', 'Seysmik eʼtibor']], k: true,
    // uylar yoshi rangi (kanvas 16 / 16b)
    pals: [['Davrlar', ['#7a3b1c', '#d9822b', '#9fb8ad', '#2f6f8f']], ['Bir rang', ['#67000d', '#cb181d', '#fb6a4a', '#fcbba1']]] },
  narx: { axes: [['Bitim', [['sotuv', 'Sotuv'], ['ijara', 'Ijara']]], ['Turi', [['kvartira', 'Kvartira'], ['hovli', 'Hovli uy'], ['hammasi', 'Hammasi']]],
    ['Bozor', [['hammasi', 'Hammasi'], ['yangi', 'Yangi bino'], ['ikkilamchi', 'Ikkilamchi uy']]], ['Koʻrinish', [['katak', 'Kataklar'], ['plakat', 'Tungi plakat']]]], k: true },
  // 03.12: «Quyosh soatlari» palitralari — SUN_BINS tartibida (< 1 soat → ≥ 6). «Bir tusli»: meʼyor (koʻp quyosh) deyarli boʻyalmaydi, soya ajralib turadi — doira bir xil sariqqa toʻlmaydi
  quyosh: { styles: [['quyosh', 'Quyosh soatlari'], ['soya', 'Soya soatlari']], pals: [['Klassik', ['#2b3a67', '#4a6fa5', '#7fb3c8', '#c9e4a5', '#f6e58d', '#f9b24e']], ['Bir tusli', ['#434a78', '#74799a', '#a2a6b4', '#c6c4c4', '#e3ddd0', '#f6f1e3']]], k: true },
  // 13.11 (kanvas 6b): ikkinchi oʻq — koʻrinish: 5/10/15 daqiqa oraliqlari yoki har koʻcha daqiqasi (uzluksiz rang)
  piyoda: { axes: [['Kim uchun', [['yosh', 'Kattalar'], ['bola', 'Bola'], ['qariya', 'Qariya'], ['homilador', 'Homilador'], ['arava', 'Aravacha'], ['sayyoh', 'Sayyoh'], ['hammasi', 'Hammasi']]], ['Koʻrinish', [['oraliq', '5 · 10 · 15 daq'], ['daqiqa', 'Har koʻcha daqiqasi']]]], k: true },
  oqim: { styles: [['qalinlik', 'Qalinlik'], ['nur', 'Yorqin nur'], ['dasta', 'Yoʻllar dastasi']], k: true },
  skaner: { stLabel: 'Rang', styles: [['umumiy', 'Umumiy ball'], ['zaif', 'Eng zaif yoʻnalish']], k: true },
  /** Koʻrinadigan joy (13.11): rejim — Nuqta yoki Marshrut (Maydon — keyingi bosqich) */
  izovist: { stLabel: 'Rejim', styles: [['nuqta', 'Nuqta'], ['marshrut', 'Marshrut'], ['maydon', 'Maydon']], k: true },
};
/** Tungi rejim uchun palitra varianti (nom boʻyicha): qiymat oshgani sari yorqinroq — toʻq fonda past daraja fonga singadi, yuqorisi ajralib turadi */
export const PAL_DARK: Record<string, string[]> = { 'Bir tusli': ['#2b2428', '#40303a', '#5e3a4c', '#8a4563', '#c4577f', '#ff8fb3'] };
/** Qatlamga xos tungi variant (nom bir xil boʻlsa ham tus boshqa): «qatlam|palitra» */
export const PAL_DARK_BY: Record<string, string[]> = { 'quyosh|Bir tusli': ['#7d86d6', '#636ab0', '#4f5488', '#414361', '#37373f', '#3a3628'] };   // tungi: koʻp quyosh fonga yaqin (iliq), soya — ajralib turadi; doira bir xil rangga toʻlmaydi
/** Qatlam palitrasi: tungi rejimda varianti boʻlsa — oʻsha */
export const palOf = (id: string, p: number, dark: boolean): string[] => { const d = VIEW[id].pals![p]; return (dark && (PAL_DARK_BY[`${id}|${d[0]}`] ?? PAL_DARK[d[0]])) || d[1]; };
export const view = (V: Record<string, LayerView> | undefined, id: string): Required<LayerView> => {
  const d = VIEW[id], v = V?.[id] ?? {};
  if (d?.axes) { const p = (v.st ?? '').split('|'); return { st: d.axes.map(([, o], i) => (o.some(x => x[0] === p[i]) ? p[i] : o[0][0])).join('|'), k: v.k ?? 0.6, p: 0 }; }
  return { st: v.st && d?.styles?.some(s => s[0] === v.st) ? v.st : d?.styles?.[0][0] ?? '', k: v.k ?? 0.6, p: v.p != null && d?.pals?.[v.p] ? v.p : d?.pals?.[d.p0 ?? 0] ? d.p0 ?? 0 : 0 };
};

/** Intensivlik slayderi: div asosida (native input emas), klaviatura — ← → */
export function slider(val: number, label: string, on: (v: number) => void, done: () => void): HTMLElement {
  const s = h('div', { class: 'jv-sl', role: 'slider', tabindex: '0', 'aria-label': label, 'aria-valuemin': '0', 'aria-valuemax': '100' }, h('i', { class: 'tr' }), h('i', { class: 'fi' }), h('i', { class: 'th' }));
  const set = (v: number) => { v = Math.max(0, Math.min(1, v)); (s.querySelector('.fi') as HTMLElement).style.width = `${v * 100}%`; (s.querySelector('.th') as HTMLElement).style.left = `${v * 100}%`; s.setAttribute('aria-valuenow', String(Math.round(v * 100))); val = v; return v; };
  set(val);
  const mv = (e: PointerEvent) => { const r = s.getBoundingClientRect(); on(set((e.clientX - r.left) / r.width)); };
  s.addEventListener('pointerdown', e => { s.setPointerCapture(e.pointerId); mv(e); s.onpointermove = mv; });
  s.addEventListener('pointerup', () => { s.onpointermove = null; done(); });
  s.addEventListener('keydown', e => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); on(set(val + (e.key === 'ArrowRight' ? 0.05 : -0.05))); done(); } });
  return s;
}

/** «Koʻrinish» bloki faol qatlam kartasida */
export function viewPanel(id: string, v: Required<LayerView>, open: boolean, cb: { toggle: () => void; set: (p: LayerView, live?: boolean) => void }): HTMLElement | null {
  const d = VIEW[id]; if (!d) return null;
  const btn = h('button', { type: 'button', class: 'jv-btn', 'aria-expanded': open, onclick: cb.toggle },
    svgSliders(), tr('Koʻrinish'));
  if (!open) return h('div', { class: 'jv' }, btn);
  const body = h('div', { class: 'jv-body' });
  if (d.stLabel) body.append(h('span', { class: 't-small' }, tr(d.stLabel)));
  if (d.styles) body.append(h('div', { class: `seg sm jv-st${d.styles.length > 3 ? ' wrap' : ''}`, role: 'group', 'aria-label': tr(d.stLabel ?? 'Uslub') }, ...d.styles.map(([k, n]) => h('button', { type: 'button', 'aria-pressed': v.st === k, onclick: () => cb.set({ st: k }) }, tr(n)))));
  if (d.axes) { const p = v.st.split('|');
    d.axes.forEach(([lb, o], i) => body.append(h('span', { class: 't-small' }, tr(lb)),
      h('div', { class: `seg sm jv-st${o.length > 3 ? ' wrap' : ''}`, role: 'group', 'aria-label': tr(lb), 'data-axis': String(i) }, ...o.map(([k, n]) => h('button', { type: 'button', 'aria-pressed': p[i] === k, onclick: () => cb.set({ st: p.map((x, j) => (j === i ? k : x)).join('|') }) }, tr(n)))))); }
  if (d.k) body.append(h('div', { class: 'jv-row' }, h('span', { class: 't-small' }, tr('Intensivlik')), slider(v.k, tr('Intensivlik'), k => cb.set({ k }, true), () => cb.set({}))));
  if (d.pals) body.append(h('div', { class: 'jv-pals', role: 'group', 'aria-label': tr('Rang shkalasi') }, ...d.pals.map(([n, cs], i) => h('button', { type: 'button', class: 'jv-pal', title: tr(n), 'aria-label': tr(n), 'aria-pressed': v.p === i, onclick: () => cb.set({ p: i }) }, ...((isDark() && (PAL_DARK_BY[`${id}|${n}`] ?? PAL_DARK[n])) || cs).map(c => h('i', { style: `background:${c}` }))))));
  return h('div', { class: 'jv open' }, btn, body);
}
function svgSliders(): SVGSVGElement {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true');
  s.innerHTML = '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>'; return s;
}

/** Rang shkalasi boʻyicha rang: t ∈ [0, 1] */
export function rampColor(cs: string[], t: number): string {
  t = Math.max(0, Math.min(1, t)); const n = cs.length - 1, i = Math.min(n - 1, Math.floor(t * n)), f = t * n - i;
  const a = cs[i], b = cs[i + 1], p = (c: string, k: number) => parseInt(c.slice(1 + 2 * k, 3 + 2 * k), 16);
  return '#' + [0, 1, 2].map(k => Math.round(p(a, k) + (p(b, k) - p(a, k)) * f).toString(16).padStart(2, '0')).join('');
}

/** Toʻrdan izochiziqlar (marching squares): n×n, qator — janubdan shimolga, markaz (0,0), qadam step → mahalliy metr segmentlari */
export function isolines(v: Float32Array, n: number, step: number, levels: number[], clipR?: number): { lv: number; segs: [[number, number], [number, number]][] }[] {
  const R = (n - 1) / 2 * step, P = (i: number, j: number): [number, number] => [-R + i * step, -R + j * step];
  return levels.map(lv => {
    const segs: [[number, number], [number, number]][] = [];
    for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) {
      const a = [v[j * n + i], v[j * n + i + 1], v[(j + 1) * n + i + 1], v[(j + 1) * n + i]]; if (a.some(Number.isNaN)) continue;
      const c = [P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)], e: [number, number][] = [];
      for (let m = 0; m < 4; m++) { const k = (m + 1) % 4; if ((a[m] - lv) * (a[k] - lv) < 0) { const t = (lv - a[m]) / (a[k] - a[m]); e.push([c[m][0] + (c[k][0] - c[m][0]) * t, c[m][1] + (c[k][1] - c[m][1]) * t]); } }
      if (e.length >= 2 && (!clipR || Math.hypot(e[0][0], e[0][1]) <= clipR)) segs.push([e[0], e[1]]);
      if (e.length === 4 && (!clipR || Math.hypot(e[2][0], e[2][1]) <= clipR)) segs.push([e[2], e[3]]);
    }
    return { lv, segs };
  });
}
/** Segmentlarni uzun chiziqlarga ulash (yorliq qoʻyish uchun) */
export function joinSegs(segs: [[number, number], [number, number]][]): [number, number][][] {
  const key = (p: [number, number]) => `${Math.round(p[0] * 10)},${Math.round(p[1] * 10)}`, ends = new Map<string, number[]>(), used = new Uint8Array(segs.length), out: [number, number][][] = [];
  segs.forEach((s, i) => { for (const p of s) { const k = key(p); (ends.get(k) ?? ends.set(k, []).get(k)!).push(i); } });
  const next = (p: [number, number]) => (ends.get(key(p)) ?? []).find(i => !used[i]);
  for (let i = 0; i < segs.length; i++) {
    if (used[i]) continue; used[i] = 1; const line = [segs[i][0], segs[i][1]];
    for (let dir = 0; dir < 2; dir++) { for (;;) { const end = dir ? line[0] : line[line.length - 1], j = next(end); if (j == null) break; used[j] = 1; const s = segs[j], o = key(s[0]) === key(end) ? s[1] : s[0]; if (dir) line.unshift(o); else line.push(o); } }
    out.push(line);
  }
  return out;
}

/** Piyoda personalari: oʻrtacha yurish tezligi (km/soat) — taxminiy, adabiyotdagi tipik qiymatlar; qiyalik hisobga olinmagan */
export const PERSONA: Record<string, { v: number; note: string }> = {
  yosh: { v: 5.0, note: 'kattalar, ≈ 5 km/soat' }, bola: { v: 3.6, note: 'bola, ≈ 3,6 km/soat' }, qariya: { v: 3.2, note: 'qariya, ≈ 3,2 km/soat' },
  homilador: { v: 3.8, note: 'homilador, ≈ 3,8 km/soat' }, arava: { v: 3.2, note: 'nogironlik aravachasi, ≈ 3,2 km/soat; zinapoya va baland bordyur hisobga olinmagan' }, sayyoh: { v: 4.0, note: 'sayyoh, ≈ 4 km/soat' },
};
/** «Hammasi» (12.11, kanvas 11): har persona 10 daqiqada qayergacha yetadi — sekinidan tezigacha, alohida rang.
 * Qariya va aravacha tezligi bir xil — bitta guruh (aravacha uchun zinapoya/bordyur hali hisobga olinmagan). */
export const PERSONA_ALL: { ids: string[]; name: string; v: number; col: string }[] = [
  { ids: ['qariya', 'arava'], name: 'Qariya, aravacha', v: 3.2, col: '#b65f5a' }, { ids: ['bola'], name: 'Bola', v: 3.6, col: '#d08a4e' },
  { ids: ['homilador'], name: 'Homilador', v: 3.8, col: '#8a6bb0' }, { ids: ['sayyoh'], name: 'Sayyoh', v: 4.0, col: '#3f8f8a' }, { ids: ['yosh'], name: 'Kattalar', v: 5.0, col: '#3d5a8a' },
];

/** Soya soatlari (13.11, kanvas 8b): 0 — kun boʻyi quyosh (sariq) → 10+ soat soyada (toʻq koʻk); referens «Shading time» shkalasi */
export const SHADE_PAL = ['#ffe14d', '#ffab2e', '#f2542d', '#d6246e', '#8f1fa3', '#3b1f8f', '#141850'];
export const SHADE_BINS: [number, string][] = [[0, '0'], [2, '2'], [4, '4'], [6, '6'], [8, '8'], [10, '10+']];
/** Shamol tezlik maydoni (13.11, kanvas 12b): sokin — toʻq koʻk → tez — sariq-oq */
export const WIND_FIELD_PAL = ['#0d1b4c', '#1f4fa8', '#1f9e9a', '#7fd35b', '#f4e04d', '#fff7d6'];

/** 6b: markazdan yurish daqiqasi — yaqin issiq, uzoq koʻk (0 → ≥ 15 daq) */
export const WALK_MIN_PAL = ['#b2182b', '#e34a33', '#f39c5a', '#7fb0d6', '#4575b4', '#313695'];
