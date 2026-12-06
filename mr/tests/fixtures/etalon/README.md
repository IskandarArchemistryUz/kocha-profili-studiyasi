# Etalon loyihalar

Zanjir sinovi `tests/unit/etalon.test.ts` uchun (A1, 06.12.2026 — `claude/topshiriq-etalon-zanjir-06-12.md`).

## Fayllar
- `<nom>.archemistry.json` — Labdan eksport qilingan toʻliq loyiha: Master reja → 12-qadam «Taqdimot va eksport» → «Loyiha fayli» (JSON). Binolar joylashgan holda — generator qayta ishlamaydi.
- `<nom>.expected.json` — tayanch raqamlar (≈ 60): uchastka, hajmlar, aholi, kvartiralar, turargoh, ijtimoiy sigʻim, yashillik, meʼyorlar soni, smeta boʻlimlari, tushum va foyda, oqim, sezgirlik, SWOT. **Qoʻlda tekshirib** tasdiqlanadi — jonli sayt paneli va sinov jurnali (`claude/sinov-*.md`) bilan solishtirib.

## Tartib
1. Eksport faylini shu papkaga qoʻying: `etalon-yt.archemistry.json` (Yangi Toshkent, `p_36cbbfd2a4af`), keyin `etalon-qamashi.archemistry.json`.
2. `cd mr && ETALON_WRITE=1 npx vitest run tests/unit/etalon` — `expected.json` yoziladi.
3. `expected.json` ni oching, raqamlarni saytdagi panel bilan solishtiring (aholi, GFA, kvartira, turargoh, smeta jami, tushum, foyda, zararsizlik, eng katta ehtiyoj). Farq boʻlsa — avval sababi (yer ishlari va koʻchirish etalonga kirmaydi — kutilgan farq), keyin commit.
4. Har PR: `npx vitest run tests/unit/etalon`. Raqam ataylab oʻzgarsa — 2-qadam qayta, PR matnida «nega».

## Chegaralar
Butun sonlar aynan; qolganlari ±0,5 %. Etalonga kirmaydi: vertikal reja (yer ishlari), koʻchirish kompensatsiyasi, Overpass xizmatlari, yuza qizishi, HAND — ular brauzerda tashqi maʼlumot bilan hisoblanadi; jonli zanjir — e2e `etalon_albom.spec.ts`.
