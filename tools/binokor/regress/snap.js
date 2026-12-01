// Binokor yadrosi regress surati. Yadro o'zgarishidan OLDIN va KEYIN ishga tushiriladi, natijalar cmp.js bilan solishtiriladi:
//   node tools/binokor/regress/snap.js mr/public /tmp/eski.json      (main da)
//   node tools/binokor/regress/snap.js mr/public /tmp/yangi.json     (shoxda)
//   node tools/binokor/regress/cmp.js /tmp/eski.json /tmp/yangi.json [--ignore=A.summary.wallTypes]
// To'plam: sinov uyi, v1 namunalari (editor-kernel.js), 400 tasodifiy bino (urug' qat'iy — natija takrorlanadi):
// loyiha turlari, o'qni surish / nomlash / o'chirish / qayta yaratish, erkin va radial o'qlar, nusxa, tom, ko'chirish, ko'zgu.
// Suratga model (ichki gid / types / gseq siz), tekshiruvlar, jamlanma, qavatlar tahlili va 3D sahna hajmi kiradi.
const vm = require('vm'), fs = require('fs'), path = require('path');
const [dir, out] = process.argv.slice(2);
function load() { const code = fs.readFileSync(path.join(dir, 'binokor-yadro.js'), 'utf8') + '\n' + fs.readFileSync(path.join(dir, 'binokor-korinish.js'), 'utf8') + '\n;globalThis.__bk = { build, run, newModel, analyze, TYPES, scene: typeof scene === "function" ? scene : null, planCleanup };';
  const ctx = vm.createContext({ console, Math, JSON, Date }); vm.runInContext(code, ctx); return ctx.__bk; }
const K1 = require(path.join(__dirname, '..', 'editor-kernel.js'));
let seed = 12345; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff, ri = (a, b) => a + Math.floor(rnd() * (b - a + 1)), pick = a => a[ri(0, a.length - 1)];
const LET = 'АБВГДЕЖИКЛ';
function randomBuilding(k) {
  const nx = ri(2, 5), ny = ri(2, 4), sx = Array.from({ length: nx }, () => pick([3, 3.6, 4.2, 6])), sy = Array.from({ length: ny }, () => pick([3, 4.5, 5.7, 6]));
  const c = [`grid x ${sx.join(' ')}`, `grid y ${sy.join(' ')}`, `levels ${ri(1, 3)} 3.0`];
  if (k % 3 === 0) c.push('walltype K300 bearing Temirbeton:300:1.69', 'walltype G150 partition Gazoblok:150:0.14 uz=To‘siq_150', 'wintype OX 1000 1400 sill=0.9', 'doortype DX 900 2100');
  const WT = k % 3 === 0 ? ['T400', 'M200', 'K300'] : ['T400', 'M200'], PT = k % 3 === 0 ? ['P120', 'G150'] : ['P120'];
  const X = i => String(i + 1), Y = j => LET[j], N = (j, i) => Y(j) + X(i);
  const ext = pick(WT); c.push(`wall ${ext} ${N(0, 0)} ${N(0, nx)} ${N(ny, nx)} ${N(ny, 0)} ${N(0, 0)} ref=${pick(['c', 'l', 'r'])} L1`);
  for (let i = 1; i < nx; i++) if (rnd() < 0.7) c.push(`wall ${pick(WT.concat(PT))} ${N(0, i)} ${N(ny, i)} ref=c L1`);
  for (let j = 1; j < ny; j++) if (rnd() < 0.6) c.push(`wall ${pick(PT)} ${N(j, 0)}+${pick([0, 0.3, 0.6])},0 ${N(j, ri(1, nx))} ref=c L1`);
  for (let q = 0; q < ri(1, 4); q++) c.push(`window ${pick(k % 3 === 0 ? ['O15', 'O09', 'OX'] : ['O15', 'O09', 'O12'])} W${ri(1, 4)} ${pick([1.2, 1.5, 2.1])}`);
  c.push(`door ${pick(k % 3 === 0 ? ['D08', 'DX'] : ['D08', 'D10'])} W${ri(1, 4)} ${pick([0.9, 1.6])}`);
  if (rnd() < 0.5) c.push(`column C400 ${N(ri(0, ny), ri(0, nx))} L1`);
  if (rnd() < 0.4) c.push(`beam ${N(0, 1)} ${N(ny, 1)} L1`);
  if (rnd() < 0.5) c.push(`zone ${N(0, 0)}+1.2,1.2 Xona L1`);
  // o'q tahrirlari
  const e = ri(0, 7);
  if (e === 0) c.push(`grid move ${X(1)} ${pick([0.3, -0.3, 0.6])},0`);
  if (e === 1) c.push(`grid move ${Y(1)} 0,${pick([0.3, -0.45])}`);
  if (e === 2) c.push(`grid name ${X(1)} Q7`, `wall P120 ${Y(0)}:Q7+0,1 ${Y(1)}:Q7 ref=c L1`, `grid move Q7 0.25,0`);
  if (e === 3) c.push(`grid del ${X(nx)}`);
  if (e === 4) c.push(`grid add Z1 ${N(0, 0)}+1,1 45`, `wall P120 ${Y(0)}:Z1 ${Y(ny)}:Z1 ref=c L1`, `grid move Z1 0.5,0`);
  if (e === 5) c.push(`grid x ${sx.map(v => v + 0.6).join(' ')}`);
  if (e === 6) c.push(`grid x ${sx.slice(0, -1).join(' ')}; grid y ${sy.concat([3]).join(' ')}`);
  if (e === 7) c.push(`grid polar R ${N(0, 0)} n=4 step=20`, `wall P120 ${N(0, 0)}+0,0 R2:${X(nx)} ref=c L1`);
  if (rnd() < 0.5) c.push('level add', 'copy L1 all');
  if (rnd() < 0.5) c.push(`roof ${pick(['hip', 'gable', 'flat'])} 25 over=0.5`);
  if (rnd() < 0.3) c.push(`move W2 0.2,0`);
  if (rnd() < 0.3) c.push(`set W1 type=${pick(WT)}`);
  if (rnd() < 0.2) c.push(`mirror W2 ${N(0, 0)} ${N(ny, 0)}`);
  return c;
}
const strip = M => JSON.parse(JSON.stringify(M, (k, v) => (k === 'gid' || k === 'g' || k === 'types' || k === 'gseq') ? undefined : v));
const safe = o => { const s = new WeakSet(); return JSON.stringify(o, (k, v) => { if (v instanceof Map) return { __map: [...v.entries()].map(([a, b]) => [a, b && b.g ? { wid: b.g.w && b.g.w.id } : b]) }; if (v && typeof v === 'object') { if (s.has(v)) return '[circ]'; s.add(v); } if (k === 'gid' || k === 'g' && Array.isArray(v) && typeof v[0] === 'string' || k === 'types' || k === 'gseq') return undefined; return v; }); };
const corpus = { uy_test: ['grid x 6 6', 'grid y 6', 'levels 1 3.0', 'grid x 4.2 3.6 4.2; grid y 5.7 1.5 4.2', 'wall T400 А1 А4 ref=c L1', 'wall T400 А4 Г4 ref=c L1', 'wall T400 Г4 Г1 ref=c L1', 'wall T400 Г1 А1 ref=c L1', 'wall M200 Б1 Б4 ref=c L1', 'wall M200 А2 Б2 ref=c L1', 'wall M200 В3 Г3 ref=c L1', 'wall M200 В1 4.2,7.2 ref=c L1', 'window O15 W1 2.1', 'window O15 W1 9.9', 'window O15 W3 6', 'door D10 W5 2', 'door D10 W1 6', 'zone 1.99,3 Mehmonxona L1', 'stair В3 Г4 type=u L1', 'level add', 'copy L1 all', 'roof hip 25 over=0.5', 'foundation strip w=0.6 d=1.5'] };
Object.keys(K1.SAMPLES || {}).forEach(k => corpus['v1_' + k] = String(K1.SAMPLES[k]).split('\n'));
for (let k = 0; k < 400; k++) corpus['rnd' + k] = randomBuilding(k);
const B = load(), res = {}; let okc = 0, errc = 0;
Object.entries(corpus).forEach(([name, cmds]) => { let r; try { const b = B.build(cmds); const A = b.A; errc += b.out.filter(o => !o.ok).length; okc += b.out.filter(o => o.ok).length;
    let sc = null; try { if (B.scene) { const S = B.scene(b.M, A, {}); sc = safe(S).length; } } catch (e) { sc = 'ERR ' + e.message; }
    r = { out: b.out.map(o => o.ok ? 1 : o.err), M: strip(b.M), A: JSON.parse(safe({ checks: A.checks, summary: A.summary, levels: A.levels, wallTypes: A.wallTypes, roof: A.roof, found: A.found })), scene: sc }; }
  catch (e) { r = { crash: e.message }; } res[name] = r; });
// planCleanup (matn darajasi)
try { const pc = B.planCleanup(['levels 1 3', 'wall T400 0,0 6.02,0 6,4 0,4.03 0,0 L1', 'wall P120 3,0 3.01,4 L1', 'window O15 1.5,0 L1', 'door D08 3,2 L1'], {}); res.__planCleanup = pc; } catch (e) { res.__planCleanup = 'ERR ' + e.message; }
fs.writeFileSync(out, JSON.stringify(res)); console.log('loyihalar', Object.keys(corpus).length, 'ok buyruq', okc, 'xato buyruq', errc, 'bayt', fs.statSync(out).size, 'crash', Object.values(res).filter(r => r && r.crash).length);
