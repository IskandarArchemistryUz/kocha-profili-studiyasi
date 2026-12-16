import { describe, it, expect } from 'vitest';
import { DxfWriter, Units } from '@tarikjabiri/dxf';
import { dxfAutocad } from '../../src/core/dxffull';
import { DXF2007_TPL } from '../../src/core/dxf2007tpl';

/** Egasining AutoCAD i kutubxona chiqishini ochmadi (14–16.12): fayl toʻliq shablonga koʻchiriladi */
describe('dxfAutocad — AutoCAD ochadigan DXF 2007', () => {
  const w = new DxfWriter(); w.setUnits(Units.Meters);
  w.addLType('LAB_UZUQ', '__ __ __', [4, -2]);
  const ly = w.addLayer('Qizil chiziq — koʻcha', 1, 'LAB_UZUQ'); ly.trueColor = 0xff0000;
  w.setCurrentLayerName('Qizil chiziq — koʻcha');
  w.addLWPolyline([{ point: { x: 0, y: 0 } }, { point: { x: 100, y: 0 } }, { point: { x: 100, y: 50 } }], { flags: 1 });
  w.addText({ x: 10, y: 10, z: 0 }, 2, 'Qizgʻaldoq');
  const out = dxfAutocad(w.stringify(), DXF2007_TPL);
  const L = out.split('\r\n');
  const pairs: [string, string][] = []; for (let i = 0; i + 1 < L.length; i += 2) pairs.push([L[i].trim(), L[i + 1]]);
  const handles = pairs.filter(p => p[0] === '5' || p[0] === '105').map(p => parseInt(p[1], 16));
  it('LAYOUT, ACAD_LAYOUT, sinflar bor', () => {
    expect(out).toContain('ACAD_LAYOUT'); expect(pairs.filter(p => p[0] === '0' && p[1] === 'LAYOUT').length).toBe(2);
    expect(pairs.filter(p => p[0] === '0' && p[1] === 'CLASS').length).toBeGreaterThan(5);
  });
  it('tutqichlar takrorlanmaydi, $HANDSEED undan katta', () => {
    const hs = handles.slice(1); // birinchisi — $HANDSEED qiymati
    expect(new Set(hs).size).toBe(hs.length);
    expect(handles[0]).toBeGreaterThan(Math.max(...hs));
  });
  it('qatlam va matn xom UTF-8, «\\» yoʻq', () => {
    expect(L).toContain('Qizil chiziq — koʻcha'); expect(L).toContain('Qizgʻaldoq');
    expect(out).not.toContain('\\U+');
  });
  it('obyekt egasi — *Model_Space', () => {
    const ms = pairs[pairs.findIndex(p => p[0] === '2' && p[1] === '*Model_Space') - 4];
    const i = pairs.findIndex(p => p[0] === '0' && p[1] === 'LWPOLYLINE');
    expect(pairs[i + 2]).toEqual(['330', ms[1]]);
  });
});
