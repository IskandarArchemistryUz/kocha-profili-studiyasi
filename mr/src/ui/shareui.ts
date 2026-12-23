/**
 * «Ulashish» oynasi (01.12.2026, jamoa ishi). Egasi: pochta orqali taklif (izohchi | muharrir), aʼzolar roʻyxati, koʻrish havolasi.
 * Ulashilgan loyihada (aʼzo yoki havola) — kim ulashgani, rol va «Loyihadan chiqish».
 * Uslub — chzsend / cloudui oynalari bilan bir xil (yengil, bitta ustun). Matnlar textContent bilan — HTML sifatida chiqmaydi.
 * 18.12 (1-bosqich prototipi): taklif pochta yoki telefon raqami bilan; telefon aʼzoga xat ketmaydi — «Telegramda yuborish»;
 * havola ikki rejimda: «Faqat koʻrish» yoki «Buyurtmachi: koʻrish, izoh va maʼqullash».
 */
import { tr, tf } from '../i18n';
import { kutYoz } from './kolba';
import { injectCss } from './chzsend';
import { getLink, moveToCloud } from '../storage/cloud';
import { getVia, dropVia } from '../storage/via';
import { shareState, addMember, removeMember, setLink, leave, memberUrl, linkUrl, isPhone, telegramShare, type ShareState, type MemberRole, type LinkMode } from '../storage/share';
import { current as currentUser, check as checkAuth } from '../account/session';
import { loginDialog } from '../account/login';
import { fmtPhone } from './teamui';

const CSS = `
.shr{width:min(480px,100%);max-height:min(86vh,720px);overflow:auto}
.shr .row{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.shr input[type=email],.shr input[type=text],.shr select{font:inherit;color:var(--fg);background:var(--bg);border:1px solid var(--ln);border-radius:10px;height:36px;padding:0 10px;min-width:0}
.shr input[type=email],.shr input[type=text]{flex:1 1 180px}
.shr a.shr-b{display:inline-flex;align-items:center;text-decoration:none;color:inherit}
.shr a.shr-b.tg{background:#2aabee;border-color:#2aabee;color:#fff}
.shr .seg2{display:flex;gap:4px;flex-wrap:wrap}
.shr .seg2 label{display:flex;gap:6px;align-items:center;border:1px solid var(--ln);border-radius:10px;padding:6px 10px;font-size:12.5px;cursor:pointer}
.shr .seg2 label:has(input:checked){border-color:var(--fg);background:var(--hi)}
.shr .ph{font-size:11px;color:var(--mut);border:1px solid var(--ln);border-radius:6px;padding:0 5px;flex:none}
.shr input:focus-visible,.shr select:focus-visible,.shr-b:focus-visible{outline:2px solid var(--fg);outline-offset:1px}
.shr-b{all:unset;box-sizing:border-box;cursor:pointer;height:36px;padding:0 14px;border-radius:10px;border:1px solid var(--ln);font-size:13px;white-space:nowrap}
.shr-b:hover{background:var(--hi)}
.shr-b.pri{background:var(--fg);color:var(--bg);border-color:var(--fg)}
.shr-b[disabled]{opacity:.5;cursor:default}
.shr-b.x{height:28px;padding:0 8px;border:0;color:var(--mut)}
.shr h3{margin:10px 0 0;font-size:13px;font-weight:600}
.shr ul{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px}
.shr li{display:flex;gap:8px;align-items:center}
.shr li>span{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.shr li select{height:30px}
.shr .note{color:var(--mut);font-size:12.5px;margin:0}
.shr .err{color:#b3261e;font-size:12.5px;margin:0}
[data-theme=dark] .shr .err{color:#ff8a80}`;
let cssOn = false;
function css(): void { injectCss(); if (cssOn || typeof document === 'undefined') return; cssOn = true; const s = document.createElement('style'); s.textContent = CSS; document.head.append(s); }

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Record<string, string> = {}, ...kids: (Node | string)[]): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag); for (const [k, v] of Object.entries(props)) if (k === 'class') e.className = v; else e.setAttribute(k, v); e.append(...kids); return e;
};
const btn = (id: string, text: string, cls = ''): HTMLButtonElement => { const b = el('button', { type: 'button', id, class: `shr-b ${cls}`.trim() }, text); return b; };
const roleName = (r: string): string => tr(r === 'edit' ? 'Muharrir' : r === 'view' ? 'Faqat koʻrish' : 'Izohchi');
const roleSel = (id: string, v: MemberRole, label: string): HTMLSelectElement => {
  const s = el('select', { id, 'aria-label': label });
  for (const r of ['comment', 'edit'] as MemberRole[]) { const o = el('option', { value: r }, roleName(r)); o.selected = r === v; s.append(o); }
  return s;
};
async function copy(text: string): Promise<boolean> { try { await navigator.clipboard.writeText(text); return true; } catch { return false; } }

/**
 * @param doc     ochiq loyiha (id, nom)
 * @param onCloud loyiha shu oynada bulutga koʻchirilgandan keyin (muharrir sinxronni qayta ulaydi)
 * @returns 'left' — aʼzo loyihadan chiqdi (chaqiruvchi loyihalar sahifasiga qaytaradi)
 */
export function shareDialog(doc: { id: string; name: string }, onCloud?: () => void): Promise<'left' | null> {
  css();
  return new Promise(done => {
    const back = el('div', { class: 'chzs-back' });
    const box = el('div', { class: 'chzs shr', role: 'dialog', 'aria-modal': 'true', id: 'shareDlg', 'aria-label': tr('Ulashish') });
    const body = el('div', { style: 'display:flex;flex-direction:column;gap:10px' });
    const close = el('button', { type: 'button', class: 'chzs-x', id: 'shareClose' }, tr('Yopish'));
    box.append(el('h2', {}, tr('Ulashish')), el('p', {}, doc.name), body, close);
    back.append(box); document.body.append(back);
    let out: 'left' | null = null;
    const end = () => { document.removeEventListener('keydown', key); back.remove(); done(out); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') end(); };
    document.addEventListener('keydown', key);
    close.onclick = end; back.addEventListener('mousedown', e => { if (e.target === back) end(); });
    const show = (...n: (Node | string)[]) => body.replaceChildren(...n);
    const fail = (e: unknown) => el('p', { class: 'err', role: 'alert' }, (e as Error)?.message || tr('Server xatosi'));

    /* aʼzo yoki havola bilan ochilgan loyiha */
    async function member(): Promise<boolean> {
      const v = await getVia(doc.id); if (!v) return false;
      const who = v.owner ? tf('Bu loyihani ${o} siz bilan ulashgan.', { o: v.owner }) : tr('Bu loyiha havola orqali ochilgan.');
      const kids: (Node | string)[] = [el('p', { class: 'note', id: 'shareWho' }, who), el('p', { class: 'note', id: 'shareRole' }, `${tr('Rolingiz')}: ${roleName(v.role)}`),
        el('p', { class: 'note' }, tr(v.role === 'edit' ? 'Oʻzgarishlaringiz egasining loyihasiga saqlanadi. Bir vaqtda ikki kishi oʻzgartirsa, keyingi saqlagan odamdan qaysi nusxa qolishi soʻraladi.' : 'Oʻzgarishlaringiz saqlanmaydi — loyiha har ochilganda egasining oxirgi nusxasi yuklanadi.'))];
      if (v.sk) {
        const b = btn('shareLeave', tr('Loyihadan chiqish'));
        b.onclick = async () => {
          if (!confirm(tr('Loyihadan chiqasizmi? Qayta kirish uchun egasi sizni yana taklif qilishi kerak.'))) return;
          b.disabled = true;
          try { await leave(v.sk!); await dropVia(doc.id); out = 'left'; end(); } catch (e) { b.disabled = false; body.append(fail(e)); }
        };
        kids.push(el('div', { class: 'row' }, b));
      }
      show(...kids); return true;
    }

    /* egasi */
    function owner(st: ShareState, msg?: Node): void {
      const email = el('input', { type: 'text', id: 'shareEmail', placeholder: tr('ism@pochta.uz yoki +998 90 123 45 67'), autocomplete: 'email', 'aria-label': tr('Pochta yoki telefon raqami') });
      const role = roleSel('shareRoleNew', 'comment', tr('Rol'));
      const add = btn('shareAdd', tr('Taklif qilish'), 'pri');
      const run = async (fn: () => Promise<ShareState>, ok?: (s: ShareState) => Node | undefined) => {
        add.disabled = true;
        try { const s = await fn(); owner(s, ok?.(s)); } catch (e) { add.disabled = false; body.querySelector('.err')?.remove(); body.prepend(fail(e)); }
      };
      const invite = () => { const v = email.value.trim(); if (!v) { email.focus(); return; }
        void run(() => addMember(doc.id, v, role.value as MemberRole), s => {
          if (s.invited) return el('p', { class: 'note', id: 'shareMsg', role: 'status' }, tf('${e} ga taklif xati yuborildi.', { e: v.toLowerCase() }));
          const added = s.members.at(-1)?.email ?? v;
          // telefon yoki xat ketmagan: havolani Telegramda yuborish (shu raqam bilan kirganda loyiha ochiladi)
          const box = el('div', { class: 'row', id: 'shareMsg', role: 'status' }, el('p', { class: 'note', style: 'flex:1 1 200px' }, tf('${e} qoʻshildi. Havolani unga Telegramda yuboring — u shu raqam (pochta) bilan kirganda loyiha ochiladi.', { e: added })));
          if (s.sk) box.append(el('a', { class: 'shr-b tg', id: 'shareTg', href: telegramShare(memberUrl(s.sk), tf('«${n}» loyihasiga taklif — Archemistry Lab', { n: doc.name })), target: '_blank', rel: 'noopener' }, tr('Telegramda yuborish')));
          return box;
        }); };
      add.onclick = invite; email.addEventListener('keydown', e => { if (e.key === 'Enter') invite(); });
      const list = el('ul', { id: 'shareMembers' });
      for (const m of st.members) {
        const rs = roleSel('', m.role, tf('${e} roli', { e: m.email })); rs.dataset.member = m.email;
        rs.onchange = () => void run(() => addMember(doc.id, m.email, rs.value as MemberRole));
        const x = btn('', '×', 'x'); x.dataset.remove = m.email; x.title = tr('Jamoadan chiqarish'); x.setAttribute('aria-label', tf('${e} ni jamoadan chiqarish', { e: m.email }));
        x.onclick = () => { if (confirm(tf('${e} jamoadan chiqarilsinmi?', { e: m.email }))) void run(() => removeMember(doc.id, m.email)); };
        const name = el('span', {}, isPhone(m.email) ? fmtPhone(m.email) : m.email); name.title = m.email;
        list.append(el('li', {}, name, isPhone(m.email) ? el('span', { class: 'ph' }, tr('telefon')) : '', rs, x));
      }
      const kids: (Node | string)[] = [];
      if (msg) kids.push(msg);
      kids.push(el('div', { class: 'row' }, email, role, add),
        el('p', { class: 'note' }, tr('Izohchi koʻradi va izoh yozadi. Muharrir loyihani oʻzgartira oladi — navbat bilan, bir vaqtda emas.')));
      if (st.members.length) {
        kids.push(el('h3', {}, tf('Jamoa · ${n} / ${m}', { n: st.members.length, m: st.limits?.members ?? 20 })), list);
        if (st.sk) { const u = memberUrl(st.sk); const c = btn('shareCopySk', tr('Jamoa havolasini nusxalash'));
          c.onclick = async () => { c.textContent = await copy(u) ? tr('Nusxalandi') : u; };
          const tg = el('a', { class: 'shr-b', id: 'shareTgSk', href: telegramShare(u, tf('«${n}» loyihasiga taklif — Archemistry Lab', { n: doc.name })), target: '_blank', rel: 'noopener' }, tr('Telegramda yuborish'));
          kids.push(el('div', { class: 'row' }, c, tg), el('p', { class: 'note' }, tr('Bu havola faqat taklif qilingan pochta yoki telefon raqami bilan kirganlarga ochiladi.'))); }
      }
      /* koʻrish havolasi */
      kids.push(el('h3', {}, tr('Havola orqali koʻrish')));
      // 18.12: havola rejimi — faqat koʻrish yoki buyurtmachi (izoh + maʼqullash)
      const modeSeg = (cur: LinkMode) => {
        const seg = el('div', { class: 'seg2', role: 'radiogroup', id: 'shareMode', 'aria-label': tr('Havola rejimi') });
        for (const [m, t] of [['view', tr('Faqat koʻrish')], ['review', tr('Buyurtmachi: izoh va maʼqullash')]] as [LinkMode, string][]) {
          const r = el('input', { type: 'radio', name: 'shrMode', value: m }); r.checked = cur === m; r.dataset.mode = m;
          r.onchange = () => void run(() => setLink(doc.id, true, false, m));
          seg.append(el('label', {}, r, t));
        }
        return seg;
      };
      if (st.link) {
        const u = linkUrl(st.link);
        const inp = el('input', { type: 'text', id: 'shareLink', readonly: '', value: u, 'aria-label': tr('Koʻrish havolasi') }); inp.onfocus = () => inp.select();
        const c = btn('shareCopy', tr('Nusxalash'), 'pri'); c.onclick = async () => { if (await copy(u)) c.textContent = tr('Nusxalandi'); else inp.select(); };
        const rot = btn('shareRotate', tr('Yangi havola')); rot.title = tr('Yangi havola yaratiladi, eskisi ishlamay qoladi');
        rot.onclick = () => { if (confirm(tr('Yangi havola yaratilsinmi? Eski havola ishlamay qoladi.'))) void run(() => setLink(doc.id, true, true)); };
        const off = btn('shareLinkOff', tr('Oʻchirish')); off.onclick = () => void run(() => setLink(doc.id, false));
        const tgL = el('a', { class: 'shr-b tg', id: 'shareTgLink', href: telegramShare(u, tf('«${n}» — koʻrib chiqish uchun', { n: doc.name })), target: '_blank', rel: 'noopener' }, tr('Telegram'));
        const review = st.linkMode === 'review';
        kids.push(modeSeg(st.linkMode ?? 'view'), el('div', { class: 'row' }, inp, c, tgL), el('div', { class: 'row' }, rot, off),
          el('p', { class: 'note' }, review
            ? tr('Havolasi bor odam hisobsiz koʻradi, ismini yozib rejaga izoh qoldiradi va «Maʼqulladim» ni bosadi. Jamoaning ichki muhokamasi va pochta manzillari unga koʻrinmaydi; uning izohlari sizga bildirishnoma boʻlib keladi.')
            : tr('Havolasi bor har kim loyihani koʻradi (hisobsiz, oʻzgartira olmaydi). Izohlar va pochta manzillari koʻrinmaydi.')));
      } else {
        const on = btn('shareLinkOn', tr('Havolani yoqish')); on.onclick = () => void run(() => setLink(doc.id, true));
        kids.push(el('div', { class: 'row' }, on), el('p', { class: 'note' }, tr('Buyurtmachiga koʻrsatish uchun: havolasi bor har kim koʻradi, oʻzgartira olmaydi.')));
      }
      show(...kids);
      if (!msg) email.focus();
    }

    async function start(): Promise<void> {
      show(el('p', { class: 'note' }, kutYoz(tr('Yuklanmoqda…'))));
      try {
        if (await member()) return;
        if (!(currentUser() ?? await checkAuth().catch(() => null))) {
          const b = btn('shareLogin', tr('Hisobga kirish'), 'pri'); b.onclick = async () => { if (await loginDialog()) void start(); };
          show(el('p', { class: 'note' }, tr('Loyihani ulashish uchun hisobga kiring — taklif qilingan odamlar sizni pochta manzilingiz orqali taniydi.')), el('div', { class: 'row' }, b)); return;
        }
        if (!(await getLink(doc.id))) {
          const b = btn('shareToCloud', tr('Bulutga koʻchirish va davom etish'), 'pri');
          b.onclick = async () => { b.disabled = true; b.textContent = tr('Koʻchirilmoqda…'); try { await moveToCloud(doc.id); onCloud?.(); void start(); } catch (e) { b.disabled = false; b.textContent = tr('Bulutga koʻchirish va davom etish'); body.append(fail(e)); } };
          show(el('p', { class: 'note' }, tr('Ulashish uchun loyiha bulutda boʻlishi kerak: hozir u faqat shu brauzerda saqlanadi.')), el('div', { class: 'row' }, b)); return;
        }
        owner(await shareState(doc.id));
      } catch (e) { show(fail(e)); }
    }
    void start();
  });
}
