/// <reference lib="webworker" />
/**
 * Buyruq hisobi — asosiy oqimdan tashqarida, Lab oynasi qotmaydi. Ishlar navbat bilan bajariladi; bekor qilingani eng yaqin toʻxtash joyida uziladi.
 * Kelgan har amal avval tekshiriladi (yadro.tekshir).
 */
import type { Project } from '../../core/doc';
import { setUserProfiles } from '../../core/profiles';
import type { Result } from '../../norms/rules';
import { hisob, holat, qotir, sina, mosla, yechimlar, tekshir, kuzat, Toxtadi, Xato, tekshirilmaydi, VAZIFALAR, TIPOLOGIYALAR, PROFILLAR, type Hisob, type Taklif } from './yadro';
import { atrof, type Atrof } from './asos';
import type { Savol, Kor, TaklifX } from './tur';
const post = (m: object) => (self as unknown as Worker).postMessage(m);
let joriy: Hisob | null = null, ishda = 0, navbat: Promise<void> = Promise.resolve();
const bekor = new Set<number>();
const qoida = (r: Result | null) => r && ({ id: r.id, title: r.title, status: r.status, value: r.value ?? null, unit: r.unit ?? '', limit: r.limit ?? '', digits: r.digits, note: r.note ?? '', manba: `${r.source.doc}, ${r.source.clause}`, where: r.where ?? null });
function korinish(h: Hisob): Kor {
  const H = holat(h.doc);
  return { nom: h.doc.name, kpi: h.kpi, sanoq: h.sanoq, rules: h.rules.map(r => qoida(r)!), dahalar: H.dahalar.map(({ gen: _g, ...d }) => d), kochalar: H.kochalar, binolar: H.binolar };
}
const taklif = (t: Taklif): TaklifX => ({ doc: t.h.doc, k: korinish(t.h), farq: t.farq.map(f => ({ ...f, oldin: qoida(f.oldin), keyin: qoida(f.keyin) })), jurnal: t.jurnal, ozgargan: t.ozgarganBino });
kuzat.f = s => post({ t: 'bosqich', id: ishda, s }); kuzat.toxta = () => bekor.has(ishda);
async function bajar(m: Exclude<Savol, { t: 'bekor' }>): Promise<void> {
  if (bekor.delete(m.id)) return; ishda = m.id;
  try {
    if (m.t === 'yukla') {
      const doc: Project = m.doc, a: Atrof = m.atrof; setUserProfiles(doc.profiles); atrof.osm = a.osm; atrof.inSite = a.inSite; atrof.relyef = a.relyef;
      qotir(doc); joriy = hisob(doc); post({ t: 'joriy', id: m.id, k: korinish(joriy), lugat: { VAZIFALAR, TIPOLOGIYALAR, PROFILLAR, TEKSHIRILMAYDI: tekshirilmaydi() } });
    } else if (!joriy) throw new Xato('Reja hali oʻqilmagan');
    else if (m.t === 'tekshir') { qotir(joriy.doc); setUserProfiles(joriy.doc.profiles); const H = holat(joriy.doc), q = m.qulf, ol = !!q?.yol.length && m.amallar[0]?.amal === 'atrof_yol' && m.amallar[0].ish === 'loyihaga';   // yoʻl loyihaga olingach koʻcha boʻladi: keyingi amallar koʻchaniki kabi tekshiriladi
      m.amallar.forEach((a, i) => tekshir(a, H, ol && i && H.kochalar.length ? { ...q!, yol: [], kocha: [H.kochalar[0].id] } : q)); post({ t: 'tekshirildi', id: m.id }); }
    else {
      const t = await sina(joriy, m.amallar, m.qulf, x => post({ t: 'tez', id: m.id, doc: x.doc, ozgargan: x.ozgargan, xulosa: x.J.xulosa, izoh: x.J.izoh }), m.qulf ? x => post({ t: 'chala', id: m.id, x: taklif(x) }) : undefined), yangi = t.farq.some(f => f.tur === 'yangi'); post({ t: 'taklif', id: m.id, x: taklif(t), moslanadi: yangi });
      if (yangi) { const q = await mosla(joriy, t, m.amallar, m.qulf); const y = m.qulf ? await yechimlar(joriy, t, m.amallar, m.qulf) : []; post({ t: 'mos', id: m.id, x: q && taklif(q), ...(y.length ? { yechim: y } : {}), ...(!q && t.jurnal.chegara ? { chegara: t.jurnal.chegara } : {}) }); }
    }
  } catch (e) { if (!(e instanceof Toxtadi)) { post({ t: 'xato', id: m.id, s: (e as Error).message, bizniki: e instanceof Xato, ...(e instanceof Xato && e.variant ? { variant: e.variant } : {}) }); if (!(e instanceof Xato)) console.error(e); } }
  bekor.delete(m.id);
}
self.onmessage = (ev: MessageEvent<Savol>) => { const m = ev.data; if (m.t === 'bekor') bekor.add(m.id); else navbat = navbat.then(() => bajar(m)); };
