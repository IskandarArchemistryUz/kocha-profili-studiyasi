/**
 * Telefonda «Yordamchi» (23.12, egasi: iPhone ichida ham boʻlsin): muharrirning oʻz paneli (agent/buyruq/panel) varaqda turadi, bu yerda faqat joyi.
 * Taklif chiqqanda varaq pastga tushadi: chizma ochiladi, varaqda «Hozir / Taklif» va «Batafsil» qoladi. Reja faqat paneldagi «Qoʻllash» bilan oʻzgaradi.
 */
import './yordamchi.css';
import { h } from '../dom';
import { tr } from '../../i18n';
import type { Result } from '../../norms/rules';
import type { Varaq } from './qism';

type Joyi = NonNullable<Result['where']>;
/** Muharrir tomoni: panel shu yerdan olinadi */
export interface YordamchiHost {
  /** Panelni `joy` ga qoʻyib ochadi, «Hozir / Taklif» `pill` ga qoʻyiladi. true — javob kutayotgan taklif bor */
  mount(joy: HTMLElement, pill: HTMLElement, o: { /** taklif chiqdi yoki yopildi */ taklif(bor: boolean): void; /** chetlanish joyini koʻrsatish */ joyi(w: Joyi): void }): boolean;
  dispose(): void;
  /** chizmada bosilgan bino: buyruq shunga beriladi; null — tanlov olinadi */
  tanla(id: string | null): void;
  /** loyihani oʻzgartirish huquqi bormi (izohchi va koʻrish havolasida tugma chiqmaydi) */
  huquq(): Promise<boolean>;
}
interface Joy {
  v: Varaq; tugma: HTMLElement; sarl(): HTMLElement; tg(matn: string, fn: () => void, x: Record<string, string>): HTMLButtonElement;
  /** uchastkani varaq ustidagi ochiq qismga sigʻdirish; keng — chetdagi yozuvlar ham sigʻsin */
  kamera(n: number, keng?: boolean): void; joyi(w: Joyi): void;
}
export interface Yordamchi { och(): void; yop(): void; balandlik(b: number): void }

const YARIM = 0.56, TOLA = 0.94, PAST = 92;
export function yordamchi(H: YordamchiHost, o: Joy): Yordamchi {
  const joy = h('div', { class: 'tel-yr' }), pill = h('div', { class: 'tel-yr-p' });
  const kor = o.tg(tr('Batafsil'), () => { const past = o.v.bal() > PAST + 8; o.v.bor(past ? 0 : 1); o.kamera(past ? PAST : YARIM, true); }, { id: 'telTaklifKor' });
  let ochiq = false, bor: boolean | null = null;
  const chiz = (t: boolean, qayta = false): void => {
    if (!ochiq || t === bor) return; bor = t; joy.toggleAttribute('data-taklif', t);
    if (!t) { o.v.qoy([o.sarl(), joy], [YARIM, TOLA]); o.kamera(YARIM); return; }
    o.v.qoy([h('div', { class: 'tel-sr' }, pill, kor), joy], [PAST, YARIM, TOLA], qayta ? 1 : 0); o.kamera(qayta ? YARIM : PAST, true);
  };
  // yozish boshlansa maydon klaviatura ustida qolishi uchun varaq toʻliq ochiladi
  joy.addEventListener('focusin', e => { if (e.target instanceof HTMLTextAreaElement) o.v.bor(bor ? 2 : 1); });
  void H.huquq().then(b => { o.tugma.hidden = !b; });
  return {
    och: () => { bor = null; const t = H.mount(joy, pill, { taklif: chiz, joyi: w => { if (ochiq) { o.v.bor(0); o.joyi(w); } } }); ochiq = true; chiz(t, true); },
    yop: () => { if (!ochiq) return; ochiq = false; H.dispose(); },
    balandlik: b => { const s = tr(b > PAST + 60 ? 'Chizma' : 'Batafsil'); if (kor.textContent !== s) kor.textContent = s; },
  };
}
