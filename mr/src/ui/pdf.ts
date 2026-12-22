/** Vektor PDF: jsPDF + svg2pdf, DejaVu Sans (lotin, kirill, oʻzbek belgilari). Varaqlar va Chizmadon uchun umumiy. */
import { exportGate, asClean, needWm, svgCanvas, wmCanvas, FREE_PX, withNs } from '../core/wm';
import { uiTurn } from './dom';
export interface PdfPage { svg: string; widthMm: number; heightMm: number;
  /** 22.12 (Chizmadon): matn torroq DejaVu Sans Condensed da. Oddiy DejaVu ekrandagi Archivo/Arial dan 13–20 % keng — sarlavha yonidagi izoh va
   *  jadval ustunlari PDF da ustma-ust tushardi; torining eni ekrandagi bilan deyarli teng */ tor?: boolean }
/** 10.12: sahifa jarayoni — (yozilgan, jami); false qaytarsa — toʻxtatiladi, fayl saqlanmaydi */
export type PdfProgress = (done: number, total: number) => boolean | void;
class PdfStop extends Error {}
/** sahifalar hisobi (boʻlaklar orasida ham bitta) */
interface Prog { done: number; total: number; cb?: PdfProgress }
/**
 * 10.12 (egasi: albom PDF ni yengillashtirish): sahifalar orasida brauzerga navbat — har ≈ 50 ms ishdan keyin (avval bitta boʻlak
 * (≤ 8 mln belgi) bitta uzun vazifa edi: etalon albomi, 39 sahifa — 1,7 s qotish). Navbat — uiTurn (setTimeout emas: fon tabida choʻziladi).
 */
let sliceAt = 0, paintAt = 0;
async function step(P: Prog): Promise<void> {
  if (P.cb?.(P.done, P.total) === false) throw new PdfStop();
  const now = performance.now();
  if (now - sliceAt > 50) { const paint = now - paintAt > 200; await uiTurn(paint); sliceAt = performance.now(); if (paint) paintAt = sliceAt; }   // kadr — ≈ 5 marta/s
}
/* ---------- PDF (vektor): jsPDF + svg2pdf, DejaVu Sans (lotin, kirill, oʻzbek belgilari) ---------- */
type PdfLib = { jsPDF: typeof import('jspdf').jsPDF; svg2pdf: typeof import('svg2pdf.js').svg2pdf; fonts: [string, string] };
const pdfLib = new Map<string, Promise<PdfLib>>(), pdfItalic = new Map<string, Promise<string>>();
/** shrift nomi (PDF va brauzerda bir xil) va fayllari: oddiy, qalin, kursiv */
const SHRIFT = {
  DejaVuSans: [() => import('dejavu-fonts-ttf/ttf/DejaVuSans.ttf?url'), () => import('dejavu-fonts-ttf/ttf/DejaVuSans-Bold.ttf?url'), () => import('dejavu-fonts-ttf/ttf/DejaVuSans-Oblique.ttf?url')],
  DejaVuSansTor: [() => import('dejavu-fonts-ttf/ttf/DejaVuSansCondensed.ttf?url'), () => import('dejavu-fonts-ttf/ttf/DejaVuSansCondensed-Bold.ttf?url'), () => import('dejavu-fonts-ttf/ttf/DejaVuSansCondensed-Oblique.ttf?url')],
};
type Shrift = keyof typeof SHRIFT;
const b64 = (buf: ArrayBuffer) => { let s = ''; const u = new Uint8Array(buf); for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); };
function loadPdf(sh: Shrift): Promise<PdfLib> {
  let p = pdfLib.get(sh);
  if (!p) pdfLib.set(sh, p = (async () => {
    const [{ jsPDF }, { svg2pdf }, reg, bold] = await Promise.all([import('jspdf'), import('svg2pdf.js'), SHRIFT[sh][0](), SHRIFT[sh][1]()]);
    const bufs = await Promise.all([reg.default, bold.default].map(u => fetch(u).then(r => r.arrayBuffer())));
    await measureFonts(sh, bufs);
    return { jsPDF, svg2pdf, fonts: bufs.map(b64) as [string, string] };
  })());
  return p;
}
/** kursiv (xaritada qoʻshni davlat nomlari, foydalanuvchining kursiv yozuvi) — faqat kerak boʻlganda yuklanadi */
const KURSIV = /font-style\s*(?:="\s*|='\s*|:\s*)italic/;
function loadItalic(sh: Shrift): Promise<string> {
  let p = pdfItalic.get(sh);
  if (!p) pdfItalic.set(sh, p = SHRIFT[sh][2]().then(m => fetch(m.default)).then(r => r.arrayBuffer()).then(b64).catch(e => { pdfItalic.delete(sh); throw e; }));
  return p;
}
/**
 * 22.12: jsPDF harflarni oʻz enida yozadi — juftlab siqish (kerning) va ligatura yoʻq. Brauzer esa oʻlchaganda siqadi: «Yashil Yoʻl» 4 %,
 * «Toshkent xalqaro aeroporti» 2 % tor chiqardi — undan keyin turgan izoh raqami oxirgi harfga tegardi, oʻngga tekislangan yozuv chetdan chiqardi.
 * Shuning uchun oʻlchov uchun roʻyxatga olinadigan nusxadan bu jadvallar olib tashlanadi (sarlavhadagi yozuvi oʻchiriladi, maʼlumot joyida qoladi).
 */
export function kernsiz(buf: ArrayBuffer): ArrayBuffer {
  const out = buf.slice(0), v = new DataView(out), u = new Uint8Array(out), keep: Uint8Array[] = [];
  for (let i = 0, n = v.getUint16(4); i < n; i++) { const r = u.slice(12 + 16 * i, 28 + 16 * i); if (!['GPOS', 'GSUB', 'kern'].includes(String.fromCharCode(...r.subarray(0, 4)))) keep.push(r); }
  keep.forEach((r, i) => u.set(r, 12 + 16 * i));
  const e = Math.floor(Math.log2(keep.length)), range = 16 << e;
  v.setUint16(4, keep.length); v.setUint16(6, range); v.setUint16(8, e); v.setUint16(10, 16 * keep.length - range);
  return out;
}
/**
 * 01.12: svg2pdf matn enini brauzerda oʻlchaydi (canvas measureText / SVG getBBox, shrift nomi — «DejaVuSans»). Bu nomli shrift brauzerda
 * yoʻq edi — sukut shrift (Windowsda Times New Roman) eni olinardi, PDF ga esa DejaVu Sans chizilardi (u ~25 % kengroq). Natija: oʻngga va
 * markazga tekislangan yozuvlar (text-anchor: end / middle — varaq raqami, jadval qiymatlari, shtamp ustidagi izoh, plakat sarlavhasi)
 * PDF da oʻngga siljirdi, aralash qalinlikdagi qator («Archemistry Lab · Joyshunos») ustma-ust tushardi.
 * Endi oʻsha ikki TTF brauzerga ham shu nom bilan roʻyxatga olinadi: oʻlchov va chizilgan matn — bitta shriftda.
 */
async function measureFonts(sh: Shrift, bufs: ArrayBuffer[]): Promise<void> {
  try {
    if (typeof FontFace === 'undefined' || typeof document === 'undefined' || !document.fonts) return;
    const faces = [new FontFace(sh, kernsiz(bufs[0]), { weight: '400' }), new FontFace(sh, kernsiz(bufs[1]), { weight: '700' })];
    for (const f of await Promise.all(faces.map(x => x.load()))) document.fonts.add(f);
  } catch { /* roʻyxatga olinmasa — oʻlchov avvalgidek (sukut shrift) */ }
}
/** Vektor PDF. Bepul — belgili; toza — tanga bilan (darvoza). item — narx id (boʻlmasa xizmat va sahifalar soni boʻyicha).
 *  onPage — sahifa jarayoni (darvozadan keyin chaqiriladi); false — toʻxtatish. */
export async function svgPdf(pages: PdfPage[], name: string, item?: string, onPage?: PdfProgress): Promise<void> {
  if (!pages.length) return;
  const mode = await exportGate({ name, item: item ?? (pages.length === 1 && !/chizmadon|kochasoz|joyshunos/.test(location.pathname + location.hash) ? 'mr.sheet' : undefined), sample: pages.map(p => p.svg).join('\n') });
  if (!mode) return;
  // E1 (11.11): bepul PDF — vektor emas, har sahifa bitta rasm (uzun tomoni 1600 px, belgi pishirilgan)
  const P: Prog = { done: 0, total: pages.length, cb: onPage }; sliceAt = paintAt = performance.now();
  try { await (mode === 'clean' ? asClean(() => makePdf(pages, name, P)) : needWm() ? makeRasterPdf(pages, name, P) : makePdf(pages, name, P)); }
  catch (e) { if (e instanceof PdfStop) return; throw e; }
}
const PDF_FALLBACK_PX = 3300;
/* 19.11 (egasi: «46 varaqli albom PDF da qulaydi»): jsPDF sahifa oqimlarini saqlashgacha siqilmagan satrlarda ushlaydi —
   SVG ning har belgisiga ~18 bayt xotira (17 mln belgi → +300 MB, saqlashda yana +110 MB). Katta albom shu sababli tab xotirasidan oshardi.
   Endi varaqlar SVG hajmi boʻyicha boʻlaklarga boʻlinadi: har boʻlak alohida jsPDF da yasalib, siqilgan holda (ArrayBuffer) olinadi va
   jsPDF tashlab yuboriladi; oxirida boʻlaklar pdf-lib bilan bitta faylga birlashtiriladi. Kichik albom — bitta boʻlak, avvalgidek.
   Oʻlchov (150 varaq, 100 mln belgi, GC dan keyin): eski +1026 MB, yangi +124 MB; vaqt 66 → 78 s. Har varaqdan keyin setTimeout qoʻyilmaydi —
   fon tabida u 1 s gacha choʻziladi (vaqt 2 barobar oshgan edi); faqat boʻlaklar orasida. */
const PDF_CHUNK_CHARS = 8e6;
/** varaqlar → boʻlaklar (har biri ≤ lim belgi; bitta katta varaq — oʻzi bir boʻlak) */
export function pdfChunks<T extends { svg: string }>(pages: T[], lim = PDF_CHUNK_CHARS): T[][] {
  const out: T[][] = []; let g: T[] = [], acc = 0;
  for (const p of pages) { if (g.length && acc + p.svg.length > lim) { out.push(g); g = []; acc = 0; } g.push(p); acc += p.svg.length; }
  if (g.length) out.push(g);
  return out;
}
const tick = () => new Promise<void>(r => setTimeout(r, 0));
async function renderPdf(pages: PdfPage[], P: Prog): Promise<import('jspdf').jsPDF> {
  const sh: Shrift = pages[0].tor ? 'DejaVuSansTor' : 'DejaVuSans', { jsPDF, svg2pdf, fonts } = await loadPdf(sh);
  const first = pages[0];
  const pdf = new jsPDF({ unit: 'mm', format: [first.widthMm, first.heightMm], orientation: first.widthMm > first.heightMm ? 'landscape' : 'portrait', compress: true });
  pdf.addFileToVFS('DejaVuSans.ttf', fonts[0]); pdf.addFont('DejaVuSans.ttf', sh, 'normal');
  pdf.addFileToVFS('DejaVuSans-Bold.ttf', fonts[1]); pdf.addFont('DejaVuSans-Bold.ttf', sh, 'bold');
  // 22.12: kursiv roʻyxatda yoʻq edi — jsPDF ning Times iga tushib, «Qozogʻiston» → «Qozog»iston» boʻlardi. Fayl kelmasa — tik harf (matn toʻgʻri qoladi)
  if (pages.some(p => KURSIV.test(p.svg))) {
    const it = await loadItalic(sh).catch(() => null);
    if (it) pdf.addFileToVFS('DejaVuSans-Oblique.ttf', it);
    pdf.addFont(it ? 'DejaVuSans-Oblique.ttf' : 'DejaVuSans.ttf', sh, 'italic'); pdf.addFont('DejaVuSans-Bold.ttf', sh, 'bolditalic');
  }
  for (let i = 0; i < pages.length; i++) {
    const r = pages[i];
    await step(P); P.done++;
    if (i) pdf.addPage([r.widthMm, r.heightMm], r.widthMm > r.heightMm ? 'landscape' : 'portrait');
    // 18.11 (egasi: «PDF da xaritali varaqlar boʻsh»): Varaqlar rejalaridagi Illustrator qatlamlari (inkscape:groupmode) — ildizda
    // xmlns:inkscape boʻlmasa XML tahlili yiqiladi va svg2pdf boʻsh sahifa chizadi. Nomlar maydoni qoʻshiladi; baribir xato boʻlsa — sahifa rasm sifatida
    const src = pdfHalo(pdfFonts(withNs(r.svg), sh));
    const xd = new DOMParser().parseFromString(src, 'image/svg+xml');
    if (xd.getElementsByTagName('parsererror').length) { const c = await svgCanvas(r.svg, PDF_FALLBACK_PX); pdf.addImage(c.toDataURL('image/jpeg', 0.9), 'JPEG', 0, 0, r.widthMm, r.heightMm); continue; }
    const el = xd.documentElement;
    const host = document.createElement('div'); host.style.cssText = 'position:fixed;left:-99999px;top:0'; host.append(el); document.body.append(host);
    hoshiyaEni(el as unknown as SVGSVGElement, r.widthMm);
    // 18.12: bitta varaqdagi svg2pdf xatosi butun eksportni toʻxtatmasin — oʻsha varaq rasm sifatida
    try { await svg2pdf(el as unknown as Element, pdf, { x: 0, y: 0, width: r.widthMm, height: r.heightMm }); }
    catch (e) { console.warn('PDF: varaq rasm sifatida', e); const c = await svgCanvas(r.svg, PDF_FALLBACK_PX); pdf.addImage(c.toDataURL('image/jpeg', 0.9), 'JPEG', 0, 0, r.widthMm, r.heightMm); }
    finally { host.remove(); }
  }
  return pdf;
}
/**
 * PDF da faqat DejaVu (oʻzbek ʻ ʼ, kirill) bor: har qanday shrift (atribut, style, <style>) DejaVuSans ga; 600+ qalinlik — bold.
 * 20.11: shrift koʻrsatilmagan matn jsPDF ning Times iga tushib «eʼtibor» → «e¼tibor» boʻlardi — ildizga sukut shrift qoʻyiladi.
 */
export function pdfFonts(svg: string, sh = 'DejaVuSans'): string {
  let s = svg.replace(/font-family="[^"]*"/g, `font-family="${sh}"`).replace(/font-family='[^']*'/g, `font-family='${sh}'`)
    .replace(/font-family\s*:\s*[^;"'}]+/g, `font-family:${sh}`)
    .replace(/font-weight="(?:[6-9]00|bolder)"/g, 'font-weight="bold"').replace(/font-weight="[1-5]00"/g, 'font-weight="normal"')
    .replace(/font-weight\s*:\s*(?:[6-9]00|bolder)/g, 'font-weight:bold').replace(/font-weight\s*:\s*[1-5]00/g, 'font-weight:normal');
  s = s.replace(/^(\s*(?:<\?xml[^>]*>\s*)?<svg\b)([^>]*)>/, (m, a, b) => /font-family=/.test(b) ? m : `${a}${b} font-family="${sh}">`);
  return s;
}
/**
 * 22.12 (albom qayta tekshiruvi): svg2pdf `paint-order` ni bilmaydi — oq hoshiya harf USTIDAN chizilib, xarita yozuvlari («Uchastka», metro
 * bekatlari, tuman nomlari) PDF da oʻqilmas oq dogʻga aylanardi. Hoshiyali yozuv ikki qavat qilinadi: ostida hoshiya, ustida matnning oʻzi.
 */
export function pdfHalo(svg: string): string {
  const ikki = (tag: string, at: string, body: string): string => {
    const a = at.replace(/\s*\bpaint-order="[^"]*"/, '');
    return `<${tag}${a.replace(/\s*\bid="[^"]*"/, '')}>${body}</${tag}><${tag}${a.replace(/\s*\bstroke(?:-[a-z]+)?="[^"]*"/g, '')} stroke="none">${body}</${tag}>`;
  };
  return svg.replace(/<text\b([^>]*\bpaint-order="stroke\b[^"]*"[^>]*)>([\s\S]*?)<\/text>/g, (_m, at: string, body: string) => ikki('text', at, body))
    .replace(/<g\b([^>]*\bpaint-order="stroke\b[^"]*"[^>]*)>((?:(?!<\/?g\b)[\s\S])*)<\/g>/g, (_m, at: string, body: string) => ikki('g', at, body));   // parsel yozuvlari (core/sheet.ts)
}
/**
 * 22.12: svg2pdf harflarni matritsa bilan joylaydi, ularning hoshiyasini (stroke) esa matritsasiz chizadi — chizma birligi 1/3 mm boʻlgan albom
 * sahifasida hoshiya uch barobar yoʻgʻon chiqib, qoʻshni yozuvni yopardi («+46,2» ning yarmi). Har yozuvga varaqdagi haqiqiy (mm) eni beriladi.
 */
function hoshiyaEni(root: SVGSVGElement, widthMm: number): void {
  const mm = widthMm / (root.getBoundingClientRect().width || 1);   // ekran pikseli → varaq mm
  for (const t of root.querySelectorAll('text')) {
    const c = getComputedStyle(t), w = parseFloat(c.strokeWidth), m = c.stroke !== 'none' && w > 0 ? t.getScreenCTM() : null;
    if (m) t.style.strokeWidth = String(w * Math.sqrt(Math.abs(m.a * m.d - m.b * m.c)) * mm);
  }
}
async function makePdf(pages: PdfPage[], name: string, P: Prog): Promise<void> {
  const groups = pdfChunks(pages);
  if (groups.length === 1) { const pdf = await renderPdf(pages, P); await step(P); pdf.save(name); return; }
  const parts: ArrayBuffer[] = [];
  for (const g of groups) { parts.push((await renderPdf(g, P)).output('arraybuffer')); await tick(); }
  await step(P);
  const { PDFDocument } = await import('pdf-lib');
  const out = await PDFDocument.create();
  for (let i = 0; i < parts.length; i++) {
    const src = await PDFDocument.load(parts[i]); parts[i] = new ArrayBuffer(0);
    for (const pg of await out.copyPages(src, src.getPageIndices())) out.addPage(pg);
  }
  const bytes = await out.save({ useObjectStreams: true });
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'application/pdf' }));
  const a = document.createElement('a'); a.href = url; a.download = name; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** Bepul PDF: sahifa — rasm (JPEG), belgi piksellarda; matn va vektor yoʻq */
async function makeRasterPdf(pages: PdfPage[], name: string, P: Prog): Promise<void> {
  const { jsPDF } = await import('jspdf');
  const first = pages[0];
  const pdf = new jsPDF({ unit: 'mm', format: [first.widthMm, first.heightMm], orientation: first.widthMm > first.heightMm ? 'landscape' : 'portrait', compress: true });
  for (let i = 0; i < pages.length; i++) {
    const r = pages[i];
    await step(P); P.done++;
    if (i) pdf.addPage([r.widthMm, r.heightMm], r.widthMm > r.heightMm ? 'landscape' : 'portrait');
    const c = wmCanvas(await svgCanvas(r.svg, FREE_PX));
    pdf.addImage(c.toDataURL('image/jpeg', 0.85), 'JPEG', 0, 0, r.widthMm, r.heightMm);
  }
  await step(P);
  pdf.save(name);
}
