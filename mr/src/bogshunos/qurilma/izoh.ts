/** Hovli izohlari: loyiha jamoasi bilan bitta oqim (storage/collab.ts). Joyi loyiha koordinatasida yoziladi, shuning uchun izoh Master reja xaritasida ham oʻz joyida turadi. */
import type { LngLat } from '../../core/doc';
import { frame } from '../../core/geo';
import { tr, tf } from '../../i18n';
import { h, toast } from '../../ui/dom';
import { IK, ib } from '../../ui/telefon/qism';
import { tebran } from '../../ui/telefon/barmoq';
import { odamB, qisqa, vaqt } from '../../ui/telefon/odam';
import { teamKey, listComments, addComment, patchComment, listAssign, type Comment, type Person, type TeamRole } from '../../storage/collab';
import { current, check, onAuth } from '../../account/session';
import { loginDialog } from '../../account/login';
import type { XY } from '../types';
import { chetga, ichida } from './model';
import type { BgHost } from './yadro';

export interface HIzoh { c: Comment; x: number; y: number }
export interface Izohlar { sabab(): string; hammasi(): HIzoh[]; ochiq(): HIzoh[]; javoblar(cid: number): Comment[]; odam(): Person[]; yoz(g: [number, number], matn: string, kim: string | null): Promise<number>; javob(cid: number, m: string): Promise<void>; hal(cid: number, b: boolean): Promise<void>; tosiq(): HTMLElement; dispose(): void }
/** Joyshunos ham shu oqimni ishlatadi: unga faqat joy, loyiha va chiqish kerak */
export type IzohHost = Pick<BgHost, 'loyiha' | 'chiqish'> & { site(): { origin: LngLat; boundary: XY[]; name: string } | null };
export function izohlar(H: IzohHost, ozgardi: () => void): Izohlar {
  let sk = '', role: TeamRole = 'comment', me = '', L: Comment[] = [], odam: Person[] = [], sabab = 'kut', tirik = true, n = 0;
  const kadr = () => { const s = H.site(), p = H.loyiha(); return s && p ? { s: frame(s.origin), p: frame(p.origin), b: s.boundary } : null; };
  const hammasi = (): HIzoh[] => { const K = kadr(); if (!K) return []; const r = K.b.flatMap(q => [q[0], q[1]]); return L.flatMap(c => { const a = c.anchor; if (c.parent != null || !a || !Number.isFinite(a.x) || !Number.isFinite(a.y)) return []; const g = K.s.toLocal(K.p.toGeo([a.x!, a.y!])) as XY, u = chetga(r, g[0], g[1]); return ichida(r, g[0], g[1]) || Math.hypot(u[0] - g[0], u[1] - g[1]) < 3 ? [{ c, x: g[0], y: g[1] }] : []; }).sort((a, b) => +!!a.c.resolved - +!!b.c.resolved || b.c.cid - a.c.cid); };
  async function yukla(): Promise<void> {
    const J = H.loyiha(), q = ++n; const qoy = (s: string): void => { if (tirik && q === n) { sabab = s; ozgardi(); } }; if (!J) { qoy('local'); return; }
    try { await check(); if (!current()) { qoy('kirish'); return; } const k = await teamKey(J.id); if ('no' in k) { qoy(k.no); return; } sk = k.sk; const r = await listComments(sk); L = r.items; role = r.role; me = r.me; try { odam = (await listAssign(sk)).people; } catch { odam = []; } qoy(''); } catch { qoy('oflayn'); }
  }
  const ting = onAuth(() => void yukla()); void yukla();
  return {
    sabab: () => sabab, hammasi, ochiq: () => hammasi().filter(q => !q.c.resolved), javoblar: cid => L.filter(c => c.parent === cid), odam: () => odam.filter(p => p.email !== me),
    yoz: async (g, matn, kim) => { const K = kadr()!, p = K.p.toLocal(K.s.toGeo(g)), r = await addComment(sk, { body: matn, anchor: { x: Math.round(p[0] * 10) / 10, y: Math.round(p[1] * 10) / 10, unit: (H.site()?.name ?? '').slice(0, 60) }, assignee: role === 'comment' ? null : kim }); L = [...L, r.comment]; ozgardi(); return r.comment.cid; },
    javob: async (cid, m) => { const r = await addComment(sk, { body: m, parent: cid }); L = [...L, r.comment]; ozgardi(); }, hal: async (cid, b) => { const r = await patchComment(sk, cid, { resolved: b }); L = L.map(c => (c.cid === cid ? r.comment : c)); ozgardi(); },
    tosiq: () => {
      const m: Record<string, [string, string, () => void, string]> = { kirish: [tr('Izoh yozish uchun hisobga kiring'), tr('Hisobga kirish'), () => void loginDialog(), 'bgKir'], local: [tr('Jamoani taklif qilsangiz, izohlar shu yerda boʻladi'), H.loyiha() ? tr('Loyihaga oʻtish') : '', () => H.chiqish(), 'bgUlash'], view: [tr('Havola orqali ochilgan loyihada izohlar koʻrinmaydi. Izoh yozish uchun egasi sizni pochta orqali taklif qilishi kerak.'), '', () => undefined, ''], oflayn: [tr('Internet yoʻq'), tr('Qayta urinish'), () => void yukla(), 'bgQayta'], kut: [tr('Yuklanmoqda…'), '', () => undefined, ''] };
      const [t, b, fn, id] = m[sabab] ?? m.kut; return h('div', { class: 'tel-bosh' }, h('p', {}, t), b ? h('button', { type: 'button', class: 'tel-tg q', id, onclick: fn }, b) : null);
    },
    dispose: () => { tirik = false; ting(); },
  };
}
const xato = (e: unknown): void => { toast((e as Error).message); };
export function izohForma(J: Izohlar, g: [number, number], sarlavha: string, tugadi: (cid: number) => void, m: { soz: string[]; savol: string } = { soz: ['Soya kerak', 'Boshqa joyga suring', 'Oʻrindiq qoʻying'], savol: 'Nima oʻzgarsin?' }): HTMLElement[] {
  const bosh = h('div', { class: 'tel-sr' }, h('h2', {}, sarlavha)); if (J.sabab()) return [bosh, J.tosiq()];
  const kr = h('textarea', { class: 'tel-kirit', id: 'bgIzoh', rows: 2, maxlength: 2000, placeholder: tr(m.savol), 'aria-label': tr('Izoh') }) as HTMLTextAreaElement; let kim: string | null = null;
  const q = h('button', { type: 'button', class: 'tel-tg q', id: 'bgQoldir', disabled: true, onclick: () => { q.disabled = true; void J.yoz(g, kr.value.trim(), kim).then(cid => { tebran(12); tugadi(cid); if (kim) toast(tf('${n} xabar oladi', { n: qisqa(kim) })); }, e => { q.disabled = false; xato(e); }); } }, tr('Qoldirish')) as HTMLButtonElement; kr.oninput = () => { q.disabled = !kr.value.trim(); };
  const od = h('div', { class: 'chtp' }, ...J.odam().map(p => h('button', { type: 'button', class: 'chcp', 'aria-pressed': 'false', onclick: (e: Event) => { kim = kim === p.email ? null : p.email; od.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget && !!kim))); } }, odamB(p.email), qisqa(p.email))));
  return [bosh, kr, h('div', { class: 'chtp' }, ...m.soz.map(s => h('button', { type: 'button', class: 'chcp', onclick: () => { kr.value = tr(s); q.disabled = false; } }, tr(s)))), ...(od.childElementCount ? [h('div', { class: 'tel-guruh' }, tr('Kimga')), od] : []), h('div', { class: 'tel-amal' }, q)];
}
export function izohOqim(J: Izohlar, q: HIzoh, yangila: (yop: boolean) => void): HTMLElement[] {
  const xat = (c: Comment): HTMLElement => h('div', { class: 'tel-xt' }, odamB(c.author), h('div', {}, h('small', {}, `${qisqa(c.author)}, ${vaqt(c.created)}`), h('p', {}, c.body))), kr = h('textarea', { class: 'tel-kirit', rows: 1, maxlength: 2000, placeholder: tr('Javob'), 'aria-label': tr('Javob') }) as HTMLTextAreaElement;
  return [h('div', { class: 'tel-oqim' }, xat(q.c), ...J.javoblar(q.c.cid).map(xat)), h('div', { class: 'tel-yoz' }, kr, ib(IK.yubor, tr('Yuborish'), () => { const m = kr.value.trim(); if (m) void J.javob(q.c.cid, m).then(() => yangila(false), xato); }, { class: 'tel-ib q' })), h('div', { class: 'tel-amal' }, h('button', { type: 'button', class: `tel-tg${q.c.resolved ? '' : ' q'}`, id: 'bgHal', onclick: () => { void J.hal(q.c.cid, !q.c.resolved).then(() => { tebran(12); yangila(true); }, xato); } }, tr(q.c.resolved ? 'Qayta ochish' : 'Hal boʻldi')))];
}
/** xaritadagi izoh nishoni */
export const izohNishon = (q: HIzoh, och: () => void): HTMLElement => h('div', { class: 'tel-ns' }, h('i'), h('button', { type: 'button', class: 'bgns', 'aria-label': tf('${n} izohi', { n: qisqa(q.c.author) }), onclick: och }, odamB(q.c.author)));
