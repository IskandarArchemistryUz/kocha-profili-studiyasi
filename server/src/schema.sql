-- Archemistry Lab server: hisob, tanga daftari, eksport, haftalik sinovlar.
-- Har bir migratsiya idempotent: qayta ishga tushirish xavfsiz.

CREATE TABLE IF NOT EXISTS users (
  id          BIGSERIAL PRIMARY KEY,
  email       TEXT UNIQUE,
  phone       TEXT UNIQUE,
  lang        TEXT NOT NULL DEFAULT 'uz',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (email IS NOT NULL OR phone IS NOT NULL)
);

-- bir martalik kirish kodlari (kodning oʻzi emas, xeshi saqlanadi)
CREATE TABLE IF NOT EXISTS otp (
  id          BIGSERIAL PRIMARY KEY,
  target      TEXT NOT NULL,
  code_hash   TEXT NOT NULL,
  expires_at  TIMESTAMPTZ NOT NULL,
  attempts    INT NOT NULL DEFAULT 0,
  used        BOOLEAN NOT NULL DEFAULT FALSE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS otp_target_idx ON otp (target, created_at DESC);

-- sessiyalar: brauzerdagi tokenning xeshi
CREATE TABLE IF NOT EXISTS sessions (
  token_hash  TEXT PRIMARY KEY,
  user_id     BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at  TIMESTAMPTZ NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- tanga daftari: balans = SUM(delta). Yozuvlar oʻchirilmaydi va oʻzgartirilmaydi.
-- (user_id, reason, ref) — takroriy yozuvdan himoya (masalan, toʻlov xabari ikki marta kelsa)
CREATE TABLE IF NOT EXISTS ledger (
  id          BIGSERIAL PRIMARY KEY,
  user_id     BIGINT NOT NULL REFERENCES users(id),
  delta       INT NOT NULL CHECK (delta <> 0),
  reason      TEXT NOT NULL,
  ref         TEXT NOT NULL,
  note        TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, reason, ref)
);
CREATE INDEX IF NOT EXISTS ledger_user_idx ON ledger (user_id, created_at DESC);

-- toʻlangan eksportlar: shu holatni (state_hash) shu toʻplamda qayta yuklash bepul
CREATE TABLE IF NOT EXISTS exports (
  id          BIGSERIAL PRIMARY KEY,
  user_id     BIGINT NOT NULL REFERENCES users(id),
  bundle      TEXT NOT NULL,
  state_hash  TEXT NOT NULL,
  coins       INT NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, bundle, state_hash)
);

-- haftalik bepul sinovlar (hafta — Toshkent vaqti boʻyicha dushanbadan)
CREATE TABLE IF NOT EXISTS trials (
  user_id     BIGINT NOT NULL REFERENCES users(id),
  week        TEXT NOT NULL,
  used        INT NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, week)
);

-- Google bilan kirish (2026-10-21): Google hisob identifikatori va koʻrinadigan ism
ALTER TABLE users ADD COLUMN IF NOT EXISTS google_sub TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS users_google_sub_idx ON users (google_sub);
ALTER TABLE users ADD COLUMN IF NOT EXISTS name TEXT;

-- Toʻlovlar (2026-10-21): buyurtma — tanga toʻplami; Payme va Click tranzaksiyalari alohida
CREATE TABLE IF NOT EXISTS orders (
  id           BIGSERIAL PRIMARY KEY,
  user_id      BIGINT NOT NULL REFERENCES users(id),
  pack         TEXT NOT NULL,
  coins        INT NOT NULL CHECK (coins > 0),
  amount       INT NOT NULL CHECK (amount > 0),
  provider     TEXT,
  state        TEXT NOT NULL DEFAULT 'new',
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  paid_at      TIMESTAMPTZ,
  cancelled_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS orders_user_idx ON orders (user_id, created_at DESC);

-- Payme Merchant API: vaqtlar — millisekund (Payme talabi), summa — tiyin
CREATE TABLE IF NOT EXISTS payme_tx (
  id           BIGSERIAL PRIMARY KEY,
  payme_id     TEXT NOT NULL UNIQUE,
  order_id     BIGINT NOT NULL REFERENCES orders(id),
  payme_time   BIGINT NOT NULL,
  amount       BIGINT NOT NULL,
  state        INT NOT NULL,
  create_time  BIGINT NOT NULL,
  perform_time BIGINT NOT NULL DEFAULT 0,
  cancel_time  BIGINT NOT NULL DEFAULT 0,
  reason       INT
);
CREATE INDEX IF NOT EXISTS payme_tx_order_idx ON payme_tx (order_id);

-- Click Shop API: prepare → complete
CREATE TABLE IF NOT EXISTS click_tx (
  id             BIGSERIAL PRIMARY KEY,
  click_trans_id TEXT NOT NULL UNIQUE,
  order_id       BIGINT NOT NULL REFERENCES orders(id),
  amount         NUMERIC NOT NULL,
  state          TEXT NOT NULL,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- oddiy sozlamalar (masalan, Payme ChangePassword bilan almashtirilgan kalit)
CREATE TABLE IF NOT EXISTS kv (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

-- Multicard (agregator: Uzcard, Humo, Visa, Mastercard, Payme, Click, Uzum): invoys → callback
ALTER TABLE orders ADD COLUMN IF NOT EXISTS ext_id TEXT;
CREATE TABLE IF NOT EXISTS multicard_tx (
  id          BIGSERIAL PRIMARY KEY,
  uuid        TEXT NOT NULL UNIQUE,
  order_id    BIGINT NOT NULL REFERENCES orders(id),
  amount      BIGINT NOT NULL,
  ps          TEXT,
  card_pan    TEXT,
  receipt_url TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- loyiha boʻyicha sarf (narx modeli D, 28.10.2026): loyiha shifti va generatsiya hisobi
CREATE TABLE IF NOT EXISTS project_spend (
  user_id     BIGINT NOT NULL REFERENCES users(id),
  project     TEXT NOT NULL,
  spent       INT NOT NULL DEFAULT 0,
  gen_used    INT NOT NULL DEFAULT 0,
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, project)
);

-- egasi paneli (2026-11-12): kirish davlati/shahri — Cloudflare sarlavhasidan (CF-IPCountry, cf-ipcity); IP saqlanmaydi
ALTER TABLE sessions ADD COLUMN IF NOT EXISTS country TEXT;
ALTER TABLE sessions ADD COLUMN IF NOT EXISTS city TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS country TEXT;

-- egasining shaxsiy maʼlumot qatlami (2026-11-12): masalan, tozalangan kadastr (qavat, xonadon, yil) — faqat yuklagan hisobga koʻrinadi.
-- Xususiyatlar faqat ruxsat etilgan roʻyxatdan (private.js: PROPS); shaxsga oid maydonlar qabul qilinmaydi.
CREATE TABLE IF NOT EXISTS private_layers (
  id          BIGSERIAL PRIMARY KEY,
  user_id     BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name        TEXT NOT NULL,
  source      TEXT NOT NULL,
  n           INT NOT NULL DEFAULT 0,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS private_features (
  id          BIGSERIAL PRIMARY KEY,
  layer_id    BIGINT NOT NULL REFERENCES private_layers(id) ON DELETE CASCADE,
  minx        DOUBLE PRECISION NOT NULL,
  miny        DOUBLE PRECISION NOT NULL,
  maxx        DOUBLE PRECISION NOT NULL,
  maxy        DOUBLE PRECISION NOT NULL,
  props       JSONB NOT NULL,
  geom        JSONB NOT NULL
);
CREATE INDEX IF NOT EXISTS private_features_bb ON private_features (layer_id, minx, miny);

-- foydalanish hodisalari (2026-11-12): anonim ID (localStorage), kirgan boʻlsa — user_id; IP saqlanmaydi.
-- Maqsad: voronka, qaytish, eng koʻp bosiladigan tugmalar. Loyiha mazmuni, joy, matn yuborilmaydi.
CREATE TABLE IF NOT EXISTS events (
  id BIGSERIAL PRIMARY KEY,
  at TIMESTAMPTZ NOT NULL DEFAULT now(),
  anon TEXT NOT NULL,
  user_id BIGINT,
  svc TEXT NOT NULL,
  name TEXT NOT NULL,
  props JSONB,
  country TEXT
);
CREATE INDEX IF NOT EXISTS events_at ON events (at);
CREATE INDEX IF NOT EXISTS events_anon ON events (anon, at);
CREATE INDEX IF NOT EXISTS events_user ON events (user_id, at) WHERE user_id IS NOT NULL;

-- agent «Maslahatchi» (2026-11-13): har yurish — bitta qator. Loyiha mazmuni va savol matni saqlanmaydi, faqat hisob.
CREATE TABLE IF NOT EXISTS agent_runs (
  id          BIGSERIAL PRIMARY KEY,
  user_id     BIGINT NOT NULL REFERENCES users(id),
  svc         TEXT NOT NULL,
  scenario    TEXT NOT NULL,
  tier        TEXT NOT NULL,
  free        BOOLEAN NOT NULL DEFAULT false,
  owner       BOOLEAN NOT NULL DEFAULT false,
  coins       INT NOT NULL DEFAULT 0,
  steps       INT NOT NULL DEFAULT 0,
  in_tok      INT NOT NULL DEFAULT 0,
  out_tok     INT NOT NULL DEFAULT 0,
  cost_micro  BIGINT NOT NULL DEFAULT 0,
  status      TEXT NOT NULL DEFAULT 'open',
  err         TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS agent_runs_at ON agent_runs (created_at);
CREATE INDEX IF NOT EXISTS agent_runs_user ON agent_runs (user_id, created_at);
-- 18.12 (audit C41/C42): kunlik $ chegarasi rezervi — model/fal chaqiruvidan oldin tranzaksiyada yoziladi
ALTER TABLE agent_runs ADD COLUMN IF NOT EXISTS reserve_micro BIGINT NOT NULL DEFAULT 0;
-- kunlik byudjet tekshiruvini ketma-ket qilish uchun qulf qatorlari ('agent', 'render')
CREATE TABLE IF NOT EXISTS budget_lock (k TEXT PRIMARY KEY);
CREATE TABLE IF NOT EXISTS agent_free (
  user_id     BIGINT NOT NULL REFERENCES users(id),
  week        TEXT NOT NULL,
  used        INT NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, week)
);

-- tanga ushlab turish (2026-11-13, Render 1-bosqich): hold → capture (natija bor) yoki release (xato — tanga qaytadi).
-- Hold paytida ledger ga manfiy yozuv tushadi (balansda darhol koʻrinadi, ikki marta sarflab boʻlmaydi); release — musbat yozuv '<reason>_refund'.
CREATE TABLE IF NOT EXISTS holds (
  ref         TEXT PRIMARY KEY,
  user_id     BIGINT NOT NULL REFERENCES users(id),
  reason      TEXT NOT NULL,
  coins       INT NOT NULL CHECK (coins > 0),
  state       TEXT NOT NULL DEFAULT 'held',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  settled_at  TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS holds_held ON holds (created_at) WHERE state = 'held';

-- Render navbati (2026-11-13): fal.ai queue + webhook. Rasmlar VPS da emas — Cloudflare R2 da (render_assets.r2_key).
-- status: queued (tanga ushlangan, fal ga yuborilmoqda) · running (fal da) · done · failed (tanga yechilmagan edi) · refunded (tanga qaytdi)
CREATE TABLE IF NOT EXISTS render_jobs (
  id              BIGSERIAL PRIMARY KEY,
  user_id         BIGINT NOT NULL REFERENCES users(id),
  status          TEXT NOT NULL DEFAULT 'queued',
  engine          TEXT NOT NULL,
  source          TEXT NOT NULL DEFAULT 'fayl',
  params          JSONB NOT NULL,
  prompt          TEXT NOT NULL,
  coins           INT NOT NULL DEFAULT 0,
  owner           BOOLEAN NOT NULL DEFAULT false,
  usd_micro       BIGINT NOT NULL DEFAULT 0,
  fal_request_id  TEXT UNIQUE,
  err             TEXT,
  claimed_at      TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  submitted_at    TIMESTAMPTZ,
  finished_at     TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS render_jobs_user ON render_jobs (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS render_jobs_active ON render_jobs (status, created_at) WHERE status IN ('queued', 'running');
CREATE INDEX IF NOT EXISTS render_jobs_at ON render_jobs (created_at);
-- role: input · ref · depth · mask · out · thumb; expires_at — saqlash muddati (R2 lifecycle bilan tozalanadi)
CREATE TABLE IF NOT EXISTS render_assets (
  id          BIGSERIAL PRIMARY KEY,
  job_id      BIGINT NOT NULL REFERENCES render_jobs(id) ON DELETE CASCADE,
  role        TEXT NOT NULL,
  r2_key      TEXT NOT NULL,
  w           INT,
  h           INT,
  bytes       BIGINT,
  meta        JSONB,
  expires_at  TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS render_assets_job ON render_assets (job_id);

-- Loyihalar bulutda (14.11.2026): hujjatning oʻzi R2 da (gzip JSON), bu yerda — tavsif va versiya.
-- id — brauzer yaratadi (tarmoqsiz ham ishlash uchun); kalit (user_id, id) — boshqalarning loyihasiga tegib boʻlmaydi.
CREATE TABLE IF NOT EXISTS projects (
  user_id     BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  id          TEXT NOT NULL,
  type        TEXT NOT NULL,
  name        TEXT NOT NULL,
  meta        JSONB NOT NULL DEFAULT '{}',
  version     INT NOT NULL,
  r2_key      TEXT NOT NULL,
  bytes       BIGINT NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at  TIMESTAMPTZ,
  PRIMARY KEY (user_id, id)
);
CREATE INDEX IF NOT EXISTS projects_list_idx ON projects (user_id, type, updated_at DESC);

-- oxirgi bir necha nusxa (tiklash uchun)
CREATE TABLE IF NOT EXISTS project_versions (
  user_id     BIGINT NOT NULL,
  id          TEXT NOT NULL,
  version     INT NOT NULL,
  r2_key      TEXT NOT NULL,
  bytes       BIGINT NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, id, version)
);

-- yuklanayotgan (hali tasdiqlanmagan) nusxalar; eskirganlari tozalanadi
CREATE TABLE IF NOT EXISTS project_uploads (
  r2_key       TEXT PRIMARY KEY,
  user_id      BIGINT NOT NULL,
  id           TEXT NOT NULL,
  base_version INT NOT NULL,
  bytes        BIGINT NOT NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- sovgʻa xabarnomalari (16.11): ledger dagi sovgʻa yozuvlari (signup, promo) — shu id gacha koʻrilgan
ALTER TABLE users ADD COLUMN IF NOT EXISTS notice_seen BIGINT NOT NULL DEFAULT 0;

-- Jamoa ishi (01.12.2026): ulashish, izohlar, dahani biriktirish. Loyiha — (owner_id, id) = projects (user_id, id).
-- sk — jamoa uchun loyiha kaliti (manzilda egasining id si koʻrinmasin); oʻzi hech narsaga ruxsat bermaydi.
-- link_token — «havolasi bor har kim koʻradi» (faqat koʻrish); NULL — havola oʻchiq.
CREATE TABLE IF NOT EXISTS project_share (
  owner_id    BIGINT NOT NULL,
  id          TEXT NOT NULL,
  sk          TEXT NOT NULL UNIQUE,
  link_token  TEXT UNIQUE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (owner_id, id)
);

-- aʼzolar pochta boʻyicha (kichik harfda): odam hali roʻyxatdan oʻtmagan boʻlishi mumkin. role: comment | edit
CREATE TABLE IF NOT EXISTS project_members (
  owner_id    BIGINT NOT NULL,
  id          TEXT NOT NULL,
  email       TEXT NOT NULL,
  role        TEXT NOT NULL CHECK (role IN ('comment', 'edit')),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (owner_id, id, email)
);
CREATE INDEX IF NOT EXISTS project_members_email ON project_members (email);

-- izohlar: parent NULL — mavzu (rejadagi nuqta), aks holda javob. anchor: { x, y, unit, step }
CREATE TABLE IF NOT EXISTS project_comments (
  cid         BIGSERIAL PRIMARY KEY,
  owner_id    BIGINT NOT NULL,
  id          TEXT NOT NULL,
  parent      BIGINT,
  author_id   BIGINT NOT NULL,
  author      TEXT NOT NULL,
  body        TEXT NOT NULL,
  anchor      JSONB,
  assignee    TEXT,
  resolved_at TIMESTAMPTZ,
  resolved_by TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  edited_at   TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS project_comments_proj ON project_comments (owner_id, id, cid);

-- biriktirish: unit — daha kodi (D-1.2); status: todo | doing | review | done
CREATE TABLE IF NOT EXISTS project_assign (
  owner_id    BIGINT NOT NULL,
  id          TEXT NOT NULL,
  unit        TEXT NOT NULL,
  email       TEXT,
  status      TEXT NOT NULL DEFAULT 'todo' CHECK (status IN ('todo', 'doing', 'review', 'done')),
  note        TEXT,
  updated_by  TEXT NOT NULL,
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (owner_id, id, unit)
);

-- nusxani kim saqlagani (jamoadagi muharrir boʻlishi mumkin)
ALTER TABLE project_versions ADD COLUMN IF NOT EXISTS by_user BIGINT;

-- 17.12.2026 (toʻlov teshiklari): loyiha maydoni pasaymaydi (eng kattasi saqlanadi), katta uchastka ochilgani serverda,
-- haftalik bepul generatsiya chegarasi (soxta loyiha raqamlari bilan cheksiz bepul generatsiya boʻlmasin)
ALTER TABLE project_spend ADD COLUMN IF NOT EXISTS max_ha DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE project_spend ADD COLUMN IF NOT EXISTS site_ha DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE trials ADD COLUMN IF NOT EXISTS gen_used INT NOT NULL DEFAULT 0;

-- 18.12.2026: Loyiha paketi (180 kun, loyiha boʻyicha hammasi ochiq) va «Bitta fayl»
ALTER TABLE orders DROP CONSTRAINT IF EXISTS orders_coins_check;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS kind TEXT NOT NULL DEFAULT 'coins';
ALTER TABLE orders ADD COLUMN IF NOT EXISTS project TEXT;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS tier TEXT;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS founder BOOLEAN NOT NULL DEFAULT false;
CREATE TABLE IF NOT EXISTS project_pass (
  id          BIGSERIAL PRIMARY KEY,
  user_id     BIGINT NOT NULL REFERENCES users(id),
  project     TEXT NOT NULL,
  kind        TEXT NOT NULL,            -- 'pass' | 'file'
  tier        TEXT,
  max_ha      DOUBLE PRECISION,         -- NULL — cheksiz
  files_left  INT NOT NULL DEFAULT 0,
  amount      INT NOT NULL DEFAULT 0,   -- toʻlangan soʻm (yangilashda farq hisobi uchun)
  order_id    BIGINT REFERENCES orders(id),
  starts_at   TIMESTAMPTZ NOT NULL,
  expires_at  TIMESTAMPTZ NOT NULL,
  used_at     TIMESTAMPTZ,
  revoked_at  TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS project_pass_idx ON project_pass (user_id, project);

-- 18.12.2026 (jamoa ishi 1-bosqich, prototip): telefon bilan taklif, bildirishnomalar, versiya tarixi, buyurtmachi havolasi.
-- project_members.email ustunida endi telefon ham boʻladi («+998…») — nomi tarixiy, maʼnosi «kim».
-- link_mode: view — faqat koʻrish; review — buyurtmachi ismini yozib izoh qoldiradi va «Maʼqulladim» bosadi
ALTER TABLE project_share ADD COLUMN IF NOT EXISTS link_mode TEXT NOT NULL DEFAULT 'view';
-- ext — havola orqali (hisobsiz) yozilgan buyurtmachi izohi; author_id = 0
ALTER TABLE project_comments ADD COLUMN IF NOT EXISTS ext BOOLEAN NOT NULL DEFAULT false;
-- keep — soatning birinchi nusxasi (avtosaqlash tozalashidan omon qoladi); label — qoʻlda nomlangan nusxa
ALTER TABLE project_versions ADD COLUMN IF NOT EXISTS keep BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE project_versions ADD COLUMN IF NOT EXISTS label TEXT;

-- bildirishnomalar: who — oluvchi (pochta yoki +998…); kind: mention | reply | assign | status | client | approve
CREATE TABLE IF NOT EXISTS team_inbox (
  nid         BIGSERIAL PRIMARY KEY,
  who         TEXT NOT NULL,
  owner_id    BIGINT NOT NULL,
  id          TEXT NOT NULL,
  kind        TEXT NOT NULL,
  actor       TEXT NOT NULL,
  text        TEXT,
  ref         JSONB,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  read_at     TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS team_inbox_who ON team_inbox (who, nid DESC);

-- buyurtmachi tasdigʻi: qaysi versiyani kim (ismi) maʼqulladi
CREATE TABLE IF NOT EXISTS project_approvals (
  aid         BIGSERIAL PRIMARY KEY,
  owner_id    BIGINT NOT NULL,
  id          TEXT NOT NULL,
  version     INT NOT NULL,
  name        TEXT NOT NULL,
  note        TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS project_approvals_proj ON project_approvals (owner_id, id, aid);

-- 18.12: Telegram bot — jamoa bildirishnomalari Telegramga (telegram.js)
CREATE TABLE IF NOT EXISTS tg_links (
  user_id    BIGINT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  chat_id    BIGINT NOT NULL,
  username   TEXT,
  linked_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS tg_links_chat_idx ON tg_links (chat_id);
CREATE TABLE IF NOT EXISTS tg_codes (
  code       TEXT PRIMARY KEY,
  user_id    BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL
);

-- 23.12: ovozni matnga aylantirish (speech.js) — kunlik chegara hisobi. Faqat soniyalar: matn ham, ovoz ham saqlanmaydi
CREATE TABLE IF NOT EXISTS speech_days (
  user_id    BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  day        TEXT NOT NULL,
  owner      BOOLEAN NOT NULL DEFAULT FALSE,
  seconds    NUMERIC(10, 1) NOT NULL DEFAULT 0,
  n          INT NOT NULL DEFAULT 0,
  PRIMARY KEY (day, user_id)
);

-- 25.12.2026: foydalanish xaritasi (hudud.js) — oy va hudud nomi boʻyicha jami. Hisob, loyiha raqami, koordinata va aniq vaqt ATAYLAB yoʻq.
-- tur: loyiha | tanga | fayl; nima — prices.js dagi id (loyihada boʻsh)
CREATE TABLE IF NOT EXISTS hudud_oy (
  oy     TEXT NOT NULL,
  hudud  TEXT NOT NULL,
  tur    TEXT NOT NULL CHECK (tur IN ('loyiha', 'tanga', 'fayl')),
  nima   TEXT NOT NULL DEFAULT '',
  soni   INT NOT NULL DEFAULT 0,
  tanga  INT NOT NULL DEFAULT 0,
  PRIMARY KEY (oy, hudud, tur, nima)
);
