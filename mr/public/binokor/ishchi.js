/* Alohida oqim (Web Worker): Binokorda tahrirlangan binoning toʻliq koʻrinishini Master reja sahnasi uchun hisoblaydi (24.12.2026, src/scene/bktoliq.ts).
   Modullar binokor.html dagi tartibda, hujjatga (document) bogʻliq boʻlmaganlari; roʻyxat va manzillar belgisini binokor_manba.test.ts tekshiradi, belgini scripts/binokor-belgi.mjs qoʻyadi.
   Xabar: { k, m, chek } — kalit, saqlangan yozuv matni ({ S, … }), uchburchaklar chegarasi. Javob: { k, iz, G } — iz: shu loyihaning xeshi, G: toliq.js toʻplamlari (tuzib boʻlmasa null). */
'use strict';
self.window = self;
importScripts(
  '../binokor-yadro.js?v=fb8b7fd9', '../binokor-korinish.js?v=4cabb142',
  './namuna.js?v=a76ac850', './material.js?v=74a2a909', './modul.js?v=2053fa3c', './katalog.js?v=a5bb1b28', './zina.js?v=c7045561', './mebel.js?v=53234ddf', './jihoz.js?v=0458d811', './joylash.js?v=af7a5c5e', './tomlar.js?v=514ad442', './chekin.js?v=d2baa58e', './oqlar.js?v=fd7d3991', './yoydevor.js?v=d0713e96', './tashqiyoy.js?v=95d70147', './burchak.js?v=fa26f1eb', './qiyshiq.js?v=a38735bb', './egri.js?v=8fd688f2', './qism.js?v=2e1843b8', './model.js?v=9673569f', './tarkib.js?v=0598f58f', './qobiq.js?v=3cc94898', './karkas.js?v=c308ed0a',
  './fasad-ulagich.js?v=72929421', './fasadulash.js?v=21afc9ae', './kesim.js?v=3857ee23', './chizma.js?v=ed97fd98', './olcham.js?v=f85d9e07', './kesimchizma.js?v=021606bb', './kesimoyna.js?v=ed389f21', './ichkari.js?v=3f1ba409', './ushla.js?v=367a60fd', './katalogbor.js?v=492cc8ab', './panel.js?v=fe3d6d0e', './varaq.js?v=984de8a0', './nusxa.js?v=359ebee7', './blok.js?v=64ff29e5', './mrulash.js?v=f097a033',
  './earcut.js?v=c32f1f27', './toliq.js?v=5ab02d6c');
self.onmessage = e => { const { k, m, chek } = e.data; let iz = '', G = null;
  try { const d = JSON.parse(m); iz = MRU.izi(d.S); const S = iz === k ? BL.sogmi(d.S) : null; if (S) G = TLQ.guruhlar(S, chek); } catch (x) { console.warn('Binoning toʻliq koʻrinishi tuzilmadi:', x); }
  self.postMessage({ k, iz, G }, G ? G.flatMap(g => [g.P.buffer, g.N.buffer, ...(g.K ? [g.K.buffer] : [])]) : []); };
