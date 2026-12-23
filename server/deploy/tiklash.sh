#!/usr/bin/env bash
# Archemistry Lab API: toza Ubuntu 24.04 serverni zaxiradan tiklash (README, "Serverni zaxiradan tiklash").
#
#   sudo bash tiklash.sh                    boshidan yoki to'xtagan joyidan davom etadi
#   sudo archemistry-tiklash                xuddi shu (birinchi ishga tushishda o'zini shu nom bilan saqlaydi)
#   sudo archemistry-tiklash kalit NOM      bitta kalitni almashtirish: pochta r2 zaxira fal anthropic multicard egasi github
#   sudo archemistry-tiklash holat          faqat holatni ko'rsatadi
#
# Yonida turishi kerak: baza.dump (kompyuterda ochilgan zaxira) va zaxira.pub (zaxiraning OCHIQ kaliti).
# Qayta ishga tushirish xavfsiz: tugagan qadamlar takrorlanmaydi, baza ikkinchi marta tiklanmaydi.
# Kalitlar faqat shu serverdagi 600 huquqli fayllarga yoziladi; ekranda, buyruqlar ro'yxatida va jurnalda ko'rinmaydi.
# Matnlar ataylab faqat ASCII: PowerShell oynasida ham buzilmaydi.
set -Eeuo pipefail

REPO=https://github.com/IskandarArchemistryUz/kocha-profili-studiyasi
RAW=https://raw.githubusercontent.com/IskandarArchemistryUz/kocha-profili-studiyasi/main
DOMAIN=api.archemistry.uz
APP=/srv/archemistry
ENVF=$APP/server/.env
BKP=/etc/archemistry/backup.env
HOLAT=/var/lib/archemistry-tiklash
LOG=$HOLAT/jurnal.log
YORDAM=/usr/local/lib/archemistry/tiklash.mjs
OZI=/usr/local/sbin/archemistry-tiklash
GOOGLE_ID=697125002456-n8melv5nisud0lmscgf22gm4a38k0lmq.apps.googleusercontent.com   # maxfiy emas: sayt kodida ham bor

yax()   { printf '  [+] %s\n' "$*"; }
ogoh()  { printf '  [!] %s\n' "$*"; }
qadam() { printf '\n=== %s\n' "$*"; }
toxta() { printf '\n  [X] %s\n' "$*"; exit 1; }
bor()   { [ -f "$HOLAT/$1" ]; }
belgi() { date -Is > "$HOLAT/$1"; }
yozuv() { printf '%s %s\n' "$(date -Is)" "$*" >> "$LOG"; }

xato() {
  printf "\n  [X] Kutilmagan xato (%s-qator). Tugagan qadamlar saqlangan.\n" "$1"
  printf '      Davom ettirish: sudo archemistry-tiklash\n'
  printf '      Takrorlansa, shu oynaning skrinshotini Claude ga yuboring.\n'
}
trap 'xato $LINENO' ERR

# sora "savol" [1|2]: 1 = ha, 2 = yo'q; ikkinchi argument - Enter bosilgandagi javob
sora() {
  local j s=${2:-1}
  while :; do
    printf "  %s  (1 = ha, 2 = yo'q, Enter = %s): " "$1" "$s"
    IFS= read -r j || j=''
    case "${j:-$s}" in 1) return 0 ;; 2) return 1 ;; esac
  done
}
# maxfiy NOM "savol": javob ekranda ko'rinmaydi. Nusxalashda ilashadigan bo'shliq va qator belgilari olib tashlanadi
maxfiy() {
  local v
  printf '  %s: ' "$2"
  IFS= read -rs v || v=''
  echo
  v=${v//$'\e[200~'/}; v=${v//$'\e[201~'/}
  v=${v//[[:space:]]/}
  printf -v "$1" '%s' "$v"
  [ -z "$v" ] || printf '      %s belgi olindi\n' "${#v}"
}
oxiri() { tail -n "$2" "$1" | sed 's/\x1b\[[0-9;]*m//g' | cut -c1-160 | sed 's/^/      /'; }
topil() {
  local d
  for d in "$MANBA" "$UY"; do [ -f "$d/$1" ] && { printf '%s' "$d/$1"; return 0; }; done
  return 1
}
psqlp()  { ( cd / && runuser -u postgres -- psql -v ON_ERROR_STOP=1 -X "$@" ); }
yordam() { ( cd / && runuser -u archemistry -- node "$YORDAM" "$@" ); }
env_yoz() { printf '%s' "$2" | yordam yoz "$ENVF" "$1"; OZGARDI=1; }
env_bor() { yordam bor "$@"; }
sogmi()  {
  local i
  for i in $(seq 1 "${1:-30}"); do curl -fsS -m 5 http://127.0.0.1:8080/health >/dev/null 2>&1 && return 0; sleep 1; done
  return 1
}

# fon NOM BUYRUQ...: uzoq ish. SSH uzilsa ham davom etadi; skript qayta ochilganda o'sha ishni kutadi, ikkinchisini boshlamaydi
fon() {
  local nom=$HOLAT/$1 pid; shift
  pid=$(cat "$nom.pid" 2>/dev/null || true)
  if [ -z "$pid" ] || ! grep -qsaF "$nom" "/proc/$pid/cmdline"; then
    rm -f "$nom.rc"
    # shellcheck disable=SC2016
    setsid bash -c '"$@" >>"$0.log" 2>&1 </dev/null; echo $? >"$0.rc-"; mv "$0.rc-" "$0.rc"' "$nom" "$@" >/dev/null 2>&1 &
    pid=$!
    echo "$pid" > "$nom.pid"
  fi
  printf '  '
  while [ ! -f "$nom.rc" ] && kill -0 "$pid" 2>/dev/null; do printf '.'; sleep 4; done
  echo
  rm -f "$nom.pid"
  return "$(cat "$nom.rc" 2>/dev/null || echo 99)"
}

# ---------------------------------------------------------------- 1. O'rnatish
ichki_ornat() {   # fonda ishlaydi, chiqishi ornat.log ga tushadi
  trap - ERR
  local i s
  if command -v cloud-init >/dev/null; then timeout 600 cloud-init status --wait || true; fi
  # yangi mashinada avtomatik yangilanish apt ni band qilib turadi: tugashini kutamiz
  printf 'DPkg::Lock::Timeout "900";\n' > /etc/apt/apt.conf.d/81archemistry-qulf
  systemctl stop apt-daily.timer apt-daily-upgrade.timer || true
  for i in $(seq 1 180); do
    s="$(systemctl is-active apt-daily.service apt-daily-upgrade.service 2>/dev/null || true)"
    case "$s" in *activating*) sleep 5 ;; *) break ;; esac
  done
  curl -fsSL --retry 5 --retry-delay 5 --retry-all-errors -o "$HOLAT/setup.sh" "$RAW/server/deploy/setup.sh" || return 1
  head -1 "$HOLAT/setup.sh" | grep -q '^#!' || { echo "setup.sh yuklanmadi"; return 1; }
  for i in 1 2 3; do
    echo "--- setup.sh, $i-urinish: $(date -Is)"
    # yarim qolgan o'rnatish: baza bor, .env yo'q. Baza hali tiklanmagan bo'lsa, u bo'sh - qaytadan yaratiladi
    if [ ! -s "$ENVF" ] && ! bor baza && id postgres >/dev/null 2>&1; then
      rm -f "$ENVF"
      ( cd / && runuser -u postgres -- dropdb --if-exists archemistry; runuser -u postgres -- dropuser --if-exists archemistry ) || true
    fi
    bash "$HOLAT/setup.sh" && break
    [ -f /etc/cron.d/archemistry-backup ] && break   # oxirgi qadamga yetgan: faqat 2 soniyalik tekshiruv ulgurmagan
    sleep 20
  done
  systemctl start apt-daily.timer apt-daily-upgrade.timer || true
  [ -f /etc/cron.d/archemistry-backup ]
}

ornat() {
  bor ornatildi && return 0
  qadam "2/7 Dasturlar: Node, PostgreSQL, Nginx va Lab kodi"
  echo "  5-10 daqiqa oladi. Ulanish uzilsa ham davom etadi."
  if ! fon ornat bash "$OZI" ichki-ornat; then
    oxiri "$HOLAT/ornat.log" 12
    toxta "O'rnatish tugamadi. Yuqoridagi qatorlarni skrinshot qilib Claude ga yuboring."
  fi
  sogmi 60 || { xizmat_xatosi; toxta "Lab xizmati ishga tushmadi. Skrinshotni Claude ga yuboring."; }
  psqlp -d archemistry -tAc 'SELECT count(*) FROM users' >/dev/null || toxta "Baza yaratilmadi. Skrinshotni Claude ga yuboring."
  belgi ornatildi
  yax "Lab o'rnatildi, xizmat ishlayapti (hozircha bo'sh baza bilan)"
}

xizmat_xatosi() {   # jurnaldan faqat xato qatorlari; kirish kodlari ko'rsatilmaydi
  printf '      xizmat holati: %s\n' "$(systemctl show archemistry-api -p Result -p ExecMainStatus --value 2>/dev/null | paste -sd' ' || true)"
  journalctl -u archemistry-api -n 60 --no-pager -o cat 2>/dev/null | grep -v '\[OTP\]' \
    | grep -iE 'error|xato|kerak|berilmagan|cannot|refused' | tail -n 6 | cut -c1-160 | sed 's/^/      /' || true
}

https() {
  [ -d "/etc/letsencrypt/live/$DOMAIN" ] && return 0
  if certbot --nginx -d "$DOMAIN" --non-interactive --agree-tos --register-unsafely-without-email --redirect >> "$LOG" 2>&1; then
    yax "HTTPS sertifikati olindi"
  else
    ogoh "HTTPS sertifikati olinmadi. Odatda sabab: Airnet 80 yoki 443-portni yopib qo'ygan."
    ogoh "Qolgan qadamlar davom etadi; keyin sudo archemistry-tiklash yana urinadi."
  fi
}

# ---------------------------------------------------------------- 2. Baza
baza() {
  bor baza && return 0
  qadam "3/7 Bazani zaxiradan tiklash"
  local d sana n a b c par
  d=$(topil baza.dump) || toxta "baza.dump topilmadi. Uni kompyuterdan yuboring (scp) va skriptni qayta ishga tushiring."
  [ "$(head -c 5 "$d")" = PGDMP ] || toxta "baza.dump zaxira fayliga o'xshamaydi. Uni age bilan qaytadan oching."
  sana=$(cd / && runuser -u postgres -- pg_restore -l < "$d" 2>> "$LOG" | sed -n 's/^; *Archive created at //p') \
    || toxta "baza.dump o'qilmadi (chala yuklangan bo'lishi mumkin). Uni qaytadan yuboring."
  echo "  Zaxira olingan vaqt: $(TZ=Asia/Tashkent date -d "$sana" '+%d.%m.%Y %H:%M' 2>/dev/null || echo "$sana") (Toshkent)"
  systemctl stop archemistry-api
  # setup.sh yaratgan bo'sh baza almashtiriladi. Unda odam bo'lsa, o'chirilmaydi: nomi o'zgaradi
  n=$(psqlp -d archemistry -tAc 'SELECT count(*) FROM users' 2>/dev/null || echo 0)
  if [ "$n" = 0 ]; then ( cd / && runuser -u postgres -- dropdb --if-exists --force archemistry )
  else psqlp -q -c "ALTER DATABASE archemistry RENAME TO archemistry_eski_$(date +%s)"; fi
  ( cd / && runuser -u postgres -- createdb -O archemistry archemistry )
  if ! ( cd / && runuser -u postgres -- pg_restore --no-owner --role=archemistry --single-transaction --exit-on-error \
         -d archemistry ) < "$d" >> "$LOG" 2>&1; then
    oxiri "$LOG" 3
    systemctl start archemistry-api || true
    toxta "Baza tiklanmadi, o'zgarishlar bekor qilindi. Skrinshotni Claude ga yuboring."
  fi
  # 1) eski kirishlar va kodlar bekor; bazada qolgan Payme kaliti .env dagidan ustun turardi - o'chiriladi
  # 2) raqamlar 1000 ga suriladi: zaxiradan keyin berilgan buyurtma va foydalanuvchi raqamlari qayta ishlatilmasin
  psqlp -q -1 -d archemistry -f - >> "$LOG" 2>&1 <<'SQL'
TRUNCATE sessions, otp, tg_codes;
DELETE FROM kv WHERE key = 'payme_key';
DO $$
DECLARE s record;
BEGIN
  FOR s IN SELECT schemaname, sequencename, start_value, last_value FROM pg_sequences WHERE schemaname = 'public' LOOP
    PERFORM setval(format('%I.%I', s.schemaname, s.sequencename)::regclass, COALESCE(s.last_value, s.start_value) + 1000);
  END LOOP;
END $$;
SQL
  # setup.sh bergan baza paroli sudo jurnalida qoladi: yangisiga almashtiriladi
  par=$(openssl rand -hex 24)
  printf "ALTER ROLE archemistry PASSWORD '%s';\n" "$par" | psqlp -q -f -
  env_yoz DATABASE_URL "postgres://archemistry:$par@127.0.0.1:5432/archemistry"
  # bulutdagi loyihalarni solishtirish uchun: zaxiradagi oxirgi saqlash vaqti
  psqlp -d archemistry -tAc 'SELECT COALESCE(extract(epoch FROM max(created_at)), 0) FROM project_versions' > "$HOLAT/zaxira-vaqti"
  belgi baza
  rm -f "$d"
  systemctl start archemistry-api 2>> "$LOG" || true
  sogmi 60 || { xizmat_xatosi; toxta "Baza tiklandi, lekin xizmat ishga tushmadi. Skrinshotni Claude ga yuboring."; }
  IFS='|' read -r a b c < <(psqlp -d archemistry -tA -c "SELECT (SELECT count(*) FROM users),
    (SELECT count(*) FROM projects WHERE deleted_at IS NULL), (SELECT count(*) FROM orders WHERE state = 'paid')")
  yax "Baza tiklandi: $a foydalanuvchi, $b loyiha, $c to'langan buyurtma"
  yax "Hamma qaytadan kiradi (eski kirishlar bekor qilindi); serverdagi baza.dump o'chirildi"
}

# ---------------------------------------------------------------- 3. Kalitlar
# tekshir NOM: 0 - ishlaydi, 10 - rad etildi, boshqasi - tekshirib bo'lmadi (tarmoq)
tekshir() {
  local rc=0
  printf '      tekshirilmoqda... '
  yordam sina "$1" 2>&1 || rc=$?
  return $rc
}
# kalit_kirit SARLAVHA TEKSHIRUV FUNKSIYA: FUNKSIYA qiymatlarni so'raydi va yozadi; 1 qaytarsa - o'tkazib yuborildi
kalit_kirit() {
  local rc
  while :; do
    "$2" || { ogoh "$1: hozircha o'tkazildi"; return 0; }
    rc=0; tekshir "$3" || rc=$?
    case $rc in
      0)  yax "$1 tayyor"; return 0 ;;
      10) ogoh "$1 rad etildi. Qaytadan kiriting yoki Enter bosib o'tkazing."; "$2" bekor ;;
      *)  ogoh "$1 yozildi, lekin hozir tekshirib bo'lmadi."; return 0 ;;
    esac
  done
}

s_pochta() {
  [ "${1:-}" != bekor ] || { env_yoz SMTP_URL ''; env_yoz OTP_SENDER log; return 0; }
  local p
  maxfiy p "App password (Enter = keyin)"; [ -n "$p" ] || return 1
  printf '%s' "$p" | yordam smtp-yoz info@archemistry.uz smtppro.zoho.com:465
  env_yoz OTP_SENDER smtp
  env_yoz MAIL_FROM 'Archemistry Lab <info@archemistry.uz>'
}
k_pochta() {
  env_bor SMTP_URL && return 0
  printf '\n  -- Pochta: kirish kodlarini yuboradi\n'
  echo "  accounts.zoho.com (info@archemistry.uz) > Security > App Passwords > Generate New Password, nomi: server"
  kalit_kirit "Pochta" s_pochta pochta
}

r2_sora() {   # r2_sora: AK va SK o'zgaruvchilariga; hisob raqami bir marta so'raladi
  HISOB=$(yordam ol R2_ACCOUNT_ID)
  while [ -z "$HISOB" ]; do
    printf '  Endpoint manzili (https://....r2.cloudflarestorage.com, Enter = keyin): '
    IFS= read -r HISOB || HISOB=''
    [ -n "$HISOB" ] || return 1
    HISOB=$(printf '%s' "$HISOB" | tr 'A-F' 'a-f' | grep -oE '[0-9a-f]{32}' | head -1 || true)
    [ -n "$HISOB" ] || ogoh "Manzilda 32 belgili hisob raqami ko'rinmadi, qaytadan nusxalang."
  done
  while :; do
    maxfiy AK "Access Key ID (Enter = keyin)"; [ -n "$AK" ] || return 1
    maxfiy SK "Secret Access Key"
    [[ "$AK" =~ ^[0-9a-f]{32}$ && "$SK" =~ ^[0-9a-f]{64}$ ]] && return 0
    ogoh "Odatda Access Key ID 32 ta, Secret Access Key 64 ta belgidan iborat bo'ladi (0-9, a-f)."
    if [[ "$AK" =~ ^[A-Za-z0-9_-]{16,128}$ && "$SK" =~ ^[A-Za-z0-9_-]{16,128}$ ]]; then
      sora "Shu holda sinab ko'raymi?" 2 && return 0
    fi
  done
}
r2_yoriq() {   # r2_yoriq TOKEN BUCKET
  echo "  dash.cloudflare.com > R2 > API Tokens yonida Manage > Create Account API token"
  echo "  Nomi: $1; ruxsat: Object Read & Write; faqat shu bucket: $2"
  echo "  Client IP filtering bo'lsa: 46.8.195.239. Oxirgi sahifani yopmang, undan uchta qiymat kerak bo'ladi."
}
s_r2() {
  [ "${1:-}" != bekor ] || { env_yoz R2_ACCESS_KEY_ID ''; env_yoz R2_SECRET_ACCESS_KEY ''; env_yoz R2_ACCOUNT_ID ''; return 0; }
  local AK='' SK='' HISOB=''
  r2_sora || return 1
  env_yoz R2_ACCOUNT_ID "$HISOB"
  env_yoz R2_BUCKET archemistry-render
  env_yoz R2_ACCESS_KEY_ID "$AK"
  env_yoz R2_SECRET_ACCESS_KEY "$SK"
}
k_r2() {
  env_bor R2_ACCESS_KEY_ID R2_SECRET_ACCESS_KEY && return 0
  printf '\n  -- Cloudflare R2: loyihalar va render rasmlari\n'
  r2_yoriq archemistry-server archemistry-render
  kalit_kirit "R2" s_r2 r2
}

s_fal() {
  [ "${1:-}" != bekor ] || { env_yoz FAL_KEY ''; return 0; }
  local p
  maxfiy p "fal kaliti (Enter = keyin)"; [ -n "$p" ] || return 1
  env_yoz FAL_KEY "$p"
}
k_fal() {
  env_bor FAL_KEY && return 0
  printf '\n  -- fal.ai: Render\n'
  echo "  fal.ai/dashboard/keys > Add key, nomi: archemistry-server, scope: API"
  kalit_kirit "fal" s_fal fal
}

s_anthropic() {
  [ "${1:-}" != bekor ] || { env_yoz ANTHROPIC_API_KEY ''; return 0; }
  local p
  maxfiy p "Anthropic kaliti, sk-ant-... (Enter = keyin)"; [ -n "$p" ] || return 1
  env_yoz ANTHROPIC_API_KEY "$p"
}
k_anthropic() {
  env_bor ANTHROPIC_API_KEY && return 0
  printf '\n  -- Anthropic: agent (Maslahatchi)\n'
  echo "  platform.claude.com > API keys > Create key, nomi: archemistry-lab-server"
  kalit_kirit "Anthropic" s_anthropic anthropic
}

s_multicard() {
  [ "${1:-}" != bekor ] || { env_yoz MULTICARD_APP_ID ''; env_yoz MULTICARD_SECRET ''; return 0; }
  local a s
  maxfiy a "Yangi application_id (Enter = keyin)"; [ -n "$a" ] || return 1
  maxfiy s "Yangi secret"; [ -n "$s" ] || return 1
  env_yoz MULTICARD_STORE_ID 42398
  env_yoz MULTICARD_APP_ID "$a"
  env_yoz MULTICARD_SECRET "$s"
}
k_multicard() {
  env_bor MULTICARD_APP_ID MULTICARD_SECRET && return 0
  printf "\n  -- Multicard: to'lov\n"
  echo "  Yangi ma'lumot info@archemistry.uz ga keladi. Hali kelmagan bo'lsa, Enter bosing."
  kalit_kirit "Multicard" s_multicard multicard
}

k_egasi() {
  env_bor OWNER_EMAILS && return 0
  printf '\n  -- Egasi pochtasi: suv belgisisiz yuklash va statistika shu hisobga ochiladi\n'
  local p
  while :; do
    printf '  Labga kiradigan pochtangiz (Enter = keyin): '
    IFS= read -r p || p=''
    p=${p//[[:space:]]/}
    [ -n "$p" ] || { ogoh "Egasi pochtasi: hozircha o'tkazildi"; return 0; }
    [[ "$p" =~ ^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}(,[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})*$ ]] && break
    ogoh "Bu pochta manziliga o'xshamaydi, qaytadan yozing."
  done
  env_yoz OWNER_EMAILS "$p"
  yax "Egasi pochtasi yozildi"
}

qayta_yuk() {
  [ -n "$OZGARDI" ] || return 0
  systemctl restart archemistry-api 2>> "$LOG" || true   # natijani sogmi tekshiradi
  OZGARDI=''
  sogmi 60 || { xizmat_xatosi; toxta "Kalitlar yozildi, lekin xizmat ishga tushmadi. Skrinshotni Claude ga yuboring."; }
}

kalitlar() {
  if ! bor kalitlar; then
    qadam "4/7 Yangi kalitlar"
    echo "  Har birini brauzerda yaratib, shu yerga qo'yasiz (sichqonchaning o'ng tugmasi)."
    echo "  Yozilayotgan qiymat ko'rinmaydi. Tayyor bo'lmaganida Enter bosing, keyin qo'shsa bo'ladi."
  fi
  env_bor GOOGLE_CLIENT_ID || env_yoz GOOGLE_CLIENT_ID "$GOOGLE_ID"
  k_pochta; k_r2; k_fal; k_anthropic; k_multicard; k_egasi
  belgi kalitlar
  qayta_yuk
}

# ---------------------------------------------------------------- 4. Bulutdagi loyihalar
loyihalar() {
  bor loyihalar && return 0
  env_bor R2_ACCESS_KEY_ID R2_SECRET_ACCESS_KEY || return 0
  qadam "5/7 Zaxiradan keyin saqlangan loyihalarni bulutdan qaytarish"
  if yordam loyihalar "$(cat "$HOLAT/zaxira-vaqti" 2>/dev/null || true)" 2>> "$LOG"; then
    belgi loyihalar
  else
    ogoh "Bulutdagi loyihalar tekshirilmadi. Keyingi ishga tushirishda yana urinadi."
  fi
}

# ---------------------------------------------------------------- 5. Zaxira
bkp_yoz() { printf '%s' "$2" | ( cd / && node "$YORDAM" yoz "$BKP" "$1" ); }
zaxira() {
  bor zaxira && return 0
  qadam "6/7 Kunlik shifrlangan zaxira"
  local p k AK SK HISOB
  if ! grep -qs '^BACKUP_AGE_RECIPIENTS="age1' "$BKP"; then
    p=$(topil zaxira.pub) || { ogoh "zaxira.pub topilmadi. Uni kompyuterdan yuboring va skriptni qayta ishga tushiring."; return 0; }
    k=$(grep -oE 'age1[0-9a-z]+' "$p" | head -1 || true)
    [ -n "$k" ] || { ogoh "zaxira.pub ichida ochiq kalit (age1...) yo'q. Faylni qaytadan yarating."; return 0; }
    bash "$APP/server/deploy/backup-setup.sh" "$k" >> "$LOG" 2>&1 \
      || { oxiri "$LOG" 4; ogoh "Zaxira o'rnatilmadi. Keyingi ishga tushirishda yana urinadi."; return 0; }
  fi
  r2_yoriq zaxira-server archemistry-zaxira
  while :; do
    AK='' SK='' HISOB=''
    r2_sora || { ogoh "Zaxira hozircha faqat shu serverda saqlanadi (R2 kaliti kiritilmadi)"; return 0; }
    bkp_yoz BACKUP_R2_ACCOUNT_ID "$HISOB"
    bkp_yoz BACKUP_R2_ACCESS_KEY_ID "$AK"
    bkp_yoz BACKUP_R2_SECRET_ACCESS_KEY "$SK"
    bkp_yoz BACKUP_R2_BUCKET archemistry-zaxira
    echo "      sinov nusxasi olinmoqda..."
    if ( cd / && /usr/local/sbin/archemistry-backup ) >> "$LOG" 2>&1; then break; fi
    oxiri "$LOG" 1
    ogoh "R2 ga yuklanmadi. Token ruxsati va bucketni tekshirib, qaytadan kiriting yoki Enter bosing."
    bkp_yoz BACKUP_R2_BUCKET ''
  done
  belgi zaxira
  yax "Bugungi nusxa shifrlanib R2 ga yuklandi; har kuni o'zi takrorlanadi"
}

# ---------------------------------------------------------------- 6. GitHub
github() {
  bor github && return 0
  qadam "7/7 GitHub orqali yangilanish"
  local uy=/home/archemistry/.ssh
  echo "  GitHub serverga kirishi uchun yangi kalit yaratiladi. Eskisi bu serverda ishlamaydi."
  sora "Hozir qilamizmi? (2 daqiqa, brauzerda GitHub kerak)" || return 0
  install -d -m 700 -o archemistry -g archemistry "$uy"
  trap 'rm -f /home/archemistry/.ssh/deploy' EXIT
  # shellcheck disable=SC2016
  ( cd / && runuser -u archemistry -- bash -c 'cd "$0" && rm -f deploy deploy.pub && touch authorized_keys && sed -i "/github-deploy/d" authorized_keys \
      && ssh-keygen -t ed25519 -f deploy -N "" -C github-deploy -q && cat deploy.pub >> authorized_keys && chmod 600 authorized_keys' "$uy" )
  cat <<MATN

  1) Oching: $REPO/settings/environments > production
  2) VPS_SSH_KEY ga quyidagi uzun qatorni to'liq qo'ying (bor bo'lsa Update, yo'q bo'lsa Add environment secret):

MATN
  base64 -w0 "$uy/deploy"; printf '\n\n'
  echo "  3) TELEGRAM_BOT_TOKEN ga @BotFather bergan yangi tokenni qo'ying"
  echo "     (BotFather: /mybots > ArchemistryLabBot > API Token)"
  printf "\n  Ikkalasi saqlangach Enter bosing (ekran tozalanadi, serverdagi nusxa o'chadi): "
  IFS= read -r _ || true
  rm -f "$uy/deploy"
  trap - EXIT
  printf '\033[H\033[2J\033[3J'
  belgi github
  yax "GitHub kaliti tayyor, ekrandagi va serverdagi nusxasi o'chirildi"
}

# ---------------------------------------------------------------- Yakun
bayroq() { if [ "$2" = 1 ]; then printf '  [+] %s\n' "$1"; else printf '  [ ] %s\n' "$1"; fi; }
holat() {
  local j p r a s o
  printf '\n=== Holat (%s, Toshkent)\n' "$(TZ=Asia/Tashkent date '+%d.%m.%Y %H:%M')"
  if curl -fsS -m 15 --resolve "$DOMAIN:443:127.0.0.1" "https://$DOMAIN/health" >/dev/null 2>&1; then j=1; else j=0; fi
  p=$(curl -fsS -m 5 http://127.0.0.1:8080/pay/config 2>/dev/null | grep -c '"multicard":true' || true)
  r=$(curl -fsS -m 5 http://127.0.0.1:8080/render/config 2>/dev/null | grep -c '"enabled":true' || true)
  a=$(curl -fsS -m 5 http://127.0.0.1:8080/agent/config 2>/dev/null | grep -c '"enabled":true' || true)
  s=0; env_bor SMTP_URL && s=1
  o=0; env_bor OWNER_EMAILS && o=1
  bayroq "https://$DOMAIN ishlayapti" "$j"
  bayroq "Baza tiklangan" "$(bor baza && echo 1 || echo 0)"
  bayroq "Google bilan kirish" "$(env_bor GOOGLE_CLIENT_ID && echo 1 || echo 0)"
  bayroq "Pochta kodi bilan kirish" "$s"
  bayroq "Loyihalar bulutda (R2)" "$(env_bor R2_ACCESS_KEY_ID R2_SECRET_ACCESS_KEY && echo 1 || echo 0)"
  bayroq "Render (fal)" "$r"
  bayroq "Agent (Anthropic)" "$a"
  bayroq "Karta bilan to'lov (Multicard)" "$p"
  bayroq "Egasi pochtasi" "$o"
  bayroq "Kunlik zaxira R2 da" "$(bor zaxira && echo 1 || echo 0)"
  bayroq "GitHub kaliti" "$(bor github && echo 1 || echo 0)"
  bayroq "Serverga faqat kalit bilan kiriladi" "$(parolsiz && echo 1 || echo 0)"
}

# Shu SSH ulanishi qaysi kalit bilan ochilgan (barmoq izi). Parol bilan kirilgan bo'lsa, hech narsa chiqarmaydi
ulanish_kaliti() {
  local p=$$ iz
  while [ "${p:-0}" -gt 1 ]; do
    if [ "$(ps -o comm= -p "$p" || true)" = sshd ]; then
      iz=$({ journalctl -q -b -o cat "_PID=$p" 2>/dev/null || true; } | sed -n 's/^Accepted publickey for .* \(SHA256:[^ ]*\)$/\1/p' | tail -n 1)
      [ -z "$iz" ] || { printf '%s' "$iz"; return 0; }
    fi
    p=$({ ps -o ppid= -p "$p" || true; } | tr -d ' ')
  done
}
parolsiz() { sshd -T 2>/dev/null | grep -x 'passwordauthentication no' >/dev/null; }   # grep -q emas: pipefail bilan SIGPIPE xato beradi
# Airnet bergan parolni boshqalar ham bilishi mumkin. Kompyuter kaliti ishlayotgan bo'lsa, parol bilan kirish yopiladi
# (parol faqat sudo uchun qoladi), aks holda parol almashtiriladi
kirishni_himoyala() {
  local f=/etc/ssh/sshd_config.d/00-archemistry.conf   # birinchi o'qilgan qiymat kuchga kiradi, shuning uchun 00
  if [ -n "$(ulanish_kaliti)" ]; then
    echo "  Serverga parol bilan emas, kompyuteringizdagi kalit bilan kirdingiz."
    if sora "Parol bilan kirishni yopamizmi? Shunda parolni bilgan begona ham kira olmaydi"; then
      printf 'PasswordAuthentication no\nKbdInteractiveAuthentication no\n' > "$f"
      if parolsiz && systemctl restart ssh; then
        yax "Endi serverga faqat kalit bilan kiriladi"
        return 0
      fi
      rm -f "$f"; systemctl restart ssh || true
      ogoh "Yopilmadi, parol bilan kirish avvalgidek qoldi"
    fi
  fi
  [ -n "${SUDO_USER:-}" ] && [ "$SUDO_USER" != root ] || return 0
  echo "  Airnet bergan parol pochta yoki kabinetda turgan bo'lsa, uni almashtirgan ma'qul."
  if sora "$SUDO_USER parolini hozir almashtirasizmi?"; then
    echo "  Yangi parolni ikki marta yozing (ekranda ko'rinmaydi):"
    until passwd "$SUDO_USER"; do sora "Parol almashmadi. Yana urinasizmi?" || break; done
  fi
}

yangi_server() {
  local d kun f kalit q iz oz begona
  [ "$(. /etc/os-release && echo "$ID $VERSION_ID")" = "ubuntu 24.04" ] || toxta "Bu Ubuntu 24.04 emas. Hech narsa o'zgartirilmadi."
  if [ -e "$APP" ] || id archemistry >/dev/null 2>&1 || [ -e /etc/systemd/system/archemistry-api.service ]; then
    toxta "Bu serverda Lab allaqachon bor, ya'ni u toza emas: eski disk qaytgan bo'lishi mumkin.
      Hech narsa o'zgartirilmadi. Bu yerga hech qanday kalit kiritmang, Claude ga yozing."
  fi
  d=$(topil baza.dump) || toxta "baza.dump topilmadi. Avval uni kompyuterdan yuboring (scp)."
  [ "$(head -c 5 "$d")" = PGDMP ] || toxta "baza.dump zaxira fayliga o'xshamaydi. Uni age bilan qaytadan oching."
  topil zaxira.pub >/dev/null || ogoh "zaxira.pub yo'q: kunlik zaxira qadami o'tkazib yuboriladi"
  f=/etc/ssh/ssh_host_ed25519_key.pub
  if [ -f "$f" ]; then
    kun=$(( ($(date +%s) - $(stat -c %Y "$f")) / 86400 ))
    yax "Server kaliti $(date -d "@$(stat -c %Y "$f")" +%d.%m.%Y) da yaratilgan"
    if [ "$kun" -gt 7 ]; then
      ogoh "Toza server yangi yaratilgan bo'lishi kerak, buniki esa $kun kunlik."
      sora "Airnet toza Ubuntu ekanini yozma tasdiqlaganmi?" 2 || toxta "Avval Airnet tasdig'ini oling. Hech narsa o'zgartirilmadi."
    fi
  fi
  # shu ulanish ochilgan kalitdan boshqasi begonaniki bo'lishi mumkin
  kalit=$(ulanish_kaliti)
  for f in /root/.ssh/authorized_keys{,2} /home/*/.ssh/authorized_keys{,2}; do
    [ -s "$f" ] || continue
    oz=''; begona=''
    while IFS= read -r q || [ -n "$q" ]; do
      case "$q" in ''|'#'*) continue ;; esac
      iz=$(ssh-keygen -lf - <<< "$q" 2>/dev/null) || iz=${q:0:80}
      if [ -n "$kalit" ] && [[ $iz == *"$kalit"* ]]; then oz+=$q$'\n'; else begona+="        $iz"$'\n'; fi
    done < "$f"
    [ -n "$begona" ] || continue
    ogoh "Serverda oldindan SSH kaliti turibdi: $f"
    printf '%s' "$begona"
    if sora "Uni siz qo'ymagan bo'lsangiz, o'chirgan ma'qul. O'chiramizmi? (hozirgi kirishingizga ta'sir qilmaydi)"; then
      cp -p "$f" "$f.eski"
      printf '%s' "$oz" > "$f"
      yax "Kalit o'chirildi"
    fi
  done
  yax "Server toza: Labdan hech narsa yo'q"
}

asosiy() {
  printf '\nArchemistry Lab: serverni tiklash\n'
  if [ ! -d "$HOLAT" ]; then
    qadam "1/7 Tekshiruv"
    yangi_server
    install -d -m 700 "$HOLAT"
  fi
  touch "$LOG"; chmod 600 "$LOG"
  yozuv "boshlandi"
  [ "$(readlink -f "$0")" = "$OZI" ] || install -m 755 -o root -g root "$0" "$OZI"
  yordamchi_yoz
  if ! bor parol; then
    kirishni_himoyala
    belgi parol
  fi
  ornat
  https
  baza
  kalitlar
  loyihalar
  zaxira
  github
  holat
  printf "\n  Tugadi. Holat qismini skrinshot qilib Claude ga yuboring: unda maxfiy narsa yo'q.\n"
  printf "  Bo'sh qolgan [ ] qatorlarni keyin to'ldirish: sudo archemistry-tiklash\n\n"
}

bitta_kalit() {   # mavjud kalitni almashtirish. Enter bosilsa yoki yangisi rad etilsa, avvalgisi joyida qoladi
  bor ornatildi || toxta "Avval server tiklanishi kerak: sudo archemistry-tiklash"
  local nom='' fayl=$ENVF avval='' eski
  case "$1" in
    pochta)    nom=SMTP_URL ;;
    r2)        nom=R2_ACCESS_KEY_ID ;;
    fal)       nom=FAL_KEY ;;
    anthropic) nom=ANTHROPIC_API_KEY ;;
    multicard) nom=MULTICARD_SECRET ;;
    egasi)     nom=OWNER_EMAILS ;;
    zaxira)    fayl=$BKP ;;
    github)    ;;
    *) toxta "Bunday kalit yo'q: $1. Mavjudlari: pochta r2 zaxira fal anthropic multicard egasi github" ;;
  esac
  eski=$(cat "$fayl" 2>/dev/null || true)
  if [ -n "$nom" ]; then
    env_bor "$nom" && avval=1
    env_yoz "$nom" ''
    "k_$1"
    env_bor "$nom" && avval=''
  else
    bor "$1" && avval=1
    rm -f "$HOLAT/$1"
    "$1"
    bor "$1" && avval=''
    [ -z "$avval" ] || belgi "$1"
  fi
  if [ -n "$avval" ]; then
    printf '%s\n' "$eski" > "$fayl"   # o'sha fayl: egasi va 600 huquqi saqlanadi
    ogoh "O'zgarmadi: avvalgi kalit joyida qoldi"
  fi
  env_bor SMTP_URL || env_yoz OTP_SENDER log
  qayta_yuk
  holat
}

yordamchi_yoz() {
  install -d -m 755 "$(dirname "$YORDAM")"
  cat > "$YORDAM" <<'YORDAMCHI'
// tiklash.sh yordamchisi: .env ni yozadi, kalitlarni sinaydi, bulutdagi loyihalarni baza bilan moslaydi.
// Maxfiy qiymatlar faqat stdin orqali keladi va ekranga chiqarilmaydi. Paketlar server papkasidan olinadi.
import { chownSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { createHash, createHmac } from 'node:crypto';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { gunzipSync } from 'node:zlib';

const SRV = '/srv/archemistry/server', ENVF = `${SRV}/.env`;
const paket = createRequire(`${SRV}/package.json`);
const modul = (p) => import(pathToFileURL(`${SRV}/src/${p}`).href);
const RAD = 10, TARMOQ = 20;
const stdin = () => readFileSync(0, 'utf8').replace(/[\r\n]+$/, '');

function oqi(fayl) {
  const o = {};
  for (const q of readFileSync(fayl, 'utf8').split('\n')) {
    const m = /^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/.exec(q.trim());
    if (m) o[m[1]] = /^'[^']*'$/.test(m[2]) || /^"[^"]*"$/.test(m[2]) ? m[2].slice(1, -1) : m[2].trim();
  }
  return o;
}
/** Bitta qatorni almashtiradi (izohdagi namunasi bo'lsa - o'sha joyda), takrorini olib tashlaydi. Egasi va huquqi saqlanadi. */
function yoz(fayl, nom, qiymat) {
  if (!/^[A-Z][A-Z0-9_]*$/.test(nom)) throw new Error("o'zgaruvchi nomi noto'g'ri");
  if (/[\u0000-\u001f\u007f']/.test(qiymat)) throw new Error("qiymatda ruxsat etilmagan belgi bor");
  const yangi = `${nom}=${/["\\]|^\s|\s$/.test(qiymat) ? `'${qiymat}'` : qiymat}`;
  const q = readFileSync(fayl, 'utf8').replace(/\n+$/, '').split('\n');
  const bor = (l) => l.startsWith(`${nom}=`), izoh = (l) => l.replace(/^#\s*/, '#').startsWith(`#${nom}=`);
  let joy = q.findIndex(bor);
  if (joy < 0) joy = q.findIndex(izoh);
  if (joy < 0) joy = q.push('') - 1;
  const matn = q.map((l, i) => (i === joy ? yangi : bor(l) ? null : l)).filter((l) => l !== null).join('\n') + '\n';
  const st = statSync(fayl), t = `${fayl}.yangi-${process.pid}`;
  writeFileSync(t, matn, { mode: 0o600, flag: 'wx' });
  if (process.getuid() === 0) chownSync(t, st.uid, st.gid);
  renameSync(t, fayl);
}

/* ---- R2: ro'yxat (server/src/render/r2.js da faqat bitta fayl amallari bor) ---- */
const enc = (s) => encodeURIComponent(s).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
const hmac = (k, s) => createHmac('sha256', k).update(s).digest();
const r2cfg = (e) => ({ accountId: e.R2_ACCOUNT_ID, keyId: e.R2_ACCESS_KEY_ID, secret: e.R2_SECRET_ACCESS_KEY, bucket: e.R2_BUCKET || 'archemistry-render' });
class R2Xato extends Error { constructor(status, kod) { super(`R2 ${status} ${kod}`.trim()); this.status = status; } }
async function sahifa(c, prefix, token, soni = 1000) {
  const savol = { 'list-type': '2', 'max-keys': String(soni), prefix, ...(token ? { 'continuation-token': token } : {}) };
  const qs = Object.keys(savol).sort().map((k) => `${enc(k)}=${enc(savol[k])}`).join('&');
  const host = `${c.accountId}.r2.cloudflarestorage.com`, yol = `/${c.bucket}`;
  const d = new Date().toISOString().replace(/[:-]|\.\d{3}/g, ''), kun = d.slice(0, 8), doira = `${kun}/auto/s3/aws4_request`;
  const imzoli = 'host;x-amz-content-sha256;x-amz-date';
  const kanon = ['GET', yol, qs, `host:${host}\nx-amz-content-sha256:UNSIGNED-PAYLOAD\nx-amz-date:${d}\n`, imzoli, 'UNSIGNED-PAYLOAD'].join('\n');
  const sts = ['AWS4-HMAC-SHA256', d, doira, createHash('sha256').update(kanon).digest('hex')].join('\n');
  const kalit = hmac(hmac(hmac(hmac(`AWS4${c.secret}`, kun), 'auto'), 's3'), 'aws4_request');
  const imzo = createHmac('sha256', kalit).update(sts).digest('hex');
  const r = await fetch(`https://${host}${yol}?${qs}`, { signal: AbortSignal.timeout(30000), headers: {
    'x-amz-content-sha256': 'UNSIGNED-PAYLOAD', 'x-amz-date': d, authorization: `AWS4-HMAC-SHA256 Credential=${c.keyId}/${doira}, SignedHeaders=${imzoli}, Signature=${imzo}` } });
  const x = await r.text();
  if (!r.ok) throw new R2Xato(r.status, /<Code>([^<]*)<\/Code>/.exec(x)?.[1] ?? '');
  const ol = (s, t) => new RegExp(`<${t}>([^<]*)</${t}>`).exec(s)?.[1] ?? '';
  const fayllar = [...x.matchAll(/<Contents>([\s\S]*?)<\/Contents>/g)].map(([, s]) => ({ key: ol(s, 'Key'), bytes: Number(ol(s, 'Size')), at: new Date(ol(s, 'LastModified')) }));
  return { fayllar, keyingi: ol(x, 'IsTruncated') === 'true' ? ol(x, 'NextContinuationToken') : '' };
}

/* ---- kalitlarni sinash ---- */
async function sina(nima) {
  const e = oqi(ENVF), signal = AbortSignal.timeout(20000);
  const tugat = (rc, matn) => { console.log(matn); process.exitCode = rc; };
  const status = (r, ok) => (ok.includes(r.status) ? tugat(0, 'qabul qilindi') : [401, 403].includes(r.status) ? tugat(RAD, `rad etildi (${r.status})`) : tugat(TARMOQ, `javob ${r.status}`));
  try {
    if (nima === 'pochta') {
      const t = paket('nodemailer').createTransport(e.SMTP_URL);
      await Promise.race([t.verify(), new Promise((_, no) => { setTimeout(() => no(new Error('pochta serveri javob bermadi')), 20000).unref(); })]);
      tugat(0, 'qabul qilindi'); t.close();
    } else if (nima === 'r2') {
      const c = r2cfg(e), { makeR2 } = await modul('render/r2.js'), r2 = makeR2(c), k = `tiklash-sinov/${Date.now()}.txt`, b = Buffer.from('sinov');
      await sahifa(c, 'projects/', '', 1);
      await r2.put(k, b, { type: 'text/plain', bytes: b.length });
      await r2.del(k);
      tugat(0, "o'qish va yozish ishladi");
    } else if (nima === 'fal') {
      // mavjud bo'lmagan so'rov holati: to'g'ri kalitda 404, noto'g'risida 401 (fal hujjati). Pul yechilmaydi
      status(await fetch('https://queue.fal.run/fal-ai/clarity-upscaler/requests/00000000-0000-4000-8000-000000000000/status', { signal, headers: { authorization: `Key ${e.FAL_KEY}` } }), [200, 202, 404, 422]);
    } else if (nima === 'anthropic') {
      status(await fetch('https://api.anthropic.com/v1/models?limit=1', { signal, headers: { 'x-api-key': e.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' } }), [200]);
    } else if (nima === 'multicard') {
      const r = await fetch(`${e.MULTICARD_BASE || 'https://mesh.multicard.uz'}/auth`, { method: 'POST', signal, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ application_id: e.MULTICARD_APP_ID, secret: e.MULTICARD_SECRET }) });
      const j = await r.json().catch(() => ({}));
      if (r.ok && (j?.data?.token ?? j?.token)) tugat(0, 'qabul qilindi');
      else tugat(r.status >= 500 ? TARMOQ : RAD, `${r.status >= 500 ? 'javob' : 'rad etildi'} (${r.status})`);
    } else throw new Error(`noma'lum tekshiruv: ${nima}`);
  } catch (x) {
    if (x?.code === 'EAUTH' || (x instanceof R2Xato && x.status < 500) || /^R2 \w+ 4\d\d$/.test(x?.message ?? '')) tugat(RAD, `rad etildi (${x.responseCode ?? x.message})`);
    else tugat(TARMOQ, `tekshirib bo'lmadi: ${x?.cause?.code ?? x?.code ?? x?.message}`);
  }
}

/* ---- loyihalar: bazadagi yozuv eski, fayllar esa R2 da ----
   Avtosaqlash har o'zgarishda yangi fayl yozadi va eskisini o'chiradi (server/src/projects.js). Shuning uchun zaxiradan keyin
   ishlangan loyihaning bazadagi manzili endi yo'q faylni ko'rsatadi, yangi nusxasi esa bulutda turibdi. Raqami fayl nomida. */
async function loyihalar(vaqt) {
  const e = oqi(ENVF), c = r2cfg(e), { Pool } = paket('pg');
  const [{ makeR2 }, { cleanName }] = await Promise.all([modul('render/r2.js'), modul('projects.js')]);
  const r2 = makeR2(c), pool = new Pool({ connectionString: e.DATABASE_URL, max: 2 });
  const chegara = Number(vaqt) > 0 ? Number(vaqt) * 1000 : Infinity;   // zaxiradagi oxirgi saqlash vaqti
  const guruh = new Map();
  for (let t = ''; ;) {
    const s = await sahifa(c, 'projects/', t);
    for (const f of s.fayllar) {
      const m = /^projects\/(\d+)\/([A-Za-z0-9_-]{8,64})\/(\d+)-[0-9a-f-]{36}\.json\.gz$/.exec(f.key);
      if (!m) continue;
      const k = `${m[1]}/${m[2]}`;
      if (!guruh.has(k)) guruh.set(k, []);
      guruh.get(k).push({ ...f, v: Number(m[3]) });
    }
    if (!(t = s.keyingi)) break;
  }
  for (const g of guruh.values()) g.sort((a, b) => b.v - a.v || b.at - a.at);
  const hujjat = async (f) => {
    const r = await r2.get(f.key); if (!r) return null;
    try { const j = JSON.parse(gunzipSync(Buffer.from(await r.arrayBuffer())).toString('utf8')); return j && typeof j === 'object' ? j : null; } catch { return null; }
  };
  const birinchi = async (g) => { for (const f of g) { const j = await hujjat(f); if (j) return { f, j }; } return null; };
  const nomi = (j) => (j.kind === 'archemistry-master-reja' ? cleanName(j.project?.name) : null);
  /** nusxalar jadvali: fayli yo'q qatorlar o'chadi, bulutda bor yangilari qo'shiladi (oxirgi 5 tadan eskisi soatlik nusxa bo'lgan) */
  const nusxalar = async (q, uid, id, g, eng) => {
    // tanlangan nusxadan yuqori raqam qolmasin: keyingi saqlash aynan o'sha raqamni oladi va jadvalda to'qnashadi
    const h = g.filter((f) => f.v <= eng);
    await q.query('DELETE FROM project_versions WHERE user_id = $1 AND id = $2 AND NOT (r2_key = ANY($3::text[]))', [uid, id, h.map((f) => f.key)]);
    for (const f of h) await q.query('INSERT INTO project_versions (user_id, id, version, r2_key, bytes, created_at, keep) VALUES ($1,$2,$3,$4,$5,$6,$7) ON CONFLICT (user_id, id, version) DO NOTHING', [uid, id, f.v, f.key, f.bytes, f.at, f.v <= eng - 5]);
  };
  const tx = async (fn) => { const q = await pool.connect(); try { await q.query('BEGIN'); await fn(q); await q.query('COMMIT'); } catch (x) { await q.query('ROLLBACK'); throw x; } finally { q.release(); } };
  const son = { joyida: 0, yangilandi: 0, qoshildi: 0, faylsiz: 0, egasiz: 0 };
  try {
    const { rows } = await pool.query('SELECT user_id, id, version, r2_key FROM projects');
    for (const p of rows) {
      const k = `${p.user_id}/${p.id}`, g = guruh.get(k) ?? [];
      guruh.delete(k);
      const yangi = g.filter((f) => f.v > p.version);
      if (!yangi.length && g.some((f) => f.key === p.r2_key)) { son.joyida++; await tx((q) => nusxalar(q, p.user_id, p.id, g, p.version)); continue; }
      const t = await birinchi(g);
      if (!t) { son.faylsiz++; console.error(`${k}: v${p.version} fayli bulutda yo'q`); continue; }
      const v = Math.max(t.f.v, p.version);
      await tx(async (q) => {
        await q.query('UPDATE projects SET version = $3, r2_key = $4, bytes = $5, updated_at = $6, name = COALESCE($7, name), deleted_at = CASE WHEN $3 > version THEN NULL ELSE deleted_at END WHERE user_id = $1 AND id = $2', [p.user_id, p.id, v, t.f.key, t.f.bytes, t.f.at, nomi(t.j)]);
        await nusxalar(q, p.user_id, p.id, g, v);
      });
      son.yangilandi++; console.error(`${k}: v${p.version} -> v${v}`);
    }
    // bazada yo'q loyihalar: hamma fayli zaxiradan keyin yozilgan bo'lsa - o'sha kuni yaratilgan
    const { rows: us } = await pool.query('SELECT id FROM users'), odam = new Set(us.map((u) => String(u.id)));
    for (const [k, g] of guruh) {
      const [uid, id] = k.split('/');
      if (!(Math.min(...g.map((f) => f.at.getTime())) > chegara)) continue;
      if (!odam.has(uid)) { son.egasiz++; console.error(`${k}: egasi zaxiradan keyin ro'yxatdan o'tgan`); continue; }
      const t = await birinchi(g), n = t && nomi(t.j);
      if (!n) { console.error(`${k}: Master reja loyihasi emas, qo'shilmadi`); continue; }
      const meta = { buildings: t.j.project.buildings?.length ?? 0, hasSite: !!t.j.project.site };
      await tx(async (q) => {
        await q.query("INSERT INTO projects (user_id, id, type, name, meta, version, r2_key, bytes, created_at, updated_at) VALUES ($1,$2,'master',$3,$4,$5,$6,$7,$8,$9)", [uid, id, n, JSON.stringify(meta), t.f.v, t.f.key, t.f.bytes, g.at(-1).at, t.f.at]);
        await nusxalar(q, uid, id, g, t.f.v);
      });
      son.qoshildi++; console.error(`${k}: yangi loyiha, v${t.f.v}`);
    }
  } finally { await pool.end(); }
  console.log(`  [+] O'zgarmagan: ${son.joyida}, yangi nusxaga o'tkazildi: ${son.yangilandi}, yangi loyiha qo'shildi: ${son.qoshildi}`);
  if (son.faylsiz) console.log(`  [!] ${son.faylsiz} ta loyihaning fayli bulutda topilmadi`);
  if (son.egasiz) console.log(`  [!] ${son.egasiz} ta loyiha zaxiradan keyin ro'yxatdan o'tgan odamniki: fayllari bulutda turibdi`);
}

const [buyruq, ...a] = process.argv.slice(2);
if (buyruq === 'yoz') yoz(a[0], a[1], stdin());
else if (buyruq === 'smtp-yoz') yoz(ENVF, 'SMTP_URL', `smtps://${encodeURIComponent(a[0])}:${encodeURIComponent(stdin())}@${a[1]}`);
else if (buyruq === 'bor') { const e = oqi(ENVF); process.exitCode = a.every((k) => e[k]) ? 0 : 1; }
else if (buyruq === 'ol' && a[0] === 'R2_ACCOUNT_ID') console.log(oqi(ENVF).R2_ACCOUNT_ID ?? '');   // hisob raqami maxfiy emas
else if (buyruq === 'sina') { await sina(a[0]); process.exit(); }   // ochiq qolgan ulanishni kutmaydi
else if (buyruq === 'loyihalar') await loyihalar(a[0] ?? '');
else { console.error("noma'lum buyruq"); process.exitCode = 2; }
YORDAMCHI
  chmod 644 "$YORDAM"
}

[ "$(id -u)" = 0 ] || { echo "sudo bilan ishga tushiring: sudo bash $0"; exit 1; }
MANBA=$(cd "$(dirname "$0")" && pwd)
UY=$(getent passwd "${SUDO_USER:-root}" | cut -d: -f6)
OZGARDI=''
case "${1:-}" in
  ichki-ornat) ichki_ornat; exit $? ;;
  holat) bor ornatildi || toxta "Tiklash hali tugamagan: sudo archemistry-tiklash"; holat; exit 0 ;;
esac
{ [ -t 0 ] && [ -t 1 ]; } || { echo "Terminal kerak: ssh -t bilan kiring"; exit 1; }
case "${1:-}" in
  '') asosiy ;;
  kalit) touch "$LOG" 2>/dev/null || toxta "Avval server tiklanishi kerak: sudo archemistry-tiklash"; yordamchi_yoz; bitta_kalit "${2:-}" ;;
  *) toxta "Noma'lum buyruq: $1" ;;
esac
