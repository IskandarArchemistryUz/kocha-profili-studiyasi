import { describe, expect, it } from 'vitest';
import { assemble, standalone } from '../../src/render/sayr/export';

// Minimal non-fragmented MP4 sample tables with decode and presentation order differing.
const u32 = (...values: number[]) => {
  const b = new Uint8Array(4 * values.length);
  values.forEach((v, i) => new DataView(b.buffer).setUint32(i * 4, v));
  return [...b];
};
const box = (kind: string, ...parts: number[][]) => {
  const bytes = parts.flat();
  return [...u32(bytes.length + 8), ...new TextEncoder().encode(kind), ...bytes];
};
function clip(width = 1280, offset = 8, codec = 'avc1'): Blob {
  const zeros = (n: number): number[] => Array(n).fill(0);
  const samples = [0x65, 0x41, 0x41].flatMap(k => [...u32(2), k, 0x80]);
  const avc = box('avcC', [1, 100, 0, 31, 255, 225, 0, 2, 103, 100, 1, 0, 2, 104, 0]);
  const visual = box(codec, zeros(24), u32(width * 65536 + 720), zeros(50), avc);
  const stbl = box('stbl', box('stsd', u32(0, 1), visual), box('stsz', u32(0, 6, 3)),
    box('stts', u32(0, 1, 3, 1000)), box('ctts', u32(0, 3, 1, 1000, 1, 2000, 1, 0)),
    box('stss', u32(0, 1, 1)), box('stsc', u32(0, 1, 1, 3, 1)), box('stco', u32(0, 1, offset)));
  const minf = box('minf', box('vmhd', zeros(12)), box('dinf', box('dref', u32(0, 1), box('url ', u32(1)))), stbl);
  const mdia = box('mdia', box('mdhd', u32(0, 0, 0, 1000, 3000, 0)), box('hdlr', zeros(8), [118, 105, 100, 101], zeros(12)), minf);
  const trak = box('trak', box('tkhd', zeros(84)), mdia);
  return new Blob([Uint8Array.from([...box('mdat', samples), ...box('moov', box('mvhd', zeros(100)), trak)])], { type: 'video/mp4' });
}

const part = { label: 'Hovli', hold: clip(), flight: clip() };
describe('AI sayr — MP4 va interaktiv taqdimot', () => {
  it.each([[1, 35], [1.25, 32], [1.5, 30]])('5 rakurs, parvoz tezligi %s×', async (speed, seconds) => {
    const result = await assemble(Array(5).fill(part), speed);
    expect(result.type).toBe('video/mp4');
    const bytes = new Uint8Array(await result.arrayBuffer());
    const text = new TextDecoder('latin1').decode(bytes);
    const read = (key: string, n: number) => new DataView(bytes.buffer).getUint32(text.indexOf(key) + n - 4);
    expect(read('mvhd', 24) / read('mvhd', 20)).toBeCloseTo(seconds);
    expect(read('stsz', 16)).toBe(30);
    expect(read('stss', 12)).toBe(10);
    expect(text.indexOf('moov')).toBeLessThan(text.indexOf('mdat'));
  });
  it('uzilgan, begona yoki mos kelmaydigan videoni saqlamaydi', async () => {
    await expect(assemble([], 1)).rejects.toThrow();
    for (const speed of [0, Infinity, NaN, -1]) await expect(assemble([part], speed)).rejects.toThrow();
    for (const flight of [new Blob(), clip().slice(0, -4), clip(640), clip(1280, 44), clip(1280, 8, 'hvc1')]) {
      await expect(assemble([{ ...part, flight }], 1)).rejects.toThrow();
    }
  });
  it('HTML aynan yigʻilgan videoni ishlatadi, loyiha nomi va yorliqlar oddiy matn boʻlib qoladi', async () => {
    const title = '</title><img src=x onerror=bad()>', label = '</script><script>bad()</script>';
    const parts = [{ ...part, label }, part];
    const result = await standalone(parts, 1.25, title);
    const html = await result.text();
    expect(result.type).toContain('text/html');
    expect(html).not.toContain(title);
    expect(html).not.toContain(label);
    const video = await assemble(parts, 1.25);
    expect(html).toContain(btoa(String.fromCharCode(...new Uint8Array(await video.arrayBuffer()))));
    expect(html).not.toMatch(/https?:\/\//);
  });
});
