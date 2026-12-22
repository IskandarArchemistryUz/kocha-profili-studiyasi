/**
 * «Rejaga qaytarish» oynasi (11.12.2026 prototip): tepadan landshaft natijasi → qatlamlar → DXF / GeoJSON.
 * Hisob — landshaft.ts (brauzerda, tanga yoʻq). Master reja va Bogʻshunosga toʻgʻridan-toʻgʻri yuborish — oʻsha xizmatlarning
 * keyingi qadami; hozircha fayl orqali: daraxtlar — Master rejaning «Daraxtlar» importi (DXF CIRCLE yoki GeoJSON nuqta),
 * koʻpburchaklar — «Qatlamlar → Fayldan» (GeoJSON, `toifa`). Bogʻshunos daraxtlarni Master reja loyihasidan oladi.
 */
import './landshaft.css';
import { h, svgIcon, fmt, toast } from '../ui/dom';
import { kutYoz } from '../ui/kolba';
import { tr, tf } from '../i18n';
import { analyze, lsXf, geoMpp, lsDxf, lsGeoJson, LS_DEF, LS_NAME, LS_COLOR, type LsCls, type LsGeo, type LsRes, type LsShow } from './landshaft';

type Roi = [number, number, number, number];
type View = 'rasm' | 'ustma' | 'chizma';
const WORK = 800;
const ORDER: (LsCls | 'daraxt')[] = ['maysa', 'yolka', 'maydon', 'daraxt', 'suv', 'bino'];
const HINT: Record<LsCls | 'daraxt', string> = {
  maysa: 'L-MAYSA · shtrix', yolka: 'L-YOLKA · eni ≤ chegara', maydon: 'L-MAYDONCHA · keng qoplama', daraxt: 'L-DARAXT · doira (toj)',
  suv: 'L-SUV', bino: 'L-BINO-TEKSHIRUV · faqat solishtirish',
};
const IC = {
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  dl: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
  map: '<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14"/>',
  tree: '<circle cx="12" cy="9" r="5"/><path d="M12 14v7"/>',
  full: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
};
const ic = (d: string) => svgIcon(d);
const hex = (c: number) => '#' + c.toString(16).padStart(6, '0');
const m2 = (v: number) => (v >= 10000 ? `${fmt(v / 10000, 2)} ${tr('ga')}` : `${fmt(Math.round(v))} m²`);
const fileName = (s: string) => s.replace(/[^\p{L}\p{N} ._-]+/gu, '').trim().replace(/\s+/g, '-') || 'landshaft';

export interface LsOpen { img: string; name: string; geo?: LsGeo | null; roi?: Roi }

let OPEN: HTMLElement | null = null;

export function openLandshaft(o: LsOpen): void {
  OPEN?.remove();
  const im = new Image(); im.crossOrigin = 'anonymous';
  let roi: Roi = o.roi ?? [0, 0, 1, 1], view: View = 'ustma', R: LsRes | null = null, busy = false, again = false;
  let tol = LS_DEF.tol, sens = LS_DEF.treeSens, pathM = LS_DEF.pathM, widthM = 200;
  const show: LsShow = { maysa: true, yolka: true, maydon: true, daraxt: true, suv: true, bino: false };
  const geo = o.geo ?? null;

  const cv = h('canvas', { class: 'ls-cv', id: 'lsCv' }) as HTMLCanvasElement;
  const viewBox = h('div', { class: 'ls-view', id: 'lsView' }, cv,
    h('span', { class: 'ls-hint glass' }, tr('Sudrab hududni belgilang: faqat hovli yoki uchastka')),
    h('div', { class: 'seg sm glass ls-seg', role: 'group', 'aria-label': tr('Koʻrinish'), id: 'lsSeg' },
      ...([['rasm', 'Rasm'], ['ustma', 'Ustma-ust'], ['chizma', 'Chizma']] as const).map(([k, n]) =>
        h('button', { type: 'button', 'data-v': k, 'aria-pressed': view === k, onclick: () => { view = k; syncSeg(); draw(); } }, tr(n)))),
    h('span', { class: 'ls-busy glass', id: 'lsBusy', hidden: true }, kutYoz(tr('Hisoblanmoqda…'))));
  const sum = h('div', { class: 'ls-sum', id: 'lsSum' });
  const modeBox = h('div', { class: 'ls-mode', id: 'lsMode' });
  const rows = h('div', { class: 'ls-rows', id: 'lsRows' });
  const scaleBox = h('div', { class: 'ls-scale', id: 'lsScale' });
  const slider = (id: string, label: string, min: number, max: number, step: number, val: () => number, set: (v: number) => void, unit: (v: number) => string) => {
    const out = h('b', {}, unit(val()));
    const inp = h('input', { type: 'range', id, min, max, step, value: val(), oninput: (e: Event) => { set(+(e.target as HTMLInputElement).value); out.textContent = unit(val()); run(); } });
    return h('label', { class: 'ls-sl' }, h('span', {}, tr(label), out), inp);
  };
  const box = h('div', { class: 'ls-box', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'lsTitle' },
    h('header', { class: 'ls-hd' },
      h('div', { class: 'tt' }, h('b', { id: 'lsTitle' }, tr('Rejaga qaytarish')), h('span', {}, `${o.name} · ${tr('landshaft rasmdan CAD ga')}`)),
      h('span', { class: 'ls-ai', title: tr('Rang va shakl boʻyicha ajratildi — tekshirib tasdiqlang') }, tr('AI taklifi')),
      h('button', { type: 'button', class: 'btn btn-sm icon-btn', id: 'lsClose', 'aria-label': tr('Yopish'), onclick: () => close() }, ic(IC.x))),
    h('div', { class: 'ls-main' }, viewBox,
      h('aside', { class: 'ls-side' }, h('div', { class: 'ls-scroll' },
        sum, modeBox,
        h('section', {}, h('h4', {}, tr('Qatlamlar')), rows),
        h('section', {}, h('h4', {}, tr('Hudud va masshtab')), scaleBox),
        h('section', {}, h('h4', {}, tr('Aniqlik')),
          slider('lsTol', 'Soddalashtirish', 0.2, 2, 0.1, () => tol, v => { tol = v; }, v => `${fmt(v, 1)} m`),
          slider('lsSens', 'Daraxt sezgirligi', 0, 1, 0.05, () => sens, v => { sens = v; }, v => `${Math.round(v * 100)} %`),
          slider('lsPath', 'Yoʻlka eni, koʻpi bilan', 2, 8, 0.5, () => pathM, v => { pathM = v; }, v => `${fmt(v, 1)} m`))),
        h('section', { class: 'ls-out' },
          h('button', { type: 'button', class: 'btn btn-primary btn-block', id: 'lsDxf', onclick: () => void dlDxf() }, ic(IC.dl), tr('DXF yuklab olish')),
          h('button', { type: 'button', class: 'btn btn-block', id: 'lsGeo', onclick: () => dlGeo() }, ic(IC.dl), tr('GeoJSON yuklab olish')),
          h('div', { class: 'ls-two' },
            h('button', { type: 'button', class: 'btn btn-sm', disabled: true, title: tr('Master reja xizmatida — keyingi qadam') }, ic(IC.map), tr('Master rejaga'), h('em', { class: 'soon' }, tr('tez orada'))),
            h('button', { type: 'button', class: 'btn btn-sm', disabled: true, title: tr('Bogʻshunos xizmatida — keyingi qadam') }, ic(IC.tree), tr('Bogʻshunosga'), h('em', { class: 'soon' }, tr('tez orada')))),
          h('p', { class: 'ls-note', id: 'lsNote' }, tr('Hozircha fayl orqali: daraxtlar — Master reja «Daraxtlar» → Yuklash, maysa va yoʻlkalar — «Qatlamlar» → Fayldan. Bogʻshunos daraxtlarni Master rejadan oladi.'))))));
  const ov = h('div', { class: 'ls-ov', id: 'lsOv', onclick: (e: Event) => { if (e.target === ov) close(); } }, box);
  OPEN = ov; (document.getElementById('ren') ?? document.body).append(ov);   // #ren — Render ranglari (--gold) shu yerda
  const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', onKey);
  const ro = new ResizeObserver(() => draw()); ro.observe(viewBox);
  function close(): void { ro.disconnect(); document.removeEventListener('keydown', onKey); ov.remove(); if (OPEN === ov) OPEN = null; }
  function syncSeg(): void { for (const b of viewBox.querySelectorAll<HTMLButtonElement>('#lsSeg button')) b.setAttribute('aria-pressed', String(b.dataset.v === view)); }

  /* --- hisob --- */
  const workH = () => Math.max(8, Math.round(WORK * ((roi[3] - roi[1]) * im.naturalHeight) / ((roi[2] - roi[0]) * im.naturalWidth)));
  const mpp = () => (geo ? geoMpp(geo, roi, WORK) : widthM / WORK);
  let tmr = 0;
  function run(): void { window.clearTimeout(tmr); tmr = window.setTimeout(compute, 120); }
  function compute(): void {
    if (!im.naturalWidth) return;
    if (busy) { again = true; return; }
    busy = true; (box.querySelector('#lsBusy') as HTMLElement).hidden = false;
    window.setTimeout(() => {
      try {
        const w = WORK, hh = workH(), c = document.createElement('canvas'); c.width = w; c.height = hh;
        const g = c.getContext('2d', { willReadFrequently: true })!;
        const W = im.naturalWidth, H = im.naturalHeight;
        g.drawImage(im, roi[0] * W, roi[1] * H, (roi[2] - roi[0]) * W, (roi[3] - roi[1]) * H, 0, 0, w, hh);
        R = analyze(g.getImageData(0, 0, w, hh).data, w, hh, { mpp: mpp(), tol, treeSens: sens, minM2: LS_DEF.minM2, pathM });
      } catch (e) { R = null; toast(tr('Rasmni oʻqib boʻlmadi')); console.warn(e); }
      busy = false; (box.querySelector('#lsBusy') as HTMLElement).hidden = true;
      paintSide(); draw();
      if (again) { again = false; compute(); }
    }, 16);
  }

  /* --- yon panel --- */
  function paintSide(): void {
    const r = R;
    sum.replaceChildren(...(r ? [
      h('div', { class: 'big' }, h('b', {}, String(r.trees.length)), h('span', {}, tr('daraxt'))),
      h('div', { class: 'big' }, h('b', {}, m2(r.areas.maysa)), h('span', {}, tr('maysa'))),
      h('div', { class: 'big' }, h('b', {}, m2(r.areas.yolka + r.areas.maydon)), h('span', {}, tr('qoplama'))),
    ] : [h('span', { class: 't-small' }, kutYoz(tr('Hisoblanmoqda…')))]));
    // 12.12: tekis chizma (palitra) — aniq; akvarel / foto — rang qoidalari, taxminiy. Arch AI kabilar ham avval «chizma qilib ber» deydi
    modeBox.replaceChildren(...(!r ? [] : r.mode === 'palitra'
      ? [h('b', { class: 'ok' }, tr('Ajratish: chizma ranglari — aniq')), h('span', {}, tr('Har material oʻz rangida, soya yoʻq: qatlamlar rangdan olinadi.'))]
      : [h('b', {}, tr('Ajratish: rang qoidalari — taxminiy')), h('span', {}, tr('Akvarel va soyada xato koʻp. Aniqroq natija uchun avval rasmni tekis chizmaga aylantiring.')),
        h('button', { type: 'button', class: 'btn btn-sm', id: 'lsFlat', disabled: true, title: tr('Nano Banana 3 rasmni DXF qatlamlari ranglaridagi tekis chizmaga oʻtkazadi. Sinov kutilmoqda.') },
          tr('Chizmaga aylantirish'), h('em', { class: 'soon' }, `Nano Banana 3 · ${tr('tez orada')}`))]));
    rows.replaceChildren(...ORDER.map(k => {
      const val = !r ? '—' : k === 'daraxt' ? tf('${n} ta', { n: r.trees.length }) : m2(r.areas[k]);
      const n = !r ? 0 : k === 'daraxt' ? r.trees.length : r.polys.filter(p => p.cls === k).length;
      return h('label', { class: 'ls-row', 'data-k': k, title: tr(HINT[k]) },
        h('input', { type: 'checkbox', checked: show[k], onchange: (e: Event) => { show[k] = (e.target as HTMLInputElement).checked; draw(); } }),
        h('i', { class: k === 'daraxt' ? 'dot' : null, style: `background:${hex(LS_COLOR[k])}` }),
        h('span', {}, tr(LS_NAME[k]), h('small', {}, k === 'daraxt' || !r ? '' : tf('${n} ta boʻlak', { n }))), h('b', {}, val));
    }));
    const W = R ? R.w * R.mpp : 0, H = R ? R.h * R.mpp : 0;
    scaleBox.replaceChildren(
      h('div', { class: 'ls-kv' }, h('span', {}, tr('Hudud')), h('b', { id: 'lsSize' }, R ? `${fmt(W)} × ${fmt(H)} m` : '—'),
        h('button', { type: 'button', class: 'btn btn-sm icon-btn', title: tr('Butun rasm'), 'aria-label': tr('Butun rasm'), disabled: roi.join() === '0,0,1,1', onclick: () => { roi = [0, 0, 1, 1]; run(); } }, ic(IC.full))),
      geo
        ? h('div', { class: 'ls-geo ok', id: 'lsGeoSt' }, h('b', {}, tr('Joylashuv: Master reja kadridan')), h('span', {}, `UTM 42N · 1 px = ${fmt(mpp(), 2)} m`))
        : h('div', { class: 'ls-geo', id: 'lsGeoSt' },
          h('label', { class: 'ls-kv' }, h('span', {}, tr('Hudud eni, m')), h('input', { class: 'input num', id: 'lsWidth', inputmode: 'decimal', value: String(widthM), onchange: (e: Event) => { const v = parseFloat((e.target as HTMLInputElement).value.replace(',', '.')); if (v > 1) { widthM = v; run(); } } })),
          h('span', {}, tr('Joylashuv yoʻq: mahalliy koordinata, chap-pastki burchak 0, 0. Master rejadan kelgan kadrda — avtomatik UTM.'))));
  }

  /* --- chizish --- */
  let fit = { k: 1, x: 0, y: 0 };
  function draw(): void {
    const dpr = window.devicePixelRatio || 1, bw = viewBox.clientWidth, bh = viewBox.clientHeight;
    if (!bw || !bh) return;
    cv.width = Math.round(bw * dpr); cv.height = Math.round(bh * dpr); cv.style.width = bw + 'px'; cv.style.height = bh + 'px';
    const g = cv.getContext('2d')!; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, bw, bh);
    if (!im.naturalWidth) return;
    const W = im.naturalWidth, H = im.naturalHeight, k = Math.min((bw - 24) / W, (bh - 24) / H);
    fit = { k, x: (bw - W * k) / 2, y: (bh - H * k) / 2 };
    const rx = fit.x + roi[0] * W * k, ry = fit.y + roi[1] * H * k, rw = (roi[2] - roi[0]) * W * k, rh = (roi[3] - roi[1]) * H * k;
    if (view === 'chizma') { g.fillStyle = '#f7f5ef'; g.fillRect(fit.x, fit.y, W * k, H * k); g.globalAlpha = 0.25; g.drawImage(im, fit.x, fit.y, W * k, H * k); g.globalAlpha = 1; }
    else g.drawImage(im, fit.x, fit.y, W * k, H * k);
    if (R && view !== 'rasm') {
      const s = rw / R.w;
      g.save(); g.translate(rx, ry); g.scale(s, s);
      if (view === 'chizma') { g.fillStyle = '#fbfaf6'; g.fillRect(0, 0, R.w, R.h); }
      g.globalAlpha = view === 'ustma' ? 0.62 : 1;
      for (const p of R.polys) {
        if (!show[p.cls]) continue;
        g.beginPath(); for (const r of [p.outer, ...p.holes]) { r.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); }
        if (p.cls !== 'bino') { g.fillStyle = hex(LS_COLOR[p.cls]); g.fill('evenodd'); }
        g.globalAlpha = 1; g.lineWidth = (p.cls === 'bino' ? 1.6 : 0.9) / s; g.strokeStyle = p.cls === 'bino' ? hex(LS_COLOR.bino) : 'rgba(40,40,36,.75)';
        if (p.cls === 'bino') g.setLineDash([5 / s, 3 / s]); g.stroke(); g.setLineDash([]);
        g.globalAlpha = view === 'ustma' ? 0.62 : 1;
      }
      g.globalAlpha = 1;
      if (show.daraxt) for (const t of R.trees) {
        g.beginPath(); g.arc(t.x, t.y, t.r, 0, Math.PI * 2);
        g.fillStyle = view === 'chizma' ? 'rgba(47,107,58,.85)' : 'rgba(47,107,58,.55)'; g.fill();
        g.lineWidth = 1 / s; g.strokeStyle = '#173d22'; g.stroke();
        g.beginPath(); g.arc(t.x, t.y, 1.2 / s, 0, Math.PI * 2); g.fillStyle = '#fff'; g.fill();
      }
      g.restore();
    }
    // hududdan tashqarisi xira, ramka
    g.fillStyle = 'rgba(20,20,18,.38)';
    g.beginPath(); g.rect(fit.x, fit.y, W * k, H * k); g.rect(rx, ry, rw, rh); g.fill('evenodd');
    g.lineWidth = 1.5; g.strokeStyle = '#e9b949'; g.setLineDash([6, 4]); g.strokeRect(rx, ry, rw, rh); g.setLineDash([]);
    if (drag) { g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.strokeRect(Math.min(drag.x0, drag.x1), Math.min(drag.y0, drag.y1), Math.abs(drag.x1 - drag.x0), Math.abs(drag.y1 - drag.y0)); }
  }

  /* --- hududni sudrab belgilash --- */
  let drag: { x0: number; y0: number; x1: number; y1: number } | null = null;
  const at = (e: PointerEvent) => { const b = cv.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top] as const; };
  cv.addEventListener('pointerdown', e => { const [x, y] = at(e); drag = { x0: x, y0: y, x1: x, y1: y }; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', e => { if (!drag) return; const [x, y] = at(e); drag.x1 = x; drag.y1 = y; draw(); });
  cv.addEventListener('pointerup', () => {
    const d = drag; drag = null; if (!d) return;
    if (Math.abs(d.x1 - d.x0) < 24 || Math.abs(d.y1 - d.y0) < 24) { draw(); return; }
    const W = im.naturalWidth * fit.k, H = im.naturalHeight * fit.k, cl = (v: number) => Math.min(1, Math.max(0, v));
    roi = [cl((Math.min(d.x0, d.x1) - fit.x) / W), cl((Math.min(d.y0, d.y1) - fit.y) / H), cl((Math.max(d.x0, d.x1) - fit.x) / W), cl((Math.max(d.y0, d.y1) - fit.y) / H)];
    run();
  });

  /* --- eksport --- */
  const NOTE = 'AI taklifi (Render, rang boʻyicha) — tekshirib tasdiqlang; daraxt turi Bogʻshunosda';
  /** CAD shriftlari (txt.shx) ʻ va — ni koʻpincha «?» qiladi — DXF izohi ASCII da */
  const NOTE_DXF = "AI taklifi (Render, rang bo'yicha) - tekshirib tasdiqlang; daraxt turi Bog'shunosda";
  const save = (blob: Blob, name: string) => { const a = h('a', { href: URL.createObjectURL(blob), download: name }); document.body.append(a); a.click(); a.remove(); window.setTimeout(() => URL.revokeObjectURL(a.href), 4000); };
  const xf = () => lsXf(R!.w, R!.h, R!.mpp, roi, geo);
  async function dlDxf(): Promise<void> {
    if (!R) return;
    const s = await lsDxf(R, xf(), show, NOTE_DXF);
    save(new Blob([s], { type: 'application/dxf' }), `${fileName(o.name)}-landshaft.dxf`);
    toast(tf('DXF tayyor: ${n} daraxt, ${p} koʻpburchak', { n: show.daraxt ? R.trees.length : 0, p: R.polys.filter(p => show[p.cls]).length }));
  }
  function dlGeo(): void {
    if (!R) return;
    save(new Blob([JSON.stringify(lsGeoJson(R, xf(), show, NOTE))], { type: 'application/geo+json' }), `${fileName(o.name)}-landshaft.geojson`);
    toast(tr('GeoJSON tayyor'));
  }

  paintSide();
  im.onload = () => { draw(); run(); };
  im.onerror = () => toast(tr('Rasmni oʻqib boʻlmadi'));
  im.src = o.img;
}
