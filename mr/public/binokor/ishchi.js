/* Alohida oqim (Web Worker): Binokorda tahrirlangan binoning toʻliq koʻrinishini Master reja sahnasi uchun hisoblaydi (24.12.2026, src/scene/bktoliq.ts).
   Modullar binokor.html dagi tartibda, hujjatga (document) bogʻliq boʻlmaganlari; roʻyxat va manzillar belgisini binokor_manba.test.ts tekshiradi, belgini scripts/binokor-belgi.mjs qoʻyadi.
   Xabar: { k, m, chek } — kalit, saqlangan yozuv matni ({ S, … }), uchburchaklar chegarasi. Javob: { k, iz, G } — iz: shu loyihaning xeshi, G: toliq.js toʻplamlari (tuzib boʻlmasa null). */
'use strict';
self.window = self;
importScripts(
  '../binokor-yadro.js?v=66fa4766', '../binokor-korinish.js?v=ae8423fb',
  './namuna.js?v=a76ac850', './material.js?v=74a2a909', './modul.js?v=2053fa3c', './katalog.js?v=a5bb1b28', './zina.js?v=c7045561', './mebel.js?v=53234ddf', './jihoz.js?v=bc413918', './joylash.js?v=35716a5c', './tomlar.js?v=b5aeda09', './chekin.js?v=29e2e12c', './oqlar.js?v=5f0c6299', './burchak.js?v=fa26f1eb', './qiyshiq.js?v=a38735bb', './egri.js?v=a490975f', './qism.js?v=c9d8543a', './model.js?v=0dc4c37e', './tarkib.js?v=42b344bc', './qobiq.js?v=199f9a3f', './karkas.js?v=c308ed0a',
  './fasad-ulagich.js?v=72929421', './fasadulash.js?v=21afc9ae', './kesim.js?v=05bbfb11', './chizma.js?v=475fcc90', './olcham.js?v=f84b006a', './kesimchizma.js?v=8d0250fe', './kesimoyna.js?v=131790cb', './ichkari.js?v=458f6044', './ushla.js?v=7adc369f', './katalogbor.js?v=492cc8ab', './panel.js?v=2fe2406a', './varaq.js?v=64717bea', './nusxa.js?v=359ebee7', './blok.js?v=eca56514', './mrulash.js?v=4223acbe',
  './earcut.js?v=c32f1f27', './toliq.js?v=5ab02d6c');
self.onmessage = e => { const { k, m, chek } = e.data; let iz = '', G = null;
  try { const d = JSON.parse(m); iz = MRU.izi(d.S); const S = iz === k ? BL.sogmi(d.S) : null; if (S) G = TLQ.guruhlar(S, chek); } catch (x) { console.warn('Binoning toʻliq koʻrinishi tuzilmadi:', x); }
  self.postMessage({ k, iz, G }, G ? G.flatMap(g => [g.P.buffer, g.N.buffer, ...(g.K ? [g.K.buffer] : [])]) : []); };
