# Yershunos · aloqalar (shahar tizimlari) va mahalla chegaralari — hisob skriptlari

Manba: OpenStreetMap © mualliflari (ODbL), Geofabrik `uzbekistan-261129.osm.pbf` (30.11.2026, 126 MB, egasi yuklagan; repoda yoʻq — `D:\Work\Claude_Archemistry_Lab\yershunos-aloqa\`). Repo ildizidan ishga tushiriladi.

| Fayl | Nima qiladi |
|---|---|
| `yol.py <pbf>` | Yoʻl grafi (motorway…residential, faqat Oʻzbekiston hududi, qoʻshni davlat orqali tranzit yoʻq) → 188 tugun (Toshkent shahri — bitta) orasidagi qatnov vaqti, daqiqa → `vaqt.json`. Tezliklar va nuqta tanlash — fayl boshida. ~100 s, ~3 GB RAM |
| `tizim.py` | `vaqt.json` dan shahar tizimlarini chop etadi (sahifadagi `aloqa.js` bilan bir xil qoidalar) — tekshirish uchun |
| `mahalla_geo.py <pbf> <uzb_birliklar.geojson> <chiqish>` | OSM mahalla chegaralari (admin_level=10) → `mr/public/yershunos/mahalla_osm.geojson` (419 ta, soddalashtirilgan ~15 m, birlik bilan) |
| `mahalla_osm.py <pbf>` | OSM dagi tumandan kichik chegaralar (admin_level 8/9/10, place=neighbourhood/village/hamlet…) qaysi birlikka tushishi → `mahalla_osm.json` |

Sahifaga: `vaqt.json` → `mr/public/yershunos/aloqa_vaqt.json` (butun daqiqa; `n` nomlar, `pt` nuqtalar, `d` matritsa).

Tekshiruv (30.11): Toshkent → Samarqand 248 daq, → Fargʻona 250, → Andijon 270, → Nukus 858; Samarqand → Buxoro 224; Baxmal → Jizzax 55. Soʻx anklavi yoʻlga 33 km «sakrab» ulangan (Tojikiston orqali yoʻl hisobga olinmagan).

Mahalla (30.11): OSM da mahalla darajasidagi chegaralar (admin_level=10) faqat 13 birlikda — Namangan sh. 118, Andijon sh. 90, Fargʻona sh. 72, Qumqoʻrgʻon 61, Margʻilon sh. 56, qolganlari 1–7 ta. admin_level=8 (QFY) — 15 birlikda 46 ta. place=village/hamlet poligonlari — aholi punkti chegarasi, mahalla emas. Xulosa: OSM respublika boʻyicha mahalla qatlami uchun yetarli emas.
