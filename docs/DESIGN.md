# Archemistry Lab — dizayn prinsiplari

Qiymatlar manbasi — `css/ds2.css`. Bu faylda faqat qoida va sababi yoziladi. Raqam farq qilsa, `ds2.css` toʻgʻri.
Asos: `docs/loyiha-arxiv/2026-11/archemistry-dizayn-tizimi-v2.md`. U arxiv: undagi «telefon versiyasi yoʻq» qarori eskirgan, 2026-yil 23–24-dekabrda telefon va planshet ekranlari chiqqan.

## 1. Umumiy koʻrinish
Lab chizma stoliga oʻxshaydi. Diqqat rejada, interfeys uning atrofida jim turadi. Aniq chiziq bezakdan ustun.

## 2. Rang
- Tanlangan boshqaruv qora (`--ink`).
- Koʻk (`--sel`) faqat xaritada tanlangan obyekt, fokus va havola uchun.
- Yashil, sariq va qizil (`--ok`, `--warn`, `--bad`) faqat meʼyor holati uchun. Bezak sifatida ishlatilmaydi.
- Xizmat rangi (`--svc-*`) faqat belgi: nuqta, faol tab, logotip yoni.
- Holat faqat rang bilan berilmaydi, yonida soʻz yoki belgi boʻladi.
- Varaq va yuklab olingan fayl doim oq fonda, tungi rejimda ham.

## 3. Matn va oʻlcham
- Shrift: Archivo, kirill uchun Golos Text. IBM Plex Mono faqat raqam va meʼyor kodi uchun.
- Boshqaruv balandligi, radius va oraliq faqat tokenlardan olinadi (`--h-*`, `--r-*`, `--s1…6`).
- Barmoq bilan bosiladigan joy `--tap` dan kichik boʻlmaydi.
- Panelda bitta asosiy (qora) tugma boʻladi.
- Uzun tushuntirish yopiq «Qanday hisoblanadi» ichida turadi.
- Brauzerning oʻz checkbox, select va range koʻrinishi ishlatilmaydi.

## 4. Xarita va varaq
- Yozuv boʻsh joyda turadi, uchastka chegarasidan chiqmaydi, binoni yopmaydi.
- Sigʻmasa bosqichma-bosqich qisqaradi: toʻliq → kod va maydon → kod → jadval.
- Atrof binolari och, loyiha binolari toʻq. Atrofi koʻrsatilmagan loyiha shahardan uzilib qoladi.

## 5. Soʻzlar
- Oʻzbekcha matn sof oʻzbekcha: avtoturargoh, daha, yer uchastkasi, xonadon, yoʻlak. Roʻyxat — `atamalar-tozalash.md` (arxiv), almashtirish — `mr/src/i18n/index.ts`, `UZT`.
- Meʼyor matnida bor soʻz atama hisoblanadi va oʻzgartirilmaydi.
- Yangi matn uz, en va ru da birga keladi. Qolgan yetti til — `lang/*.json`.
- Tugma feʼl bilan boshlanadi yoki tugaydi va natijani aytadi: «Yuklab olish», «Variant taklif qil».
- Xato xabari nima boʻlgani va nima qilish kerakligini aytadi.

## 6. Qilinmaydi
- Bir xil kartalar qatori, maʼnosiz ikonka, gradient fon, «inqilobiy», «aqlli» kabi reklama soʻzlari.
- Faqat chiroyli boʻlgani uchun qoʻshilgan animatsiya yoki shader.
- Ilovada yoʻq ekranni skrinshot sifatida koʻrsatish.

## 7. Tayyor deyishdan oldin
1. Telefon, planshet va kompyuter kengligida ochildi (`ekran_sinflari.spec.ts` oʻlchamlari).
2. Kunduzgi va tungi rejimda koʻrildi.
3. Uz, en va ru da matn sigʻdi. Eng uzuni odatda ruscha.
4. Skrinshot egasiga koʻrsatildi va tasdiqlandi.

## 8. Egasi hal qiladigan savollar
- [ ] Telefonda toʻliq tahrir boʻladimi yoki koʻrish va kichik tuzatishmi?
- [ ] `haqida.html` da «11 qadam» va «19 tekshiruv» turibdi. Ilovada 13 qadam va 59 qoida bor. Matn yangilansinmi?
