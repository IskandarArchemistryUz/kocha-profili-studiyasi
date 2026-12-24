/**
 * Oʻzbekcha tanish alohida oqimda ishlaydi, shuning uchun 3D koʻrinish bilan bir-birini toʻxtatib qoʻymaydi. Ochilishi bilan modelni yuklaydi. Sahifa unga nutq.js orqali murojaat qiladi.
 *   Keladi: { tur: 'boshla', id, hz, jimlik }, { tur: 'ovoz', id, namunalar }, { tur: 'tamom' | 'bekor', id }. id — tinglash raqami. Model tayyor boʻlguncha kelganlari navbatda turadi.
 *   Ketadi: { tur: 'yuklash', oldi, jami } (bayt), { tur: 'ochildi' }, { tur: 'matn', id, matn } (tugamagan gap), { tur: 'gap', id, matn } (tugagani), { tur: 'tamom', id }, { tur: 'xato', xato }.
 */
import * as ort from './ort.wasm.bundle.min.mjs';
import { tanishOch } from './tanish.js';

const MODEL = 'uzbekcha.wasm', JAMI = 26339395, OMBOR = 'nutq-2'; // model yoki dvigatel almashsa, ombor raqami oshiriladi: aks holda eskisi ishlayveradi

/** Modelni oladi. Bir marta yuklangani brauzerda saqlanadi, sahifa yangilansa ham qayta yuklanmaydi */
async function ol() {
  const ombor = await self.caches?.open(OMBOR).catch(() => null), kalit = `${location.origin}/nutq/${MODEL}`, bor = await ombor?.match(kalit).catch(() => null); if (bor) return bor.arrayBuffer(); postMessage({ tur: 'yuklash', oldi: 0, jami: JAMI }); // server javobi kechiksa ham kutish sababi koʻrinsin
  const r = await fetch(new URL(MODEL, import.meta.url)); if (!r.ok) throw new Error(`${MODEL}: ${r.status}`); const b = new Uint8Array(JAMI); let oldi = 0;
  for (const o = r.body.getReader(); ;) { const { done, value } = await o.read(); if (done) break; b.set(value, oldi); oldi += value.length; postMessage({ tur: 'yuklash', oldi, jami: JAMI }); }
  if (oldi !== JAMI) throw new Error(`${MODEL}: ${oldi} bayt keldi, ${JAMI} kutilgan edi`);
  ombor?.put(kalit, new Response(b)).then(async () => { for (const n of await caches.keys()) if (n.startsWith('nutq-') && n !== OMBOR) await caches.delete(n); }).catch(() => {}); return b;
}

async function och() {
  const modul = await WebAssembly.compile(await ol()), qism = async (nom) => new Uint8Array(await new Response(new Blob(WebAssembly.Module.customSections(modul, nom)).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()); // dvigatel va model bitta WASM modulining maʼlumot boʻlimlarida, siqilgan holda turadi (yigish.mjs, nutq)
  const [dvigatel, encoder, decoder, joiner, belgilar] = await Promise.all(['dvigatel', 'encoder', 'decoder', 'joiner', 'belgilar'].map(qism));
  ort.env.wasm.wasmBinary = dvigatel; ort.env.wasm.numThreads = 1; return tanishOch(ort, { encoder, decoder, joiner, belgilar: new TextDecoder().decode(belgilar) });
}

const tanish = och(), navbat = [], gaplar = new Map(); let ishda = false; // gaplar — id → { g, matn }
tanish.then(() => postMessage({ tur: 'ochildi' }), (e) => postMessage({ tur: 'xato', xato: String(e) }));

/** Navbatdagilarni kelgan tartibida bajaradi */
async function yurit() {
  if (ishda) return; ishda = true; const T = await tanish.catch(() => null); if (!T) return;
  while (navbat.length) {
    const { tur, id, hz, jimlik, namunalar } = navbat.shift();
    if (tur === 'boshla') { const G = { matn: '' }; G.g = T.gap({ hz, jimlik, tugagan: (matn) => { G.matn = ''; if (gaplar.get(id) === G) postMessage({ tur: 'gap', id, matn }); } }); gaplar.set(id, G); continue; }
    const G = gaplar.get(id); if (!G) continue; const matn = await (tur === 'tamom' ? G.g.tamom() : G.g.qosh(namunalar)); if (gaplar.get(id) !== G) continue; // hisob davomida bekor qilindi
    if (tur === 'tamom') { gaplar.delete(id); if (matn) postMessage({ tur: 'gap', id, matn }); postMessage({ tur, id }); } else if (matn !== G.matn) { G.matn = matn; postMessage({ tur: 'matn', id, matn }); }
  }
  ishda = false;
}

onmessage = ({ data }) => {
  if (data.tur !== 'bekor') { navbat.push(data); yurit().catch((e) => postMessage({ tur: 'xato', xato: String(e) })); return; }
  gaplar.delete(data.id); navbat.splice(0, navbat.length, ...navbat.filter((q) => q.id !== data.id));
};
