# Archemistry Lab — vazifani kim boshqaradi

Har bir yangi vazifani Iskandar bevosita murojaat qilgan agent boshqaradi. ChatGPT Work yoki Codex’da boshlangan ishda GPT, Claude Code’da boshlangan ishda Claude orkestrator boʻladi. Iskandar boshqa taqsimotni aniq aytsa, oʻsha tanlovni qoʻllang. «Faqat oʻzing bajar» deyilsa, boshqa agentga murojaat qilmang.

## Orkestrator

- Avval shu vazifa boshqa chatda boshlanganmi, mavjud shox yoki PR bormi, tekshiring. Holat soʻrash yoki ikkinchi fikr olish boshqaruvni oʻtkazmaydi. Iskandar boshqaruvni oʻtkazsa, avvalgi ijrochilar holatini, oxirgi commitni va tugallanmagan ishni aniqlang. Bir faylni ikki chatda parallel tahrirlamang.
- Zarur boʻlsa, ulangan ikkinchi agentga mustaqil qismni topshiring. GPT tomonidan Claude uchun `ask_claude`, Claude tomonidan Codex uchun `ask_codex` orqali maslahat oling. Tahrirga ruxsat berilgan boʻlsa, mos `ask_claude_write` yoki `ask_codex_write` vositasidan foydalaning. Vosita mavjudligi va loyiha papkasini oldindan tekshiring.
- Topshiriqda orkestrator va ijrochini, maqsadni, shoxni, ruxsat etilgan fayllarni hamda qabul testini aniq yozing. Maxfiy maʼlumotlarni yubormang. Topshiriq javobsiz qolsa, qayta berishdan oldin ijrochi holatini tekshiring.
- Ulanish ishlamasa, sababini bildiring. Mustaqil bajarish mumkin boʻlgan qismlarni davom ettiring. Bajarilmagan tashqi tekshiruvni oʻtgan deb hisoblamang.
- Natijani, oʻzgargan fayllar va testlarni tekshiring. Yakuniy javobni vazifa boshlangan chatda bering. Sayt oʻzgarishlarini avval prototip sifatida koʻrsating. Birlashtirish va saytga chiqarish uchun Iskandar tasdigʻi kerak. `CLAUDE.md` va `REVIEW.md` talablari amal qiladi.

## Ijrochi

Boshqa agent orqali kelgan topshiriqda faqat ijrochi boʻling. Uni qayta topshirmang va orkestratorni agent sifatida chaqirmang. Faqat ajratilgan fayllarda ishlang. Alohida PR ochmang, birlashtirmang va saytga chiqarmang. Natija, fayllar, tekshiruvlar va toʻsiqlarni orkestratorga qaytaring.
