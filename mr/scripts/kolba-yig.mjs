// Parda skripti: src/ui/parda-sahifa.ts → public/kolba.js (bitta fayl, uslubi ichida; hamma sahifada defer bilan yuklanadi).
// Manba oʻzgarsa: node scripts/kolba-yig.mjs. tests/unit/kolba.test.ts yigʻma eskirganini manba izidan biladi.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

const ildiz = fileURLToPath(new URL('..', import.meta.url));
export const MANBA = ['kolba-shakl.ts', 'kolba.ts', 'kolba.css', 'parda.ts', 'parda-sahifa.ts', 'desktop.ts'].map(f => `src/ui/${f}`);
export const iz = () => createHash('sha256').update(MANBA.map(f => readFileSync(ildiz + f, 'utf8').replace(/\r\n/g, '\n')).join('\0')).digest('hex').slice(0, 16);

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const boshqaCss = { name: 'faqat-kolba-css', enforce: 'pre', load: id => /\.css$/.test(id.split('?')[0]) && !/kolba\.css$/.test(id.split('?')[0]) ? '' : null };
  const r = await build({ root: ildiz, configFile: false, logLevel: 'warn', plugins: [boshqaCss], publicDir: false,
    build: { write: false, target: 'es2020', cssCodeSplit: false, lib: { entry: `${ildiz}src/ui/parda-sahifa.ts`, formats: ['iife'], name: 'K_', fileName: () => 'kolba.js', cssFileName: 'kolba' } } });
  const out = (Array.isArray(r) ? r[0] : r).output, js = out.find(x => x.type === 'chunk').code.trim(), css = String(out.find(x => /\.css$/.test(x.fileName)).source).trim();
  const uslub = `!function(){var s=document.createElement("style");s.textContent=${JSON.stringify(css)};document.head.appendChild(s)}();`;
  writeFileSync(`${ildiz}public/kolba.js`, `/* Yigʻma fayl — qoʻlda oʻzgartirilmaydi: node scripts/kolba-yig.mjs · iz ${iz()} */\n${uslub}\n${js}\n`);
  console.log('public/kolba.js', js.length + uslub.length, 'bayt');
}
