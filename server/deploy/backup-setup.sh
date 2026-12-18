#!/usr/bin/env bash
# Shifrlangan zaxirani bir marta sozlash (audit C46, 18.12). Serverda root bilan:
#   sudo bash /srv/archemistry/server/deploy/backup-setup.sh 'age1…ochiq-kalit…'
# Yopiq kalit egasining kompyuterida yasaladi:  age-keygen -o archemistry-zaxira.key  (chiqqan «Public key: age1…» shu yerga)
# Qayta ishga tushirish xavfsiz. R2 kalitlari /etc/archemistry/backup.env ga qoʻlda yoziladi (chatga/repoga emas).
set -euo pipefail
APP=/srv/archemistry
RCPT="${1:-}"
[ -n "$RCPT" ] && [[ "$RCPT" == age1* ]] || { echo "Ishlatish: $0 age1…(ochiq kalit)"; exit 1; }
command -v age >/dev/null || { apt-get update -y && apt-get install -y age; }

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
