# Review qoidalari — Archemistry Lab

Bu fayl PR ni koʻrib chiquvchi uchun: inson boʻlsin yoki Claude. Umumiy ish tartibi — `CLAUDE.md` da.

## Izoh qanday yoziladi
- **Har bir izohda dalil boʻlishi shart:** `fayl:qator`, buzilgan qoida va nega bu muammo ekani. Dalilsiz «menimcha» izohi yozilmaydi.
- **CI tekshiradigan narsa takrorlanmaydi.** Testlar, tur tekshiruvi, `app/` eskirgani, lugʻat formati, `snapshot_guard`, etalon va seksiya toʻsiqlarini CI ushlaydi. Review faqat CI koʻrmaydigan narsaga qaraydi, masalan oʻzgarish *sababi yozilganmi*.
- **Mayda izohlar (nom, uslub, imlo) — 5 tadan oshmaydi.** Qolganini bitta umumiy izohga yigʻing yoki tashlab keting.
- Xato emas, did masalasi boʻlsa — «taklif» deb belgilang. U birlashtirishni toʻxtatmaydi.

## Bu repoda «xato» hisoblanadi
| # | Xato | Qayerga qarash kerak | CI ushlaydimi |
|---|---|---|---|
| 1 | Norma raqami yoki bandi **manbasiz** oʻzgargan | `mr/src/norms/*`, `source: { doc, clause, edition }`. PR matnida hujjat va band boʻlishi kerak | Qisman (`norma_manba.test.ts`): band borligi va matni — ha, raqamning oʻzi — yoʻq (`docs/NORMS.md` §5) |
| 2 | Etalon yoki seksiya kutilgan natijasi **sababsiz** yangilangan | `mr/tests/fixtures/**/*.expected.json`. PR matnida «nega» yoki «X % → Y %» boʻlishi kerak (`CLAUDE.md` §7) | Qisman: raqamni tekshiradi, sababni emas |
| 3 | Lugʻat kalitlari tartibi buzilgan yoki uch tildan (uz, en, ru) biri yoʻq | `mr/src/i18n/strings.json`, `lang/*.json` (`CLAUDE.md` §5) | Format — ha, tarjima borligi — yoʻq |
| 4 | `ui/` yoki `*sheet*` fayllarida toʻgʻridan-toʻgʻri `derive(` ishlatilgan | `deriveMemo(` boʻlishi kerak | Ha (`snapshot_guard`) |
| 5 | Interfeys atamasi sof oʻzbekcha emas (ruscha yoki inglizcha soʻz, kalka) | Yangi `uz` matnlar | Yoʻq |
| 6 | `app/` eskirgan | `mr/` oʻzgargan, `app/` esa commit qilinmagan | Ha (`master-reja.yml`) |
| 7 | Boshqa xizmat fayllariga egalik jadvalidan tashqari tegilgan | `CLAUDE.md` §2. Umumiy fayllarga sababsiz tegish ham shu bandga kiradi | Yoʻq |

## Kim review qiladi — xavfga qarab
| Oʻzgarish | Talab |
|---|---|
| Faqat hujjatlar (`docs/`, `*.md`, izohlar) | CI yashil boʻlsa yetarli |
| Oddiy oʻzgarish (bitta xizmat, UI, generator) | Bitta review (Claude yoki inson) |
| `server/` (hisob, hamyon, toʻlov, auth), `.github/`, `.claude/`, `mr/src/norms/` | **Egasining (Iskandar) review i majburiy** |

Oxirgi qatordagi PR lar uchun egasi diff ni oʻzi koʻradi va aynan shu PR raqami uchun «birlashtir» deydi. Umumiy «ok» bunga kirmaydi. Undan keyin `CLAUDE.md` §3 dagi tartib amal qiladi.
Nega: Claude PR larni egasining akkaunti bilan ochadi, shuning uchun GitHub dagi «review majburiy» sozlamasi Claude ni toʻxtatmaydi. Inson tekshiruvini faqat shu kelishuv taʼminlaydi.
