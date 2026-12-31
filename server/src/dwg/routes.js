import { convertDwg, MAX_INPUT, readerPath, validDwg } from './convert.js';

const errors = { timeout: 504, large: 413, invalid: 422, cancelled: 408 };
const reject = (reply, code) => reply.code(code).send({ error: 'dwg' });

/** Boshqa yoʻnalishlarning hajm chegarasi va fayl turlarini oʻzgartirmaymiz. */
export function registerDwg(app, { dir, origins, requireUser, limited, convert }) {
  if (!dir && !convert) return;
  // Proksi belgisi faqat 32 MiB va disksiz uzatish sozlangan manzilda qoʻyiladi.
  // Bu belgi foydalanuvchini tasdiqlamaydi. POST uchun sessiya shart.
  const streaming = req => req.headers['x-archemistry-dwg'] === 'stream-v1';
  const reader = dir ? readerPath(dir).catch(() => null) : null;
  const run = convert ?? (async (data, signal) => convertDwg(data, await reader, signal));
  let active = false;
  app.register(async scoped => {
    scoped.setErrorHandler((error, _req, reply) => {
      // Tana tahlili xatosida ham foydalanuvchi chizmasini javobga yoki jurnalga yozmaymiz.
      return reject(reply, [400, 413, 415].includes(error.statusCode) ? error.statusCode : 503);
    });
    // GET va POST bitta nginx location dan oʻtadi.
    scoped.get('/dwg/convert', async (req, reply) => {
      reply.header('cache-control', 'no-store');
      return { enabled: streaming(req) && !!(convert || await reader) };
    });
    scoped.addContentTypeParser('application/octet-stream',
      { parseAs: 'buffer', bodyLimit: MAX_INPUT }, (_req, body, done) => done(null, body));
    scoped.post('/dwg/convert', {
      bodyLimit: MAX_INPUT,
      // Fayl yuborilishidan oldin tekshiramiz. Bir paytda faqat bir fayl xotiraga olinadi.
      async onRequest(req, reply) {
        reply.header('cache-control', 'private, no-store').header('x-content-type-options', 'nosniff');
        if (!origins.includes(req.headers.origin)) return reject(reply, 403);
        if (!streaming(req) || (!convert && !await reader)) return reject(reply, 503);
        if (req.headers['content-type'] !== 'application/octet-stream' || req.headers['content-encoding']) return reject(reply, 415);
        const size = Number(req.headers['content-length']);
        if (!Number.isInteger(size)) return reject(reply, 411);
        if (size < 6 || size > MAX_INPUT) return reject(reply, 413);
        const u = await requireUser(req, reply);
        if (!u || req.raw.aborted || reply.raw.destroyed) return;
        if (active || limited('dwg:' + u.id, 12, 60_000)) return reject(reply, 429);
        active = true;
        const controller = new AbortController();
        let timer = setTimeout(() => req.raw.destroy(), 60_000);
        timer.unref();
        let running = false;
        req.dwg = {
          signal: controller.signal,
          start() { clearTimeout(timer); running = true; },
          done() {
            running = false;
            if (controller.signal.aborted) { active = false; return; }
            // Javobni o‘qimay qo‘ygan mijoz butun navbatni to‘sib qolmasin.
            timer = setTimeout(() => reply.raw.destroy(), 60_000);
            timer.unref();
          },
        };
        // Uzilgan aloqa, bekor qilish va notoʻgʻri tana ham band joyni qaytaradi.
        reply.raw.once('close', () => {
          clearTimeout(timer);
          controller.abort();
          if (!running) active = false;
        });
      },
    }, async (req, reply) => {
      req.dwg.start();
      try {
        if (!validDwg(req.body)) return reject(reply, 422);
        const out = await run(req.body, req.dwg.signal);
        if (!req.dwg.signal.aborted) return reply.type('application/dxf').send(out);
      } catch (e) {
        if (!req.dwg.signal.aborted) return reject(reply, errors[e?.code] ?? 503);
      } finally {
        if (Buffer.isBuffer(req.body)) req.body.fill(0);
        req.dwg.done();
      }
    });
  });
}
