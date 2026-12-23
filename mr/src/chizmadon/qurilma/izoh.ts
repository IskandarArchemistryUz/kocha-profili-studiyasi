/** Albom izohlari: loyiha jamoasi bilan bitta oqim (storage/collab.ts). Joyi — joy.ts; varaq raqami oʻzgarsa ham izoh oʻz varagʻida qoladi. */
import { tr, tf } from '../../i18n';
import { h, toast } from '../../ui/dom';
import { ib } from '../../ui/telefon/qism';
import { tebran, type Nq } from '../../ui/telefon/barmoq';
import { odamB, qisqa, vaqt } from '../../ui/telefon/odam';
import { teamKey, listComments, addComment, patchComment, listAssign, type Comment, type Person, type TeamRole } from '../../storage/collab';
import { current, check, onAuth } from '../../account/session';
import { loginDialog } from '../../account/login';
import { joyOqi, joyYoz, kalitQisqa, type VaraqJoy } from './joy';
import { IK, type ChzHost } from './umumiy';

export interface VIzoh { c: Comment; j: VaraqJoy; i: number }
export type Sabab = 'kut' | 'kirish' | 'local' | 'view' | 'oflayn' | '';
export interface Izohlar { sabab(): Sabab; hammasi(): VIzoh[]; ochiq(): VIzoh[]; varaqda(i: number): VIzoh[]; javoblar(cid: number): Comment[]; odam(): Person[]; men(): string; yoz(i: number, u: number, v: number, matn: string, kim: string | null): Promise<number>; javob(cid: number, matn: string): Promise<void>; hal(cid: number, b: boolean): Promise<void>; yukla(): Promise<void>; tosiq(): HTMLElement; dispose(): void }
export function izohlar(H: ChzHost, ozgardi: () => void): Izohlar {
  let sk = '', role: TeamRole = 'comment', me = '', L: Comment[] = [], odam: Person[] = [], sabab: Sabab = 'kut', tirik = true, n = 0;
  const topVaraq = (j: VaraqJoy): number => { for (let i = 0; i < H.soni(); i++) if (kalitQisqa(H.varaq(i).kalit) === j.k) return i; return -1; };
  const hammasi = (): VIzoh[] => L.flatMap(c => { const j = c.parent == null ? joyOqi(c.anchor?.unit) : null; return j ? [{ c, j, i: topVaraq(j) }] : []; }).sort((a, b) => +!!a.c.resolved - +!!b.c.resolved || b.c.cid - a.c.cid);
  const ol = async (): Promise<void> => { const r = await listComments(sk); L = r.items; role = r.role; me = r.me; };
  async function yukla(): Promise<void> {
    const J = H.jamoa(), q = ++n; const qoy = (s: Sabab): void => { if (tirik && q === n) { sabab = s; ozgardi(); } };
    if (!J) { qoy('local'); return; }
    try { await check(); if (!current()) { qoy('kirish'); return; } const k = await teamKey(J.id); if ('no' in k) { qoy(k.no); return; } sk = k.sk; await ol(); try { odam = (await listAssign(sk)).people; } catch { odam = []; } qoy(''); } catch { qoy('oflayn'); }
  }
  const ting = onAuth(() => void yukla()); void yukla();
  return {
    sabab: () => sabab, hammasi, ochiq: () => hammasi().filter(q => q.i >= 0 && !q.c.resolved), varaqda: i => hammasi().filter(q => q.i === i), javoblar: cid => L.filter(c => c.parent === cid), odam: () => odam.filter(p => p.email !== me), men: () => me,
    yoz: async (i, u, v, matn, kim) => { const r = await addComment(sk, { body: matn, anchor: { unit: joyYoz(i + 1, H.varaq(i).kalit, u, v) }, assignee: role === 'comment' ? null : kim }); L = [...L, r.comment]; ozgardi(); return r.comment.cid; },
    javob: async (cid, matn) => { const r = await addComment(sk, { body: matn, parent: cid }); L = [...L, r.comment]; ozgardi(); },
    hal: async (cid, b) => { const r = await patchComment(sk, cid, { resolved: b }); L = L.map(c => (c.cid === cid ? r.comment : c)); ozgardi(); },
    yukla,
    tosiq: () => {
      const m: Record<string, [string, string, () => void, string]> = { kirish: [tr('Izoh yozish uchun hisobga kiring'), tr('Hisobga kirish'), () => void loginDialog(), 'chzKir'], local: [tr('Jamoani taklif qilsangiz, izohlar shu yerda boʻladi'), tr('Ulashish'), () => void H.jamoa()?.ulash().then(yukla), 'chzUlash'], view: [tr('Havola orqali ochilgan loyihada izohlar koʻrinmaydi. Izoh yozish uchun egasi sizni pochta orqali taklif qilishi kerak.'), '', () => undefined, ''], oflayn: [tr('Internet yoʻq'), tr('Qayta urinish'), () => void yukla(), 'chzQayta'], kut: [tr('Yuklanmoqda…'), '', () => undefined, ''] };
      const [t, b, fn, id] = m[sabab] ?? m.kut; return h('div', { class: 'tel-bosh' }, h('p', {}, t), b ? h('button', { type: 'button', class: 'tel-tg q', id, onclick: fn }, b) : null);
    },
    dispose: () => { tirik = false; ting(); },
  };
}

const tg = (t: string, fn: () => void, id: string, asos: boolean): HTMLButtonElement => h('button', { type: 'button', class: `tel-tg${asos ? ' q' : ''}`, id, onclick: fn }, t);
/** izoh yozish: matn, tez iboralar, kimga. sukut — matn yozilmasa shu ketadi (qalam belgisi) */
export function izohForma(J: Izohlar, i: number, u: Nq, tugadi: (cid: number) => void, sukut = '', ekstra: HTMLElement | null = null): HTMLElement[] {
  const kr = h('textarea', { class: 'tel-kirit', id: 'chzIzoh', rows: 3, maxlength: 2000, placeholder: tr('Nimani tuzatish kerak?'), 'aria-label': tr('Izoh') }) as HTMLTextAreaElement; let kim: string | null = J.odam()[0]?.email ?? null;
  const od = h('div', { class: 'chtp' }, ...J.odam().map(p => h('button', { type: 'button', class: 'chcp', 'aria-pressed': String(p.email === kim), onclick: (e: Event) => { kim = kim === p.email ? null : p.email; od.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget && !!kim))); } }, odamB(p.email), qisqa(p.email))));
  const tz = h('div', { class: 'chtp' }, ...['Masshtabni tekshiring', 'Yozuv mayda', 'Raqam eskirgan'].map(s => h('button', { type: 'button', class: 'chcp', onclick: () => { kr.value = tr(s); q.disabled = false; } }, tr(s))));
  const q = tg(tr('Qoldirish'), () => { q.disabled = true; void J.yoz(i, u.x, u.y, kr.value.trim() || sukut, kim).then(cid => { tebran(12); tugadi(cid); if (kim) toast(tf('${n} xabar oladi', { n: qisqa(kim) })); }, e => { q.disabled = false; toast((e as Error).message); }); }, 'chzQoldir', true); q.disabled = !sukut; kr.oninput = () => { q.disabled = !kr.value.trim() && !sukut; };
  return [kr, tz, ekstra, od.childElementCount ? h('div', { class: 'tel-guruh' }, tr('Kimga')) : null, od.childElementCount ? od : null, h('div', { class: 'tel-amal' }, q)].filter((x): x is HTMLElement => !!x);
}
/** izoh va javoblari; yangila(true) — hal boʻldi, yopilsin */
export function izohOqim(J: Izohlar, q: VIzoh, yangila: (yop: boolean) => void): HTMLElement[] {
  const xat = (c: Comment): HTMLElement => h('div', { class: 'tel-xt' }, odamB(c.author), h('div', {}, h('small', {}, `${qisqa(c.author)}, ${vaqt(c.created)}`), h('p', {}, c.body))), kr = h('textarea', { class: 'tel-kirit', rows: 1, maxlength: 2000, placeholder: tr('Javob'), 'aria-label': tr('Javob') }) as HTMLTextAreaElement, xato = (e: unknown): void => { toast((e as Error).message); };
  return [h('div', { class: 'tel-oqim' }, xat(q.c), ...J.javoblar(q.c.cid).map(xat)), h('div', { class: 'tel-yoz' }, kr, ib(IK.yubor, tr('Yuborish'), () => { const m = kr.value.trim(); if (m) void J.javob(q.c.cid, m).then(() => yangila(false), xato); }, { class: 'tel-ib q' })), h('div', { class: 'tel-amal' }, tg(tr(q.c.resolved ? 'Qayta ochish' : 'Hal boʻldi'), () => { void J.hal(q.c.cid, !q.c.resolved).then(() => { tebran(12); yangila(true); }, xato); }, 'chzHal', !q.c.resolved))];
}
