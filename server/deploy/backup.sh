#!/usr/bin/env bash
# Kunlik zaxira nusxa (cron 03:30). 18.12 (audit C46): shifrlangan va server tashqarisida.
#   PostgreSQL → pg_dump → age (ochiq kalit bilan shifr) → /srv/archemistry/backup (7 kun) + Cloudflare R2 (ixtiyoriy).
#   Serverda faqat OCHIQ kalit turadi: server buzilsa ham eski nusxalarni ochib boʻlmaydi. Yopiq kalit — egasida (oflayn).
#   Sozlama: /etc/archemistry/backup.env (root, 600) — backup-setup.sh yaratadi. Sozlanmagan boʻlsa — eski usul (shifrsiz, mahalliy, 14 kun).
set -euo pipefail
umask 077
DIR=/srv/archemistry/backup
CONF=/etc/archemistry/backup.env
LIB=/usr/local/lib/archemistry
mkdir -p "$DIR"; chmod 700 "$DIR"
# shellcheck disable=SC1090
[ -f "$CONF" ] && . "$CONF"
STAMP=$(date +%F)

# cron PATH ida /usr/local/bin yoʻq — backup-setup.sh oʻrnatgan age (≥ 1.3, post-kvant kalitlar) toʻliq yoʻl bilan
AGE=/usr/local/bin/age; [ -x "$AGE" ] || AGE=$(command -v age || true)
if [ -z "${BACKUP_AGE_RECIPIENTS:-}" ] || [ -z "$AGE" ]; then
  echo "zaxira: shifrlash sozlanmagan (BACKUP_AGE_RECIPIENTS yoki age yoʻq) — shifrsiz mahalliy nusxa" >&2
  sudo -u postgres pg_dump -Fc archemistry > "$DIR/archemistry-$STAMP.dump"
  find "$DIR" -name 'archemistry-*.dump' -mtime +14 -delete
  exit 0
fi

OUT="$DIR/archemistry-$STAMP.dump.age"
ARGS=(); for r in $BACKUP_AGE_RECIPIENTS; do ARGS+=(-r "$r"); done
sudo -u postgres pg_dump -Fc archemistry | "$AGE" "${ARGS[@]}" -o "$OUT.tmp"
[ -s "$OUT.tmp" ] || { echo "zaxira: boʻsh fayl" >&2; rm -f "$OUT.tmp"; exit 1; }
mv "$OUT.tmp" "$OUT"
# shifrlanmagan eski nusxalar serverda qolmasin
find "$DIR" -name 'archemistry-*.dump' -delete
find "$DIR" -name 'archemistry-*.dump.age' -mtime +7 -delete

if [ -n "${BACKUP_R2_BUCKET:-}" ]; then
  BACKUP_R2_ACCOUNT_ID="${BACKUP_R2_ACCOUNT_ID:-}" BACKUP_R2_ACCESS_KEY_ID="${BACKUP_R2_ACCESS_KEY_ID:-}" BACKUP_R2_SECRET_ACCESS_KEY="${BACKUP_R2_SECRET_ACCESS_KEY:-}" \
  BACKUP_R2_BUCKET="$BACKUP_R2_BUCKET" BACKUP_R2_PREFIX="${BACKUP_R2_PREFIX:-db}" \
    node "$LIB/backup-upload.mjs" "$OUT"
fi
