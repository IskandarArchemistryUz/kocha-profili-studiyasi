// Ikki regress suratini solishtiradi (snap.js ga qarang): node cmp.js eski.json yangi.json [--ignore=A.summary.wallTypes,…]
const fs = require('fs'); const [fa, fb, ...opt] = process.argv.slice(2);
const ign = ((opt.find(o => o.startsWith('--ignore=')) || '').slice(9)).split(',').filter(Boolean).map(p => p.split('.'));
const a = JSON.parse(fs.readFileSync(fa)), b = JSON.parse(fs.readFileSync(fb));
const J = v => String(JSON.stringify(v)).slice(0, 140);
const walk = (p, u, v) => { if (JSON.stringify(u) === JSON.stringify(v)) return null; if (u && v && typeof u === 'object' && typeof v === 'object') { for (const q of new Set([...Object.keys(u), ...Object.keys(v)])) { const r = walk(p + '.' + q, u[q], v[q]); if (r) return r; } } return p + ': ' + J(u) + '  →  ' + J(v); };
const drop = o => { const c = JSON.parse(JSON.stringify(o)); ign.forEach(path => { let q = c; for (let i = 0; q && i < path.length - 1; i++) q = q[path[i]]; if (q) delete q[path[path.length - 1]]; }); return c; };
let same = 0, onlyIgnored = 0, diff = 0; const ex = [];
for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) { const x = a[k], y = b[k]; if (JSON.stringify(x) === JSON.stringify(y)) { same++; continue; }
  if (ign.length && x && y && JSON.stringify(drop(x)) === JSON.stringify(drop(y))) { onlyIgnored++; continue; }
  diff++; if (ex.length < 10) ex.push(k + ' ' + walk('', x && y ? drop(x) : x, x && y ? drop(y) : y)); }
console.log(JSON.stringify({ bir_xil: same, faqat_etiborsiz_maydon: onlyIgnored, farq: diff })); ex.forEach(e => console.log(e));
process.exit(diff ? 1 : 0);
