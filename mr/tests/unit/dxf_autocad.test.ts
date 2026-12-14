import { describe, it, expect } from 'vitest';
import { dxfAutocad } from '../../src/core/dxffull';

describe('dxfAutocad — AutoCAD ochadigan DXF 2007', () => {
  const src = ['0', 'SECTION', '2', 'HEADER', '9', '$HANDSEED', '5', '2A', '0', 'ENDSEC',
    '0', 'LAYER', '5', '2A', '2', 'Red line — street', '0', 'TEXT', '5', '29', '8', 'Red line — street', '1', 'Qizgʻaldoq', '0', 'EOF'].join('\n');
  const out = dxfAutocad(src).split('\n');
  it('qatlam nomida «\\» yoʻq — xom UTF-8', () => {
    expect(out.filter((v, i) => (out[i - 1] === '2' || out[i - 1] === '8') && v.includes('\\'))).toEqual([]);
    expect(out).toContain('Red line — street');
  });
  it('matn \\U+ bilan', () => expect(out).toContain('Qizg\\U+02BBaldoq'));
  it('$HANDSEED > eng katta tutqich', () => expect(out[7]).toBe('2B'));
});
