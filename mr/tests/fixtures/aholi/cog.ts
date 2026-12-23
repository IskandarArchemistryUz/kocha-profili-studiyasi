/**
 * Irpin atrofidagi haqiqiy GHS-POP kataklari (irpin.json) — bitta 512×512 plitkali TIFF: asl fayl bilan bir xil tuzilma (Deflate, float64, 3″).
 * Birlik va E2E sinovlarda jrc-ghsl serveri oʻrnida.
 */
export interface Cells { lon0: number; lat0: number; dx: number; dy: number; w: number; h: number; /** kishi ×10 */ v: number[] }

export async function cog(d: Cells): Promise<Uint8Array> {
  const T = 512, t = new DataView(new ArrayBuffer(T * T * 8)); if (d.w > T || d.h > T) throw new Error('kataklar bitta plitkaga sigʻmaydi');
  for (let j = 0; j < T; j++) for (let i = 0; i < T; i++) t.setFloat64((j * T + i) * 8, i < d.w && j < d.h ? d.v[j * d.w + i] / 10 : -200, true);
  const z = new Uint8Array(await new Response(new Blob([t.buffer]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer()), S: Record<number, number> = { 3: 2, 4: 4, 12: 8 };
  const tags: [number, number, number[]][] = [[256, 3, [T]], [257, 3, [T]], [258, 3, [64]], [259, 3, [8]], [322, 3, [T]], [323, 3, [T]], [324, 4, [0]], [325, 4, [z.length]], [339, 3, [3]], [33550, 12, [d.dx, d.dy, 0]], [33922, 12, [0, 0, 0, d.lon0, d.lat0, 0]]];
  let ext = 14 + tags.length * 12; const n = ext + 24 + 48, out = new Uint8Array(n + z.length), h = new DataView(out.buffer); tags[6][2][0] = n;
  h.setUint16(0, 0x4949, true); h.setUint16(2, 42, true); h.setUint32(4, 8, true); h.setUint16(8, tags.length, true);
  tags.forEach(([tag, typ, v], k) => {
    const e = 10 + k * 12, put = (at: number) => v.forEach((x, i) => typ === 3 ? h.setUint16(at + i * 2, x, true) : typ === 4 ? h.setUint32(at + i * 4, x, true) : h.setFloat64(at + i * 8, x, true));
    h.setUint16(e, tag, true); h.setUint16(e + 2, typ, true); h.setUint32(e + 4, v.length, true);
    if (S[typ] * v.length <= 4) put(e + 8); else { h.setUint32(e + 8, ext, true); put(ext); ext += S[typ] * v.length; }
  });
  out.set(z, n); return out;
}
