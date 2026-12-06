# Seksiya generatori — aniqlik koʻrsatkichi

`tests/unit/seksiya_aniqlik.test.ts` (06.12.2026). Maqsad — **99 %** (`claude/master-reja-99-tahlil-06-12.md`, 4-boʻlim 3-band).

## Nima oʻlchanadi
111 seksiya: `etalon-yt` jonli loyihaning 39 seksiyasi, egasining 4 misoli (06.12) va 68 ta sintetik katalog seksiyasi
(oddiy 12,5 / 15 / 16,5 m chuqurlik × 24–54 m × 5 / 9 / 12 qavat, torets va qator, burchak 90°, minora, qiyshiq uch, qiyshiq burchak 110° / 120°).

Seksiya **toza** — `sectionChecks` da `ok: false` yoʻq va uch sifat tekshiruvidan oʻtadi:
| Kalit | Nima | Manba |
|---|---|---|
| `q-yadro` | yadrolar soni seysmik boʻlmalar va L₁ = 2,8 + 2 × (D + 3) talab qilganidan koʻp emas | egasi 06.12 («bitta seksiya = bitta yadro»); ShNQ 2.08.01-24, 173–175 |
| `q-texnik` | kvartiraga aylanmagan maydon (yadro texnik xonasidan tashqari) ≤ 15 m² | egasi 06.12 («texnik» 30–40 m²) |
| `q-xona` | kvartira netto (yalpi × 0,85) ≥ 1-jadval: 1x 28, 2x 48, 3x 64, 4x 80 m² | ShNQ 2.08.01-24, 34-band, 1-jadval |

`ok: null` («koʻrib chiqish») toza hisoblanadi, lekin `reviews` da sanaladi.

## Toʻsiq
`aniqlik.expected.json` — oxirgi tasdiqlangan holat. Sinov yiqiladi, agar toza seksiyalar soni kamaysa **yoki** biror tekshiruv boʻyicha
nuqsonli seksiyalar soni oshsa (bir koʻrsatkichni tuzatib, boshqasini buzish — #877 holati).
Yaxshilangan PR: `cd mr && SEKSIYA_WRITE=1 npx vitest run tests/unit/seksiya_aniqlik`, `expected.json` shu PR da, PR matnida «X % → Y %».
Har seksiya qatori: `SEKSIYA_REPORT=1 npx vitest run tests/unit/seksiya_aniqlik --reporter=verbose`.

## Tarix
| Sana | Holat | Aniqlik | etalon | misol | katalog |
|---|---|---|---|---|---|
| 06.12.2026 | `main` e2fd1dd (boshlangʻich) | 12 / 111 = **10,8 %** | 2 / 39 | 0 / 4 | 10 / 68 |
