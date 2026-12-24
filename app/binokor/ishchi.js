/* Alohida oqim (Web Worker): Binokorda tahrirlangan binoning toʻliq koʻrinishini Master reja sahnasi uchun hisoblaydi (24.12.2026, src/scene/bktoliq.ts).
   Modullar binokor.html dagi tartibda, hujjatga (document) bogʻliq boʻlmaganlari; roʻyxat va manzillar belgisini binokor_manba.test.ts tekshiradi, belgini scripts/binokor-belgi.mjs qoʻyadi.
   Xabar: { k, m, chek } — kalit, saqlangan yozuv matni ({ S, … }), uchburchaklar chegarasi. Javob: { k, iz, G } — iz: shu loyihaning xeshi, G: toliq.js toʻplamlari (tuzib boʻlmasa null). */
'use strict';
self.window = self;
importScripts(
  '../binokor-yadro.js?v=66fa4766', '../binokor-korinish.js?v=ae8423fb',
  './namuna.js?v=a76ac850', './material.js?v=74a2a909', './modul.js?v=2053fa3c', './katalog.js?v=a5bb1b28', './zina.js?v=c7045561', './mebel.js?v=53234ddf', './jihoz.js?v=bc413918', './joylash.js?v=2d257c2a', './tomlar.js?v=d820869a', './chekin.js?v=29e2e12c', './oqlar.js?v=da7312c3', './burchak.js?v=e3e04bc9', './qism.js?v=e74275d1', './model.js?v=6a62d83f', './tarkib.js?v=3ac228c6', './qobiq.js?v=435bcbbd', './karkas.js?v=c308ed0a',
  './fasad-ulagich.js?v=12a667f7', './fasadulash.js?v=fda6d19a', './kesim.js?v=1b445335', './chizma.js?v=0955470c', './olcham.js?v=d8f65e33', './kesimchizma.js?v=ff9075de', './kesimoyna.js?v=478747a3', './ichkari.js?v=458f6044', './ushla.js?v=7adc369f', './katalogbor.js?v=492cc8ab', './panel.js?v=1b679299', './varaq.js?v=59624b1d', './nusxa.js?v=359ebee7', './blok.js?v=eca56514', './mrulash.js?v=d96aac5a',
  './earcut.js?v=c32f1f27', './toliq.js?v=24724013');
self.onmessage = e => { const { k, m, chek } = e.data; let iz = '', G = null;
  try { const d = JSON.parse(m); iz = MRU.izi(d.S); const S = iz === k ? BL.sogmi(d.S) : null; if (S) G = TLQ.guruhlar(S, chek); } catch (x) { console.warn('Binoning toʻliq koʻrinishi tuzilmadi:', x); }
  self.postMessage({ k, iz, G }, G ? G.flatMap(g => [g.P.buffer, g.N.buffer, ...(g.K ? [g.K.buffer] : [])]) : []); };
