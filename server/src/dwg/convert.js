import { spawn } from 'node:child_process';
import { readFile, access } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const MAX_INPUT = 32 * 1024 * 1024;
export const MAX_OUTPUT = 96 * 1024 * 1024;
const worker = fileURLToPath(new URL('./reader.mjs', import.meta.url));
const problem = code => Object.assign(new Error('DWG conversion failed'), { code });

export async function readerPath(dir) {
  const pkg = JSON.parse(await readFile(resolve(dir, 'package.json'), 'utf8'));
  if (pkg.name !== '@mlightcad/libredwg-web' || pkg.version !== '0.10.4') throw problem('module');
  const path = resolve(dir, 'wasm');
  await Promise.all(['js', 'wasm'].map(ext => access(resolve(path, 'libredwg-web.' + ext))));
  return path;
}

export function validDwg(input) {
  return Buffer.isBuffer(input) && input.length >= 6 && input.length <= MAX_INPUT &&
    /^AC10(14|15|18|21|24|27|32)$/.test(input.toString('latin1', 0, 6));
}

/** Alohida jarayon har bir chizmadan soʻng tugaydi. DWG va DXF faqat quvur va tezkor xotirada. */
export async function convertDwg(input, dir, signal, timeout = 45_000) {
  if (signal.aborted) throw problem('cancelled');
  if (!validDwg(input)) throw problem('invalid');
  return new Promise((ok, fail) => {
    const child = spawn(process.execPath, ['--max-old-space-size=256', worker, dir], {
      windowsHide: true, shell: false, stdio: ['pipe', 'pipe', 'ignore'],
      // Konvertorga asosiy API ning hisob maʼlumotlarini bermaymiz.
      env: process.platform === 'win32' ? { SystemRoot: process.env.SystemRoot } : {},
    });
    const chunks = [];
    let size = 0, error = '';
    const stop = code => {
      if (error) return;
      error = code;
      child.kill('SIGKILL');
    };
    const cancel = () => stop('cancelled');
    signal.addEventListener('abort', cancel, { once: true });
    const timer = setTimeout(() => stop('timeout'), timeout);
    child.once('error', () => { error ||= 'module'; });
    child.stdin.on('error', () => stop('pipe'));
    child.stdout.on('error', () => stop('pipe'));
    child.stdout.on('data', chunk => {
      size += chunk.length;
      if (size > MAX_OUTPUT) stop('large');
      else if (!error) chunks.push(chunk);
    });
    // Joy faqat jarayon yopilib, quvurlar ham tugaganda bo‘shaydi.
    child.once('close', code => {
      clearTimeout(timer);
      signal.removeEventListener('abort', cancel);
      if (error || code !== 0 || !size) {
        fail(problem(error || (code === 2 ? 'invalid' : code === 3 ? 'large' : 'module')));
      } else ok(Buffer.concat(chunks, size));
    });
    child.stdin.end(input);
  });
}
