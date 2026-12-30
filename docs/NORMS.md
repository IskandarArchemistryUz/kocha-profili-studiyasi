# Archemistry Lab — meʼyor bilan ishlash prinsiplari

Lab eng koʻp zarar yetkazishi mumkin boʻlgan joy shu: notoʻgʻri raqam chiroyli varaqda sezilmaydi va imzolanadi.
`mr/src/norms/` ga tegadigan har bir PR egasining shaxsiy tekshiruvidan oʻtadi (`REVIEW.md`).

## 1. Beshta qoida
1. **Matnsiz raqam yoʻq.** Band matni oldingizda boʻlmasa, qiymat yozilmaydi. Model xotirasi, blog va forum manba emas.
2. **Hujjat, tahrir, band.** Uchalasi `source` da turadi. Eski QMQ yoki SNiP raqami joriy ShNQ oʻrnida ishlatilmaydi.
3. **Istisno — qoidaning bir qismi.** «Bundan mustasno», «qisqartirish mumkin», izoh va yulduzcha ham kodga yoki `note` ga kiradi.
4. **Talqin ochiq yoziladi.** Matn ikki xil oʻqilsa, `TALQIN` deb belgilanadi. Meʼyorda yoʻq qiymat — `ANDOZA`.
5. **Shubha — «koʻrib chiqish».** Maʼlumot yetmasa, natija «mos» ham, «mos emas» ham boʻlmaydi.

## 2. Matn qayerda
| Nima | Qayerda |
|---|---|
| Asl matnlar | `tools/normlib/src/` va `docs/normalar/` |
| Kutubxona (band boʻyicha) | `server/src/data/norms.json` |
| Qoidalar | `mr/src/norms/rules.ts`, Ukraina — `ua.ts` |
| Rasmiy manba | lex.uz |

`verified: true` — egasi yoki sharhlovchi koddagi qiymatni asl matn bilan solishtirgan degani. «Bandni topdim» degani emas.

## 3. Hozirgi holat (2026-12-24)
59 qoidadan 55 tasi `verified: true`, 4 tasi `false`.

QMQ 2.01.03-19, ShNQ 2.01.02-04 va ShNQ 2.01.06-25 matni kutubxonaga qoʻshildi va koddagi seysmik va yongʻin qiymatlari asl matn bilan solishtirildi.

Mos keldi: 3.1-jadvalning 7, 8, 9 va >9 ball ustunlari (balandlik, qavat, boʻlma uzunligi), 3.1.1 (2 m va 6 m), 3.7.2, ShNQ 2.01.06-25 5-jadvaldagi 100 m (qoʻllanish doirasi mos emas — 6-farq), ShNQ 2.01.02-04 6.16–6.18, 6.20, 6.22, 1-son oʻzgartirish 4.12–4.13 (3000 m²).

Mos kelmadi. 1- va 2-farq alohida PR da tuzatiladi (#1179), qolganlari egasi qarorini kutadi:

| № | Meʼyor | Kodda | Oqibat |
|---|---|---|---|
| 1 | 9* ball — alohida ustun: monolit 9 m (2 qavat), boʻlma ≤ 30 m; maktab va bogʻcha 1 qavat (2-izoh) | 9* oddiy 9 ball deb olinadi: 50 m (12 qavat), 36 m; maktab 3, bogʻcha 2 qavat | 15 punktda (Quva, Quvasoy, Shahrixon va b.) mumkin boʻlmagan bino «mos» chiqadi |
| 2 | 1.6-band: ZMEB zonadagi SMT xaritasi yoʻq punktda qoʻshimcha tadqiqotsiz qurilishga ruxsat yoʻq. 1.8-band: 9* ball va III toifa gruntda bino qurish taqiqlangan | Ogohlantirish ham, taqiq ham yoʻq | Xuddi shu 15 punkt |
| 3 | 2-qator: devor qadami > 6,6 m boʻlsa 38 (9) / 26 (6) / 18 (4) | Doim 4,2–6,6 m qatori: 80 (20) / 65 (16) / 50 (12), qadam izohda aytilmaydi | Keng qadamli monolit binoda chegara oshib ketadi. Labning oʻz rejalarida devor qadami 4,2 m dan oshmaydi, shuning uchun amaliy xavf kichik |
| 4 | Toʻldiruvchili karkas: «е» va «ж» qatorlari har xil (8 ball: 24 (7) va 21 (6)) | «е/ж» deb yozilgan, balandlik «е» dan | Izoh notoʻgʻri, «ж» uchun chegara yuqori |
| 5 | 9-izoh: balandlik va qavatdan hal qiluvchisi — qavatlar soni | Ikkalasidan biri oshsa «mos emas» | Baland qavatli binoda ortiqcha «mos emas» |
| 6 | ShNQ 2.01.06-25 faqat 70 m dan baland binoga tegishli (2-bob). Undan pastda 3.1-jadval chegarasi faqat maxsus texnik shartlar bilan oʻzgaradi (5-izoh) | Jadval chegarasidan baland har qanday monolit bino 100 m gacha shu ShNQ ga yuboriladi | 9 ballda 50–70 m li bino «koʻrib chiqish» oladi, lekin izohda notoʻgʻri hujjat koʻrsatiladi |
| 7 | Ravoq cheklangan: bogʻlamli karkas (1.2.2 б) 12 / 9 / 7,5 / 6 / 6 m (7 / 8 / 9 / >9 / 9* ball). Monolit devorda >9 va 9* ballda ravoq 7 va 5 m, qadam 4,2 va 3,6 m (2 а); ravoq 9 va 7,2 m, qadam 6,6 va 6,0 m (2 б) | Faqat karkas ramalari qadami tekshiriladi (`axes.ts`, T5) | Keng ravoqli reja yoki 9* da 3,6 m dan keng qadam ogohlantirishsiz oʻtadi |

Matn yetishmaydi: ShNQ 2.01.02-04 ning 6.19¹-bandi (buyruq 01/2-11, 18.03.2026) va 3.8-bandining yangi tahriri (01/2-19, 12.05.2026) kutubxonaga qoʻshilmagan. 2004-yil matni skanerlangan, imlo xatolari bor.

`water-981` tayangan VM 981 qarorini VM ning 2026-yil 22-iyundagi 317-son qarori bekor qilgan. Oʻrnini bosuvchi nizom topilmadi. Qoida «tekshirilmagan» holatida qoladi.

## 4. Qoida qoʻshish yoki oʻzgartirish
1. Matnni lex.uz dan oling. Kutubxonada boʻlmasa, `tools/normlib/README.md` tartibi bilan qoʻshing.
2. Bandni soʻzma-soʻz PR matniga koʻchiring. Yonida oddiy tildagi maʼnosi va istisnolari boʻlsin.
3. Kutilgan natijani sinovga yozing: bitta «mos», bitta «mos emas» va chegaradagi qiymat.
4. Egasi sinovni tasdiqlagach, kodni yozing.
5. `NORMA_WRITE=1 npx vitest run tests/unit/norma_manba.test.ts` bilan qulfni yangilang. PR matnida «nega» boʻlsin.

## 5. Nima avtomatik ushlanadi
| Xato | Kim ushlaydi |
|---|---|
| Kutubxonada yoʻq band raqami | `norma_manba.test.ts` |
| Manba yozuvi yoki band matni jimgina oʻzgargan | `norma_manba.test.ts` |
| Matni yoʻq yangi hujjat «tekshirilgan» deb yozilgan | `norma_manba.test.ts` |
| Chegara raqami oʻzgarib, etalon loyihaga taʼsir qilgan | `etalon.test.ts` |
| Chegara raqami band matniga mos emas | **Faqat inson** |
| Yangi tahrir chiqqan, kutubxona eskirgan | **Faqat inson** |

`norma_manba.test.ts` CI da `mr/` yoki `app/` oʻzgarganda ishlaydi. PR da faqat kutubxona (`server/src/data/norms.json`) oʻzgarsa, uni qoʻlda ishga tushiring.

## 6. Foydalanuvchiga nima deyiladi
- Natija yonida band va tahrir koʻrinadi.
- «Loyiha meʼyorga mos» deyilmaydi. «Tekshirilgan bandlar boʻyicha mos» deyiladi.
- Insolyatsiya bilan masofani qisqartirish rasmiy hisob talab qilsa, Lab hisobi uning oʻrnini bosmaydi.

## 7. Egasi hal qiladigan savollar
- [ ] 3-boʻlimdagi 3–7-farqlar tuzatilsinmi? Qabul testi oldin koʻrsatiladi (`CLAUDE.md` §8).
- [ ] VM 981 oʻrniga qaysi hujjat amal qiladi? Suv xoʻjaligi vazirligidan soʻrash kerak.
