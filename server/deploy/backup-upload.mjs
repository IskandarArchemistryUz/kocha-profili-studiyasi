#!/usr/bin/env node
/* Shifrlangan zaxira faylini Cloudflare R2 ga yuklash (audit C46, 18.12).
   Oʻzi yetarli (repo kodiga bogʻlanmaydi): root cron ishga tushiradi, skript /usr/local/lib/archemistry ga nusxalanadi.
   Ishlatish: BACKUP_R2_ACCOUNT_ID=… BACKUP_R2_ACCESS_KEY_ID=… BACKUP_R2_SECRET_ACCESS_KEY=… BACKUP_R2_BUCKET=… node backup-upload.mjs FAYL
   Kalit: alohida R2 tokeni, faqat zaxira bucketiga (Object Read & Write); bucketda Lifecycle (masalan 35 kun) va Bucket Lock tavsiya etiladi. */
import { createHash, createHmac } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { basename } from 'node:path';
import { Readable } from 'node:stream';
import { pathToFileURL } from 'node:url';

const enc = (s) => encodeURIComponent(s).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
const hmac = (k, s) => createHmac('sha256', k).update(s).digest();

/** S3 SigV4 (UNSIGNED-PAYLOAD) PUT sarlavhalari — server/src/render/r2.js signedInit bilan bir xil */
export function signPut({ accountId, keyId, secret, bucket, key, type, bytes, now = new Date(), endpoint }) {
  const base = new URL(endpoint || `https://${accountId}.r2.cloudflarestorage.com`);
  const d = now.toISOString().replace(/[:-]|\.\d{3}/g, ''), day = d.slice(0, 8), scope = `${day}/auto/s3/aws4_request`;
  const hs = { host: base.host, 'x-amz-content-sha256': 'UNSIGNED-PAYLOAD', 'x-amz-date': d, 'content-type': type, 'content-length': String(bytes) };
  const names = Object.keys(hs).sort();
  const path = `/${bucket}/${key.split('/').map(enc).join('/')}`;
  const canon = ['PUT', path, '', names.map((n) => `${n}:${hs[n]}\n`).join(''), names.join(';'), 'UNSIGNED-PAYLOAD'].join('\n');
  const sts = ['AWS4-HMAC-SHA256', d, scope, createHash('sha256').update(canon).digest('hex')].join('\n');
  const kSig = hmac(hmac(hmac(hmac(`AWS4${secret}`, day), 'auto'), 's3'), 'aws4_request');
  const sig = createHmac('sha256', kSig).update(sts).digest('hex');
  const { host: _h, ...send } = hs;
  return { url: `${base.origin}${path}`, headers: { ...send, authorization: `AWS4-HMAC-SHA256 Credential=${keyId}/${scope}, SignedHeaders=${names.join(';')}, Signature=${sig}` } };
}

export async function upload(file, env = process.env, fetchImpl = globalThis.fetch, now = new Date()) {
  const accountId = env.BACKUP_R2_ACCOUNT_ID, keyId = env.BACKUP_R2_ACCESS_KEY_ID, secret = env.BACKUP_R2_SECRET_ACCESS_KEY, bucket = env.BACKUP_R2_BUCKET;
  if (!accountId || !keyId || !secret || !bucket) throw new Error('BACKUP_R2_* toʻliq emas');
  if (!file.endsWith('.age')) throw new Error('faqat shifrlangan (.age) fayl yuklanadi');
  const { size } = await stat(file);
  const key = `${(env.BACKUP_R2_PREFIX ?? 'db').replace(/\/+$/, '')}/${basename(file)}`;
  const { url, headers } = signPut({ accountId, keyId, secret, bucket, key, type: 'application/octet-stream', bytes: size, now, endpoint: env.BACKUP_R2_ENDPOINT });
  const r = await fetchImpl(url, { method: 'PUT', headers, body: Readable.toWeb(createReadStream(file)), duplex: 'half' });
  if (!r.ok) throw new Error(`R2 PUT ${r.status}: ${(await r.text().catch(() => '')).slice(0, 200)}`);
  return { key, bytes: size };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  upload(process.argv[2]).then((r) => console.log(`zaxira R2 ga yuklandi: ${r.key} (${r.bytes} B)`), (e) => { console.error(`zaxira R2 ga yuklanmadi: ${e.message}`); process.exit(1); });
}
