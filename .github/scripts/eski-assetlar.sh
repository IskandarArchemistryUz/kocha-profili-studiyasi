#!/usr/bin/env bash
# Soʻnggi 24 soatda main dagi app/assets dan oʻchgan fayllarni git tarixidan sayt papkasiga qaytaradi (sayt.yml chaqiradi).
# Ishlatish: bash .github/scripts/eski-assetlar.sh <sayt>/app/assets [soat] [MB]
set -euo pipefail
manzil=$(realpath "$1"); soat=${2:-24}; chek=$(( ${3:-200} * 1024 * 1024 ))
export GIT_CONFIG_COUNT=2 GIT_CONFIG_KEY_0=gc.auto GIT_CONFIG_VALUE_0=0 GIT_CONFIG_KEY_1=maintenance.auto GIT_CONFIG_VALUE_1=false
if [ "$(git rev-parse --is-shallow-repository)" = true ]; then   # Actions faqat oxirgi commitni oladi: tarix fayl mazmunisiz qoʻshiladi
  git fetch -q --no-tags --filter=blob:none --shallow-since="$((soat + 72)) hours ago" origin "$(git rev-parse HEAD)" || echo "::warning::git tarixi olinmadi, eski fayllar saqlanmaydi"
fi
royxat=$(mktemp); trap 'rm -f "$royxat"' EXIT
for c in $(git log --first-parent --since="$soat hours ago" --format=%H -- app/assets); do   # yangisidan eskisiga; oʻchgan fayl: «<blob> <yoʻl>»
  git rev-parse -q --verify "$c^" >/dev/null || break   # tarix chegarasi
  git diff-tree -r --no-renames --diff-filter=D "$c^" "$c" -- app/assets | awk '{print $3, $6}' >> "$royxat"
done
if [ -s "$royxat" ] && git config --get remote.origin.promisor >/dev/null; then   # mazmunlar bitta soʻrovda (har biri alohida soʻralsa, daqiqalar ketadi)
  cut -d' ' -f1 "$royxat" | sort -u | git -c fetch.negotiationAlgorithm=noop fetch -q --no-tags --no-write-fetch-head --filter=blob:none --stdin origin
fi
jami=$(du -sb "$manzil" | cut -f1); soni=0
while read -r blob f; do
  n="$manzil/${f#app/assets/}"; [ -e "$n" ] && continue
  b=$(git cat-file -s "$blob"); [ $((jami + b)) -gt "$chek" ] && continue
  mkdir -p "$(dirname "$n")"; git cat-file blob "$blob" > "$n"; jami=$((jami + b)); soni=$((soni + 1))
done < "$royxat"
echo "oldingi chiqarishlardan saqlangan: $soni ta fayl, jami $((jami / 1048576)) MB"
