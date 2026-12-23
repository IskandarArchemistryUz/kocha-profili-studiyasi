/**
 * «Belgilab tahrirlash» oynasi (16.12.2026 prototip). Maket: Arco tahlili, «Studiya» ekrani (d5-arco-11-12/24).
 * 1) Natija ustida mo'yqalam yoki kontur bilan joy belgilanadi; har belgi — o'z rangi, raqami va izohi.
 * 2) «Tahrirlash»: asos (≤ 2048 px, ≤ 4,19 MP), niqob (oq — tahrir, qora — saqlanadi) va raqamli yo'l-yo'riq rasmi → submit() (server: Nano Banana 3).
 * 3) Natija asl o'lchamda asl rasm ustiga faqat belgilangan joyda qo'yiladi (belgilab.ts composite) — qolgan joy o'zgarmaydi.
 * 4) Ko'rib chiqish: Solishtirish · Natija · Modelning xom natijasi; «Saqlash» → yangi natija (ota natijaga ulanadi).
 */
import './belgilab.css';
import { h, svgIcon, fmt, toast } from '../ui/dom';
import { kolba } from '../ui/kolba';
import { RANG } from '../ui/parda';
import { tr, tf } from '../i18n';
import { MARK_COLORS, MAX_MARKS, MAX_TEXT, QUICK, WHOLE_REACH, composite, colorShift, dilate, feather, fitSize, growByChange, isWhole, markCenter, maskPad, outsideChange, readyMarks, share, whyNot, type Mark, type Pt, type Stroke } from './belgilab';

export interface BgSubmit { input: Blob; w: number; h: number; mask: Blob; guide: Blob; marks: { text: string }[] }
export interface BgOpen {
  img: string; name: string;
  /** tugma yonidagi narx: «2 tanga» yoki egasiga «Nano Banana 3» */
  price: string;
  /** serverga yuborish va xom natijani olish (Blob) */
  submit: (p: BgSubmit, prog: (s: string) => void) => Promise<Blob>;
  /** tayyor (asl ustiga qo'yilgan) natijani saqlash */
  save: (b: Blob, info: { marks: string[]; outside: number }) => Promise<void>;
}

type Tool = 'brush' | 'lasso' | 'erase';
type View = 'cmp' | 'natija' | 'xom';
const IC = {
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  brush: '<path d="M4 20c3 0 5-1.5 5-4a3 3 0 0 0-3-3c-2 0-3 2-2 4M9.5 13.5L19 4l1 1-9.5 9.5"/>',
  lasso: '<path d="M7 18c-2 0-3-1-3-2.5S6 13 8 13.5M12 5c4.4 0 8 2.2 8 5s-3.6 5-8 5-8-2.2-8-5 3.6-5 8-5z"/>',
  erase: '<path d="M4 20h16M6.5 15.5l7-7 4 4-7 7H8z"/>',
  undo: '<path d="M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  del: '<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/>',
  wand: '<path d="M5 19L16 8M14 3v4M12 5h4M19 9v4M17 11h4"/>',
};
const ic = (d: string) => svgIcon(d);
const uid = () => 'm' + Math.random().toString(36).slice(2, 8);
const nn = (...a: (Node | null)[]): Node[] => a.filter((x): x is Node => !!x);
const newMark = (): Mark => ({ id: uid(), text: '', strokes: [] });

let OPEN: HTMLElement | null = null;

/* ---------- chizish (istalgan o'lchamdagi kanvasga) ---------- */
/** Bitta belgining qatlami: shaffof fon ustida belgi rangida (yoki oq) to'liq */
function markLayer(m: Mark, W: number, H: number, color: string): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d')!; g.lineCap = 'round'; g.lineJoin = 'round';
  for (const s of m.strokes) {
    g.globalCompositeOperation = s.tool === 'erase' ? 'destination-out' : 'source-over';
    g.fillStyle = g.strokeStyle = color;
    if (s.tool === 'lasso') {
      if (s.pts.length < 3) continue;
      g.beginPath(); s.pts.forEach(([x, y], i) => (i ? g.lineTo(x * W, y * H) : g.moveTo(x * W, y * H))); g.closePath(); g.fill();
    } else {
      const r = s.r * W;
      if (s.pts.length === 1) { g.beginPath(); g.arc(s.pts[0][0] * W, s.pts[0][1] * H, r, 0, Math.PI * 2); g.fill(); continue; }
      g.lineWidth = r * 2; g.beginPath(); s.pts.forEach(([x, y], i) => (i ? g.lineTo(x * W, y * H) : g.moveTo(x * W, y * H))); g.stroke();
    }
  }
  return c;
}
/** Hamma belgilar birlashmasi — alfa (0/255) W×H */
function unionAlpha(ms: Mark[], W: number, H: number): Uint8ClampedArray {
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  for (const m of ms) g.drawImage(markLayer(m, W, H, '#fff'), 0, 0);
  const d = g.getImageData(0, 0, W, H).data, a = new Uint8ClampedArray(W * H);
  for (let p = 0; p < a.length; p++) a[p] = d[p * 4 + 3] > 127 ? 255 : 0;
  return a;
}
export const toBlob = (c: HTMLCanvasElement, type = 'image/png', q?: number) => new Promise<Blob>((ok, no) => c.toBlob(b => (b ? ok(b) : no(new Error('toBlob'))), type, q));
function alphaCanvas(a: Uint8ClampedArray, W: number, H: number): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d')!, im = g.createImageData(W, H);
  for (let p = 0; p < a.length; p++) { const v = a[p]; im.data[p * 4] = v; im.data[p * 4 + 1] = v; im.data[p * 4 + 2] = v; im.data[p * 4 + 3] = 255; }
  g.putImageData(im, 0, 0); return c;
}
export function loadImg(src: string): Promise<HTMLImageElement> {
  const im = new Image(); if (/^https?:/.test(src)) im.crossOrigin = 'anonymous';
  im.src = src; return im.decode().then(() => im);
}

function badge(g: CanvasRenderingContext2D, n: number, col: string, x: number, y: number, r = 12): void {
  g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fillStyle = col; g.fill(); g.lineWidth = r / 6; g.strokeStyle = '#fff'; g.stroke();
  g.fillStyle = col === MARK_COLORS[2] || col === MARK_COLORS[5] ? '#111' : '#fff'; g.font = `700 ${Math.round(r * 1.08)}px system-ui`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(n), x, y + 0.5);
}
/** Belgilangan joylarni modelga yuborib, natijani asl rasm ustiga faqat shu joylarda qoʻyadi. Oyna ham, telefon va planshet ekrani ham shundan foydalanadi. */
export interface Tahrir { comp: HTMLCanvasElement; raw: HTMLImageElement; blob: Blob; outside: number; grown: number }
export async function tahrirla(im: HTMLImageElement, ms: Mark[], submit: BgOpen['submit'], prog: (s: string) => void): Promise<Tahrir> {
  const W = im.naturalWidth, H = im.naturalHeight, sz = fitSize(W, H);
  // model uchun: asos, niqob (kengaytirilgan — atrof bilan ulash uchun joy), yo'l-yo'riq
  const base = document.createElement('canvas'); base.width = sz.w; base.height = sz.h;
  const bg = base.getContext('2d')!; bg.fillStyle = '#fff'; bg.fillRect(0, 0, sz.w, sz.h); bg.drawImage(im, 0, 0, sz.w, sz.h);
  const small = unionAlpha(ms, sz.w, sz.h);
  if (share(small) < 0.0005) throw new Error(tr('Belgilangan joy juda kichik'));
  // «butun obyekt» belgilari uchun model niqobi ancha kengroq — obyektning qolgan qismini ham o'zgartira olsin
  const wm = ms.filter(isWhole), sm = ms.filter(m => !isWhole(m));
  const sWhole = wm.length ? unionAlpha(wm, sz.w, sz.h) : null, sStrict = sm.length ? unionAlpha(sm, sz.w, sz.h) : null;
  const reach = Math.round(Math.max(sz.w, sz.h) * WHOLE_REACH), lim = sWhole ? dilate(sWhole, sz.w, sz.h, reach) : null;
  const mSmall = new Uint8ClampedArray(sz.w * sz.h);
  if (lim) mSmall.set(lim);
  if (sStrict) { const d = dilate(sStrict, sz.w, sz.h, maskPad(sz.w).grow); for (let i = 0; i < d.length; i++) if (d[i] > mSmall[i]) mSmall[i] = d[i]; }
  const guide = document.createElement('canvas'); guide.width = sz.w; guide.height = sz.h;
  const gg = guide.getContext('2d')!; gg.drawImage(base, 0, 0);
  // yo'l-yo'riqda rang va raqam — yuborilayotgan tartibda (server «Region j» ni shu rang bilan ataydi)
  ms.forEach((m, j) => { gg.globalAlpha = 0.5; gg.drawImage(markLayer(m, sz.w, sz.h, MARK_COLORS[j % MARK_COLORS.length]), 0, 0); gg.globalAlpha = 1; });
  ms.forEach((m, j) => { const c = markCenter(m); if (c) badge(gg, j + 1, MARK_COLORS[j % MARK_COLORS.length], c[0] * sz.w, c[1] * sz.h, Math.max(12, sz.w / 70)); });
  const [input, mask, gd] = await Promise.all([toBlob(base, 'image/webp', 0.92), toBlob(alphaCanvas(mSmall, sz.w, sz.h)), toBlob(guide, 'image/webp', 0.85)]);
  prog(tr('Tahrirlanmoqda… (20–60 soniya)'));
  const rawBlob = await submit({ input: input.type === 'image/webp' ? input : await toBlob(base, 'image/png'), w: sz.w, h: sz.h, mask, guide: gd, marks: ms.map(m => ({ text: m.text.trim(), whole: isWhole(m) })) }, prog);
  prog(tr('Asl rasm ustiga qoʻyilmoqda…'));
  const raw = await loadImg(URL.createObjectURL(rawBlob));
  // asl o'lchamda: asl piksellar + natija (cho'zilgan) faqat yumshatilgan niqob ichida
  const oc = document.createElement('canvas'); oc.width = W; oc.height = H;
  const og = oc.getContext('2d', { willReadFrequently: true })!; og.drawImage(im, 0, 0);
  const orig = og.getImageData(0, 0, W, H);
  const ec = document.createElement('canvas'); ec.width = W; ec.height = H;
  const eg = ec.getContext('2d', { willReadFrequently: true })!; eg.imageSmoothingQuality = 'high'; eg.drawImage(raw, 0, 0, W, H);
  const edit = eg.getImageData(0, 0, W, H).data;
  const pad = maskPad(sz.w);
  let full = sStrict ? unionAlpha(sm, W, H) : new Uint8ClampedArray(W * H), grown = 0;
  if (sWhole && lim) {
    // model o'zgartirgan va belgiga tutash joy — kichik o'lchamda topiladi, keyin asl o'lchamga cho'ziladi
    const sc = document.createElement('canvas'); sc.width = sz.w; sc.height = sz.h;
    const sg = sc.getContext('2d', { willReadFrequently: true })!; sg.imageSmoothingQuality = 'high'; sg.drawImage(raw, 0, 0, sz.w, sz.h);
    const eS = sg.getImageData(0, 0, sz.w, sz.h).data, oS = bg.getImageData(0, 0, sz.w, sz.h).data;
    const reg = dilate(growByChange(oS, eS, sWhole, lim, sz.w, sz.h, colorShift(oS, eS, mSmall)), sz.w, sz.h, 1);
    grown = Math.max(0, share(reg) - share(sWhole));
    const up = document.createElement('canvas'); up.width = W; up.height = H;
    const ug = up.getContext('2d', { willReadFrequently: true })!; ug.imageSmoothingQuality = 'high'; ug.drawImage(alphaCanvas(reg, sz.w, sz.h), 0, 0, W, H);
    const ud = ug.getImageData(0, 0, W, H).data, fw = unionAlpha(wm, W, H);
    for (let p = 0; p < full.length; p++) if (ud[p * 4] > 127 || fw[p]) full[p] = 255;   // alphaCanvas — oq/qora (R kanal)
  }
  const alpha = feather(full, W, H, pad.soft * (W / sz.w));   // model niqobi kichik oʻlchamda kengaytirilgan — asl oʻlchamga koʻpaytiriladi
  const shift = colorShift(orig.data, edit, alpha), outside = outsideChange(orig.data, edit, alpha);
  const out = composite(orig.data, edit, alpha, shift);
  og.putImageData(new ImageData(out as Uint8ClampedArray<ArrayBuffer>, W, H), 0, 0);
  return { comp: oc, raw, blob: rawBlob, outside, grown };
}

export function openBelgilab(o: BgOpen): void {
  OPEN?.remove();
  const im = new Image(); if (/^https?:/.test(o.img)) im.crossOrigin = 'anonymous';
  let marks: Mark[] = [newMark()], act = 0, tool: Tool = 'brush', size = 0.03, phase: 'draw' | 'busy' | 'review' = 'draw';
  const hist: { ids: string[] }[] = [];
  let res: { comp: HTMLCanvasElement; raw: HTMLImageElement; blob: Blob; outside: number; grown: number } | null = null, view: View = 'cmp', split = 0.5;
  let cur: { s: Stroke; ids: string[] } | null = null, hover: Pt | null = null;

  const cv = h('canvas', { class: 'bg-cv', id: 'bgCv' }) as HTMLCanvasElement;
  const hint = h('span', { class: 'bg-hint glass', id: 'bgHint' });
  const tools = h('div', { class: 'bg-tools glass', id: 'bgTools', role: 'toolbar', 'aria-label': tr('Belgilash asboblari') });
  const viewSeg = h('div', { class: 'seg sm glass bg-seg', role: 'group', 'aria-label': tr('Koʻrinish'), id: 'bgView' });
  const zoomEl = h('div', { class: 'seg sm glass bg-zoom', id: 'bgZoom', role: 'group', 'aria-label': tr('Yaqinlashtirish') });
  const busyEl = h('div', { class: 'bg-busy', id: 'bgBusy', hidden: true }, kolba(RANG.ren, 52), h('b', {}), h('small', {}, tr('Belgilanmagan joy oʻzgarmaydi')));
  const stage = h('div', { class: 'bg-view', id: 'bgView0' }, cv, hint, tools, viewSeg, zoomEl, busyEl);
  const list = h('div', { class: 'bg-list', id: 'bgList' });
  const foot = h('div', { class: 'bg-foot', id: 'bgFoot' });
  const box = h('div', { class: 'bg-box', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'bgTitle' },
    h('header', { class: 'bg-hd' },
      h('div', { class: 'tt' }, h('b', { id: 'bgTitle' }, tr('Belgilab tahrirlash')), h('span', {}, `${o.name} · ${tr('faqat belgilangan joy oʻzgaradi')}`)),
      h('button', { type: 'button', class: 'btn btn-sm icon-btn', id: 'bgClose', 'aria-label': tr('Yopish'), onclick: () => close() }, ic(IC.x))),
    h('div', { class: 'bg-main' }, stage,
      h('aside', { class: 'bg-side' }, h('div', { class: 'bg-scroll' }, list), foot)));
  const ov = h('div', { class: 'bg-ov', id: 'bgOv' }, box);
  OPEN = ov; (document.getElementById('ren') ?? document.body).append(ov);
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') { if (phase !== 'busy') close(); return; }
    if (e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLInputElement) return;
    if (e.key === ' ') { e.preventDefault(); if (!space) { space = true; stage.classList.add('pan'); } return; }
    if (!e.ctrlKey && !e.metaKey && (e.key === '+' || e.key === '=')) { zoomBy(1.25); return; }
    if (!e.ctrlKey && !e.metaKey && e.key === '-') { zoomBy(1 / 1.25); return; }
    if (!e.ctrlKey && !e.metaKey && e.key === '0') { zoomFit(); return; }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && phase === 'draw' && !(e.target instanceof HTMLTextAreaElement)) { e.preventDefault(); undo(); }
  };
  document.addEventListener('keydown', onKey);
  const ro = new ResizeObserver(() => draw()); ro.observe(stage);
  const onKeyUp = (e: KeyboardEvent) => { if (e.key === ' ') { space = false; stage.classList.remove('pan'); } };
  document.addEventListener('keyup', onKeyUp);
  function close(): void { ro.disconnect(); document.removeEventListener('keydown', onKey); document.removeEventListener('keyup', onKeyUp); ov.remove(); if (OPEN === ov) OPEN = null; }

  /* --- holat amallari --- */
  function undo(): void {
    const l = hist.pop(); if (!l) return;
    for (const m of marks) if (l.ids.includes(m.id)) m.strokes.pop();
    paint();
  }
  function addMark(): void { if (marks.length >= MAX_MARKS) return; marks.push(newMark()); act = marks.length - 1; tool = tool === 'erase' ? 'brush' : tool; paint(); focusText(); }
  function delMark(i: number): void {
    const id = marks[i].id; marks.splice(i, 1);
    for (const l of hist) l.ids = l.ids.filter(x => x !== id);
    if (!marks.length) marks.push(newMark());
    act = Math.min(act, marks.length - 1); paint();
  }
  const focusText = () => queueMicrotask(() => (list.querySelector(`[data-i="${act}"] textarea`) as HTMLTextAreaElement | null)?.focus());

  /* --- yon panel va asboblar --- */
  function paint(): void { paintTools(); paintList(); paintFoot(); draw(); }
  function paintZoom(): void {
    const pct = Math.round(zoomPct() * 100);
    zoomEl.replaceChildren(
      h('button', { type: 'button', id: 'bgZOut', disabled: z <= Z_MIN + 1e-6, title: `${tr('Uzoqlashtirish')} (−)`, 'aria-label': tr('Uzoqlashtirish'), onclick: () => zoomBy(1 / 1.25) }, '−'),
      h('button', { type: 'button', id: 'bgZFit', title: `${tr('Butun rasm')} (0)`, 'aria-label': tr('Butun rasm'), onclick: () => zoomFit() }, `${pct} %`),
      h('button', { type: 'button', id: 'bgZIn', disabled: z >= Z_MAX - 1e-6, title: `${tr('Yaqinlashtirish')} (+)`, 'aria-label': tr('Yaqinlashtirish'), onclick: () => zoomBy(1.25) }, '+'));
  }
  function paintTools(): void {
    const tb = (k: Tool, icon: string, label: string, key: string) => h('button', { type: 'button', class: 'btn btn-sm', 'data-tool': k, 'aria-pressed': tool === k, title: `${tr(label)} (${key})`, onclick: () => { tool = k; paint(); } }, ic(icon), h('span', {}, tr(label)));
    tools.hidden = phase !== 'draw';
    tools.replaceChildren(...nn(
      tb('brush', IC.brush, 'Moʻyqalam', 'B'), tb('lasso', IC.lasso, 'Kontur', 'L'), tb('erase', IC.erase, 'Oʻchirgʻich', 'E'),
      tool !== 'lasso' ? h('label', { class: 'bg-size', title: tr('Moʻyqalam kattaligi') }, h('i', { style: `width:${Math.round(6 + size * 300)}px;height:${Math.round(6 + size * 300)}px` }),
        h('input', { type: 'range', id: 'bgSize', min: 0.006, max: 0.08, step: 0.002, value: size, 'aria-label': tr('Moʻyqalam kattaligi'), oninput: (e: Event) => { size = +(e.target as HTMLInputElement).value; paintTools(); } })) : null,
      h('span', { class: 'vr' }),
      h('button', { type: 'button', class: 'btn btn-sm icon-btn', id: 'bgUndo', disabled: !hist.length, title: `${tr('Orqaga')} (Ctrl+Z)`, 'aria-label': tr('Orqaga'), onclick: undo }, ic(IC.undo))));
    const m = marks[act];
    hint.hidden = phase !== 'draw';
    hint.textContent = tool === 'erase' ? tr('Oʻchirgʻich: ortiqcha belgilangan joyni tozalang')
      : tf('${n}-belgi: ${how}', { n: act + 1, how: tr(tool === 'lasso' ? 'joy konturini chizing — ichi toʻladi' : 'oʻzgartiriladigan joyni boʻyang') }) + (m.strokes.length && !m.text.trim() ? ` · ${tr('izoh yozing')}` : '');
    viewSeg.hidden = phase !== 'review';
    viewSeg.replaceChildren(...([['cmp', 'Solishtirish'], ['natija', 'Natija'], ['xom', 'Model natijasi']] as const).map(([k, n]) =>
      h('button', { type: 'button', 'data-v': k, 'aria-pressed': view === k, title: k === 'xom' ? tr('Model qaytargan rasm, asl ustiga qoʻyilmasdan') : null, onclick: () => { view = k; paintTools(); draw(); } }, tr(n))));
  }
  function paintList(): void {
    const lock = phase !== 'draw';
    list.replaceChildren(...nn(
      h('h4', {}, tr('Belgilar — har biriga alohida izoh, bitta render')),
      ...marks.map((m, i) => h('div', { class: 'bg-mark', 'data-i': i, 'aria-current': i === act ? 'true' : null, onclick: () => { if (lock || act === i) return; act = i; if (tool === 'erase') tool = 'brush'; paint(); } },
        h('div', { class: 'bg-mrow' },
          h('i', { class: 'bg-num', style: `background:${MARK_COLORS[i % MARK_COLORS.length]}` }, String(i + 1)),
          h('b', {}, m.strokes.length ? tr('Belgilangan') : tr('Hali chizilmagan')),
          marks.length > 1 || m.strokes.length ? h('button', { type: 'button', class: 'btn btn-sm icon-btn bg-del', disabled: lock, title: tr('Belgini oʻchirish'), 'aria-label': tr('Belgini oʻchirish'), onclick: (e: Event) => { e.stopPropagation(); delMark(i); } }, ic(IC.del)) : null),
        h('textarea', { class: 'input bg-ta', rows: 2, maxlength: MAX_TEXT, disabled: lock, placeholder: tr('Nima qilish kerak? Masalan: tomni yashil tom qil, quyosh panellari qoʻsh'),
          onfocus: () => { if (act !== i) { act = i; paintTools(); markCur(); draw(); } },
          oninput: (e: Event) => { m.text = (e.target as HTMLTextAreaElement).value; paintFoot(); paintTools(); } }, m.text),
        h('label', { class: 'bg-whole', title: tr('Belgi obyektning bir qismi boʻlsa (masalan, binoning bir joyi) — oʻzgarish butun obyektga, seksiyaga tarqaladi. Oʻchirilsa — faqat boʻyalgan joy oʻzgaradi.'), onclick: (e: Event) => e.stopPropagation() },
          h('input', { type: 'checkbox', checked: isWhole(m), disabled: lock, onchange: (e: Event) => { m.whole = (e.target as HTMLInputElement).checked; } }), h('span', {}, tr('Butun obyektga yoyish'))),
        i === act && !lock ? h('div', { class: 'bg-quick' }, ...QUICK.map(([n, t]) => h('button', { type: 'button', class: 'chip', onclick: (e: Event) => { e.stopPropagation(); m.text = (m.text.trim() ? `${m.text.trim()}; ` : '') + tr(t); paint(); focusText(); } }, tr(n)))) : null)),
      marks.length < MAX_MARKS && !lock ? h('button', { type: 'button', class: 'btn btn-sm bg-add', id: 'bgAdd', disabled: !marks[marks.length - 1].strokes.length, onclick: addMark }, ic(IC.plus), tr('Yangi belgi')) : null));
  }
  const markCur = () => { for (const el of list.querySelectorAll<HTMLElement>('.bg-mark')) el.toggleAttribute('aria-current', Number(el.dataset.i) === act); };
  function paintFoot(): void {
    if (phase === 'review' && res) {
      const pct = res.outside * 100;
      foot.replaceChildren(
        h('p', { class: 'bg-note ok', id: 'bgOut' },
          res.grown >= 0.001 ? tf('Oʻzgarish belgiga tutash butun obyektga yoyildi (+${g} % rasm). ', { g: fmt(res.grown * 100, 1) }) : '',
          pct >= 0.1 ? tf('Model boshqa joyda ${p} % ni ham oʻzgartirgan edi — asl holiga qaytarildi.', { p: fmt(pct, 1) }) : tr('Boshqa joyda oʻzgarish yoʻq.')),
        h('button', { type: 'button', class: 'btn btn-primary btn-block', id: 'bgSave', onclick: () => void doSave() }, tr('Natijani saqlash')),
        h('div', { class: 'bg-two' },
          h('button', { type: 'button', class: 'btn btn-sm', id: 'bgRedo', onclick: () => { phase = 'draw'; res = null; paint(); } }, tr('Belgilarni oʻzgartirish')),
          h('button', { type: 'button', class: 'btn btn-sm', id: 'bgCancel', onclick: () => close() }, tr('Bekor qilish'))));
      return;
    }
    const why0 = whyNot(marks), wn = /^(\d+)-belgiga izoh yozing$/.exec(why0);
    const why = wn ? tf('${n}-belgiga izoh yozing', { n: wn[1] }) : why0 ? tr(why0) : '';
    foot.replaceChildren(...nn(
      h('p', { class: 'bg-note' }, tr('Belgilanmagan joy oʻzgarmaydi: natija asl rasm ustiga faqat belgilangan joyda qoʻyiladi.')),
      h('button', { type: 'button', class: 'btn btn-primary btn-block', id: 'bgGo', disabled: !!why || phase === 'busy', title: why || null, onclick: () => void run() },
        ic(IC.wand), tr('Tahrirlash'), h('span', { class: 'pr' }, `· ${o.price}`)),
      why ? h('small', { class: 'bg-why', id: 'bgWhy' }, why) : null));
  }

  /* --- sahna --- */
  let fit = { k: 1, x: 0, y: 0 };
  /* 16.12: yaqinlashtirish — z (1 = butun rasm koʻrinadi), pan — ekran pikselida siljish */
  const Z_MIN = 1, Z_MAX = 12;
  let z = 1, panX = 0, panY = 0, space = false, k0 = 1, lastZ = -1;
  const zoomPct = () => (im.naturalWidth ? k0 * z : 1);   // rasmning haqiqiy pikseliga nisbatan
  function clampPan(bw: number, bh: number): void {
    // rasm chetidan 40 % dan ortiq chiqib ketmasin; butun sigʻsa — markazda
    const W = im.naturalWidth * k0 * z, H = im.naturalHeight * k0 * z;
    const mx = Math.max(0, (W - bw) / 2 + bw * 0.4), my = Math.max(0, (H - bh) / 2 + bh * 0.4);
    panX = z <= 1 ? 0 : Math.min(mx, Math.max(-mx, panX)); panY = z <= 1 ? 0 : Math.min(my, Math.max(-my, panY));
  }
  /** sx, sy — kanvasdagi nuqta, u joyida qoladi */
  function zoomAt(nz: number, sx?: number, sy?: number): void {
    nz = Math.min(Z_MAX, Math.max(Z_MIN, nz)); if (!im.naturalWidth || nz === z) return;
    const bw = stage.clientWidth, bh = stage.clientHeight;
    const cx = sx ?? bw / 2, cy = sy ?? bh / 2;
    const px = (cx - fit.x) / fit.k, py = (cy - fit.y) / fit.k;   // rasm pikseli
    const k = k0 * nz;
    // fit.x = (bw - W k)/2 + panX  →  cx = fit.x + px k
    panX = cx - px * k - (bw - im.naturalWidth * k) / 2; panY = cy - py * k - (bh - im.naturalHeight * k) / 2;
    z = nz; clampPan(bw, bh); draw();
  }
  const zoomBy = (f: number) => zoomAt(z * f);
  function zoomFit(): void { z = 1; panX = 0; panY = 0; draw(); }
  function draw(): void {
    const dpr = window.devicePixelRatio || 1, bw = stage.clientWidth, bh = stage.clientHeight;
    if (!bw || !bh) return;
    cv.width = Math.round(bw * dpr); cv.height = Math.round(bh * dpr); cv.style.width = bw + 'px'; cv.style.height = bh + 'px';
    const g = cv.getContext('2d')!; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, bw, bh);
    if (!im.naturalWidth) return;
    const W = im.naturalWidth, H = im.naturalHeight;
    k0 = Math.min((bw - 32) / W, (bh - 32) / H); clampPan(bw, bh);
    const k = k0 * z;
    fit = { k, x: (bw - W * k) / 2 + panX, y: (bh - H * k) / 2 + panY };
    if (lastZ !== z) { lastZ = z; paintZoom(); }
    g.imageSmoothingQuality = 'high';
    const dw = W * k, dh = H * k;
    if (phase === 'review' && res) {
      const after = view === 'xom' ? res.raw : res.comp;
      if (view === 'cmp') {
        g.drawImage(im, fit.x, fit.y, dw, dh);
        const sx = fit.x + dw * split;
        g.save(); g.beginPath(); g.rect(sx, fit.y, fit.x + dw - sx, dh); g.clip(); g.drawImage(after, fit.x, fit.y, dw, dh); g.restore();
        g.fillStyle = '#fff'; g.fillRect(sx - 1, fit.y, 2, dh);
        g.beginPath(); g.arc(sx, fit.y + dh / 2, 13, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#222'; g.font = '600 11px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('⇆', sx, fit.y + dh / 2 + 1);
        label(g, tr('Asl'), fit.x + 10, fit.y + 10, 'left'); label(g, tr('Natija'), fit.x + dw - 10, fit.y + 10, 'right');
      } else g.drawImage(after, fit.x, fit.y, dw, dh);
      return;
    }
    g.drawImage(im, fit.x, fit.y, dw, dh);
    // belgi qatlami ekran oʻlchamida, lekin rasmning oʻz pikselidan katta emas (yaqinlashtirganda xotira oshmasin)
    const ls = Math.min(1, W / dw, 4096 / dw), lw = Math.max(1, Math.round(dw * ls)), lh = Math.max(1, Math.round(dh * ls));
    marks.forEach((m, i) => {
      if (!m.strokes.length) return;
      const col = MARK_COLORS[i % MARK_COLORS.length];
      g.globalAlpha = i === act ? 0.5 : 0.36; g.drawImage(markLayer(m, lw, lh, col), fit.x, fit.y, dw, dh); g.globalAlpha = 1;
      const c = markCenter(m); if (c) badge(g, i + 1, col, fit.x + c[0] * dw, fit.y + c[1] * dh);
    });
    if (cur) {   // chizilayotgan chiziq
      const s = cur.s;
      g.strokeStyle = s.tool === 'erase' ? 'rgba(255,255,255,.85)' : MARK_COLORS[act % MARK_COLORS.length]; g.lineCap = 'round'; g.lineJoin = 'round';
      if (s.tool === 'lasso') { g.lineWidth = 2; g.setLineDash([6, 4]); g.beginPath(); s.pts.forEach(([x, y], i) => (i ? g.lineTo(fit.x + x * dw, fit.y + y * dh) : g.moveTo(fit.x + x * dw, fit.y + y * dh))); g.stroke(); g.setLineDash([]); }
      else if (s.tool === 'erase') { g.globalAlpha = 0.5; g.lineWidth = s.r * dw * 2; g.beginPath(); s.pts.forEach(([x, y], i) => (i ? g.lineTo(fit.x + x * dw, fit.y + y * dh) : g.moveTo(fit.x + x * dw, fit.y + y * dh))); g.stroke(); g.globalAlpha = 1; }
    }
    if (hover && tool !== 'lasso' && phase === 'draw') {   // moʻyqalam doirasi
      g.beginPath(); g.arc(fit.x + hover[0] * dw, fit.y + hover[1] * dh, size / z * dw, 0, Math.PI * 2);
      g.lineWidth = 1.5; g.strokeStyle = 'rgba(255,255,255,.9)'; g.stroke(); g.lineWidth = 1; g.strokeStyle = 'rgba(0,0,0,.5)'; g.stroke();
    }
  }
  function label(g: CanvasRenderingContext2D, t: string, x: number, y: number, al: CanvasTextAlign): void {
    g.font = '600 12px system-ui'; g.textAlign = al; g.textBaseline = 'top';
    const w = g.measureText(t).width + 14, x0 = al === 'left' ? x : x - w;
    g.fillStyle = 'rgba(0,0,0,.55)'; g.beginPath(); g.roundRect(x0, y, w, 22, 11); g.fill();
    g.fillStyle = '#fff'; g.fillText(t, al === 'left' ? x + 7 : x - 7, y + 5);
  }

  /* --- sichqoncha / barmoq --- */
  const at = (e: PointerEvent): Pt => { const b = cv.getBoundingClientRect(); return [(e.clientX - b.left - fit.x) / (im.naturalWidth * fit.k), (e.clientY - b.top - fit.y) / (im.naturalHeight * fit.k)]; };
  const inside = ([x, y]: Pt) => x >= -0.02 && y >= -0.02 && x <= 1.02 && y <= 1.02;
  let cmpDrag = false, pan: { x: number; y: number; px: number; py: number } | null = null;
  cv.addEventListener('pointerdown', e => {
    if (!im.naturalWidth) return;
    // surish: Probel + sichqoncha, oʻrta tugma yoki (natijani koʻrishda) yaqinlashtirilgan rasmni ushlab
    if (e.button === 1 || (e.button === 0 && space) || (phase === 'review' && view !== 'cmp' && z > 1 && e.button === 0)) {
      e.preventDefault(); pan = { x: e.clientX, y: e.clientY, px: panX, py: panY }; cv.setPointerCapture(e.pointerId); stage.classList.add('panning'); return;
    }
    if (e.button !== 0) return;
    const p = at(e);
    if (phase === 'review') { if (view === 'cmp') { cmpDrag = true; split = Math.min(1, Math.max(0, p[0])); cv.setPointerCapture(e.pointerId); draw(); } return; }
    if (phase !== 'draw' || !inside(p)) return;
    const s: Stroke = tool === 'lasso' ? { tool: 'lasso', pts: [p] } : { tool, r: size / z, pts: [p] };   // yaqinlashtirilganda moʻyqalam ekranda oʻsha kattalikda, rasmda nozikroq
    const ids = tool === 'erase' ? marks.filter(m => m.strokes.length).map(m => m.id) : [marks[act].id];
    cur = { s, ids }; cv.setPointerCapture(e.pointerId); draw();
  });
  cv.addEventListener('pointermove', e => {
    if (!im.naturalWidth) return;
    if (pan) { panX = pan.px + e.clientX - pan.x; panY = pan.py + e.clientY - pan.y; clampPan(stage.clientWidth, stage.clientHeight); draw(); return; }
    const p = at(e);
    if (cmpDrag && e.pointerType === 'mouse' && !(e.buttons & 1)) cmpDrag = false;   // qo'yib yuborilgan (pointerup yo'qolgan bo'lsa ham)
    if (cmpDrag) { split = Math.min(1, Math.max(0, p[0])); draw(); return; }
    hover = phase === 'draw' && inside(p) ? p : null;
    if (cur) { const l = cur.s.pts[cur.s.pts.length - 1], d = Math.hypot(p[0] - l[0], p[1] - l[1]); if (d > 0.002 / z) cur.s.pts.push([Math.min(1.02, Math.max(-0.02, p[0])), Math.min(1.02, Math.max(-0.02, p[1]))]); }
    draw();
  });
  cv.addEventListener('pointerleave', () => { hover = null; if (!cur) draw(); });
  const end = () => {
    cmpDrag = false;
    if (pan) { pan = null; stage.classList.remove('panning'); return; }
    const c = cur; cur = null; if (!c) return;
    if (c.s.tool === 'lasso' && c.s.pts.length < 3) { draw(); return; }
    if (!c.ids.length) { draw(); return; }
    for (const m of marks) if (c.ids.includes(m.id)) m.strokes.push(c.s);
    hist.push({ ids: c.ids });
    paint(); if (c.s.tool !== 'erase' && !marks[act].text.trim()) focusText();
  };
  cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
  cv.addEventListener('auxclick', e => e.preventDefault());
  // gʻildirak — kursor atrofida yaqinlashtirish; sensor panelda ikki barmoq bilan surish (Ctrl siz kichik deltaX/deltaY)
  cv.addEventListener('wheel', e => {
    if (!im.naturalWidth) return;
    e.preventDefault();
    const b = cv.getBoundingClientRect();
    if (!e.ctrlKey && e.deltaMode === 0 && Math.abs(e.deltaX) > Math.abs(e.deltaY) && z > 1) { panX -= e.deltaX; clampPan(stage.clientWidth, stage.clientHeight); draw(); return; }
    const d = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
    zoomAt(z * Math.exp(-Math.max(-300, Math.min(300, d)) * (e.ctrlKey ? 0.01 : 0.0015)), e.clientX - b.left, e.clientY - b.top);
  }, { passive: false });
  ov.addEventListener('keydown', e => {
    if (phase !== 'draw' || e.target instanceof HTMLTextAreaElement || e.ctrlKey || e.metaKey) return;
    const k = e.key.toLowerCase(), t: Tool | null = k === 'b' ? 'brush' : k === 'l' ? 'lasso' : k === 'e' ? 'erase' : null;
    if (t) { tool = t; paint(); }
  });

  /* --- yuborish va asl ustiga qo'yish --- */
  function setBusy(s: string): void { const b = busyEl.querySelector('b')!; b.textContent = s; busyEl.hidden = phase !== 'busy'; }
  async function run(): Promise<void> {
    const ms = readyMarks(marks);
    if (whyNot(marks) || !ms.length || phase === 'busy') return;
    phase = 'busy'; paint(); setBusy(tr('Niqob tayyorlanmoqda…'));
    try {
      res = await tahrirla(im, ms, o.submit, setBusy);
      phase = 'review'; view = 'cmp'; split = 0.5;
    } catch (e) {
      phase = 'draw'; const m = e instanceof Error && e.message ? e.message : tr('Tahrirlash bajarilmadi — tanga qaytarildi');
      toast(m);
    }
    busyEl.hidden = true; paint();
  }
  async function doSave(): Promise<void> {
    if (!res) return;
    const b = (foot.querySelector('#bgSave') as HTMLButtonElement | null); if (b) b.disabled = true;
    try {
      const blob = await toBlob(res.comp);   // PNG — siqishsiz: belgilanmagan joy asl bilan aynan bir xil qolsin (WebP ±7 ga oʻzgartirardi)
      await o.save(blob, { marks: readyMarks(marks).map((m, i) => `${i + 1}. ${m.text.trim()}`), outside: res.outside });
      close();
    } catch { toast(tr('Natija saqlanmadi')); if (b) b.disabled = false; }
  }

  paint();
  im.onload = () => { draw(); };
  im.onerror = () => toast(tr('Rasmni oʻqib boʻlmadi'));
  im.src = o.img;
}
