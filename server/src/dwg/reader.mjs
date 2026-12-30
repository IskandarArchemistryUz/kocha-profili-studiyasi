// Bir martalik konvertor. Kirish va chiqish ikkilik oqim, haqiqiy fayl tizimidan faqat modul oʻqiladi.
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { MAX_INPUT, MAX_OUTPUT, validDwg } from './convert.js';

async function run() {
  const dir = process.argv[2];
  const chunks = [];
  let length = 0;
  for await (const part of process.stdin) {
    length += part.length;
    if (length > MAX_INPUT) return 2;
    chunks.push(part);
  }
  const bytes = Buffer.concat(chunks, length);
  if (!validDwg(bytes)) return 2;
  const { default: create } = await import(pathToFileURL(join(dir, 'libredwg-web.js')).href);
  const wasmBinary = await readFile(join(dir, 'libredwg-web.wasm'));
  const reader = await create({ wasmBinary, print() {}, printErr() {} });
  try {
    // FS — Emscripten MEMFS. Mezbonning diski ulanmaydi.
    reader.FS.writeFile('/in.dwg', bytes);
    if (reader.dwg_write_dxf('/in.dwg', '/out.dxf') !== 0) return 2;
    const size = reader.FS.stat('/out.dxf').size;
    if (!size) return 2;
    if (size > MAX_OUTPUT) return 3;
    const dxf = reader.FS.readFile('/out.dxf');
    if (!/\n\s*EOF\s*$/.test(Buffer.from(dxf.subarray(-64)).toString('latin1'))) return 2;
    process.stdout.write(dxf);
    return 0;
  } catch { return 2; }
}

try { process.exitCode = await run(); } catch { process.exitCode = 1; }
