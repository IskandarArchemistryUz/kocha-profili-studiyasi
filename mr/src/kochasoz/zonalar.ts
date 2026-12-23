/**
 * Koʻcha zonalari: nomi, rangi va belgisi — Master rejadagi koʻcha lentasi uchun. Rang va nomlar Koʻchasoz jadvalidan (boards/b.ts, `T`),
 * mosligini tests/unit/profiltahrir.test.ts tekshiradi; belgilar — kit.ts `PK`.
 */
import { PK } from './kit';

export interface ZonaTuri { /** toʻliq nomi */ n: string; /** lentadagi qisqa nomi */ s: string; c: string; ic: string }

export const ZONA: Record<string, ZonaTuri> = {
  piy: { n: 'Piyodalar hududi', s: 'Piyoda', c: '#ece8df', ic: PK.piy },
  yash: { n: 'Yashil bufer', s: 'Yashil', c: '#d3e4c6', ic: PK.yash },
  velo: { n: 'Velo yoʻlak', s: 'Velo', c: '#d98a78', ic: PK.velo },
  park: { n: 'Avtoturargoh', s: 'Turargoh', c: '#dedfe2', ic: PK.park },
  qat: { n: 'Harakat boʻlagi', s: 'Harakat', c: '#d2d3d7', ic: PK.qat },
  bus: { n: 'Jamoat transporti boʻlagi', s: 'Avtobus', c: '#93a9d8', ic: PK.bus },
  tram: { n: 'Tramvay izi', s: 'Tramvay', c: '#e8dece', ic: PK.tram },
  med: { n: 'Ajratuvchi tasma', s: 'Ajratuvchi', c: '#d9e7cd', ic: PK.med },
  ariq: { n: 'Ariq / lotok', s: 'Ariq', c: '#cfe2ee', ic: 'M3 9h3l2 7h8l2-7h3M8 13h8' },
  front: { n: 'Fasad oldi', s: 'Fasad oldi', c: '#f1e9da', ic: PK.front },
  mebel: { n: 'Texnik polosa', s: 'Texnik', c: '#e4ddcf', ic: PK.mebel },
  kanal: { n: 'Kanal / daryo', s: 'Kanal', c: '#bcd6e6', ic: 'M3 8c2 0 2 2 4.5 2S10 8 12 8s2.5 2 4.5 2S19 8 21 8M3 14c2 0 2 2 4.5 2S10 14 12 14s2.5 2 4.5 2S19 14 21 14' },
};
/** «+» da taklif qilinadigan turlar (qolgani — Koʻchasozda): chetdan oʻrtaga */
export const TAKLIF = ['piy', 'yash', 'ariq', 'velo', 'park', 'bus', 'qat', 'tram', 'med'] as const;
