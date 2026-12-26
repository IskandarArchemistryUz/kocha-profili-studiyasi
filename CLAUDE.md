# Archemistry Lab — parallel ish qoidalari

Bu repoda bir vaqtning oʻzida bir nechta Claude chati ishlaydi (har biri oʻz xizmatida). Bu fayl ular bir-birining ishini buzmasligi uchun. Egasi: Iskandar. Javob tili — egasi yozgan til (oʻzbekcha yoki ruscha).

## 1. Boshlashdan oldin (har safar)
```bash
git fetch --depth 50 origin main
R=repos/IskandarArchemistryUz/kocha-profili-studiyasi
for n in $(gh api "$R/pulls?state=open" --jq '.[].number'); do echo "#$n $(gh api $R/pulls/$n --jq .title)"; gh api "$R/pulls/$n/files?per_page=100" --jq '.[].filename' | grep -v '^app/' | sed 's/^/   /'; done
```
`app/` roʻyxatdan chiqarilgan: u yigʻma natija (2-boʻlim), toʻqnashuvi 4-boʻlimdagi qayta yigʻish bilan hal boʻladi. Nega: busiz chiqishning ~⅔ qismi `app/` qatorlari va u har qadamda qayta oʻqiladi (11-boʻlim).
- Ochiq PR siz tegmoqchi boʻlgan faylni oʻzgartirayotgan boʻlsa — oʻsha fayllarga tegmang, egasiga ayting.
- Oʻz xizmatingizning holat hujjatini oʻqing: loyiha fayllarida `knowledge/claude/<xizmat>-holat.md` (Projects threadida — `/mnt/project-files/knowledge/claude/`). **Bitta xizmat — bitta holat hujjati:** ish tugaganda shu faylning ustidan yangilang, sanali yangi fayl ochmang. Tarkibi: nima saytda (qaysi PR), ochiq qarorlar, navbat. Kod, skript va maʼlumot fayllari loyihaga emas, repoga PR qilinadi. Nega: parallel chatlar bir-birining holatini shu hujjatlardan biladi; sanali fayllar koʻpaysa, qaysi biri eng yangisi ekani yoʻqoladi.

## 2. Kim nimaga egalik qiladi
| Xizmat | Fayllar |
|---|---|
| Master reja | `mr/src/core`, `mr/src/norms`, `mr/src/scene`, `mr/src/context`, `mr/src/ui` (umumiy UI dan tashqari) |
| Koʻchasoz | `mr/src/kochasoz`, `js/ks-*`, `js/kssim-*`, `tarmoq.html`, `kocha.html` |
| Joyshunos | `mr/src/joyshunos` |
| Bogʻshunos | `mr/src/bogshunos` |
| Render | `mr/src/render` |
| Chizmadon | `mr/src/chizmadon`, `mr/public/chizmadon` |
| Transport | `mr/src/transport` |
| Yershunos | `mr/public/yershunos` |
| Dizayn-kod | `dizaynkod*.html`, `js/dk-*` |
| Binokor | `mr/public/binokor*` |
| Server | `server/` |

Nega: bir vaqtda bir nechta chat ishlaydi. Har biri faqat oʻz papkasiga tegsa, PR lar toʻqnashmaydi va bitta xizmatning xatosi boshqasini buzmaydi.

**Umumiy fayllar — eng koʻp toʻqnashadi, faqat kerak boʻlsa va kam tegining:** `mr/src/i18n/*`, `mr/src/ui/style.css`, `mr/src/ui/ds2.css`, `css/ds2.css`, `mr/src/storage/*`, `mr/src/core/projctx.ts`, `mr/src/main.ts`, `js/i18n.js`, `js/home-i18n.js`, `index.html`, `narxlar*.html`, `.github/workflows/*`. `app/` — yigʻilgan natija, qoʻlda tahrirlanmaydi.

## 3. Ish tartibi
- `main` ga toʻgʻridan-toʻgʻri push yoʻq: shox → PR → CI → squash-merge. Bitta PR — bitta ish, bitta xizmat.
- `gh` GraphQL ishlamaydi — faqat REST: PR `gh api $R/pulls -f title=… -f head=… -f base=main -F body=@fayl`; birlashtirish `gh api -X PUT $R/pulls/N/merge -f merge_method=squash`; CI holati `gh api $R/commits/$SHA/check-runs`.
- Birlashtirish faqat: CI toʻliq yashil, `mergeable_state` = `clean`, egasi ishni tasdiqlagan.
- `mr/` oʻzgarsa: `cd mr && npm run build` va `app/` ni ham commit qiling (CI «app/ eskirgan» deb yiqiladi).

## 4. Toʻqnashuv boʻlsa (PR «dirty»)
```bash
git fetch --depth 50 origin main && git rebase origin/main
# lugʻatlar:            node mr/scripts/i18n-merge.mjs
# app/ (yigʻma natija):  git checkout origin/main -- app && (cd mr && npm run build) && git add app
GIT_EDITOR=true git rebase --continue
git push --force-with-lease=<shox>:<eski sha> origin <shox>
```
Boshqa chat oʻzgartirgan faylni «oʻzimniki» deb ustidan yozmang — ikkala tomonni saqlang yoki egasidan soʻrang.

## 5. Tarjima lugʻatlari
- `mr/src/i18n/strings.json` (`[uz, en, ru]`) va `mr/src/i18n/lang/{es,pt,fr,az,uk,tr,kk}.json` — **bitta kalit, bitta qator**.
- Tahrirdan keyin: `cd mr && node scripts/i18n-format.mjs` (aks holda `i18n_format` sinovi yiqiladi).
- Kalitlarni saralamang va tartibini oʻzgartirmang: `i18n/index.ts` teng uzunlikdagi andozalardan birinchisini oladi.

## 6. Beqaror sinovlar
CI yiqilsa, avval qaysi sinov ekanini koʻring. Quyidagilar sizning oʻzgarishingizsiz ham yiqiladi — faqat oʻsha ishni bir marta qayta ishga tushiring (`gh api -X POST $R/actions/jobs/<id>/rerun`):
- e2e 2: `kocha_regen`;
- e2e 4: `sayt.spec.ts` «Yershunos · istalgan hudud» (xarita kutishi);
- Joyshunos e2e — parallel oqimlarda sekinlikdan.

Nega: bu sinovlar tarmoq va xarita kutishiga bogʻliq, kod xatosi emas. Ularni «tuzatish» uchun oʻzgartirish boshqa xizmatning ishini buzadi. Qayta ishga tushirilgandan keyin «Darvoza» ni ham qayta ishga tushiring.

Boshqa xizmatning sinovini oʻzingiz «tuzatmang» — holatini oʻsha xizmat hujjatiga yozing va egasiga ayting.

## 7. Xizmatga xos
- **Master reja — etalon (06.12, egasi):** `mr/tests/unit/etalon.test.ts` har PR da yashil boʻlishi shart (`tests/fixtures/etalon/README.md`). Etalon raqami ataylab oʻzgarsa — `ETALON_WRITE=1` bilan `expected.json` oʻsha PR da yangilanadi va PR matnida «nega» yoziladi. `ui/` va `*sheet*` fayllarida toʻgʻridan-toʻgʻri `derive(` yoʻq — `deriveMemo(` (`snapshot_guard`).
- **Master reja — seksiya aniqligi (06.12):** `mr/tests/unit/seksiya_aniqlik.test.ts` — 111 seksiyali korpus, toʻsiq: aniqlik pasaymaydi va hech bir tekshiruv yomonlashmaydi (`mr/tests/fixtures/seksiya/README.md`). Generator (`sectionplan.ts`, `apartments.ts`, `aptplan.ts`, `seysmik.ts`) PR i yaxshilasa — `SEKSIYA_WRITE=1` bilan `aniqlik.expected.json` yangilanadi, PR matnida «X % → Y %».
- **Binokor:** manba — `mr/public/binokor*` (repo). `binokor.html` + `binokor/` — yangi sahifa (har modul alohida fayl, tarjima `binokor/lugat.js`); `binokor-toliq.html` — eski toʻliq muharrir, faqat egasida ochiladi. Modul yoki lugʻat oʻzgarsa `node scripts/binokor-belgi.mjs` (mr/ ichida). 3D dvigatel manbasi `tools/binokor/uch/`. Artifaktdan qayta yigʻilmaydi (`site_variant.py` ishlatilmasin — ustidan yozib yuboradi). Skriptlar tartibi muhim; `binokor_manba` va `binokor_yangi` sinovlari tekshiradi.

## 8. Yangi funksiya — avval qabul testi
1. Funksiya nima qilishi kerakligini qabul testi (birlik yoki E2E sinovi) sifatida yozing. Norma qoidasi boʻlsa — hujjat va band (`source`) hamda kutilgan `pass`/`fail` natija bilan.
2. Testni egasiga koʻrsating: u «shu kerakmi» degan savolga javob beradi.
3. Egasi tasdiqlagach — kod. Test kod bilan bitta PR da keladi.

Nega: uzoq sessiyada «ishlayapti» degan gapga emas, oldindan kelishilgan testga ishonamiz. Notoʻgʻri tushunilgan vazifa kod yozilishidan oldin ushlanadi.

## 9. Tekshiruvlar qayerda
- `REVIEW.md` — review da nima xato hisoblanadi va kim koʻradi.
- `.claude/settings.json` — taqiq qoidalari (sirlarni oʻqish, qaytarib boʻlmaydigan git buyruqlari, kutilgan natijalar) va Stop hook. PR dan oldin qoʻlda: `bash .claude/hooks/tekshir.sh`.
- `.github/workflows/darvoza.yml` — har PR da ishlaydi, `main` uchun majburiy tekshiruv.
- Projects threadlari `.claude/settings.json` ni oʻqimaydi: ularda taqiq qoidalari va hook ishlamaydi. Bu bosqichdagi qoidalarni oʻzingiz bajaring.

## 10. Hech qachon
- Maxfiy qiymatlar (kalit, parol, token, `.env`) — repoga ham, chatga ham. Nega: repo ochiq (public), chat esa transkriptda saqlanadi. `.env` ni oʻqish `.claude/settings.json` da taqiqlangan.
- Egasi soʻramagan funksiyani olib tashlash. Nega: foydalanuvchilar unga tayanadi, olib tashlash — mahsulot qarori.
- Boshqa chat ochgan PR ni yopish, uning shoxini oʻchirish yoki unga push qilish (egasi aniq aytmasa). Nega: u chat ishni davom ettirayotgan boʻlishi mumkin.

## 11. Token tejash
Har qadamda (har tool chaqiruvida) butun thread qayta oʻqiladi: sarf ≈ kontekst hajmi × qadamlar soni. Nega: loyiha sarfining ~96 % i keshdan qayta oʻqish; eng ogʻir threadlar — uzun, rasmga boy iteratsiyalar.

- Render, rasm, PDF sahifasi toʻliq oʻlchamda ochilmaydi. Umumiy koʻrinish uchun — eng uzun tomoni 800 px gacha nusxa yoki bir nechta rasm bitta kontakt-varaqda; toʻliq oʻlcham faqat aniq detal uchun, kesib (crop).
- Bir rasm thread davomida ikki marta ochilmaydi: koʻrilgani 1–2 qatorda yozib qoʻyiladi va keyin shu yozuvga tayaniladi.
- Katta fayl butunlay oʻqilmaydi: `grep`, `head`/`tail` yoki aniq qator oraligʻi. Oʻzgarmagan fayl qayta oʻqilmaydi.
- `npm run build`, sinovlar, `tekshir.sh` chiqishi konsolga 20 qatordan oshmaydi: toʻliq log faylga (`> /tmp/run.log 2>&1; tail -n 20 /tmp/run.log`), konsolga — nechta oʻtdi / yiqildi va birinchi xato.
- Bogʻliq boʻlmagan buyruqlar bitta chaqiruvda. Har mayda tahrirdan keyin toʻliq tekshiruv qilinmaydi: tahrirlar yigʻiladi va bir marta tekshiriladi.
- Bir yondashuv 3 marta ishlamasa — toʻxtang, holatni qisqa yozing, egasidan soʻrang.
- Bitta thread — bitta ish. Ish tugaganda, kontekst avtomatik siqila boshlaganda yoki egasi «handoff» desa: oʻz xizmatingizning holat hujjatini (1-boʻlim) yangilang, unga «sinalgan va ishlamagan» qatorini ham qoʻshing, va yangi thread ochishni tavsiya qiling.
- Yangi thread holat hujjatidan boshlanadi. Repo qayta toʻliq skanerlanmaydi — faqat ishga kerakli fayllar ochiladi.
