# Etalon loyihalar

Zanjir sinovi `tests/unit/etalon.test.ts` uchun (A1, 06.12.2026 — `claude/topshiriq-etalon-zanjir-06-12.md`).

## Fayllar
- `<nom>.archemistry.json` — Labdan eksport qilingan toʻliq loyiha: Master reja → 12-qadam «Taqdimot va eksport» → «Loyiha fayli» (JSON). Binolar joylashgan holda — generator qayta ishlamaydi.
- `<nom>.expected.json` — tayanch raqamlar (≈ 60): uchastka, hajmlar, aholi, kvartiralar, turargoh, ijtimoiy sigʻim, yashillik, meʼyorlar soni, smeta boʻlimlari, tushum va foyda, oqim, sezgirlik, SWOT. **Qoʻlda tekshirib** tasdiqlanadi — jonli sayt paneli va sinov jurnali (`claude/sinov-*.md`) bilan solishtirib.

## Tartib
1. Eksport faylini shu papkaga qoʻying: `etalon-yt.archemistry.json` (Yangi Toshkent, `p_36cbbfd2a4af`), `etalon-mu.archemistry.json` (Mirzo Ulugʻbek), keyin `etalon-qamashi.archemistry.json`.
2. `cd mr && ETALON_WRITE=1 npx vitest run tests/unit/etalon` — `expected.json` yoziladi.
3. `expected.json` ni oching, raqamlarni saytdagi panel bilan solishtiring (aholi, GFA, kvartira, turargoh, smeta jami, tushum, foyda, zararsizlik, eng katta ehtiyoj). Farq boʻlsa — avval sababi (yer ishlari va koʻchirish etalonga kirmaydi — kutilgan farq), keyin commit.
4. Har PR: `npx vitest run tests/unit/etalon`. Raqam ataylab oʻzgarsa — 2-qadam qayta, PR matnida «nega».

## Etalonlar
- `etalon-yt` — Yangi Toshkent, `p_36cbbfd2a4af` (eksport 06.12.2026 12:18 UTC; 8,00 ga, 40 bino, 3 koʻcha, 8 daha). **Jonli panel bilan tekshirildi (06.12):** uchastka, yaroqli maydon, GFA, aholi, xonadonlar, turargoh boʻlaklari, daha va koʻcha maydoni, tushum T, smeta boʻlimlari (bino, koʻcha, obodonlashtirish, tarmoq) — aynan bir xil; paneldagi «UMN» = `umnMax` (eng yuqori daha, 66-band). Farq faqat «Yer ishlari» boʻlimi (vertikal reja, brauzerda relyef bilan hisoblanadi, ≈ 15,1 mlrd) — shu miqdor F₀, zararsizlik narxi va eng katta ehtiyojda ham bir xil farq beradi. Meʼyorlar soni: panelda tahlilga bogʻliq qoidalar (insolyatsiya va b.) ham baholanadi — etalonda «na».
- `sintetik-4bino` — Yunusobod uchastkasi, 4 toʻgʻri bino (mexanizm sinovi; GFA, resNet, aholi, turargoh 7/10, F₀ = T − X qoʻlda tekshirilgan).
- `etalon-mu` — Mirzo Ulugʻbek tumani, Doʻrmon yoʻli yaqini (07.12.2026; namuna lot, kadastr uchastkasi emas). Labning yigʻilgan ilovasida (`main` + #911) foydalanuvchi tugmalari bilan: 1-qadam — joy (41,34; 69,335) va beshburchak chegara (5,78 ga), **tuman roʻyxatdan tanlangan** (`1726269`); 2-qadam — «Barselona» toʻri (2 koʻcha, 4 daha); 5-qadam — «Hammasi», perimetr, ≤ 16 qavat, **yer osti turargoh**; 10-qadam — sukut (komfort). 41 bino, GFA 116 965 m², 1 359 xonadon, aholi 2 852. etalon-yt yopmagan yoʻllarni qoʻriqlaydi: **tuman narxi (M)** — turar joy 19,6–23,5 va tijorat 24,4–29,3 mln soʻm/m²; **yer osti turargoh** (4 garaj, 2 708 joy, sotuvda 1 220 — 50 %); qiya chegarali lot (#911). **Panel bilan tekshirildi (07.12, oʻsha sessiyada `__mr.feasIn()`, `__mr.costSheetIn()`, `__mr.last.d`):** T 2 138,15 mlrd, F₀ 815,88 mlrd, smeta jami 1 236,74 mlrd, asos 1 134,63 mlrd, zararsizlik 10,92 mln soʻm/m², GFA, aholi, xonadonlar, turargoh talabi va sigʻimi — aynan bir xil (relyef tarmoqsiz — yer ishlari ikkalasida ham yoʻq). Ijtimoiy obyekt yoʻq (maktab, MTM sigʻimi 0) — ataylab: generator «Hammasi» bilan qoʻymaydi, meʼyorlar va SWOT shuni koʻrsatadi.

## Chegaralar
Butun sonlar aynan; qolganlari ±0,5 %. Etalonga kirmaydi: vertikal reja (yer ishlari), koʻchirish kompensatsiyasi, Overpass xizmatlari, yuza qizishi, HAND — ular brauzerda tashqi maʼlumot bilan hisoblanadi; jonli zanjir — e2e `etalon_albom.spec.ts`.
