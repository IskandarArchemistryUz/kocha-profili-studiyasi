/** 1-qadam, Ukraina loyihasi: uchastka turgan hromadaning aholisi — soni, sanasi va manbasi (stat.uz panelining oʻrnida; core/uaaholi.ts) */
import type { Project } from '../core/doc';
import { centroid } from '../core/geo';
import { HROM_SANA, hromadaIx, hromNom, loadHromada, type Hromada } from '../core/uaaholi';
import { h, fmt } from './dom';
import { tr, tf } from '../i18n';

function qatorlar(q: Hromada | null): (HTMLElement | string)[] {
  if (!q) return [h('span', { class: 't-small', id: 'demoAbroad' }, tr('Bu joy uchun hromada aholisi maʼlumoti yoʻq.'))];
  const li = (id: string, t: string, sub: string, n: number) => h('div', { class: 'li' }, h('span', { class: 'k' }, tr(t), h('span', { class: 'sub' }, sub)), h('span', { class: 'v', id }, n ? `${fmt(n)} ${tr('kishi')}` : '—'));
  const model = q.k !== 1 ? tf('Joyshunos va Bogʻshunosdagi aholi modeli (GHS-POP) shu songa moslangan: × ${k}.', { k: fmt(q.k, 2) })
    : tr(q.n26 ? 'Aholi modeli (GHS-POP) moslanmagan: deklaratsiyalar 2022-yilgi sonning yarmidan kam.' : 'Aholi modeli (GHS-POP) moslanmagan: deklaratsiya maʼlumoti yoʻq.');
  return [
    h('div', { class: 'group' }, h('div', { class: 'li' }, h('span', { class: 'k' }, h('b', {}, hromNom(q)), q.vil ? h('span', { class: 'sub' }, q.vil) : '')),
      li('hromN26', 'Shifokor deklaratsiyalari', `НСЗУ, ${HROM_SANA.n26}`, q.n26), li('hromN22', 'Oxirgi rasmiy son', `Держстат, ${HROM_SANA.n22}`, q.n22)),
    q.yosh ? h('span', { class: 't-small', 'data-izohsiz': '' }, tf('1000 kishidan: 0–5 yosh ${a}, 6–17 yosh ${b}, 60 va undan katta ${c}.', { a: q.yosh[0], b: q.yosh[1], c: q.yosh[2] })) : '',
    h('span', { class: 't-small' }, tr('Deklaratsiya oilaviy shifokor ishlaydigan joyda sanaladi, bu rasmiy aholi soni emas.')),
    h('span', { class: 't-small', id: 'hromModel' }, model)];
}

export function hromadaBox(doc: Project): HTMLElement {
  const c = doc.site?.rings[0]?.length ? centroid(doc.site.rings[0]) : doc.origin, bosh = h('div', { class: 'glabel' }, h('span', {}, tr('Aholi (hromada)')), h('span', {}, 'НСЗУ, Держстат'));
  const box = h('div', { class: 'col', id: 'demoBox' }), chiz = (...x: (HTMLElement | string)[]) => box.replaceChildren(bosh, ...x), ix = hromadaIx();
  if (ix) chiz(...qatorlar(ix.at(c[0], c[1])));
  else { const kut = (t: string) => chiz(h('span', { class: 't-small' }, tr(t))); kut('Yuklanmoqda…'); loadHromada().then(x => chiz(...qatorlar(x.at(c[0], c[1]))), () => kut('Yuklanmadi')); }
  return box;
}
