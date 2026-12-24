/* Alohida oqim (Web Worker): Binokorda tahrirlangan binoning toʻliq koʻrinishini Master reja sahnasi uchun hisoblaydi (24.12.2026, src/scene/bktoliq.ts).
   Modullar binokor.html dagi tartibda, hujjatga (document) bogʻliq boʻlmaganlari; roʻyxat va manzillar belgisini binokor_manba.test.ts tekshiradi, belgini scripts/binokor-belgi.mjs qoʻyadi.
   Xabar: { k, m, chek } — kalit, saqlangan yozuv matni ({ S, … }), uchburchaklar chegarasi. Javob: { k, iz, G } — iz: shu loyihaning xeshi, G: toliq.js toʻplamlari (tuzib boʻlmasa null). */
'use strict';
self.window = self;
importScripts(
  '../binokor-yadro.js?v=66fa4766', '../binokor-korinish.js?v=ae8423fb',
  './namuna.js?v=a76ac850', './material.js?v=21679d6c', './modul.js?v=2053fa3c', './katalog.js?v=a5bb1b28', './zina.js?v=1baf5e6b', './mebel.js?v=7b2e2b44', './jihoz.js?v=96f5f8a4', './joylash.js?v=229ad636', './tomlar.js?v=9a0d494b', './chekin.js?v=51dbabd4', './oqlar.js?v=4513f44e', './model.js?v=7fdcde4a', './tarkib.js?v=8afeae3d', './qobiq.js?v=374fb319',
  './fasad-ulagich.js?v=12a667f7', './fasadulash.js?v=bf127ba1', './kesim.js?v=fa25fba9', './chizma.js?v=6d52de3e', './olcham.js?v=1228d9ef', './kesimchizma.js?v=cd3ef2f6', './kesimoyna.js?v=4462b3ad', './ichkari.js?v=458f6044', './ushla.js?v=5f4537bb', './katalogbor.js?v=84663230', './panel.js?v=9751fd93', './varaq.js?v=4153a4b5', './nusxa.js?v=359ebee7', './blok.js?v=ad4a1e7e', './mrulash.js?v=9316a5c7',
  './earcut.js?v=c32f1f27', './toliq.js?v=24724013');
self.onmessage = e => { const { k, m, chek } = e.data; let iz = '', G = null;
  try { const d = JSON.parse(m); iz = MRU.izi(d.S); const S = iz === k ? BL.sogmi(d.S) : null; if (S) G = TLQ.guruhlar(S, chek); } catch (x) { console.warn('Binoning toʻliq koʻrinishi tuzilmadi:', x); }
  self.postMessage({ k, iz, G }, G ? G.flatMap(g => [g.P.buffer, g.N.buffer, ...(g.K ? [g.K.buffer] : [])]) : []); };
