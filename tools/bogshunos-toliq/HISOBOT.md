# Bogʻshunos · prototip tekshiruvi

26.12.2026 · codex/bogshunos-toliq · asos 232d897 · **qisman tayyor**. PR ochilmadi, saytga chiqarilmadi.

## Natija

| Bosqich | Natija | Commit |
|---|---|---|
| Oʻlchov | 7 bogʻ, 5 hovli, 36 variant. Har biri uchun reja, maydonlar, yoʻl, daraxt, smeta, tekshiruvlar | 614fdb5, 0618035 |
| 1 | Toʻr cheti, bitta ustun va nol xarajatli manzil tuzatildi. Worker qotishi va cheklanmagan maydonlar brauzerda takrorlandi, main.ts band | 43d016e |
| 2 | 5 m surilganda YT 1 B da markazdan 20 m dan uzoqdagi 27 daraxtdan 16 tasi joyini oʻzgartirdi. Ekish, bekor qilish va qaytarish ochiq | #763 |
| 3 | MR sport maydonining cheti hisobga olindi. 08B da sokin joygacha 4,26 → 13,97 m. Sportga joy topilmasa, mavjud yoki rad etilgan trenajyor takroran taklif qilinmaydi. Taklif joylash kafolati bermaydi | 15b497d, e583fb9 |
| 4 | Chizilgan «Maydon» uchun V.prog.maydon hosil boʻlmadi. Tahrir kodi band | #763 |
| 5 | MU 0 A da 2,54 m boʻylab 7,53 mm tirqish yopildi. Yoʻlakning hisob aniqligi pasayganda maydon cheti millimetrda qoladi. Park yoylari ochiq | a50d473 |
| 6 | Zinaning ikki uchiga bir xil toʻsiqsiz yoʻl tarmogʻi yetishi tekshiriladi. Ulanmagan darvoza raqami va oraliq koʻrinadi. Qoʻlda qoʻyilgan daraxtning eng yaqin devorgacha masofasi. 11 % nishabdagi sokin bogʻga terrasa tavsiyasi | 1f13776, e583fb9 |
| 7 | Amir Temur xiyoboni B uchun 17 varaq × 3 til. PNG umumiy koʻrinishlari tekshirildi. Yangi qolipga oʻtish ochiq | #763 |
| 8 | 17 bandda narx yoʻq. Manba va sanasiz summa kiritilmadi | 0618035 |
| 9 | Yangi park, mavjud bogʻ va MR hovlisi, har biri uz/ru/en, 1440×900, 1024×498, 390×844, 1180×820. Albomgacha yetildi | mahalliy sinov |

## Rasmlar va hisoblar

[Oldin](oldin/natija.json) · [Keyin](keyin/natija.json) · [Hovli](tekshiruv/yakun.png) · [Tirqish](tekshiruv/chok-tekshiruv.png) · [Kompyuter](tekshiruv/desktop.png) · [Telefon](tekshiruv/mobil.png) · [Planshet](tekshiruv/planshet.png) · [UZ](tekshiruv/uz.png) · [RU](tekshiruv/ru.png) · [EN](tekshiruv/en.png)

![Chapda avvalgi, oʻngda yangi reja. Yuqorida 08A, pastda 08B](tekshiruv/yakun.png)
![Yuqorida kattalashtirilgan chok, pastda MU 0 A](tekshiruv/chok-tekshiruv.png)

01–07 — boglar.json tartibi, 08–12 — YT 1, YT 3, MU 0, MU 1, sintetik 0. Rejalar Canvas orqali chizilgan sxemalar. Geometriya bir xil joylarda PNG qayta ishlatildi. 08A va 08B joylashuvi, 08C va 10A qoplamasi oʻzgardi. 10A da qattiq yuza 2 179 → 2 184 m², maysa 3 191 → 3 186 m². Tutashuvlar qayta hisoblanganda smeta 879 507 700 → 881 128 500 soʻm. 08C raqamlari saqlandi. Parklarning 21 variantida reja va hisoblar oʻzgarmadi. Etalonlar tahrirlanmadi.

## Sinovlar va cheklovlar

- 12 unit faylida **179/179**, shu jumladan avval yiqilgan 10 ta yangi sinov. 6 e2e faylida **15/15**. Ikkala guruh ham yakuniy kodda oʻtdi. Dastlabki Playwright filtri papka nomiga ham mos kelib, boshqa testlarni boshlab yubordi. Yugurish toʻxtatildi va fayl nomlari bilan qaytarildi.
- Qoʻshimcha 36 yoʻnalishdan 27 tasida birinchi urinishda albom ochildi. 390 px da yashirin yon panel oʻrniga «Keyingi» bosildi va nuqtalar xaritaning ochiq qismida chizildi. 9/9 qayta oʻtdi. 36 rasm olindi. Kichik ekranlar toʻliq koʻrinishda, sensor rejimlari alohida repo testlarida. Barcha tarjima va har bir satr kesilmasligi toʻliq tasdiqlanmadi.
- Ikki alohida diagnostika qizil. Daraxt siljishi va zona yoʻqolishi bir sinovda. Worker uzilganda kutish belgisi qolishi, bgS = −1, bgK = 999 hisobga oʻtishi ikkinchisida. [Qotgan ekran](tekshiruv/worker.png). Ular qabul sinovlari hisobiga qoʻshilmadi.
- Birinchi tezlik oʻlchovi parallel yuk ostida 430 → 646 ms boʻldi. Yakuniy taqqoslashda asl va yangi variantlar navbatma-navbat, 4 qizdirish va 25 takror bilan oʻlchandi. 5 m tahrir + nazorat + ekish medianasi YT 1 A 70,3 → 63,5 ms, B 101,6 → 97,3 ms. Brauzerda toʻliq javob vaqti va boshqa loyihalar boʻyicha kafolat yoʻq.
- GitHub shoxi 232d897 dan. Lokal fetch DNS sabab ishlamadi, worktree e515ac3 da. Alohida sinov nusxasiga Bogʻshunos va zarur importlar GitHub dan olindi. npm ci tarmoq va kesh sabab tugamadi, bir xil lock bilan oʻrnatilgan paketlar mustaqil nusxalandi. Vite orqali ikki kirish sahifasi yigʻildi. Eski Master reja kirishi uchun avvalgi kolba importi faqat lokal yigʻishda ishlatildi.
- npx tsc --noEmit aralash nusxada Bogʻshunosdan tashqari 9 faylda 53 xato berdi. Git Bash 0xC0000022, Windows bash ishga tushmadi. tekshir.sh bajarilmadi. Toʻliq joriy main yigʻilishi va CI tekshirilmagan.

## Qolgan masalalar

17 ochiq PRning fayllari tekshirildi. #763 band qilgan albom.ts, design.ts, edits.ts, geojson.ts, main.ts, planting.ts, worker.ts oʻzgartirilmadi. #1179 va #1199 lugʻatlari ham band. Tavsiya — #763 boʻyicha qarordan keyin avval Worker, hudud almashishi, qiymatlar va URL, soʻng daraxtlar, zona, park geometriyasi va albomni joriy main da yakunlash. 15 sm qoidasi takrorlanmadi.

0,9 m va 68,4 % aynan takrorlanmadi. 02B da 67,4 %, 03A va 03B da 67,9 % allaqachon xato sifatida koʻrsatiladi (parknorm.ts, ShNQ 2.07.01-23, 491-band). Namunalardagi 244 park kirishida uzilish topilmadi, uzilgan darvoza alohida sinovda tekshirildi. 423 kirishli toʻplam tekshirilmadi. Yuklab olish URLi boʻshatiladi, kesim va aksonometriya xotira sarfi oʻlchanmadi. Kafe terrasasi, yoʻlni kengaytirish, park maydon balansi va relyefning chet holatlari toʻliq tekshirilmadi. Daraxt turi, muhandislik tarmoqlari va soya haqidagi maʼlumot nazoratga toʻliq kelmaydi. Tavsiya — ularni Worker orqali uzatish. 8 % nishab chegarasi analyze.ts dagi loyiha mezoni, huquqiy talab sifatida olinmadi.

Narxsiz bandlar — zina va rampa, hojatxona moduli, ichimlik favvorasi, axborot stendi, shaxmat stoli, suv oʻyin maydoni, yerga koʻmilgan batut, quruq favvora, skeyt-park, it sayr maydoni, kafe paviloni, ijara punkti, samokat va ijara joyi, botqoq qirgʻoq, tabiiy oʻyin, tennis va voleybol toʻrlari. Tavsiya — sanali tijorat taklifi kelguncha «—» saqlansin.

## Fayllar

- mr/src/bogshunos/ ichida dastur.ts, nazorat.ts, pave.ts, tarmoq.ts.
- mr/tests/unit/ ichida bogshunos_aylanma.test.ts, bogshunos_chegara.test.ts, bogshunos_chok.test.ts, bogshunos_sokin.test.ts, bogshunos_taklif.test.ts.
- tools/bogshunos-toliq/ ichida HOLAT.md, HISOBOT.md, .gitignore, olchov.test.ts, rasm.mjs, oldin/, keyin/, tekshiruv/. Oʻlchov skripti mr/tests/unit ichida, rasm skripti mr ichida ishlaydi. OUT alohida natija papkasiga, PW_CHROMIUM brauzerga yoʻnaltiriladi. 51 varaq PNG mahalliy albom/ papkasida.


## 26.12.2026 · Yerosti avtoturargohi va mavjud daraxtlar

81967fc · Master rejada core/sheet.ts va core/trees.ts yer_osti konturini hisobga oladi. Bogʻshunosda kontur uzatilmas edi. frommr.ts, analyze.ts va nazorat.ts tuzatildi. Inventar oʻzgarmaydi. Kontur ichida va chetida turgan mavjud daraxtlar alohida ziddiyatga chiqadi. Muhofazadagi daraxt boʻlsa, loyiha qayta koʻriladi. Nomaʼlum tur va diametr tekshirishga qoladi. Reyestr tanimagan lotincha nomlarni avtomatik tasniflamadik.

bogshunos_garaj.test.ts avval yiqildi. Yangi Toshkent D-2 dagi sinovda 4 ta daraxtdan 1 tasi oʻz joyida qoldi, 3 tasi nazoratga oʻtdi. 2 sm tashqaridagi daraxt saqlandi. Ustma-ust ikkita kontur ikki marta hisoblanmadi. Yerusti turiga qaytarilganda 4 tasi ham qaytdi. A/B/C tekshirildi. [Oldin](garage-oldin.png) va [keyin](garage-keyin.png) sinov koordinatalaridan chizilgan sxemalar. 13 faylda 180 unit oʻtdi, 0 yiqildi. 4 ta oʻzgargan TS fayl boʻyicha diagnostika toza. Bu qoʻshimchadan keyin e2e, toʻliq tsc va bash qayta bajarilmadi. Git fetch DNS xatosi tufayli GitHub shoxi va mahalliy diagnostika nusxasidan foydalanildi.

Chegara bogʻcha panjarasi deb talqin qilindi. Bino devori uchun masofa tekshiruvi bor. Alohida panjara geometriyasi daraxt qaroriga uzatilishi tasdiqlanmadi. Master reja manbasini aniqlash keyingi qadam. Asosiy qatlamga va #763 fayllariga tegilmadi. Shu sabab umumiy kesish smetasi, variant kartasidagi ziddiyatlar soni va avtomatik koʻchirish joyi bu tuzatishga kirmaydi.
