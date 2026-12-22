# Archemistry Lab — Codex va Claude bilan parallel ish

Ish boshida [orkestrator va ijrochi qoidalarini](.claude/rules/orkestratsiya.md) hamda [CLAUDE.md](CLAUDE.md) ni oʻqing. Xizmat chegaralari, umumiy fayllar, sinovlar va taqiqlar uchun shu hujjat asosiy manba. Tekshiruvda [REVIEW.md](REVIEW.md) ga amal qiling. Egasi yozgan tilda javob bering.

## Ishni taqsimlash

1. Avval `origin/main` ni yangilang. GitHub orqali ishlasangiz, `main` ning joriy commitini oling. Ochiq PRlar, ularning asosiy shoxi va oʻzgargan fayllarini tekshiring. Roʻyxatni birinchi sahifa bilan cheklamang. GitHub CLI uchun Bash misoli

   ```bash
   R=repos/IskandarArchemistryUz/kocha-profili-studiyasi
   gh api --paginate "$R/pulls?state=open&per_page=100" \
     --jq '.[] | [.number, .base.ref, .head.ref, .title] | @tsv'
   # N — tekshirilayotgan PR raqami. Har bir ochiq PR uchun takrorlang.
   gh api --paginate "$R/pulls/$N/files?per_page=100" \
     --jq '.[] | .filename, (.previous_filename // empty)'
   ```

2. Har bir ish uchun xizmat, kutilgan natija, masʼul, shox, yozish mumkin boʻlgan fayllar va sinovni belgilang. Bir necha agent jalb qilinganda har biriga alohida ish nusxasi va shox ajrating. Mustaqil chatlar bir-birining hali PRga chiqmagan ishini koʻrmaydi. Boshlangan ishlarni taqsimotda ham hisobga oling.
3. Ochiq PR band qilgan faylni oʻzgartirmang. PR raqami va yoʻlini egasiga bildiring. Qolgan mustaqil ishlarni davom ettiring. Agar egasi band faylga tegishga ruxsat bersa, ikkinchi PR birinchisi birlashgandan keyin `main` ustiga yangilanadi va shundan keyingina koʻrib chiqiladi.
4. Umumiy manba faylini bir vaqtda bitta masʼul tahrirlaydi. Masalan, ikki xizmatga bir xil uslub kerak boʻlsa, avval umumiy uslubni alohida PRda tayyorlang. Unga bogʻliq shoxlarni keyin yangilang. `app/` ni qoʻlda tahrirlamang.
5. Saytga taʼsir qiladigan har qanday oʻzgarish uchun avval alohida shoxda PRsiz yoki qoralama PRda prototip tayyorlang. Egasiga uning suratini yoki havolasini koʻrsating. Oʻzgarishni faqat egasi tasdiqlagandan keyin saytga chiqaring. Yangi funksiya uchun avval qabul testini egasiga koʻrsating. Tasdiqdan keyin kod va testni bir PRga kiriting. Bitta PR bitta xizmatdagi bitta vazifani qamrasin.

## Natijani qabul qilish

- Har bir ijrochi oʻzgargan fayllar, bajarilgan sinovlar, natija va ochiq masalalarni topshiradi. Orkestrator yakuniy farqni tekshiradi va PR ochishdan oldin band fayllar roʻyxatini yangilaydi.
- `mr/` oʻzgarsa, shu papkada `npm run build` bajaring va hosil boʻlgan `app/` hamda `css/ds2.css` farqlarini tekshiring. PR oldidan repo ildizida `bash .claude/hooks/tekshir.sh` ni ishga tushiring. Bajarilmagan tekshiruvlarni alohida koʻrsating.
- Sharhda fayl, qator, buzilgan qoida va foydalanuvchiga taʼsirini yozing. `REVIEW.md` talab qilgan inson tekshiruvini agent almashtirmaydi.
- Boshqa agentning shoxiga yozmang, uning PRini yopmang. `main` ga bevosita push qilmang. Faqat egasi tasdiqlagach, oxirgi commit uchun CI va «Darvoza» muvaffaqiyatli tugab, `mergeable_state` qiymati `clean` boʻlsa, squash orqali birlashtiring.
- Yakunda PR havolasi, tekshiruv holati va qolgan qarorni bildiring. Xizmatning mavjud holat hujjati ochiq boʻlsa, uni yangilang. Maxfiy qiymatlarni oʻqimang yoki hisobotga qoʻshmang.
