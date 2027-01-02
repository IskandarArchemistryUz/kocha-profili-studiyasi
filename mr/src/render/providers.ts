/**
 * Render studiyasi — tugmalar roʻyxati va holat. 13.11.2026 (Render 1-bosqich): «Oʻz kalitim» (BYOK) olib tashlandi —
 * provayder, model va API kaliti yoʻq; render serverda (fal.ai, markaziy kalit), tanga bilan. Soʻrov matni ham serverda
 * yigʻiladi (server/src/render/prompt.js) — bu yerda faqat tugma identifikatorlari va ularning nomi.
 * Eski «kps_air» kaliti (bino.html, muharrir.html) bu sahifada oʻqilmaydi va yozilmaydi.
 */
import type { Engine } from './api';

/** Uslublar: id → nom (id lar server prompt.js STYLE bilan bir xil) */
export const STY: [string, string][] = [
  ['foto', 'Fotorealistik kunduz'], ['oltin', 'Oltin soat'], ['kech', 'Kechki chiroqlar'], ['qish', 'Qish'],
  ['toshkent', 'Toshkent ruhida'], ['akvarel', 'Akvarel eskiz'], ['maket', 'Oq maket (fotosi)'], ['diagramma', 'Diagramma'],
  /* 18.11 (PR-U): grafik uslublar va koʻkalamzorlashtirish */
  ['yashil', 'Koʻkalamzorlashtirish'], ['kollaj', 'Kollaj'], ['ruchka', 'Ruchka chizmasi'], ['chiziq', 'Chiziqli grafika'], ['qogoz', 'Qogʻoz maket'],
  /* 16.12 (AI for Architecture tahlili, NB3 sinovi): 4 foto uslub va kesim grafikasi (oq poché) */
  ['bulut', 'Bulutli kun'], ['kino', 'Kino minimal'], ['tanlov', 'Tanlov renderi'], ['jurnal', 'Jurnal surati'], ['poche', 'Kesim grafikasi'],
];
/** Uslublar guruhi: rasm (foto) va grafika — panelda ikki qator sarlavha bilan */
export const STY_GROUPS: [string, string[]][] = [
  ['Foto', ['foto', 'oltin', 'kech', 'qish', 'toshkent', 'yashil', 'bulut', 'kino', 'tanlov', 'jurnal']],
  ['Grafik uslublar', ['akvarel', 'ruchka', 'chiziq', 'kollaj', 'diagramma', 'maket', 'qogoz', 'poche']],
];
/** 16.12: rakurslar toʻplami — kamera oʻzgaradi, loyiha geometriyasi qoladi (server VIEW bilan bir xil id) */
export type View = 'dron' | 'detal' | 'ichkari';
export const VIEWS: [View, string][] = [['dron', 'Dron'], ['detal', 'Fasad detali'], ['ichkari', 'Ichkaridan tashqariga']];
/** Nima tasvirlangan */
export type Subject = 'reja' | 'bino' | 'kocha' | 'kesim' | 'joy' | 'interyer' | 'eskiz';
export const SUBJECTS: [Subject, string][] = [['reja', 'Master reja'], ['bino', 'Bitta bino'], ['kocha', 'Koʻcha'], ['kesim', 'Koʻcha kesimi'], ['joy', 'Aksonometriya'], ['interyer', 'Interyer'], ['eskiz', 'Eskiz / qoʻl chizma']];
/** Asosga sodiqlik */
export type Fidelity = 'qatiy' | 'muvozanat' | 'erkin';
export const FIDELITY: [Fidelity, string][] = [['qatiy', 'Qatʼiy'], ['muvozanat', 'Muvozanat'], ['erkin', 'Erkin']];
/** Referens rasm roli */
export type RefRole = 'uslub' | 'material' | 'yorugik' | 'kontekst' | 'odamlar';
export const ROLES: [RefRole, string][] = [['uslub', 'Uslub'], ['material', 'Material'], ['yorugik', 'Yorugʻlik'], ['kontekst', 'Kontekst'], ['odamlar', 'Odamlar']];

/* 20.11 (PR-P): tizim personajlari — AI bilan yasalgan, real shaxs emas. Har biri 4 holatli varaq (old, yon, orqa, 3/4 yurish), 3 fasl.
   Fayllar: mr/public/personajlar/<id>[_yoz|_qish].webp (1536×768) → app/personajlar/ */
export type Fasl = 'bahor' | 'yoz' | 'qish';
export const FASLLAR: [Fasl, string][] = [['bahor', 'Bahor–kuz'], ['yoz', 'Yoz'], ['qish', 'Qish']];
export const PERSONAS: [string, string][] = [
  ['erkak', 'Erkak'], ['ayol', 'Ayol'], ['bola-ogil', 'Oʻgʻil bola'], ['bola-qiz', 'Qiz bola'],
  ['ota', 'Ota'], ['ona', 'Ona'], ['talaba-qiz', 'Talaba qiz'], ['talaba-yigit', 'Talaba yigit'],
  ['otaxon', 'Otaxon'], ['kampir', 'Keksa ayol'], ['velosipedchi', 'Velosipedchi'], ['ofis', 'Ofis xodimi'], ['bozor', 'Bozorga ketayotgan ayol'],
];
/** Tayyor guruhlar — bir bosishda bir nechta personaj (referenslar chegarasi 4) */
export const PERSONA_GROUPS: [string, string[]][] = [['Oila', ['ota', 'ona', 'bola-ogil', 'bola-qiz']], ['Keksa juftlik', ['otaxon', 'kampir']]];
export const personaSrc = (id: string, f: Fasl): string => `personajlar/${id}${f === 'bahor' ? '' : `_${f}`}.webp`;
/** Uslubga qarab standart fasl: «Qish» uslubi → qishki kiyim */
export const faslFor = (sty: string): Fasl => (sty === 'qish' ? 'qish' : 'bahor');

export interface RenState { sty: string; extra: string; fid: Fidelity; subj: Subject; n: number; engine: Engine; plus?: boolean }
const KEY = 'ren-state';
const ENG: Engine[] = ['fast', 'pro', 'pro4k', 'nbpro', 'nb3', 'qwen', 'kontext', 'seedream5', 'gptimg'];
export function loadState(): RenState {
  const s: RenState = { sty: 'foto', extra: '', fid: 'qatiy', subj: 'reja', n: 1, engine: 'pro' };
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) Object.assign(s, JSON.parse(raw));
    else {   // birinchi ochilish: eski sozlamalardan faqat tugmalar (kalit va provayder — yoʻq)
      const o = JSON.parse(localStorage.getItem('kps_air') || '{}') as Partial<RenState> & { keep?: boolean };
      for (const k of ['sty', 'extra', 'subj', 'n'] as const) if (o[k] != null) (s as unknown as Record<string, unknown>)[k] = o[k];
      s.fid = o.fid ?? (o.keep === false ? 'muvozanat' : 'qatiy');
    }
  } catch { /* */ }
  if (!ENG.includes(s.engine)) s.engine = 'pro';
  if (![1, 2, 4].includes(s.n)) s.n = 1;
  if (!FIDELITY.some(f => f[0] === s.fid)) s.fid = 'qatiy';
  if (!SUBJECTS.some(f => f[0] === s.subj)) s.subj = 'reja';
  if (s.sty && !STY.some(f => f[0] === s.sty)) s.sty = 'foto';
  return s;
}
/** 21.11 (realizm sinovi, egasi tasdiqladi): «Foto+» = Pro/Tez render + «Ijodiy» ×2 kattalashtirish ketma-ket.
 *  Faqat foto uslublarida (grafik uslublarda Clarity rasmni fotoga tortadi) */
export const PLUS_ENGINES: Engine[] = ['fast', 'pro'];
export const plusFor = (s: RenState): boolean => !!s.plus && PLUS_ENGINES.includes(s.engine) && (!s.sty || (STY_GROUPS[0][1].includes(s.sty)));
export function saveState(s: RenState): void { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* */ } }

export interface Img { url: string; w: number; h: number }
/** Rasm: uzun tomoni max px, JPEG, oq fon (Chizmadon varagʻi, referens eskizi) */
export function shrink(src: string, max = 1536, type = 'image/jpeg'): Promise<Img> {
  return new Promise((ok, no) => {
    const im = new Image();
    if (/^https?:/.test(src)) im.crossOrigin = 'anonymous';   // R2 havolasi — kanvas «ifloslanmasin»
    im.onload = () => { const k = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
      const x = c.getContext('2d')!; x.imageSmoothingQuality = 'high'; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height); ok({ url: c.toDataURL(type, 0.92), w: c.width, h: c.height }); };
    im.onerror = () => no(new Error('rasm ochilmadi')); im.src = src;
  });
}
