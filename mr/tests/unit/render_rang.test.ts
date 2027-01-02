import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { toUpload } from '../../src/render/api';
import { sendSetToRender, sendToRender, type RenderSrc } from '../../src/render/inbox';
import { cachePut } from '../../src/storage/db';

vi.mock('../../src/storage/db', () => ({ cacheGet: async () => [], cachePut: vi.fn() }));
vi.mock('../../src/core/wm', () => ({ exportGate: async () => 'paid', needWm: () => false, freeRaster: vi.fn() }));
vi.mock('../../src/ui/desktop', () => ({ openSvc: vi.fn() }));

const src = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jR9sAAAAASUVORK5CYII=';
const frame = { name: 'Fasad', from: 'mr', subj: 'reja', img: src } as const;
const canvas = vi.fn();
const encode = (b: Blob) => b.arrayBuffer().then(buf => 'data:' + b.type + ';base64,' + btoa(String.fromCharCode(...new Uint8Array(buf))));
describe('Master reja → Render · kadr ranglari', () => {
  beforeEach(() => {
    vi.stubGlobal('document', { createElement: canvas });
    vi.stubGlobal('Image', class { naturalWidth = 1; naturalHeight = 1; async decode() {} });
    vi.stubGlobal('FileReader', class {
      result = '';
      onload = () => {};
      async readAsDataURL(b: Blob) { this.result = await encode(b); this.onload(); }
    });
  });
  afterEach(() => { vi.unstubAllGlobals(); vi.clearAllMocks(); });
  it('bitta rasm va toʻplamda ikkala bosqich ham asl PNG baytlarini saqlaydi', async () => {
    await sendToRender(frame);
    await sendSetToRender([frame, frame]);
    const sets = vi.mocked(cachePut).mock.calls.map(call => call[1] as RenderSrc[]);
    expect(sets.map(s => s.length)).toEqual([1, 2]);
    for (const item of sets.flat()) {
      expect(item).toMatchObject({ img: src, w: 1, h: 1 });
      const result = await toUpload(item.img, 2048, undefined, 'mr');
      expect(await encode(result.blob)).toBe(src);
    }
    expect(canvas).not.toHaveBeenCalled();
  });
  it('notoʻgʻri MIME asl fayl sifatida qaytarilmaydi', async () => {
    const out = new Blob(['canvas'], { type: 'image/png' });
    canvas.mockReturnValue({ getContext: () => ({ fillRect() {}, drawImage() {} }), toBlob: (cb: (b: Blob) => void) => cb(out) });
    const result = await toUpload(src.replace('image/png', 'image/webp'), 2048, undefined, 'mr');
    expect(result.blob).toBe(out);
  });
  it('PNG bir baytga katta boʻlsa, WebP ga oʻtadi va ikkinchi bosqichda qayta siqmaydi', async () => {
    const png = new Blob([new Uint8Array(atob(src.split(',')[1]).length)], { type: 'image/png' });
    const webp = new Blob([Uint8Array.from(atob('UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA'), c => c.charCodeAt(0))], { type: 'image/webp' });
    canvas.mockReturnValue({ getContext: () => ({ fillRect() {}, drawImage() {} }), toBlob: (cb: (b: Blob) => void, type: string) => cb(type === 'image/png' ? png : webp) });
    const first = await toUpload(src, 2048, png.size - 1, 'mr');
    expect(first.blob).toBe(webp);
    const second = await toUpload(await encode(first.blob), 2048, png.size - 1, 'mr');
    expect(await encode(second.blob)).toBe(await encode(webp));
    expect(canvas).toHaveBeenCalledTimes(1);
  });
});
