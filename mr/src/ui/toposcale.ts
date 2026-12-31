import { MAX_XY_SCALE, MIN_XY_SCALE } from '../core/topo';
import { h, fmt } from './dom';
import { tr } from '../i18n';

/** Sonli kiritishda kursorni yoʻqotmaslik uchun maydonlarni sudrash paytida almashtirmaymiz. */
export function scalePanel(manual: boolean, unlocked: boolean, allow: (on: boolean) => void, apply: (scale: number) => void) {
  const size = h('b', { id: 'tfSize' });
  const pct = h('input', { id: 'tfScale', class: 'tf-num', type: 'number', step: 'any',
    min: 100 * MIN_XY_SCALE, max: 100 * MAX_XY_SCALE, disabled: !manual || !unlocked, 'aria-label': tr('Masshtab, %') });
  let current = '';
  const sync = (k: number, w: number, h: number) => {
    size.textContent = fmt(w * k, 2) + ' × ' + fmt(h * k, 2) + ' ' + tr('m');
    current = String(+(100 * k).toFixed(3));
    if (pct !== document.activeElement) pct.value = current;
  };
  pct.oninput = () => { if (pct.validity.valid && pct.value) apply(pct.valueAsNumber / 100); };
  pct.onblur = () => { pct.value = current; };
  const toggle = h('input', { type: 'checkbox', id: 'tfUnlock', checked: unlocked });
  toggle.onchange = () => allow(toggle.checked);
  const panel = h('div', { class: 'tf-grp tf-adjust' },
    h('div', { class: 'tf-xy' }, h('b', {}, tr('Chizma oʻlchami')), size),
    h('div', { class: 'tf-xy' }, manual ? h('label', { class: 'tf-free' }, toggle, tr('Masshtabni ochish')) : tr('Masshtab, %'),
      h('span', { class: 'tf-pct' }, pct, '%')));
  if (manual && unlocked) {
    const input = (id: string, label: string) => h('input', { id, type: 'number', min: 0, step: 'any', class: 'tf-num', 'aria-label': label });
    const ref = input('tfRef', tr('Faylda, m')), real = input('tfReal', tr('Aslida, m'));
    const message = h('div', { class: 'tf-note', role: 'status' });
    const submit = h('button', { type: 'button', id: 'tfRatio', class: 'btn btn-sm' }, tr('Qoʻllash'));
    submit.onclick = () => {
      const a = ref.valueAsNumber, b = real.valueAsNumber, k = b / a;
      if (!(a > 0 && b > 0 && k >= MIN_XY_SCALE && k <= MAX_XY_SCALE)) {
        message.textContent = tr('Ikkala uzunlikni metrda kiriting. Masshtab 1–10 000 % oraligʻida.');
        return;
      }
      apply(k);
      message.textContent = fmt(a, 2) + ' → ' + fmt(b, 2) + ' ' + tr('m');
    };
    panel.append(h('div', { class: 'tf-xy' }, h('p', { class: 'tf-note' }, tr('Yashil burchakni torting. Qarshi burchak joyida qoladi.')),
      h('button', { type: 'button', class: 'btn btn-sm', id: 'tfScaleOne', onclick: () => apply(1) }, '100 %')),
      h('details', { class: 'tf-bylen' }, h('summary', {}, tr('Maʼlum masofa boʻyicha')),
        h('div', { class: 'tf-ratio' }, h('label', {}, tr('Faylda, m'), ref), h('label', {}, tr('Aslida, m'), real), submit), message));
  }
  if (unlocked) panel.append(h('p', { class: 'tf-note' }, tr('Faqat reja masshtabi oʻzgaradi. Balandliklar saqlanadi, nishablar oʻzgarishi mumkin.')));
  return { panel, sync };
}
