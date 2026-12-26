# Bogʻshunos prototipi · 26.12.2026

GitHub shoxi codex/bogshunos-toliq, asos 232d897. Masʼul Codex. PR va nashr yoʻq.
Lokal git fetch DNS sabab bajarilmadi. Lokal worktree e515ac3 da, hisob uchun local/ ichida 232d897 dagi Bogʻshunos manbalari va testlari alohida tiklandi. Boshqa xizmatlar lokal nusxadan. npm ci tarmoq va keshda yiqildi, bir xil lock bilan oʻrnatilgan paketlardan mustaqil nusxa olinmoqda. GitHub shoxidagi tarix ustuvor.

17 ta ochiq PR tekshirildi. #763 ochiq. mr/src/bogshunos/ ichidagi albom.ts, design.ts, edits.ts, geojson.ts, main.ts, planting.ts va worker.ts band. #1179 va #1199 i18n lugʻatlarini band qilgan. Ularga oʻzgartirish kiritilmaydi.
Navbatda 7 bogʻ va bog_lib orqali 5 hovlining A, B, C oʻlchovi, soʻng mustaqil modullardagi takrorlanuvchi xatolar.

1. 36 ta variant oʻlchandi. PNG sxemalar vektor maʼlumotlaridan Chrome canvas orqali chizildi. tarmoq.ts da toʻr tashqarisidagi balandlik, bir ustunli toʻr va nol xarajatli manzil uchun 3 ta sinov avval yiqildi, endi oʻtdi. Bosqichdan soʻng 36 reja geometriyasi va JSON bir xil. PNG baytlari har doim bir xil emas, rasmlar koʻzdan kechirildi.
2. 5 m surish takrorlandi. YT 1 B da markazdan 20 m dan uzoqdagi 27 daraxtdan 16 tasi avvalgi nuqtada qolmadi. #763 sabab tahrir va ekish oqimiga tegilmadi. Keyingi qadam sport va sokin maydon orasini tekshirish.

3. YT 1 B da 4,26 m masofa takrorlandi. Sport maydoni chetigacha masofa mavjud sokinlik bahosiga qoʻshildi, nazorat ham shu manbani hisoblaydi. Sinov qizil → yashil. Birinchi urinish bogʻlarga ham tegdi. Doira MR hovlisi bilan cheklandi, endi faqat 08A va 08B geometriyasi oʻzgardi. 09 va 12 da faqat tekshiruv qoʻshildi. Sport oʻrinbosari, kafe va kengaytirilgan yoʻl ochiq.
4. «Maydon» tahriridan keyin V.prog.maydon yoʻq. edits.ts #763 da band.
5. Parkda V.pave berilmaydi. design.ts va edits.ts band, hovli tasmalari tekshirilishi kerak.
Navbatda haqiqiy yoʻl orqali zina va kirish nazorati.

6. Ikki nazorat sinovi qizildan yashilga oʻtdi. Zinaning ikkala uchi zinadan tashqari bir guruhdagi yoʻllarga yetishi tekshiriladi. Darvoza qoplamadan tashqarida qolsa raqami va uzilish masofasi chiqadi. 491-band parknorm.ts da, ulush past boʻlsa xato oldindan chiqadi. Qoʻlda ekilgan daraxtlar va nishab hali ochiq. 
7–8. Amir Temur xiyoboni B albomi 3 tilda, jami 51 varaq PNG olindi. albom.ts band. Narxlar manbasiz toʻldirilmadi.
Keyingi qadam: aralash lokal nusxadagi Master reja importlarini GitHub bilan solishtirish va sinovlarni yakunlash.

Qoʻshimcha 3 sinov yiqildi va tuzatishdan keyin oʻtdi. Sportga joy yetishmasa avval rad etilmagan va dasturda yoʻq trenajyor taklif etiladi. 11 % nishabda sokin bogʻga terrasa tavsiya qilinadi. Daraxt bilan eng yaqin devor oraligʻi tekshiriladi. Tarmoq va soya Ctx da berilmagan.
Master rejaning kerakli importlari 232d897 nusxasidan olindi, ular shoxga qoʻshilmadi. Qayta oʻlchangan boshlangʻich 36 ta reja va raqam mos. 08B oraliq 4,26 → 13,97 m. Navbatda 9-bosqich, tsc va hook.

5-bosqichga qaytildi. 10A da bolalar maydoni va yoʻlak oraligʻida 2,54 m davomida 7,53 mm maysa qolgan. Sinov qizil → yashil. Qoplama hisobida yoylarning aniqligi pasayganda ham maydon konturi millimetrda qoladi. Eski zaxira yoʻli saqlandi. 08C va 10A qoplamasi oʻzgardi. 10A qattiq yuza 2179 → 2184 m², maysa 3191 → 3186 m², smeta 879507700 → 881128500 soʻm. 08C hisoblari oʻzgarmadi. Park yoʻllari ochiq.
9. Brauzerda majburiy uzilgan Worker va bgS=-1, bgK=999 qayta chiqarildi. #763 sabab main.ts oʻzgartirilmadi. Keyingi qadam qurilma va til tekshiruvlarini tugatish.

## Yakuniy holat

Asosiy natija GitHub codex/bogshunos-toliq shoxida. Kod commitlari 43d016e, 15b497d, 1f13776, e583fb9 va a50d473. GitHub tarixini tekshir, lokal eski worktree ni push qilma. Batafsil dalillar HISOBOT.md da.
179 unit va 15 e2e oʻtdi. 36 ta qoʻshimcha holatda albom ochildi, shu jumladan telefonda toʻliq koʻrinish. 2 diagnostika qizil. tsc da 53 ta boshqa modul xatosi, bash ishga tushmadi. Qoʻlda ekilgan daraxt uchun tarmoq va soya qolgan.
Keyingi aniq qadam — git fetch origin ishlaydigan muhitda shoxni yangidan ochish, #763, #1179 va #1199 fayllarini qayta tekshirish. Bandlik tugasa worker xatosi, kiritish, tahrir va zonadan boshlash. Qolgan kamchiliklar va tekshirilmagan joylar HISOBOT.md da.


## 26.12.2026 · Yerosti avtoturargohi va mavjud daraxtlar

81967fc · Master rejada core/sheet.ts va core/trees.ts yer_osti konturini hisobga oladi. Bogʻshunosda kontur uzatilmas edi. frommr.ts, analyze.ts va nazorat.ts tuzatildi. Inventar oʻzgarmaydi. Kontur ichida va chetida turgan mavjud daraxtlar alohida ziddiyatga chiqadi. Muhofazadagi daraxt boʻlsa, loyiha qayta koʻriladi. Nomaʼlum tur va diametr tekshirishga qoladi. Reyestr tanimagan lotincha nomlarni avtomatik tasniflamadik.

bogshunos_garaj.test.ts avval yiqildi. Yangi Toshkent D-2 dagi sinovda 4 ta daraxtdan 1 tasi oʻz joyida qoldi, 3 tasi nazoratga oʻtdi. 2 sm tashqaridagi daraxt saqlandi. Ustma-ust ikkita kontur ikki marta hisoblanmadi. Yerusti turiga qaytarilganda 4 tasi ham qaytdi. A/B/C tekshirildi. [Oldin](garage-oldin.png) va [keyin](garage-keyin.png) sinov koordinatalaridan chizilgan sxemalar. 13 faylda 180 unit oʻtdi, 0 yiqildi. 4 ta oʻzgargan TS fayl boʻyicha diagnostika toza. Bu qoʻshimchadan keyin e2e, toʻliq tsc va bash qayta bajarilmadi. Git fetch DNS xatosi tufayli GitHub shoxi va mahalliy diagnostika nusxasidan foydalanildi.

Chegara bogʻcha panjarasi deb talqin qilindi. Bino devori uchun masofa tekshiruvi bor. Alohida panjara geometriyasi daraxt qaroriga uzatilishi tasdiqlanmadi. Master reja manbasini aniqlash keyingi qadam. Asosiy qatlamga va #763 fayllariga tegilmadi. Shu sabab umumiy kesish smetasi, variant kartasidagi ziddiyatlar soni va avtomatik koʻchirish joyi bu tuzatishga kirmaydi.
