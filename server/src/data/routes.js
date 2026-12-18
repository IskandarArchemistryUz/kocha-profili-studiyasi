/* /data/* — hudud ma'lumoti serverda: kesh + manba manifesti.
   POST /data/overpass — Overpass so'rovi (brauzerdagi bilan bir xil), javob 30 kun keshlanadi; barcha serverlarga birdan, birinchi javob (≤ 25 s).
   GET  /data/sources  — manbalar reyestri (litsenziya, atributsiya).
   GET  /data/overture/buildings?bbox=w,s,e,n — Overture binolari (≤ 0,06°), 90 kun kesh; kalit bbox 4 xonaga yaxlitlanadi.
   GET  /data/wind?lat=&lon= — ERA5 shamol guli (0,25° katak), 10 yil kesh; tayyorlanayotgan bo'lsa 202.
        ERA5 kaliti yo'q yoki Copernicus yiqilsa — NASA POWER (kalitsiz, 0,5° katak), 10 yil kesh (12.11.2026).
   GET  /data/file/:set/:name — tayyor ma'lumot fayllari nusxasi (lst, narx, kadastr), 1 kun; manba yiqilsa — eski nusxa (files.js, 24.11.2026). */
import { SOURCES, sourceInfo } from './sources.js';
import { makeOverture, MAX_SPAN } from './overture.js';
import { snap } from './era5.js';
import { snapP } from './power.js';
import { registerFiles } from './files.js';

export const OVERPASS_SERVERS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
];
const MAX_Q = 8000;
// 18.12 (audit C43): proksi faqat hudud soʻrovlariga — butun dunyo boʻyicha ogʻir soʻrov, katta javob va koʻp parallel ish yoʻq
export const OVERPASS_MAX_SPAN = 0.5;       // bbox tomoni, gradus (Lab soʻrovlari ≤ ~0,1°)
export const OVERPASS_MAX_AROUND = 20_000;  // around: radiusi, m
export const OVERPASS_MAX_BYTES = 32 * 2 ** 20;
export const OVERPASS_MAX_JOBS = 6;         // bir vaqtda tashqi soʻrovlar (keshdan javob cheklanmaydi)

/** Soʻrov hududi cheklanganmi: [bbox:] sarlavhasi yoki har bir tanlov bayonotida (…) filtri; bbox/around oʻlchami chegarada. null — yaroqli, aks holda sabab. */
export function overpassScopeError(q) {
  const num = (v) => Number(v);
  const boxes = [...q.matchAll(/\[bbox:\s*(-?[\d.]+)\s*,\s*(-?[\d.]+)\s*,\s*(-?[\d.]+)\s*,\s*(-?[\d.]+)\s*\]/g), ...q.matchAll(/\(\s*(-?[\d.]+)\s*,\s*(-?[\d.]+)\s*,\s*(-?[\d.]+)\s*,\s*(-?[\d.]+)\s*\)/g)];
  for (const m of boxes) {
    const [s, w, n, e] = m.slice(1, 5).map(num);
    if (![s, w, n, e].every(Number.isFinite) || n < s || e < w || n - s > OVERPASS_MAX_SPAN || e - w > OVERPASS_MAX_SPAN) return 'bbox';
  }
  for (const m of q.matchAll(/around(?:\.\w+)?\s*:\s*([\d.]+)/g)) if (!(num(m[1]) <= OVERPASS_MAX_AROUND)) return 'around';
  if (/^\s*\[out:json\][^;]*\[bbox:/.test(q)) return null;   // sarlavhadagi bbox hamma bayonotni cheklaydi
  // sarlavhasiz: har bir tanlov bayonotida (bbox / around / pivot / id / area.x / is_in) filtri boʻlsin
  // qoʻshtirnoq ichidagi qiymatlar (regex qavslari) hisobga olinmaydi
  const body = q.replace(/^\s*(\[[^\]]*\]\s*)+;?/, '').replace(/"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'/g, '""');
  for (const m of body.matchAll(/(?:^|[;(])\s*(node|way|rel|relation|nwr|nw|wr|nr|area)\b([^;]*)/g)) {
    if (!/\(/.test(m[2])) return 'scope';
  }
  return null;
}

export const TREES_WFS = 'https://maps.tashkent.uz/greentashkent/geoserver/greentashkent_db/wfs';
export const TREES_SPAN = 0.02;
// shaxsga oid maydonlar (volunteer_id, dendrologist_id) soʻralmaydi (14.11.2026)
const TREE_FIELDS = ['dbh_cm', 'crowndiameter_m', 'height_m', 'name_oz', 'name_ru', 'is_verified', 'geom'];

/** Javobni hajm chegarasi bilan oʻqish (butun javob xotiraga chegarasiz yigʻilmasin) */
async function readCapped(r, max) {
  const len = Number(r.headers?.get?.('content-length'));
  if (len > max) throw new Error(`javob juda katta (${len} B)`);
  if (!r.body?.getReader) { const t = await r.text(); if (Buffer.byteLength(t) > max) throw new Error('javob juda katta'); return t; }
  const rd = r.body.getReader(), parts = []; let n = 0;
  for (;;) {
    const { done, value } = await rd.read(); if (done) break;
    n += value.byteLength;
    if (n > max) { await rd.cancel().catch(() => {}); throw new Error(`javob juda katta (> ${max} B)`); }
    parts.push(Buffer.from(value));
  }
  return Buffer.concat(parts).toString('utf8');
}

export function registerData(app, { cache, fetchImpl = fetch, servers = OVERPASS_SERVERS, limited, timeoutMs = 25_000, maxBytes = OVERPASS_MAX_BYTES, maxJobs = OVERPASS_MAX_JOBS, overture = makeOverture({ fetchImpl }), era5 = null, power = null, powerWaitMs = 20_000, files = null }) {
  // GET /data/file/:set/:name — tayyor maʼlumot fayllari (Landsat, narx, kadastr agregati) server nusxasidan — files.js
  if (files?.dir) registerFiles(app, { dir: files.dir, fetchImpl, limited, timeoutMs, now: files.now });
  app.get('/data/sources', async () => ({ sources: Object.keys(SOURCES).map(sourceInfo) }));

  const inflight = new Map();   // bir xil so'rov bir vaqtda kelsa — bitta tashqi so'rov
  app.post('/data/overpass', async (req, reply) => {
    const q = typeof req.body?.data === 'string' ? req.body.data : '';
    // faqat JSON chiqaradigan, cheklangan hajmdagi so'rov (proksi suiiste'mol qilinmasin)
    if (!q || q.length > MAX_Q || !/^\s*\[out:json\]/.test(q)) return reply.code(400).send({ error: 'bad_request', message: 'Overpass so‘rovi [out:json] bilan boshlanishi kerak' });
    const scope = overpassScopeError(q);
    if (scope) return reply.code(400).send({ error: 'bad_scope', message: 'Overpass so‘rovi hudud bilan cheklangan bo‘lsin (bbox ≤ 0,5°, around ≤ 20 km)', scope });
    const src = SOURCES.osm, key = `overpass:${q}`;
    const hit = await cache.get(key, src.ttlDays);
    if (hit) return reply.header('content-type', 'application/json').header('x-cache', 'hit').header('x-source', 'osm').send(hit.body);
    if (limited?.(req.ip, 30)) return reply.code(429).send({ error: 'rate', message: 'Juda ko‘p so‘rov — birozdan keyin' });
    let job = inflight.get(key);
    // brauzer bu holda ochiq Overpass serverlariga oʻzi oʻtadi (context/load.ts)
    if (!job && inflight.size >= maxJobs) return reply.code(503).send({ error: 'busy', message: 'OSM proksisi band — birozdan keyin' });
    if (!job) {
      // Barcha serverlarga birdan (sayt 25.10: ketma-ket 4 × 60 s — brauzer/nginx 30 s da uzib qo'yardi, javob hech qachon yetib bormasdi);
      // birinchi yaroqli javob olinadi, qolganlari to'xtatiladi
      job = (async () => {
        const ctls = servers.map(() => new AbortController());
        const one = async (url, i) => {
          const t = setTimeout(() => ctls[i].abort(), timeoutMs);
          try {
            const r = await fetchImpl(url, { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'ArchemistryLab/1.0 (+https://archemistry.uz)' }, signal: ctls[i].signal });
            if (!r.ok) throw new Error(`${url} ${r.status}`);
            const body = await readCapped(r, maxBytes), j = JSON.parse(body);
            if (!Array.isArray(j.elements)) throw new Error(`${url}: ${String(j.remark ?? 'bo‘sh').slice(0, 80)}`);
            return { body, host: new URL(url).host };
          } finally { clearTimeout(t); }
        };
        let win;
        try { win = await Promise.any(servers.map(one)); } catch (e) { throw new Error(e.errors?.map((x) => x.message).join('; ').slice(0, 300) || 'Overpass javob bermadi'); }
        finally { for (const c of ctls) c.abort(); }
        await cache.put(key, win.body, { source: 'osm', server: win.host, licence: src.licence, attribution: src.attribution, odbl: true });
        return win.body;
      })().finally(() => inflight.delete(key));
      inflight.set(key, job);
    }
    try {
      const body = await job;
      return reply.header('content-type', 'application/json').header('x-cache', 'miss').header('x-source', 'osm').send(body);
    } catch (e) { req.log.warn(e); return reply.code(502).send({ error: 'upstream', message: 'OSM serverlari javob bermadi' }); }
  });

  /* ---------- Overture binolari ---------- */
  const ovInflight = new Map();
  app.get('/data/overture/buildings', async (req, reply) => {
    const raw = String(req.query?.bbox ?? '').split(',').map(Number);
    if (raw.length !== 4 || !raw.every(Number.isFinite)) return reply.code(400).send({ error: 'bad_request', message: 'bbox=g‘arb,janub,sharq,shimol' });
    // 4 xona (~10 m) — yaqin so'rovlar bitta kesh yozuviga tushadi; tashqariga kengaytiriladi
    const bb = [Math.floor(raw[0] * 1e4) / 1e4, Math.floor(raw[1] * 1e4) / 1e4, Math.ceil(raw[2] * 1e4) / 1e4, Math.ceil(raw[3] * 1e4) / 1e4];
    if (!(bb[0] < bb[2] && bb[1] < bb[3]) || bb[2] - bb[0] > MAX_SPAN || bb[3] - bb[1] > MAX_SPAN || bb[0] < -180 || bb[2] > 180 || bb[1] < -90 || bb[3] > 90)
      return reply.code(400).send({ error: 'bad_request', message: `bbox ${MAX_SPAN}° dan oshmasin` });
    const src = SOURCES.overture, key = `overture:bld:${bb.join(',')}`;
    const hit = await cache.get(key, src.ttlDays);
    if (hit) return reply.header('content-type', 'application/json').header('x-cache', 'hit').header('x-source', 'overture').send(hit.body);
    if (limited?.(req.ip, 10)) return reply.code(429).send({ error: 'rate', message: 'Juda ko‘p so‘rov — birozdan keyin' });
    let job = ovInflight.get(key);
    if (!job) {
      job = (async () => {
        const r = await overture.buildings(bb);
        const body = JSON.stringify({ source: 'overture', release: r.release, attribution: src.attribution, licence: src.licence, bbox: bb, buildings: r.buildings });
        await cache.put(key, body, { source: 'overture', release: r.release, licence: src.licence, attribution: src.attribution, odbl: true });
        return body;
      })().finally(() => ovInflight.delete(key));
      ovInflight.set(key, job);
    }
    try {
      const body = await job;
      return reply.header('content-type', 'application/json').header('x-cache', 'miss').header('x-source', 'overture').send(body);
    } catch (e) { req.log.warn(e); return reply.code(502).send({ error: 'upstream', message: 'Overture ma’lumoti olinmadi' }); }
  });

  /* ---------- daraxtlar reyestri (green.tashkent.uz WFS) — Bogʻshunos, 23.11.2026 ---------- */
  const trInflight = new Map();
  app.get('/data/trees', async (req, reply) => {
    const raw = String(req.query?.bbox ?? '').split(',').map(Number);
    if (raw.length !== 4 || !raw.every(Number.isFinite)) return reply.code(400).send({ error: 'bad_request', message: 'bbox=g‘arb,janub,sharq,shimol' });
    const bb = [Math.floor(raw[0] * 1e4) / 1e4, Math.floor(raw[1] * 1e4) / 1e4, Math.ceil(raw[2] * 1e4) / 1e4, Math.ceil(raw[3] * 1e4) / 1e4];
    if (!(bb[0] < bb[2] && bb[1] < bb[3]) || bb[2] - bb[0] > TREES_SPAN || bb[3] - bb[1] > TREES_SPAN || bb[0] < 68.9 || bb[2] > 69.6 || bb[1] < 41.1 || bb[3] > 41.5)
      return reply.code(400).send({ error: 'bad_request', message: `bbox Toshkent ichida va ${TREES_SPAN}° dan oshmasin` });
    const src = SOURCES.trees, key = `trees:${bb.join(',')}`;
    const hit = await cache.get(key, src.ttlDays);
    if (hit) return reply.header('content-type', 'application/json').header('x-cache', 'hit').header('x-source', 'trees').send(hit.body);
    if (limited?.(req.ip, 10)) return reply.code(429).send({ error: 'rate', message: 'Juda ko‘p so‘rov — birozdan keyin' });
    let job = trInflight.get(key);
    if (!job) {
      job = (async () => {
        const u = `${TREES_WFS}?service=WFS&version=1.1.0&request=GetFeature&typeName=greentashkent_db:vw_tree_locations&outputFormat=application/json&srsName=EPSG:4326&bbox=${bb.join(',')},EPSG:4326&propertyName=${TREE_FIELDS.join(',')}`;
        const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), timeoutMs);
        try {
          const r = await fetchImpl(u, { signal: ctl.signal });
          if (!r.ok) throw new Error(`wfs ${r.status}`);
          const j = await r.json();
          // faqat ruxsat etilgan maydonlar: [lon, lat, tur, dbh, toj, h, tasdiq]
          const trees = (j.features ?? []).filter((f) => f?.geometry?.coordinates).map((f) => { const p = f.properties ?? {}; return [+f.geometry.coordinates[0].toFixed(6), +f.geometry.coordinates[1].toFixed(6), p.name_oz ?? p.name_ru ?? '—', +p.dbh_cm || 0, +p.crowndiameter_m || 0, +p.height_m || 0, p.is_verified ? 1 : 0]; });
          const body = JSON.stringify({ source: 'trees', attribution: src.attribution, licence: src.licence, bbox: bb, fetched: new Date().toISOString(), trees });
          await cache.put(key, body, { source: 'trees', licence: src.licence, attribution: src.attribution, odbl: false });
          return body;
        } finally { clearTimeout(t); }
      })().finally(() => trInflight.delete(key));
      trInflight.set(key, job);
    }
    try {
      const body = await job;
      return reply.header('content-type', 'application/json').header('x-cache', 'miss').header('x-source', 'trees').send(body);
    } catch (e) { req.log.warn(e); return reply.code(502).send({ error: 'upstream', message: 'Daraxtlar reyestri javob bermadi' }); }
  });

  /* ---------- shamol: ERA5 → NASA POWER ---------- */
  const pwInflight = new Map();
  const viaPower = async (req, reply, lat, lon) => {
    const src = SOURCES.power, key = `power:wind:${snapP(lat)},${snapP(lon)}`;
    const hit = await cache.get(key, src.ttlDays);
    if (hit) return reply.header('content-type', 'application/json').header('x-cache', 'hit').header('x-source', 'power').send(hit.body);
    let job = pwInflight.get(key);
    if (!job) {
      job = (async () => {
        const r = await power.get(lat, lon);
        const body = JSON.stringify({ source: 'power', attribution: src.attribution, licence: src.licence, lat: r.lat, lon: r.lon, station: r.station });
        await cache.put(key, body, { source: 'power', licence: src.licence, attribution: src.attribution, odbl: false });
        return body;
      })().finally(() => pwInflight.delete(key));
      pwInflight.set(key, job);
    }
    // 10 yillik qator 10 ta so'rov — 30 s dan oshishi mumkin (nginx uzadi): kutish cheklangan, ulgurmasa 202 (ilova keyinroq so'raydi, ish davom etadi)
    let tm; const done = await Promise.race([job.then((b) => ({ b }), (e) => ({ e })), new Promise((ok) => { tm = setTimeout(() => ok(null), powerWaitMs); })]); clearTimeout(tm);
    if (!done) return reply.code(202).header('retry-after', '15').send({ status: 'pending', source: 'power', message: 'NASA POWER ma’lumoti tayyorlanmoqda' });
    if (done.e) { req.log.warn(done.e); return reply.code(502).send({ error: 'upstream', message: String(done.e.message || 'NASA POWER javob bermadi').slice(0, 160) }); }
    return reply.header('content-type', 'application/json').header('x-cache', 'miss').header('x-source', 'power').send(done.b);
  };
  app.get('/data/wind', async (req, reply) => {
    const lat = Number(req.query?.lat), lon = Number(req.query?.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return reply.code(400).send({ error: 'bad_request', message: 'lat va lon kerak' });
    if (!era5?.enabled && !power?.enabled) return reply.code(503).send({ error: 'disabled', message: 'ERA5 ulanmagan (CDS_API_KEY yo‘q)' });
    if (era5?.enabled) {
      const src = SOURCES.era5, key = `era5:wind:${snap(lat)},${snap(lon)}`;
      const hit = await cache.get(key, src.ttlDays);
      if (hit) return reply.header('content-type', 'application/json').header('x-cache', 'hit').header('x-source', 'era5').send(hit.body);
    }
    if (limited?.(req.ip, 20)) return reply.code(429).send({ error: 'rate', message: 'Juda ko‘p so‘rov — birozdan keyin' });
    if (!era5?.enabled) return viaPower(req, reply, lat, lon);
    try {
      const src = SOURCES.era5, key = `era5:wind:${snap(lat)},${snap(lon)}`;
      const r = await era5.get(lat, lon);
      if (r.status !== 'ready') return reply.code(202).header('retry-after', '20').send({ status: 'pending', message: 'ERA5 ma’lumoti tayyorlanmoqda (Copernicus navbati)' });
      const body = JSON.stringify({ source: 'era5', attribution: src.attribution, licence: src.licence, lat: r.lat, lon: r.lon, station: r.station });
      await cache.put(key, body, { source: 'era5', licence: src.licence, attribution: src.attribution, odbl: false });
      return reply.header('content-type', 'application/json').header('x-cache', 'miss').header('x-source', 'era5').send(body);
    } catch (e) {
      req.log.warn(e);
      if (power?.enabled) return viaPower(req, reply, lat, lon);   // Copernicus yiqildi — kalitsiz manba
      return reply.code(502).send({ error: 'upstream', message: String(e.message || 'ERA5 javob bermadi').slice(0, 160) });
    }
  });
}
