#!/usr/bin/env bash
# Archemistry — oʻzgargan xizmatlar uchun tezkor tekshiruv (Stop hook va qoʻlda ishga tushirish uchun).
#
# Nega: uzoq bulut sessiyalarida «ish tugadi» degan gapga emas, tekshiruvga ishonamiz.
# CI dagi «test» ishlari bilan bir xil mantiq, faqat oʻzgargan papkalar boʻyicha va E2E siz (E2E CI da qoladi).
#
#   bash .claude/hooks/tekshir.sh            — origin/main ga nisbatan
#   TEKSHIR_BASE=<ref> bash .claude/hooks/tekshir.sh
#
# Chiqish kodlari: 0 — hammasi yashil yoki tekshiradigan narsa yoʻq; 1 — tekshiruv yiqildi
# (xulosa stdout oxirida); 3 — skriptning oʻzi ishlay olmadi (git/node yoʻq va h.k.).
set -u
export LC_ALL=C.UTF-8

ROOT=$(git rev-parse --show-toplevel 2>/dev/null) || { echo "tekshir: git repo topilmadi"; exit 3; }
cd "$ROOT" || exit 3
command -v node >/dev/null 2>&1 || { echo "tekshir: node oʻrnatilmagan"; exit 3; }

REF=${TEKSHIR_BASE:-origin/main}
git rev-parse --verify -q "$REF" >/dev/null || git fetch -q --depth 50 origin main 2>/dev/null
git rev-parse --verify -q "$REF" >/dev/null || { echo "tekshir: $REF topilmadi (git fetch --depth 50 origin main)"; exit 3; }
# Sayoz klonda merge-base boʻlmasligi mumkin — unda REF ning oʻzi bilan solishtiramiz (ortiqcha tekshiradi, kam emas)
BASE=$(git merge-base "$REF" HEAD 2>/dev/null || echo "$REF")

# Oʻzgargan fayllar: commitlar + commit qilinmagan + yangi (kuzatilmagan) fayllar
CHANGED=$( { git diff --name-only "$BASE"; git ls-files --others --exclude-standard; } | sort -u )
[ -z "$CHANGED" ] && { echo "tekshir: $REF ga nisbatan oʻzgarish yoʻq"; exit 0; }

has() { printf '%s\n' "$CHANGED" | grep -Eq "$1"; }
LOG=$(mktemp -d)
FAILED=()
T0=$(date +%s)

run() { # run <nom> <papka> <buyruq...>
  local name=$1 dir=$2; shift 2
  local t=$(date +%s)
  echo "▶ $name"
  if (cd "$ROOT/$dir" && "$@") >"$LOG/$name.log" 2>&1; then
    echo "  ✓ $name ($(( $(date +%s) - t )) s)"
  else
    echo "  ✗ $name ($(( $(date +%s) - t )) s)"
    FAILED+=("$name")
  fi
}
deps() { # node_modules yoʻq yoki lock yangiroq boʻlsa — npm ci
  local dir=$1
  if [ ! -d "$ROOT/$dir/node_modules" ] || [ "$ROOT/$dir/package-lock.json" -nt "$ROOT/$dir/node_modules/.package-lock.json" ]; then
    run "$dir-npm-ci" "$dir" npm ci --no-audit --no-fund
  fi
}

# --- mr/ ----------------------------------------------------------------------
if has '^(mr/|app/|css/ds2\.css$)'; then
  deps mr
  # Toʻliq toʻplam (≈ 6 daq) faqat butun loyihaga taʼsir qiladigan fayllar oʻzgarganda; aks holda faqat bogʻliq sinovlar
  if has '^mr/(package(-lock)?\.json|tsconfig[^/]*\.json|vite[^/]*|vitest[^/]*)$|^mr/tests/fixtures/'; then
    run mr-test mr npx vitest run
  else
    run mr-test mr npx vitest run --changed "$BASE" --passWithNoTests
  fi
  run mr-build mr npm run build
  # CI dagi «app/ eskirgan» qadami bilan bir xil (master-reja.yml): porcelain yangi fayllarni ham ushlaydi
  s=$(git status --porcelain -- app css/ds2.css)
  if [ -n "$s" ]; then
    printf '%s\n' "$s" | head -20 >"$LOG/app-eskirgan.log"
    echo "app/ eskirgan — yigʻilgan natija commit qilinmagan: git add app css/ds2.css" >>"$LOG/app-eskirgan.log"
    echo "  ✗ app-eskirgan"; FAILED+=("app-eskirgan")
  fi
fi

# --- lugʻatlar (i18n_format sinovi fayllarni fs orqali oʻqiydi, --changed uni topmaydi) ---------
if has '^mr/src/i18n/'; then
  deps mr
  run i18n-format mr node scripts/i18n-format.mjs --check
fi

# --- server/ ------------------------------------------------------------------
if has '^server/'; then
  deps server
  run server-test server npm test
fi

echo "— jami $(( $(date +%s) - T0 )) s"
[ ${#FAILED[@]} -eq 0 ] && exit 0

echo
echo "YIQILDI: ${FAILED[*]}"
for n in "${FAILED[@]}"; do
  echo "----- $n (oxirgi 25 qator) -----"
  # rangli belgilarni olib tashlaymiz, qisqa xulosa
  tail -25 "$LOG/$n.log" | sed -E 's/\x1b\[[0-9;]*m//g'
done
exit 1
