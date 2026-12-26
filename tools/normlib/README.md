# Meʼyor band matnlari kutubxonasi

Agent «Maslahatchi» (`get_norm_clause`) band matnini shu yerdan soʻzma-soʻz oladi: `server/src/data/norms.json` → `GET /agent/clause?doc=&clause=`.

```
# lex.uz «Word» eksporti (.doc = HTML) → matn
python3 tools/normlib/html2txt.py "ShNQ 2.08.01-24.doc" tools/normlib/src/ShNQ-2.08.01-24.txt
# kutubxonani yigʻish
python3 tools/normlib/build_norms.py tools/normlib/src
```

| Hujjat | Manba | Qamrov |
|---|---|---|
| ShNQ 2.07.01-23 (joriy tahrir) | loyiha hujjati `claude/normalar-txt` (endi `docs/normalar/README.md`) | 692 band, 57 jadval, 6 ilova |
| SHNQ 2.05.07-24 (01/2-32 tahriri bilan) | `D:\Work\normalar` (lex.uz .doc) | 265 band (107 — kuchini yoʻqotgan), 2 ilova |
| SanQvaN 0103-25 | lex.uz .doc | 17 band, 4 ilova (1-ilova — obyektlar xavflilik sinflari) |
| ShNQ 2.07.06-24 | lex.uz .doc | 128 band, 13 ilova |
| ShNQ 2.08.01-24 (№ 376, 384, 398 oʻzgartirishlari bilan) | lex.uz .doc | 349 band (165 — kuchini yoʻqotgan), 9 ilova |
| SanQvaN 0102-25 | PDF matni (`_txt`) | 125 band, 10 ilova |
| ShNQ 2.08.02-23 | PDF matni (`_txt`), kirill | 903 band |
| ShNQ 2.03.10-24 «Томлар ва том қопламалари» (01/2-10, 18.03.2026 tahriri bilan) | `D:\Work\normalar` (lex.uz .doc, asl nomi `01_2-2 10.01.2025.doc`), kirill | 376 band + 353¹, 12 jadval, 12 ilova |
| ShNQ 2.04.15-23 «Фотоэлектрик станциялар (тизимлар)» | PDF matni (`_txt`), kirill | 107 band, 6 ilova (2–3-ilovalar — Toshkent uchun hisob misoli) |
| VMQ № 1050 (26.12.2018) | lex.uz .doc, kirill | 56 band |
| OʻRQ-1149 (Shaharsozlik renovatsiyasi toʻgʻrisida) | lex.uz .doc | 61 modda |
| QMQ 2.01.03-19 | PDF matni, kirill, nuqtali raqamlash | 318 band, 26 jadval; ilovalar yoʻq |
| ShNQ 2.01.02-04 | PDF matni (skaner), kirill, faqat oʻzbekcha qism | 122 band; 2020–2026-yil oʻzgartirishlari kiritilmagan |
| ShNQ 2.01.06-25 | PDF matni | 558 band, 23 jadval |
| VM 101 (04.04.2011), 1-ilova | loyiha hujjati | 50-band |

Matn oʻzgartirilmaydi. PDF matnida qatorlar xatboshiga yigʻiladi (`unwrap`); jadvallar qator boʻyicha (`|` bilan).
Yangi hujjat: matnni `src/` ga qoʻying, `build_norms.py` dagi `DOCS` roʻyxatiga yozing, skriptni ishga tushiring, `server/test/normlib.test.js` ga uzluksizlik tekshiruvini qoʻshing.
Kutubxona oʻzgargach: `cd mr && npx vitest run tests/unit/norma_manba.test.ts` — qoidalar tayangan bandlar joyidami. CI bu sinovni faqat `mr/` yoki `app/` oʻzgarganda ishga tushiradi.
