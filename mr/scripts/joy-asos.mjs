/**
 * Albom «Joylashuv va kontekst» sahifasi uchun Toshkent asos xaritasi (17.12.2026, prototip):
 * yoʻl grafi (motorway–tertiary, yoʻl boʻyicha eng qisqa masofa uchun), metro chiziqlari va bekatlari, temir yoʻl,
 * daryo va nomli kanallar, aeroport chegarasi, shahar markazi va aeroport terminali.
 * Manba — OpenStreetMap, Lab serveri orqali (api.archemistry.uz/data/overpass). Natija: public/chizmadon/toshkent-joy.json
 * (sahifa ochilganda dangasa yuklanadi, uz-geo.json kabi).
 *   node scripts/joy-asos.mjs [kesh-papka]   — kesh papkada boʻlgan xom javoblar qayta yuklanmaydi
 * Bir tomonlama harakat hisobga olinmaydi (albom kanvasidagi kabi). Graf: kesishmalar tugun, oraliq nuqtalar qirra shaklida;
 * ikki qirra uchrashgan (tarmoqlanmagan) tugunlar bir sinfda boʻlsa birlashtiriladi.
 */
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const OUT = fileURLToPath(new URL('../public/chizmadon/toshkent-joy.json', import.meta.url));
const CACHE = process.argv[2] ?? '/tmp/joy-asos';
const API = 'https://api.archemistry.uz/data/overpass';
const BB = [69.05, 41.10, 69.55, 41.45];          // lon0, lat0, lon1, lat1 — Toshkent shahri, Yangi Toshkent va atrofi
const O = [69, 41], Q = 1e5;                       // butun sonli koordinatalar: (lon − 69) · 1e5, (lat − 41) · 1e5 (~1 m)
const KX = 111320 * Math.cos(41.28 * Math.PI / 180), KY = 110574;

const sleep = ms => new Promise(r => setTimeout(r, ms));
async function osm(name, q) {
  if (!existsSync(CACHE)) mkdirSync(CACHE, { recursive: true });
  const f = `${CACHE}/${name}.json`;
  if (existsSync(f)) return JSON.parse(readFileSync(f, 'utf8'));
  for (let t = 0; t < 8; t++) {
    const r = await fetch(API, { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'Content-Type': 'application/x-www-form-urlencoded' } }).catch(() => null);
    if (r?.ok) { const s = await r.text(); writeFileSync(f, s); return JSON.parse(s); }
    await sleep(5000 * (t + 1));
  }
  throw new Error(`${name}: OSM javob bermadi`);
}
/** katta hududni boʻlaklarga boʻlib soʻrash (server 502 qaytarmasin). Kesh papkada `${name}_*.json` boʻlsa — faqat oʻshalar
 *  (boshqa boʻlinishda olingan boʻlaklar ham boʻladi; bir yoʻl ikki boʻlakda boʻlsa id boʻyicha bittasi olinadi). */
async function tiles(name, sel, nx = 4, ny = 4) {
  const els = [], have = existsSync(CACHE) ? readdirSync(CACHE).filter(f => f.startsWith(name + '_') && f.endsWith('.json')) : [];
  if (have.length) { for (const f of have) els.push(...JSON.parse(readFileSync(`${CACHE}/${f}`, 'utf8')).elements); return els; }
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    const x0 = BB[0] + (BB[2] - BB[0]) * i / nx, x1 = BB[0] + (BB[2] - BB[0]) * (i + 1) / nx, y0 = BB[1] + (BB[3] - BB[1]) * j / ny, y1 = BB[1] + (BB[3] - BB[1]) * (j + 1) / ny;
    const b = `${y0.toFixed(4)},${x0.toFixed(4)},${y1.toFixed(4)},${x1.toFixed(4)}`;
    els.push(...(await osm(`${name}_${i}${j}`, `[out:json][timeout:90];${sel.replaceAll('BB', b)};out geom qt;`)).elements);
  }
  return els;
}

const qx = lon => Math.round((lon - O[0]) * Q), qy = lat => Math.round((lat - O[1]) * Q);
const mxy = (p) => [p.lon * KX, p.lat * KY];
const hav = (a, b) => Math.hypot((b.lon - a.lon) * KX, (b.lat - a.lat) * KY);
/** Douglas–Peucker (metrda) */
function simplify(pts, tol) {
  if (pts.length <= 2) return pts;
  const P = pts.map(mxy), keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
  const st = [[0, pts.length - 1]];
  while (st.length) {
    const [a, b] = st.pop(); let dm = 0, im = -1;
    const [ax, ay] = P[a], [bx, by] = P[b], L = Math.hypot(bx - ax, by - ay) || 1e-9;
    for (let i = a + 1; i < b; i++) { const d = Math.abs((bx - ax) * (ay - P[i][1]) - (ax - P[i][0]) * (by - ay)) / L; if (d > dm) { dm = d; im = i; } }
    if (dm > tol) { keep[im] = 1; st.push([a, im], [im, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}
/** nuqtalar → [x0, y0, dx1, dy1, …] (delta) */
function enc(pts) { const o = []; let px = 0, py = 0; for (const p of pts) { const x = qx(p.lon), y = qy(p.lat); o.push(x - px, y - py); px = x; py = y; } return o; }
const len = pts => pts.reduce((s, p, i) => (i ? s + hav(pts[i - 1], p) : 0), 0);

// ---------- yoʻl grafi ----------
const CLS = h => (/^(motorway|trunk)/.test(h) ? 0 : /^primary/.test(h) ? 1 : 2);
const ways = new Map();
for (const e of await tiles('yol', 'way["highway"~"^(motorway|trunk|primary|secondary|tertiary)(_link)?$"](BB)')) if (e.type === 'way' && e.geometry?.length >= 2) ways.set(e.id, e);
const use = new Map();
for (const w of ways.values()) w.nodes.forEach((n, i) => use.set(n, (use.get(n) ?? 0) + (i === 0 || i === w.nodes.length - 1 ? 2 : 1)));
// xom qirralar: kesishmalar orasida
let edges = [];
for (const w of ways.values()) {
  const c = CLS(w.tags.highway); let s = 0;
  for (let i = 1; i < w.nodes.length; i++) if (i === w.nodes.length - 1 || (use.get(w.nodes[i]) ?? 0) >= 2) {
    edges.push({ a: w.nodes[s], b: w.nodes[i], c, g: w.geometry.slice(s, i + 1) }); s = i;
  }
}
// ikki qirrali (tarmoqlanmagan) tugunlarni birlashtirish — faqat bir sinfda
for (let pass = 0; pass < 6; pass++) {
  const inc = new Map(); edges.forEach((e, k) => { for (const n of [e.a, e.b]) { if (!inc.has(n)) inc.set(n, []); inc.get(n).push(k); } });
  const dead = new Set(); let merged = 0;
  for (const [n, ks] of inc) {
    if (ks.length !== 2 || ks.some(k => dead.has(k))) continue;
    const [e1, e2] = ks.map(k => edges[k]); if (e1 === e2 || e1.c !== e2.c || e1.a === e1.b || e2.a === e2.b) continue;
    const g1 = e1.b === n ? e1.g : [...e1.g].reverse(), s1 = e1.b === n ? e1.a : e1.b;
    const g2 = e2.a === n ? e2.g : [...e2.g].reverse(), s2 = e2.a === n ? e2.b : e2.a;
    if (s1 === s2) continue;
    edges[ks[0]] = { a: s1, b: s2, c: e1.c, g: [...g1, ...g2.slice(1)] }; dead.add(ks[1]); merged++;
  }
  edges = edges.filter((_, k) => !dead.has(k));
  if (!merged) break;
}
// kichik ajralgan boʻlaklar (< 1 km) tashlanadi
{
  const par = new Map(), f = x => { while (par.get(x) !== x) { par.set(x, par.get(par.get(x))); x = par.get(x); } return x; };
  for (const e of edges) { for (const n of [e.a, e.b]) if (!par.has(n)) par.set(n, n); par.set(f(e.a), f(e.b)); }
  const tot = new Map(); for (const e of edges) { const r = f(e.a); tot.set(r, (tot.get(r) ?? 0) + len(e.g)); }
  edges = edges.filter(e => tot.get(f(e.a)) >= 1000);
}
const nid = new Map(), N = [];
const node = (id, p) => { if (!nid.has(id)) { nid.set(id, N.length / 2); N.push(qx(p.lon), qy(p.lat)); } return nid.get(id); };
const E = edges.map(e => {
  const a = node(e.a, e.g[0]), b = node(e.b, e.g[e.g.length - 1]), L = Math.round(len(e.g));
  const mid = simplify(e.g, 6).slice(1, -1), o = [a, b, e.c, L];
  let px = N[a * 2], py = N[a * 2 + 1]; for (const p of mid) { const x = qx(p.lon), y = qy(p.lat); o.push(x - px, y - py); px = x; py = y; }
  return o;
});

// ---------- metro, temir yoʻl, suv, aeroport ----------
const rail = (await osm('rail', `[out:json][timeout:60];way["railway"~"^(rail|subway)$"]["service"!~"."](${BB[1]},${BB[0]},${BB[3]},${BB[2]});out tags geom;`)).elements;
const metro = rail.filter(w => w.tags.railway === 'subway').map(w => enc(simplify(w.geometry, 8)));
const rails = rail.filter(w => w.tags.railway === 'rail' && len(w.geometry) > 150).map(w => enc(simplify(w.geometry, 12)));
const stE = (await osm('metro_st', `[out:json][timeout:60];node["station"="subway"](${BB[1]},${BB[0]},${BB[3]},${BB[2]});out tags;`)).elements;
const st = stE.map(e => [e.tags['name:uz'] ?? e.tags.name ?? '', qx(e.lon), qy(e.lat), e.tags['name:ru'] ?? e.tags.name ?? '', e.tags['name:en'] ?? e.tags.name ?? '']);
const water = (await osm('water', `[out:json][timeout:60];(way["waterway"="river"](${BB[1]},${BB[0]},${BB[3]},${BB[2]});way["waterway"="canal"]["name"](${BB[1]},${BB[0]},${BB[3]},${BB[2]}););out tags geom;`)).elements
  .filter(w => w.geometry?.length >= 2 && len(w.geometry) > 300).map(w => [w.tags.waterway === 'river' ? 0 : 1, ...enc(simplify(w.geometry, 15))]);
const airR = (await osm('air', `[out:json][timeout:60];relation["aeroway"="aerodrome"]["name"~"Toshkent|Tashkent"](41.2,69.2,41.3,69.35);out tags geom;`)).elements[0];
/** tashqi aʼzo yoʻllarini uchma-uch ulab halqa */
function ring(members) {
  const segs = members.filter(m => m.role === 'outer' && m.geometry?.length >= 2).map(m => m.geometry);
  const k = p => `${p.lat.toFixed(6)},${p.lon.toFixed(6)}`, out = [];
  while (segs.length) {
    let r = segs.shift();
    for (let guard = 0; guard < 500 && segs.length; guard++) {
      const end = k(r[r.length - 1]); if (end === k(r[0])) break;
      const i = segs.findIndex(s => k(s[0]) === end || k(s[s.length - 1]) === end); if (i < 0) break;
      const s = segs.splice(i, 1)[0]; r = r.concat((k(s[0]) === end ? s : [...s].reverse()).slice(1));
    }
    if (r.length >= 4) out.push(enc(simplify(r, 10)));
  }
  return out;
}
const air = airR ? ring(airR.members) : [];

const res = {
  v: 1, src: 'OpenStreetMap (api.archemistry.uz/data/overpass)', at: new Date().toISOString().slice(0, 10), bb: BB, o: O, q: Q,
  n: N, e: E, metro, st, rail: rails, water, air,
  pts: { markaz: [qx(69.2797551), qy(41.3111759)], aeroport: [qx(69.2686796), qy(41.263688)] },
};
writeFileSync(OUT, JSON.stringify(res));
console.log(`yoʻl: ${ways.size} yoʻl → ${N.length / 2} tugun, ${E.length} qirra; metro ${metro.length}, bekat ${st.length}, temir yoʻl ${rails.length}, suv ${water.length}, aeroport ${air.length} halqa; ${(JSON.stringify(res).length / 1024).toFixed(0)} KB`);
