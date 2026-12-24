/* Alohida oqim (Web Worker): Binokorda tahrirlangan binoning toʻliq koʻrinishini Master reja sahnasi uchun hisoblaydi (24.12.2026, src/scene/bktoliq.ts).
   Modullar binokor.html dagi tartibda, hujjatga (document) bogʻliq boʻlmaganlari; roʻyxat va manzillar belgisini binokor_manba.test.ts tekshiradi, belgini scripts/binokor-belgi.mjs qoʻyadi.
   Xabar: { k, m, chek } — kalit, saqlangan yozuv matni ({ S, … }), uchburchaklar chegarasi. Javob: { k, iz, G } — iz: shu loyihaning xeshi, G: toliq.js toʻplamlari (tuzib boʻlmasa null). */
'use strict';
self.window = self;
importScripts(
  '../binokor-yadro.js?v=66fa4766', '../binokor-korinish.js?v=ae8423fb',
  './namuna.js?v=a76ac850', './material.js?v=74a2a909', './modul.js?v=2053fa3c', './katalog.js?v=a5bb1b28', './zina.js?v=1baf5e6b', './mebel.js?v=7b2e2b44', './jihoz.js?v=96f5f8a4', './joylash.js?v=230e4057', './tomlar.js?v=9a0d494b', './chekin.js?v=51dbabd4', './oqlar.js?v=4513f44e', './model.js?v=45c4f144', './tarkib.js?v=8afeae3d', './qobiq.js?v=086598e5', './karkas.js?v=f0bc63d5',
  './fasad-ulagich.js?v=12a667f7', './fasadulash.js?v=e52e2568', './kesim.js?v=fa25fba9', './chizma.js?v=6d52de3e', './olcham.js?v=1228d9ef', './kesimchizma.js?v=ac130f52', './kesimoyna.js?v=e2bc8bee', './ichkari.js?v=458f6044', './ushla.js?v=5f4537bb', './katalogbor.js?v=b65d999e', './panel.js?v=4b6e3e73', './varaq.js?v=a8b222c7', './nusxa.js?v=359ebee7', './blok.js?v=aa6c8c89', './mrulash.js?v=87440292',
  './earcut.js?v=c32f1f27', './toliq.js?v=24724013');
self.onmessage = e => { const { k, m, chek } = e.data; let iz = '', G = null;
  try { const d = JSON.parse(m); iz = MRU.izi(d.S); const S = iz === k ? BL.sogmi(d.S) : null; if (S) G = TLQ.guruhlar(S, chek); } catch (x) { console.warn('Binoning toʻliq koʻrinishi tuzilmadi:', x); }
  self.postMessage({ k, iz, G }, G ? G.flatMap(g => [g.P.buffer, g.N.buffer, ...(g.K ? [g.K.buffer] : [])]) : []); };
