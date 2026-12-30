/* Alohida oqim (Web Worker): Binokorda tahrirlangan binoning toʻliq koʻrinishini Master reja sahnasi uchun hisoblaydi (24.12.2026, src/scene/bktoliq.ts).
   Modullar binokor.html dagi tartibda, hujjatga (document) bogʻliq boʻlmaganlari; roʻyxat va manzillar belgisini binokor_manba.test.ts tekshiradi, belgini scripts/binokor-belgi.mjs qoʻyadi.
   Xabar: { k, m, chek } — kalit, saqlangan yozuv matni ({ S, … }), uchburchaklar chegarasi. Javob: { k, iz, G } — iz: shu loyihaning xeshi, G: toliq.js toʻplamlari (tuzib boʻlmasa null). */
'use strict';
self.window = self;
importScripts(
  '../binokor-yadro.js?v=fb8b7fd9', '../binokor-korinish.js?v=8cb3dcfd',
  './namuna.js?v=a76ac850', './material.js?v=74a2a909', './modul.js?v=112d9e2e', './katalog.js?v=a5bb1b28', './zina.js?v=9d4a3c5d', './mebel.js?v=53234ddf', './jihoz.js?v=0458d811', './joylash.js?v=af7a5c5e', './tomlar.js?v=713b69aa', './chekin.js?v=8359cc72', './oqlar.js?v=a9d4a0a3', './yoydevor.js?v=f5c12d51', './tashqiyoy.js?v=6c455727', './burchak.js?v=4380b8b4', './qiyshiq.js?v=b8cfc9c2', './egri.js?v=d2098182', './qism.js?v=2e1843b8', './model.js?v=b42f34ee', './tarkib.js?v=0598f58f', './qobiq.js?v=e5895874', './karkas.js?v=c308ed0a',
  './fasad-ulagich.js?v=72929421', './fasadulash.js?v=21afc9ae', './kesim.js?v=3857ee23', './chizma.js?v=ed97fd98', './olcham.js?v=f85d9e07', './kesimchizma.js?v=021606bb', './kesimoyna.js?v=ed389f21', './ichkari.js?v=3f1ba409', './ushla.js?v=367a60fd', './katalogbor.js?v=24ac9e58', './panel.js?v=ef852ceb', './varaq.js?v=984de8a0', './nusxa.js?v=359ebee7', './blok.js?v=7b4d114f', './mrulash.js?v=403c8d35',
  './earcut.js?v=c32f1f27', './toliq.js?v=5ab02d6c');
self.onmessage = e => { const { k, m, chek } = e.data; let iz = '', G = null;
  try { const d = JSON.parse(m); iz = MRU.izi(d.S); const S = iz === k ? BL.sogmi(d.S) : null; if (S) G = TLQ.guruhlar(S, chek); } catch (x) { console.warn('Binoning toʻliq koʻrinishi tuzilmadi:', x); }
  self.postMessage({ k, iz, G }, G ? G.flatMap(g => [g.P.buffer, g.N.buffer, ...(g.K ? [g.K.buffer] : [])]) : []); };
