# Toposyomka uchun DWG konvertori

Master reja foydalanuvchi roziligidan keyin DWG baytlarini `POST /dwg/convert` orqali yuboradi. Server javobida ASCII DXF keladi. Nuqtalar, gorizontallar, birliklar va chizmani joylashtirish Master rejada hisoblanadi.

## Ishga tushirish

- Serverda `npm ci --omit=dev` amali `@mlightcad/libredwg-web@0.10.4` ni oʻrnatadi. `DWG_READER_DIR` boshqa paket papkasini tanlaydi, `0` esa konvertorni oʻchiradi. Brauzerga modul yuborilmaydi.
- Mavjud serverda faqat `server/deploy/nginx-api.conf` ichidagi `location = /dwg/convert` blokini amaldagi API ning HTTPS server blokiga qoʻshing. Sertifikatlar va boshqa yoʻllarni saqlang. `nginx -t` muvaffaqiyatli tugagach, nginx sozlamasini qayta yuklang.
- Tekshirish uchun `GET https://api.archemistry.uz/dwg/convert` chaqiriladi. Oʻquvchi va proksining oqim sozlamasi tayyor boʻlsa, `{"enabled":true}` qaytadi. Mijoz shundan keyin DWG ni taklif qiladi. Yuklash uchun ishonchli `Origin` va hisob sessiyasi shart.
- Nginx uchun faqat shu yoʻlga tegishli sozlamalar `server/deploy/nginx-api.conf` faylida. Soʻrov va javobni diskka yozadigan proksi buferlari yoki tashqi keshlar ishlatilmasin. Boshqa yoʻllarning cheklovlari oʻzgarmaydi.
- Jonli serverga ulashdan oldin jarayon xotirasining tizim darajasidagi chegarasini, xotira nusxalari va jurnallash sozlamalarini tekshiring. Node uyumi cheklovi WebAssembly xotirasining hammasini qamramaydi.

## Chegaralar va saqlash

Soʻrov tanasi `application/octet-stream` va aniq `Content-Length` bilan uzatiladi. DWG hajmi 32 MiB gacha, DXF hajmi 96 MiB gacha. Konvertatsiya 45 soniyadan oshsa yoki mijoz uzilsa, bir martalik jarayon toʻxtaydi. API jarayoni bir paytda bitta konvertatsiya qabul qiladi. Har bir hisobga daqiqasiga 12 ta urinish ruxsat etiladi.

Dastur DWG va DXF uchun diskda vaqtinchalik fayl yaratmaydi. Fayl nomi yuborilmaydi. Konvertor standart oqimlar va tezkor xotiradagi MEMFS dan foydalanadi. Loyihaga qoʻllangan nuqtalar va chiziqlar loyiha bilan mahalliy yoki hisob sozlamasiga koʻra bulutda saqlanishi mumkin.

## Sinov

`server/` ichida `npm test -- test/dwg.test.js` bilan yoʻnalish, ruxsat, hajm, vaqt, bekor qilish hamda navbatni tekshiring. Alohida sinovda haqiqiy DWG ni yuborib, DXF dagi balandliklar va chiziqlarni asl chizmaga solishtiring.

## Manba

Konvertor [LibreDWG Web](https://github.com/mlightcad/libredwg-web) 0.10.4 dan foydalanadi. Paket litsenziyasi GPL-3.0. Kutubxonaning JavaScript va WebAssembly fayllari mijoz yigʻilmasiga qoʻshilmaydi.
