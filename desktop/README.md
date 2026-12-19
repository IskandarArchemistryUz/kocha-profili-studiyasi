# Archemistry Lab — ish stoli qobigʻi

Bu Tauri 2 asosidagi yupqa qobiqdir. U Lab kodini ichiga qadoqlamaydi: asosiy oyna `https://archemistry.uz/app/` ni ochadi. Shu yoʻl `.archemistry.uz` sessiya cookie’lari, bulutdagi loyihalar va toʻlov oqimini saqlaydi; saytdagi yangi chiqarish ham darhol ko'rinadi.

## Talablar va mahalliy ishga tushirish

Windows uchun Rust (MSVC), Visual Studio Build Tools, Node.js 22 va WebView2 Runtime kerak. Soʻng:

```powershell
cd desktop
npm ci
npm run tauri dev
```

Sinov serveriga ulanish uchun jarayon muhitida `LAB_URL=http://localhost:5173/app/` bering. HTTP faqat aynan `localhost` uchun ruxsat etiladi; odatiy qiymat HTTPS dagi `archemistry.uz`.

`src-tauri/Cargo.lock` birinchi `cargo build` / `npm run tauri build` vaqtida yaratiladi. Ushbu ishchi muhitda Cargo o‘rnatilmagani sababli lock faylini uydirib yozish o‘rniga hosil qilinmagan.

## Navigatsiya va xavfsizlik

- `archemistry.uz` va uning haqiqiy subdomenlari ichki oynada ochiladi.
- Google kirishi hamda Payme, Click va Multicard’ning aniq belgilangan hostlari ichki oynada qoladi. Boshqa havola va `target=_blank` tizim brauzeriga beriladi.
- `about:blank` ochib, keyin manzil qoʻyadigan mavjud Telegram/hisobot oqimi uchun vaqtinchalik bo‘sh oyna ruxsatli. Keyingi manzil yana ruxsat roʻyxati orqali tekshiriladi.
- Masofadagi sahifalarda Tauri IPC capability yoʻq. Faqat qadoqlangan splash, oflayn va yangilanish sahifalari `retry_connection` hamda `install_update` buyruqlarini chaqira oladi. Bu saytdagi istalgan JavaScript’ga mahalliy tizim vakolatini bermaydi.

WebView2 yuklab olish hodisasi saqlash oynasini chiqaradi. WebView bergan `download` nomi (shu jumladan `blob:` eksportlarda) saqlanadi, faqat Windows uchun noqonuniy belgilar almashtiriladi.

## Belgilar

`src-tauri/icons/` ichiga dizayn tayyor bo‘lgach quyidagilar qoʻyilishi kerak:

- `32x32.png`
- `128x128.png`
- `128x128@2x.png`
- `icon.ico`
- `icon.icns`

Ular Tauri’ning standart bundle yoʻllari. Hozircha ikonlar qasddan repoga kiritilmagan.

## Yangilanish va imzolash

Updater sukut bo‘yicha o‘chiq: `tauri.conf.json` hamda `src-tauri/src/updater.rs` dagi aniq nomlangan `TAURI_UPDATER_PUBLIC_KEY_PLACEHOLDER__DO_NOT_USE` almashtirilmaguncha ilova normal ishlaydi, lekin yangilanish qidirmaydi. Ochiq kalit va `active: true` kiritilgach endpoint GitHub Releases’dagi `latest.json` bo‘ladi.

Chiqarish kalitini faqat egasi o‘z kompyuterida yaratsin:

```powershell
npx tauri signer generate
```

Yopiq kalit va uning paroli faqat GitHub Actions sirlari `TAURI_SIGNING_PRIVATE_KEY` hamda `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` da turadi. Ularni repo, issue yoki chatga yozmang. Windows uchun SmartScreen’ni kamaytirish maqsadida chiqarish oldidan kod-imzo sertifikati bo‘yicha alohida qaror zarur.

## Ma’lum cheklovlar

Google WebView2 ichidagi OAuth siyosati provayder tomonidan istalgan payt o‘zgarishi mumkin. Agar `disallowed_useragent` chiqsa, tavsiya: tizim brauzerida kirish, `archemistry://` deep-link va serverda bir martalik almashuv kodi; bu prototip serverni o‘zgartirmaydi.

## CI va tekshirilgan cheklovlar

WebView2 yuklab olish hodisasi avval faylni vaqtinchalik papkaga yozadi, so'ng asinxron saqlash oynasi tugallangan faylni tanlangan joyga ko'chiradi. Bekor qilinganda vaqtinchalik fayl o'chiriladi; event loop ichida `blocking_save_file` ishlatilmaydi. Nomlar Windows qurilma nomlaridan (`CON`, `NUL`, `COM1`) himoyalanadi va 180 belgida kengaytma saqlanadi.

`WebviewWindowBuilder::user_agent` HTTP sarlavhasi hamda `navigator.userAgent` ga `ArchemistryLab/<CARGO_PKG_VERSION>` qo'shimchasini beradi. Ochiq updater kaliti faqat `src-tauri/tauri.conf.json` da saqlanadi.

`local: true` capability va Rustdagi URL tekshiruvi `retry_connection` ni faqat mahalliy `offline.html`, `install_update` ni faqat mahalliy `update.html` uchun qabul qiladi. Keyingi Lab navigatsiyasi va reload ham fon HTTP/DNS tekshiruvidan o'tadi; Tauri yakuniy WebView tarmoq-xatosi callbackini bermasa, Chromium xato sahifasi juda qisqa ko'rinishi mumkin.

CI dan oldin haqiqiy Rust bilan `desktop/src-tauri/Cargo.lock` yaratilishi va `src-tauri/icons/` ga konfiguratsiyada ko'rsatilgan besh ikon qo'shilishi kerak. Hozir ular yo'q, shuning uchun bundle yig'ilishi tayyor emas. Universal macOS uchun workflow x86_64 va aarch64 targetlarini o'rnatadi. `macos-13` runneri hamda action SHA lari tarmoqsiz muhitda tasdiqlanmadi; release oldidan GitHub hujjatlari bilan tekshirib, SHA larni pinlash kerak.
