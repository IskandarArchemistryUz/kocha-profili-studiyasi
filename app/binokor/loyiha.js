/* Binokor loyihalari: roʻyxat, saqlash, boshlangʻich sahifa.
   Roʻyxat toʻliq muharrir (binokor-toliq.html) bilan bitta, `svcp:bk`: yangi sahifaniki v: 3 bilan yoziladi. v: 3 siz yozuvlar toʻliq muharrirniki, faqat egasiga koʻrinadi va oʻsha yerda ochiladi, bu yerda ularga tegilmaydi.
   Holat `binokor-3@<id>` da: { S — bino, f — fasad tomoni, fasad — tanlangan uslub }. Karta rasmi `svcthumb@<id>`.
   LY.id — manzildagi loyiha (?p=s_…), boʻlmasa null: bunda bino emas, loyihalar sahifasi ochiladi. LY.boshqada — loyiha toʻliq muharrirda ochilishi kerak boʻlsa, oʻsha manzil. */
'use strict';
const LY = (() => {
  const REG = 'svcp:bk', HOLAT = 'binokor-3', RASM = 'svcthumb', KOD = /^s_[A-Za-z0-9]{4,40}$/, SAHIFA = './binokor.html', TOLIQ = './binokor-toliq.html', T = s => typeof TIL === 'undefined' ? s : TIL.t(s);
  const X = { ol(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, yoz(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } }, och(k) { try { return JSON.parse(X.ol(k)); } catch (e) { return null; } } }; // xotira yopiq yoki yozuv buzuq boʻlsa ham sahifa ishlayveradi
  const egasi = () => X.ol('kps_owner') === '1', hammasi = () => { const a = X.och(REG); return Array.isArray(a) ? a.filter(p => p && typeof p.id === 'string') : []; }, yozR = a => X.yoz(REG, JSON.stringify(a)), yangimi = p => p.v === 3, topR = id => hammasi().find(p => p.id === id), vaqt = p => p.updated || p.created || '';
  const ozgartir = (id, z) => yozR(hammasi().map(p => p.id === id ? Object.assign(p, z) : p)), hozir = () => new Date().toISOString();

  const royxat = () => hammasi().filter(p => yangimi(p) || egasi()).map(p => yangimi(p) ? p : Object.assign({}, p, { toliq: true })).sort((a, b) => vaqt(a) < vaqt(b) ? 1 : -1);
  const manzil = p => `${yangimi(p) ? SAHIFA : TOLIQ}?p=${p.id}`;
  const yangiNom = () => { const bor = new Set(hammasi().map(p => p.name)), n = T('Yangi loyiha'); let i = bor.size + 1; while (bor.has(`${n} ${i}`)) i++; return `${n} ${i}`; };
  function yarat(nom, id) { const t = hozir(), p = { id: id || 's_' + Array.from({ length: 10 }, () => 'abcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(Math.random() * 36)]).join(''), name: String(nom || yangiNom()).trim().slice(0, 120), created: t, updated: t, v: 3 }; yozR([p, ...hammasi()]); return p; }
  function nomla(id, nom) { const n = String(nom || '').trim().slice(0, 120), p = topR(id); if (!n || !p || p.name === n) return false; return ozgartir(id, { name: n }); }
  function ochir(id) { yozR(hammasi().filter(p => p.id !== id)); const K = []; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.endsWith('@' + id)) K.push(k); } K.forEach(k => localStorage.removeItem(k)); } catch (e) { /* xotira yopiq */ } }

  /* ---------- ochiq loyiha ---------- */
  const soralgan = new URLSearchParams(location.search).get('p') || '', bor = KOD.test(soralgan) ? topR(soralgan) : null, begona = bor && !yangimi(bor), id = KOD.test(soralgan) && !begona ? soralgan : null, boshqada = begona && egasi() ? manzil(bor) : null, kalit = k => `${k}@${id}`;
  const bino = id && X.och(kalit('mr')); // Master rejadan ochilgan bino (mrulash.js): loyiha nomi oʻsha binoniki
  if (id && !bor) yarat(bino && bino.nom ? [bino.nom, bino.loyiha].filter(Boolean).join(', ') : '', id); // havola boshqa joydan kelgan: loyiha shu kod bilan boshlanadi
  function chetga() { const h = X.ol(kalit(HOLAT)), k = kalit(HOLAT + '-buzuq'); if (h && X.ol(k) === null) X.yoz(k, h); } // ochilmagan holat ustiga yozilmaydi: birinchi nusxasi yonida qoladi
  const och = () => { const d = X.och(kalit(HOLAT)), b = d && d.S; if (!b) chetga(); return { d: b ? d : null, nom: (topR(id) || {}).name || '' }; };
  function saqla(d, nom) { if (!id || !X.yoz(kalit(HOLAT), JSON.stringify(d))) return false; if (topR(id)) ozgartir(id, Object.assign({ updated: hozir() }, nom && nom.trim() ? { name: nom.trim().slice(0, 120) } : {})); return true; }
  const rasm = u => /^data:image\/(jpeg|webp|png);base64,/.test(u) && u.length < 9e4 && X.yoz(kalit(RASM), u), yozuvi = { ol: k => X.och(kalit(k)), yoz: (k, v) => X.yoz(kalit(k), JSON.stringify(v)), mrga: (p, k, v) => X.yoz(`${k}@${p}`, JSON.stringify(v)) }; // mrga — Master reja loyihasining yozuvi

  const toza = !!id && X.ol(kalit(HOLAT)) === null; // hali biror marta saqlanmagan loyiha
  const boshi = new URLSearchParams(location.search).get('bosh'), minora = boshi === 'minora', namuna = boshi === 'namuna' || toza && !minora && !!X.ol(kalit(RASM)); // namunaviy binodan boshlansin. Rasmi bor, holati yoʻq — avval namuna bilan ochilib, oʻzgartirilmagan loyiha
  return { id, boshqada, toza, namuna, minora, royxat, manzil, yangiNom, yarat, nomla, ochir, och, chetga, saqla, rasm, yozuvi, egasi, SAHIFA, TOLIQ };
})();
