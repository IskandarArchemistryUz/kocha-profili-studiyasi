---
name: verify
description: Archemistry saytini lokal yigʻib ishga tushirish va Koʻchasoz hamda Master reja asosiy oqimini brauzerda bosib chiqib tekshirish. «Tekshir», «ishlayaptimi», «saytda koʻrib chiq» yoki PR dan oldin oʻzgarish haqiqiy ilovada ishlashini koʻrsatish kerak boʻlganda ishlatiladi.
---

# Ilovani tekshirish (Koʻchasoz + Master reja)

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
Oʻzgarish boshqa xizmatga tegsa, oʻsha xizmatning spec ini qoʻshing (`ls tests/e2e | grep <xizmat>`). Butun E2E toʻplami CI da 4 oqimda ishlaydi, lokal ishga tushirilmaydi.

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

## 4. Natija
Egasiga: qaysi oqim, qaysi qadam, oʻtdi yoki yiqildi. Yiqilsa — skrinshot va konsol xatosi. `CLAUDE.md` §6 dagi beqaror sinovlar (`kocha_regen`, `sayt.spec.ts` Yershunos, Joyshunos) bitta yiqilishda xato hisoblanmaydi: bir marta qayta ishga tushiring.
