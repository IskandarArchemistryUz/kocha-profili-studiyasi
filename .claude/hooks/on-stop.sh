#!/usr/bin/env bash
# Stop hook: Claude «tugadim» deyishidan oldin oʻzgargan xizmatlarning testlari, yigʻish va app/ tekshiriladi.
#
# Nega: uzoq va nazoratsiz bulut sessiyalarida sifat promptdan emas, model nima qaror qilishidan qatʼi nazar
# ishlaydigan tekshiruvdan kelishi kerak. Yiqilsa — 2 kodi bilan chiqamiz: Claude Code toʻxtamaydi va stderr dagi
# xatoni Claude ga qaytaradi (1 kodi bilan Claude baribir «tugadi» deb qoʻyishi mumkin).
#
# Qoidalar:
#   - faqat bulut sessiyasida (CLAUDE_CODE_REMOTE=true); lokal (Windows) sessiyada darhol 0;
#   - bir sessiyada ketma-ket 3 marta yiqilsa — 4-safar toʻxtatmaymiz (cheksiz aylanish boʻlmasin), lekin ogohlantiramiz;
#   - hook ning oʻzi buzilsa ham 2 kodi (jimgina «tugadi» boʻlib qolmasin), 3 urinish chegarasi bunga ham tegishli.
# Eslatma: stderr da «No such file» / «can't open» iboralari boʻlsa, Claude Code skriptni yoʻq deb hisoblaydi va
# 2 kodini eʼtiborsiz qoldiradi — shuning uchun xabarlarimiz boshqa soʻzlar bilan yoziladi.
[ "${CLAUDE_CODE_REMOTE:-}" = "true" ] || exit 0

MAX=3
INPUT=$(cat 2>/dev/null || true)
SID=$(printf '%s' "$INPUT" | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{try{process.stdout.write(String(JSON.parse(s).session_id||"x").replace(/[^A-Za-z0-9_-]/g,""))}catch{process.stdout.write("x")}})' 2>/dev/null)
STATE="${TMPDIR:-/tmp}/archemistry-stop-${SID:-x}.count"
N=$(cat "$STATE" 2>/dev/null || echo 0); case "$N" in ''|*[!0-9]*) N=0;; esac

block() { # block <xabar> — hisoblagich, chegara, 2 kodi
  N=$((N + 1)); echo "$N" >"$STATE"
  if [ "$N" -gt "$MAX" ]; then
    printf '{"systemMessage":"Stop hook: tekshiruv %s marta ketma-ket yiqildi — endi toʻxtatilmaydi. Natijani egasiga ayting, PR ni birlashtirmang."}\n' "$MAX"
    exit 0
  fi
  { echo "Stop hook ($N/$MAX): $1"; echo; } >&2
  exit 2
}

HOOK_DIR=$(cd "$(dirname "${BASH_SOURCE[0]}")" 2>/dev/null && pwd)
[ -n "$HOOK_DIR" ] && [ -f "$HOOK_DIR/tekshir.sh" ] || block "hook buzildi: tekshir.sh topilmadi (.claude/hooks). Hook ni tuzating yoki egasiga ayting."

OUT=$(bash "$HOOK_DIR/tekshir.sh" 2>&1); RC=$?
case "$RC" in
  0) rm -f "$STATE"; exit 0 ;;
  1) block "tekshiruv yiqildi — tuzating, keyin tugating. Xulosa:
$(printf '%s\n' "$OUT" | sed -n '/^YIQILDI:/,$p' | head -120)" ;;
  *) block "hook buzildi (tekshir.sh kodi $RC): $(printf '%s\n' "$OUT" | tail -5)" ;;
esac
