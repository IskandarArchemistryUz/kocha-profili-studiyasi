// node scripts/build-dwg-local.mjs — mahalliy mijoz. /dwg/convert ni shu manzildagi API qabul qiladi.
import { build } from 'vite';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const outDir = join(root, 'node_modules', '.dwg-server-preview');
process.env.VITE_DWG = '1';
await build({ root, logLevel: 'error', build: { outDir } });
console.log('Local DWG client:', outDir);
