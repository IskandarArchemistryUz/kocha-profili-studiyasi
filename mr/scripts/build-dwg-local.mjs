// node scripts/build-dwg-local.mjs <directory containing @mlightcad/libredwg-web 0.10.4>
// The optional conversion module is isolated from the normal app build and the public directory.
import { build } from 'vite';
import { readFile, mkdir, copyFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';

if (!process.argv[2]) throw Error('Pass a local path to @mlightcad/libredwg-web 0.10.4');
const dir = resolve(process.argv[2]);
const pkg = JSON.parse(await readFile(join(dir, 'package.json'), 'utf8'));
if (pkg.name !== '@mlightcad/libredwg-web' || pkg.version !== '0.10.4') throw Error('Expected @mlightcad/libredwg-web 0.10.4');
const root = fileURLToPath(new URL('../', import.meta.url));
const outDir = join(root,'node_modules','.dwg-preview');
process.env.VITE_DWG = '1';
await build({ root, logLevel: 'error', build: { outDir } });
await mkdir(join(outDir,'dwg-reader'),{recursive:true});
for (const ext of ['js','wasm']) {
  const filename = 'libredwg-web.' + ext;
  await copyFile(join(dir,'wasm',filename), join(outDir,'dwg-reader',filename));
}
console.log('Local DWG preview:', outDir);
