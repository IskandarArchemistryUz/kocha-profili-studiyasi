#!/usr/bin/env bash
# Shifrlangan zaxirani bir marta sozlash (audit C46, 18.12). Serverda root bilan:
#   sudo bash /srv/archemistry/server/deploy/backup-setup.sh 'age1…ochiq-kalit…'
# Yopiq kalit egasining kompyuterida yasaladi:  age-keygen -o archemistry-zaxira.key  (chiqqan «Public key: age1…» shu yerga)
# Qayta ishga tushirish xavfsiz. R2 kalitlari /etc/archemistry/backup.env ga qoʻlda yoziladi (chatga/repoga emas).
set -euo pipefail
APP=/srv/archemistry
RCPT="${1:-}"
[ -n "$RCPT" ] && [[ "$RCPT" == age1* ]] || { echo "Ishlatish: $0 age1…(ochiq kalit)"; exit 1; }
# age ≥ 1.3 kerak: 1.3 dan boshlab age-keygen post-kvant kalit (age1pq1…) yasaydi, Ubuntu 24.04 dagi age 1.1.1 uni bilmaydi.
# Rasmiy reliz, xeshi qotirilgan (19.12.2026 da yuklab tekshirilgan).
AGE_VER=v1.4.0
AGE_SHA=63d2f666efd5456eff86c956449ecb322f2b6eb6c5a5af4714ebb318650867cd
if ! /usr/local/bin/age --version 2>/dev/null | grep -q "^$AGE_VER"; then
  T=$(mktemp -d)
  curl -fsSL -o "$T/age.tgz" "https://github.com/FiloSottile/age/releases/download/$AGE_VER/age-$AGE_VER-linux-amd64.tar.gz"
  echo "$AGE_SHA  $T/age.tgz" | sha256sum -c - >/dev/null || { echo "age arxivi xeshi mos emas — toʻxtatildi"; rm -rf "$T"; exit 1; }
  tar -xzf "$T/age.tgz" -C "$T"
  install -m 755 -o root -g root "$T/age/age" "$T/age/age-keygen" /usr/local/bin/
  rm -rf "$T"
fi
/usr/local/bin/age --version

# skriptlar root ga tegishli joyga: repo papkasini deploy foydalanuvchisi oʻzgartira oladi, root cron esa uni ishga tushirmasin
install -d -m 755 /usr/local/lib/archemistry
install -m 755 -o root -g root "$APP/server/deploy/backup.sh" /usr/local/sbin/archemistry-backup
install -m 644 -o root -g root "$APP/server/deploy/backup-upload.mjs" /usr/local/lib/archemistry/backup-upload.mjs

install -d -m 700 /etc/archemistry
CONF=/etc/archemistry/backup.env
if [ ! -f "$CONF" ]; then
  cat > "$CONF" <<CFG
# Zaxira sozlamasi (root, 600). Ochiq kalit(lar) boʻshliq bilan; yopiq kalit bu serverda TURMAYDI.
BACKUP_AGE_RECIPIENTS="$RCPT"
# Server tashqarisi — Cloudflare R2: alohida bucket va faqat shu bucketga token (Lifecycle 35 kun, Bucket Lock tavsiya)
BACKUP_R2_ACCOUNT_ID=
BACKUP_R2_ACCESS_KEY_ID=
BACKUP_R2_SECRET_ACCESS_KEY=
BACKUP_R2_BUCKET=
BACKUP_R2_PREFIX=db
CFG
else
  sed -i "s#^BACKUP_AGE_RECIPIENTS=.*#BACKUP_AGE_RECIPIENTS=\"$RCPT\"#" "$CONF"
fi
chmod 600 "$CONF"

echo "30 3 * * * root /usr/local/sbin/archemistry-backup" > /etc/cron.d/archemistry-backup
echo "Tayyor. Sinov: sudo /usr/local/sbin/archemistry-backup && ls -l /srv/archemistry/backup"
echo "R2 uchun $CONF dagi BACKUP_R2_* ni toʻldiring (nano $CONF)."
