// turlar.mjs <soniya> — animatsiya turlari: qaysi biri necha martadan keyin sahifani qulatadi
import { createRequire } from 'node:module';
const { chromium } = createRequire(process.cwd() + '/package.json')('playwright');
const sek = +(process.argv[2] || 40), exe = process.env.EXE;
const b = await chromium.launch({ ...(exe ? { executablePath: exe } : {}), args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }); console.log('brauzer', b.version());
const CSS = `body{margin:20px;font:13px sans-serif}.g{display:flex;gap:4px;margin:8px 0}.g button{width:90px;height:32px;border:0;border-radius:9px;background:transparent}.g .on{background:#141414;color:#fff}
.tr button{transition:background-color .15s,box-shadow .15s}.kl .on{animation:kl .4s ease backwards}@keyframes kl{from{clip-path:inset(-2px 46% -2px 46% round 18px);opacity:0}60%{opacity:1}to{clip-path:inset(-2px -2px -2px -2px round 18px)}}
.fk .on{animation:fk .38s ease}@keyframes fk{from{background-color:transparent;box-shadow:0 0 0 1px transparent}}`;
const TUR = {
  'WAAPI fon rangi (eski siljish)': ['', `b=>b.animate([{backgroundColor:'transparent',boxShadow:'none'},{backgroundColor:'transparent',boxShadow:'none'}],{duration:380})`],
  'WAAPI fon rangi, soyasiz': ['', `b=>b.animate([{backgroundColor:'transparent'},{backgroundColor:'transparent'}],{duration:380})`],
  'CSS oʻtish: background-color': ['tr', 'b=>{}'],
  'CSS keyframes: background-color': ['fk', 'b=>{}'],
  'CSS keyframes: clip-path': ['kl', 'b=>{}'],
  'WAAPI clipPath (Render kutish)': ['', `b=>b.animate([{clipPath:'polygon(0 0,-20% 0,0 100%,0 100%)'},{clipPath:'polygon(0 0,100% 0,120% 100%,0 100%)'}],{duration:380,fill:'backwards',delay:20})`],
  'WAAPI translate va eni (yangi siljish)': ['', `b=>{const y=document.createElement('span');y.style.cssText='position:absolute;left:0;top:0;width:90px;height:32px;background:#141414;z-index:-1';b.parentElement.style.cssText='position:relative;isolation:isolate';b.parentElement.appendChild(y);y.animate([{translate:'-90px 0',width:'70px'},{translate:'0 0',width:'90px'}],{duration:380}).onfinish=()=>y.remove()}`]
};
let jami = 0;
await Promise.all(Object.entries(TUR).map(async ([nom, [sinf, fn]], i) => {
  await new Promise(r => setTimeout(r, i * 150)); const c = await b.newContext({ viewport: { width: 500, height: 300 } }), p = await c.newPage(); let qul = false, n = 0; p.on('crash', () => { qul = true; });
  await p.setContent(`<style>${CSS}</style><div class="g ${sinf}">${[1, 2, 3, 4].map(k => `<button${k === 1 ? ' class="on"' : ''}>Tugma ${k}</button>`).join('')}</div>`);
  await p.exposeFunction('son', k => { n = k; }); const t0 = Date.now();
  await p.evaluate(`(()=>{const f=${fn},g=document.querySelector('.g');let k=0;setInterval(()=>{const q=[...g.querySelectorAll('button')],b=q[(k*7+1+(k>>2))%4];q.forEach(x=>x.classList.toggle('on',x===b));f(b);k++;if(k%5===0)son(k)},110)})()`);
  while (!qul && Date.now() - t0 < sek * 1000) await new Promise(r => setTimeout(r, 250));
  console.log((qul ? 'QULADI ' : 'butun  ') + nom + ': ' + n + ' marta, ' + Math.round((Date.now() - t0) / 1000) + ' s'); if (qul) jami++; await c.close().catch(() => {});
}));
await b.close(); console.log('JAMI', jami);
