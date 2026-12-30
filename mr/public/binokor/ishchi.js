/* Alohida oqim (Web Worker): Binokorda tahrirlangan binoning toʻliq koʻrinishini Master reja sahnasi uchun hisoblaydi (24.12.2026, src/scene/bktoliq.ts).
   Modullar binokor.html dagi tartibda, hujjatga (document) bogʻliq boʻlmaganlari; roʻyxat va manzillar belgisini binokor_manba.test.ts tekshiradi, belgini scripts/binokor-belgi.mjs qoʻyadi.
   Xabar: { k, m, chek } — kalit, saqlangan yozuv matni ({ S, … }), uchburchaklar chegarasi. Javob: { k, iz, G } — iz: shu loyihaning xeshi, G: toliq.js toʻplamlari (tuzib boʻlmasa null). */
'use strict';
self.window = self;
importScripts(
  '../binokor-yadro.js?v=fb8b7fd9', '../binokor-korinish.js?v=4cabb142',
  './namuna.js?v=a76ac850', './material.js?v=74a2a909', './modul.js?v=2053fa3c', './katalog.js?v=a5bb1b28', './zina.js?v=c7045561', './mebel.js?v=53234ddf', './jihoz.js?v=0458d811', './joylash.js?v=af7a5c5e', './tomlar.js?v=b5aeda09', './chekin.js?v=d2baa58e', './oqlar.js?v=bdf675d0', './yoydevor.js?v=67878588', './tashqiyoy.js?v=3262a318', './burchak.js?v=fa26f1eb', './qiyshiq.js?v=a38735bb', './egri.js?v=8fd688f2', './qism.js?v=2e1843b8', './model.js?v=f33a7d48', './tarkib.js?v=895932a8', './qobiq.js?v=199f9a3f', './karkas.js?v=c308ed0a',
  './fasad-ulagich.js?v=72929421', './fasadulash.js?v=21afc9ae', './kesim.js?v=2064000f', './chizma.js?v=ce5f481f', './olcham.js?v=a19bfde9', './kesimchizma.js?v=013da4d1', './kesimoyna.js?v=0825cba7', './ichkari.js?v=3f1ba409', './ushla.js?v=7adc369f', './katalogbor.js?v=492cc8ab', './panel.js?v=e3d70a2c', './varaq.js?v=477736bd', './nusxa.js?v=359ebee7', './blok.js?v=eca56514', './mrulash.js?v=f097a033',
  './earcut.js?v=c32f1f27', './toliq.js?v=5ab02d6c');
self.onmessage = e => { const { k, m, chek } = e.data; let iz = '', G = null;
  try { const d = JSON.parse(m); iz = MRU.izi(d.S); const S = iz === k ? BL.sogmi(d.S) : null; if (S) G = TLQ.guruhlar(S, chek); } catch (x) { console.warn('Binoning toʻliq koʻrinishi tuzilmadi:', x); }
  self.postMessage({ k, iz, G }, G ? G.flatMap(g => [g.P.buffer, g.N.buffer, ...(g.K ? [g.K.buffer] : [])]) : []); };
