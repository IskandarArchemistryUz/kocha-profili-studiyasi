// Silent H.264 remuxer. Keep samples in their original Blobs, edit timing and indices only.
// Covers ordinary non-fragmented MP4 output from the render service (32-bit offsets).
type Bytes = Uint8Array<ArrayBuffer>;
export interface Segment { blob: Blob; duration: number }
export const SCALE = 90000;
const MAX = 0xffffffff;
function check(value: unknown): asserts value {
  if (!value) throw new Error('MP4');
}
const view = (b: Bytes) => new DataView(b.buffer, b.byteOffset, b.length);
const u32 = (b: Bytes, n: number) => view(b).getUint32(n);
const name = (b: Bytes) => String.fromCharCode(...b.subarray(4, 8));
const ascii = (s: string) => new TextEncoder().encode(s);
function numbers(...values: number[]): Bytes {
  const out = new Uint8Array(values.length * 4), v = view(out);
  values.forEach((n, i) => { check(Number.isInteger(n) && n >= 0 && n <= MAX); v.setUint32(i * 4, n); });
  return out;
}
function join(...parts: Bytes[]): Bytes {
  const out = new Uint8Array(parts.reduce((n, part) => n + part.length, 0));
  let offset = 0;
  for (const p of parts) { out.set(p, offset); offset += p.length; }
  return out;
}
const header = (type: string, n: number) => join(numbers(n + 8), ascii(type));
const box = (type: string, ...parts: Bytes[]) => join(header(type, parts.reduce((n, p) => n + p.length, 0)), ...parts);
function children(b: Bytes, start = 8): Bytes[] {
  const out: Bytes[] = [];
  for (let i = start; i < b.length;) {
    const n = u32(b, i);
    check(n >= 8 && n <= b.length - i && out.length < 4096);
    out.push(b.subarray(i, i + n));
    i += n;
  }
  return out;
}
function find(b: Bytes, type: string, start = 8): Bytes {
  const part = children(b, start).find(p => name(p) === type);
  check(part);
  return part;
}
function fields(b: Bytes, changes: Record<number, number>): Bytes {
  const out = b.slice();
  for (const [i, v] of Object.entries(changes)) view(out).setUint32(Number(i), v);
  return out;
}
function table(type: string, values: number[], cols = 1): Bytes {
  const rows = new Uint8Array(4 * values.length), v = view(rows);
  values.forEach((value, i) => v.setUint32(i * 4, value));
  return box(type, numbers(0, values.length / cols), rows);
}
function runTable(type: string, values: number[]) {
  const rows: number[] = [];
  for (const value of values) {
    if (rows.length && rows[rows.length - 1] === value) rows[rows.length - 2]++;
    else rows.push(1, value);
  }
  return table(type, rows, 2);
}
function expand(b: Bytes, count: number): number[] {
  const values: number[] = [];
  check(b.length === 16 + u32(b, 12) * 8 && b[8] <= 1);
  for (let i = 16; i < b.length; i += 8) {
    const n = u32(b, i), v = b[8] === 1 ? view(b).getInt32(i + 4) : u32(b, i + 4);
    check(n > 0 && values.length + n <= count);
    for (let j = 0; j < n; j++) values.push(v);
  }
  check(values.length === count);
  return values;
}
function parameterSets(avc: Bytes) {
  check(avc[8] === 1 && (avc[12] & 3) === 3);
  const parts: Bytes[] = [];
  let i = 14;
  function entries(n: number, type: number) {
    check(n > 0);
    for (let k = 0; k < n; k++) {
      const len = view(avc).getUint16(i); i += 2;
      check(len > 0 && i + len <= avc.length && (avc[i] & 31) === type);
      parts.push(numbers(len), avc.subarray(i, i + len)); i += len;
    }
  }
  entries(avc[13] & 31, 7);
  entries(avc[i++], 8);
  return join(...parts);
}

async function parse(blob: Blob) {
  const bytes = async (pos: number, n: number) => new Uint8Array(await blob.slice(pos, pos + n).arrayBuffer());
  let moov: Bytes | undefined;
  const payload: [number, number][] = [];
  check(blob && blob.size > 0 && blob.size <= MAX);
  for (let i = 0, boxes = 0; i < blob.size; boxes++) {
    const b = await bytes(i, 8), n = u32(b, 0);
    check(boxes < 512 && n >= 8 && n <= blob.size - i && name(b) !== 'moof');
    if (name(b) === 'moov') {
      check(!moov && n <= 4 * 1024 ** 2);
      moov = await bytes(i, n);
    } else if (name(b) === 'mdat') payload.push([i + 8, i + n]);
    i += n;
  }
  check(moov && payload.length);
  const trak = children(moov).find(t => name(t) === 'trak' && u32(find(find(t, 'mdia'), 'hdlr'), 16) === 0x76696465);
  check(trak);
  const media = find(trak, 'mdia'), minf = find(media, 'minf'), stbl = find(minf, 'stbl');
  const part = (key: string) => find(stbl, key);
  const sd = part('stsd'), entry = children(sd, 16)[0];
  check(u32(sd, 12) === 1 && entry && ['avc1', 'avc3'].includes(name(entry)));
  check(view(entry).getUint16(32) && view(entry).getUint16(34));
  const avc = find(entry, 'avcC', 86), params = parameterSets(avc);
  const sz = part('stsz'), count = u32(sz, 16), fixed = u32(sz, 12);
  check(count > 0 && count <= 10000 && sz.length === 20 + (fixed ? 0 : count * 4));
  const sizes = Array.from({length: count}, (_, i) => fixed || u32(sz, 20 + 4 * i));
  const sync = new Set<number>(), ss = children(stbl).find(b => name(b) === 'stss');
  if (ss) {
    check(u32(ss, 12) <= count && ss.length === 16 + 4 * u32(ss, 12));
    for (let i = 16; i < ss.length; i += 4) {
      const k = u32(ss, i) - 1;
      check(k >= 0 && k < count);
      sync.add(k);
    }
  } else for (let i = 0; i < count; i++) sync.add(i);
  check(sync.has(0));
  const stts = expand(part('stts'), count), ct = children(stbl).find(b => name(b) === 'ctts');
  const offsets = ct ? expand(ct, count) : Array<number>(count).fill(0);
  const sc = part('stsc'), co = part('stco'), starts: number[] = [];
  check(sc.length === 16 + 12 * u32(sc, 12) && u32(sc, 16) === 1);
  check(co.length === 16 + 4 * u32(co, 12) && u32(co, 12) <= count);
  let group = 0;
  for (let i = 1; i <= u32(co, 12); i++) {
    if (group + 1 < u32(sc, 12) && u32(sc, 28 + 12 * group) === i) group++;
    const n = u32(sc, 20 + 12 * group), begin = u32(co, 12 + i * 4);
    check(n > 0 && starts.length + n <= count && u32(sc, 24 + 12 * group) === 1);
    let p = begin;
    for (let j = 0; j < n; j++) {
      const size = sizes[starts.length];
      check(size >= 5 && p + size <= blob.size);
      starts.push(p); p += size;
    }
    check(payload.some(([lo, hi]) => begin >= lo && p <= hi));
  }
  check(starts.length === count && group + 1 === u32(sc, 12));
  const mvhd = find(moov, 'mvhd'), tkhd = find(trak, 'tkhd'), mdhd = find(media, 'mdhd');
  check([mvhd, tkhd, mdhd].every(b => b[8] === 0) && u32(mdhd, 20) > 0);
  const ticks = stts.reduce((n, v) => n + v, 0);
  check(stts.every(n => n > 0));
  return {mvhd, tkhd, mdhd, entry, avc, params, media, minf, sizes, sync, stts, offsets, starts, count, ticks};
}
type Video = Awaited<ReturnType<typeof parse>>;

// The output is avc3. Prepend the appropriate SPS / PPS to each keyframe.
// Map decode and presentation timestamps separately to preserve B-frame order.
export async function remux(segments: Segment[]): Promise<Blob> {
  const cache = new Map<Blob, Video>(), parts: BlobPart[] = [];
  const sizes: number[] = [], keys: number[] = [], chunks: number[] = [], chunkMap: number[] = [];
  const durations: number[] = [], shifts: number[] = [];
  let first: Video | undefined, total = 0, bytes = 0, delay = 0, lastCount = 0;
  for (const {blob, duration} of segments) {
    const src = cache.get(blob) ?? await parse(blob);
    cache.set(blob, src);
    first ??= src;
    check(u32(first.entry, 32) === u32(src.entry, 32) && first.avc[9] === src.avc[9]);
    const {count, sync, params, starts, offsets, stts, ticks} = src;
    const span = Math.round(SCALE * duration);
    check(Number.isSafeInteger(span) && span >= count && span + total <= MAX);
    total += span;
    chunks.push(bytes);
    if (count !== lastCount) { chunkMap.push(chunks.length, count, 1); lastCount = count; }
    let dts = 0, origin = Infinity, start = -1, end = -1;
    for (let i = 0; i < count; i++) { origin = Math.min(origin, dts + offsets[i]); dts += stts[i]; }
    // Some 4 s providers include the next anchor at t=4. Keep it as a
    // decoder reference but give that endpoint only one presentation tick.
    const tail = count === 97 && stts.every(d => d * 24 === u32(src.mdhd, 20));
    const map = (t: number) => tail && t < ticks ? Math.round(t * (span - 1) / (ticks - stts[0])) : Math.round(t * span / ticks);
    dts = 0;
    const flush = () => { if (start >= 0) parts.push(blob.slice(start, end)); };
    for (let i = 0; i < count; i++) {
      const key = sync.has(i), p = starts[i], size = src.sizes[i];
      if (key || p !== end) {
        flush();
        if (key) { parts.push(params); keys.push(sizes.length + 1); }
        start = p;
      }
      end = p + size;
      const added = size + (key ? params.length : 0);
      sizes.push(added); bytes += added;
      const decode = map(dts), present = map(dts + offsets[i] - origin);
      dts += stts[i];
      const delta = map(dts) - decode;
      check(delta > 0 && present >= 0 && present < span);
      durations.push(delta); shifts.push(present - decode);
      delay = Math.max(delay, decode - present);
    }
    flush();
  }
  check(first);
  const ftyp = box('ftyp', ascii('iso6'), numbers(512), ascii('iso6isomavc3mp41'));
  const {entry, avc, mvhd, tkhd, mdhd, media, minf} = first;
  const desc = box('avc3', entry.subarray(8, 86), avc, ...children(entry, 86).filter(b => ['pasp', 'colr'].includes(name(b))));
  const stsd = box('stsd', numbers(0, 1), desc);
  const stts = runTable('stts', durations), ctts = runTable('ctts', shifts.map(n => n + delay));
  const stss = table('stss', keys), stsc = table('stsc', chunkMap, 3);
  const stsz = box('stsz', numbers(0, 0), table('size', sizes).subarray(12));
  const movie = fields(mvhd, {20: SCALE, 24: total}), track = fields(tkhd, {28: total});
  const md = fields(mdhd, {20: SCALE, 24: total});
  const edits = box('edts', box('elst', numbers(0, 1, total, delay, 0x10000)));
  function metadata(start: number) {
    const stco = table('stco', chunks.map(n => n + start));
    const indices = box('stbl', stsd, stts, stss, ctts, stsc, stsz, stco);
    const min = box('minf', find(minf, 'vmhd'), find(minf, 'dinf'), indices);
    return box('moov', movie, box('trak', track, edits, box('mdia', md, find(media, 'hdlr'), min)));
  }
  const start = ftyp.length + metadata(0).length + 8;
  check(bytes + start <= MAX);
  return new Blob([ftyp, metadata(start), header('mdat', bytes), ...parts], {type: 'video/mp4'});
}
