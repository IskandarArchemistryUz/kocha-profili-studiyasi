---
name: verify
description: Archemistry Lab oʻzgarishini tekshirish — ilovani lokal yigʻib brauzerda bosib chiqish, meʼyor manbasi va raqamlarni solishtirish, ekran va til koʻrinishi. «Tekshir», «ishlayaptimi», «saytda koʻrib chiq», «normaga mosmi» deyilganda yoki PR dan oldin ishlatiladi.
---

# Oʻzgarishni tekshirish

## 0. Nima oʻzgardi — nimani tekshirish kerak
`git diff --name-only origin/main` ga qarab tanlang. Bir nechta qator mos kelsa, hammasi bajariladi.

| Oʻzgargan joy | Tekshiruv |
|---|---|
| Har qanday kod | `bash .claude/hooks/tekshir.sh` |
| `mr/src/core`, `scene`, `ui`, `kochasoz` | 1–3-boʻlimlar |
| Boshqa xizmat | 1-boʻlim va 2-boʻlimdagi jadvaldan oʻsha xizmat |
| `mr/src/norms`, `server/src/data/norms.json`, `tools/normlib` | 4-boʻlim |
| Koʻrinadigan matn, uslub | 5-boʻlim |
| Faqat `docs/` | Havola va fayl nomlari borligini koʻrish yetarli |

Nega: birlik testlari va Stop hook mantiqni tekshiradi, lekin ilovaning oʻzini ochmaydi. Bu skill oʻzgarishni foydalanuvchi bosadigan yoʻl bilan koʻrsatadi. Asos — mavjud E2E sinovlar: `mr/tests/e2e/kochasoz.spec.ts:18` va `mr/tests/e2e/holat_a.spec.ts:4`.

## 1. Tayyorlash
```bash
cd mr
npm ci                                  # node_modules yoʻq boʻlsa
npx playwright install chromium         # bir marta; bulut muhitida setup script qiladi
npm run build                           # ../app ga yigʻadi; app/ oʻzgarsa — commit qiling (CLAUDE.md §3)
```

## 2. Avtomatik oqim (birinchi navbatda)
Ikkala asosiy oqim — mavjud sinovlar. Playwright `vite preview` ni oʻzi koʻtaradi (port 4173, `playwright.config.ts`):
```bash
npx playwright test tests/e2e/kochasoz.spec.ts tests/e2e/holat_a.spec.ts
```
Oʻzgarish boshqa xizmatga tegsa, oʻsha xizmatning spec ini qoʻshing:

| Xizmat | Asosiy spec |
|---|---|
| Joyshunos | `joyshunos-app.spec.ts` |
| Bogʻshunos | `bogshunos-app.spec.ts` |
| Chizmadon | `chizmadon.spec.ts` |
| Render | `render.spec.ts` |
| Binokor | `binokor.spec.ts` |
| Yershunos | `yershunos_kiritma.spec.ts` |

Butun E2E toʻplami CI da 4 oqimda ishlaydi, lokal ishga tushirilmaydi.

## 3. Qoʻlda bosib chiqish (skrinshot bilan koʻrsatish kerak boʻlsa)
`npx vite preview --port 4173 --strictPort --host 127.0.0.1` ni fonda ishga tushiring, keyin Playwright skriptida `tests/e2e/fx.ts` dagi `UZ_INIT` bilan oʻzbekcha interfeysni oching.

**Koʻchasoz** (`kochasoz.spec.ts:18` boʻyicha):
1. `./kochasoz.html?asosiy=1#/b` ni oching (B kesim): `.ws` koʻrinadi, xizmatlar qatorida «Koʻchasoz» faol.
2. 3-zonani tanlang → «Enini oshirish»: zona eni oʻzgaradi.
3. «Velo» zonasini qoʻshing: zonalar soni +1.
4. «Reja» koʻrinishi → sahifani qayta yuklang: oʻzgarishlar saqlangan.
5. «Mahalla koʻchasi» andozasi → «Avto joylash»: muhandislik tarmoqlari chiqadi.

**Master reja** (`holat_a.spec.ts:4` boʻyicha):
1. `./` → `#newP` → `#newP-mr` (yangi Master reja loyihasi).
2. `[data-step=uchastka]`: `#rw` = 200, `#rh` = 160 → `#rectSite`.
3. `[data-step=hajm]`: `#genBlock` = 0 → `#genGo`: `#bldSt` da «shundan avtomatik» chiqadi.
4. Pastki qatordagi meʼyor holati (`#kStat`): «N mos emas» soni `__mr.allRules(true)` dagi `fail` lar soniga teng.
5. `#kMore`: meʼyorlar oynasi (`.drawer`) ochiladi.

Har oqimda brauzer konsolida xato boʻlmasligi kerak (sinovlarda `errs` = `[]`).

## 4. Meʼyor va raqam
```bash
cd mr && npx vitest run tests/unit/norma_manba.test.ts tests/unit/etalon.test.ts
```
Sinov band borligini va matn oʻzgarmaganini koʻradi. Raqam matnga mosligini koʻrmaydi, shuning uchun oʻzgargan har bir qoida uchun qoʻlda:
1. Band matnini `tools/normlib/src/` dan oching, izoh va istisnolari bilan oʻqing.
2. Koddagi chegara, birlik va tengsizlik yoʻnalishini matn bilan solishtiring (≥ yoki >, m yoki m², ga yoki kishi/ga).
3. Bitta misolni skriptda alohida hisoblang va ilova natijasi bilan solishtiring.
4. Egasiga uchta narsani yonma-yon bering: asl matn, koddagi qiymat, misol natijasi.

Matn topilmasa, natija «oʻtdi» emas, «norma matni kerak». Qoidalar — `docs/NORMS.md`.

## 5. Koʻrinish va til
`docs/DESIGN.md` 7-boʻlimi boʻyicha. Qoida: skrinshot olinadi va **ochib koʻriladi**. Skrinshot fayli borligi tekshiruv emas.
```bash
cd mr && npx playwright test tests/e2e/ekran_sinflari.spec.ts
```
Matn oʻzgarsa, uz, en va ru da oching. Matn kesilmasin, tarjimasiz oʻzbekcha soʻz qolmasin.

## 6. Natija
Egasiga: qaysi oqim, qaysi qadam, oʻtdi yoki yiqildi. Tekshirilmagan narsa alohida qatorda yoziladi. Yiqilsa — skrinshot va konsol xatosi. `CLAUDE.md` §6 dagi beqaror sinovlar (`kocha_regen`, `sayt.spec.ts` Yershunos, Joyshunos) bitta yiqilishda xato hisoblanmaydi: bir marta qayta ishga tushiring.
