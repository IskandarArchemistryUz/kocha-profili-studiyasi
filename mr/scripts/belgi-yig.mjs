// Xizmat belgilari («Qalin chiziq», src/ui/belgi-shakl.ts) → CSS niqoblari: xizmatlarda public/sodda.css, bosh sahifa va narxlarda css/min.css.
// Yigʻma qism ikki izoh orasida turadi, qolgan uslubga tegilmaydi. Manba oʻzgarsa: node scripts/belgi-yig.mjs. tests/unit/belgi.test.ts eskirganini aytadi.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

const ildiz = fileURLToPath(new URL('..', import.meta.url));
/** Yigʻma qism qoʻyiladigan fayllar: selektor boshi, tungi holati va belgi [data-svc] dan tashqari olinadigan joylar */
export const FAYL = [
  ['public/sodda.css', 'html.sodda', 'html.sodda[data-theme=dark]', { ks: [':is([data-sd=ks],[data-sd=kt])'], joy: ['[data-sd=joy]'], bg: ['[data-sd=bg]'], ys: ['[data-sd=ys]'], dk: ['[data-sd=dk]'], ren: ['[data-sd=ren]'], bin: ['[data-sd=bin]'], chz: [' .gx.ch'] }],
  ['../css/min.css', '.st', '[data-theme=dark] .st', {}],
];
export const BOSH = '/* belgilar: yigʻma, qoʻlda oʻzgartirilmaydi — node scripts/belgi-yig.mjs */', OXIR = '/* belgilar oxiri */';
const PX = 18;   // sarlavhadagi oʻlcham: qismlari shunga moslab yiriklashtirilgan

const uri = s => `url("data:image/svg+xml,${s.replace(/%/g, '%25').replace(/#/g, '%23').replace(/</g, '%3C').replace(/>/g, '%3E')}")`;
/** Shakl moduli (belgi-shakl.ts) → CSS: --bl-s siyoh, --bl-r material niqobi, --bl-c rangi, --bl-k va --bl-t harakati */
export function blok({ belgi, BELGILAR, BELGI_RANG, BELGI_HARAKAT, RAM }, kun, tun, joy) {
  const svg = ich => uri(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 48 48'><g transform='${RAM}'>${ich}</g></svg>`);
  const qism = q => `<path d='${q.d}'${q.o && q.o < 1 ? ` opacity='${q.o}'` : ''}${q.teshik ? " fill-rule='evenodd'" : ''}/>`;
  const sel = (old, id) => [`${old} [data-svc=${id}]`, ...(joy[id] ?? []).map(x => old + x)].join(',');
  const har = id => { const [t, n] = BELGI_HARAKAT[id]; return `--bl-k:inset(${t === 'tepa' ? '0 0 94% 0' : '94% 0 0 0'});--bl-t:${n ? `${(.3 + n * .04).toFixed(2)}s steps(${n},start)` : '.46s cubic-bezier(.4,0,.2,1)'}`; };
  return [BOSH, `${kun}{--bl-s:${svg(`<path d='${belgi('mr', PX).siyoh}'/>`)}}`,
    ...BELGILAR.map(id => `${sel(kun, id)}{--bl-c:${BELGI_RANG[id][0]};${har(id)};--bl-r:${svg(belgi(id, PX).rang.map(qism).join(''))}}`),
    BELGILAR.filter(id => BELGI_RANG[id][0] !== BELGI_RANG[id][1]).map(id => `${sel(tun, id)}{--bl-c:${BELGI_RANG[id][1]}}`).join(''),
    '@keyframes bl-tol{from{clip-path:var(--bl-k)}to{clip-path:inset(0 0 0 0)}}', OXIR].join('\n');
}
/** Fayldagi yigʻma qismni almashtiradi (yoʻq boʻlsa — oxiriga qoʻshadi) */
export function qoy(css, b) {
  const i = css.indexOf(BOSH), j = css.indexOf(OXIR);
  return i < 0 ? `${css.replace(/\n*$/, '\n')}${b}\n` : css.slice(0, i) + b + css.slice(j + OXIR.length);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const r = await build({ root: ildiz, configFile: false, logLevel: 'warn', publicDir: false, build: { write: false, minify: false, lib: { entry: `${ildiz}src/ui/belgi-shakl.ts`, formats: ['es'], fileName: 'b' } } });
  const m = await import(`data:text/javascript,${encodeURIComponent((Array.isArray(r) ? r[0] : r).output[0].code)}`);
  for (const [f, ...q] of FAYL) { const p = ildiz + f, b = blok(m, ...q); writeFileSync(p, qoy(readFileSync(p, 'utf8'), b)); console.log(f, b.length, 'bayt'); }
}
