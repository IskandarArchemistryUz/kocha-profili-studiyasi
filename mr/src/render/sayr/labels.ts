import { getLang } from '../../i18n';

export function tx(uz: string, en: string, ru: string) {
  return getLang() === 'uz' ? uz : getLang() === 'ru' ? ru : en;
}
export function label(k: string): string {
  const names:Record<string, [string,string,string]> = {
    balkon:['Balkon','Balcony','Балкон'],hovli:['Hovli','Courtyard','Двор'],kirish:['Kirish','Entrance','Вход'],
    dron:['Tomlar','Rooftops','Крыши'],detal:['Fasad','Facade','Фасад'],kocha:['Koʻcha','Street','Улица'],
    qush:['Umumiy koʻrinish','Overview','Общий вид'],ichkari:['Xona','Interior','Комната'],kech:['Oqshom','Evening','Вечер'],tun:['Tun','Night','Ночь'],
    image:['Tasvir','Image','Изображение'],loop:['Takror','Loop','Цикл'],flight:['Parvoz','Flight','Перелёт'],
    geometry:['Bino konturini tekshiring','Check building outlines','Проверьте контуры зданий'],
    scale:['Odamlar oʻlchamini tekshiring','Check the scale of people','Проверьте масштаб людей'],
    start:['Birinchi kadr farqli','First frame differs','Отличается первый кадр'],
    end:['Oxirgi kadr farqli','Last frame differs','Отличается последний кадр'],
    format:['Oʻlcham mos emas','Unexpected dimensions','Размер не совпадает'],
    duration:['Davomiylik farqli','Unexpected duration','Длительность отличается'],
    decode:['Video ochilmadi','Video unreadable','Видео не открывается'],
    cut:['Keskin oʻtish','Abrupt change','Резкий переход'],freeze:['Harakat juda kam','Little movement','Мало движения'],
    quote:['Hisob mos kelmadi. Qayta hisoblang.','Price mismatch. Get a new quote.','Цена не совпала. Обновите расчёт.'],
    failed:['Ish bajarilmadi. Shu boʻlak uchun qayta hisoblang.','Job failed. Get a new quote for this part.','Задание не выполнено. Пересчитайте эту часть.'],
    ratio:['16∶9 nisbatdagi rasm kerak','A 16∶9 image is required','Нужно изображение 16∶9'],
    'http-403':['Faqat loyiha egasi uchun','Owner access required','Только для владельца'],
    'http-401':['Hisobga qayta kiring','Sign in again','Войдите ещё раз'],
    'http-404':['Sayr xizmati ulanmagan','Tour service is not connected','Сервис тура не подключён'],
    'http-503':['Xizmat vaqtincha ishlamayapti','Service temporarily unavailable','Сервис временно недоступен'],
    'http-429':['Birozdan keyin davom eting','Try again shortly','Повторите чуть позже'],
    'http-409':['Narx yoki vazifa oʻzgargan. Hisobni yangilang.','Price or job changed. Refresh the quote.','Изменилась цена или задание. Обновите расчёт.'],
    'http-402':['Ajratilgan mablagʻ yetmadi','Budget exceeded','Недостаточный бюджет'],
    'http-400':['Soʻrov qabul qilinmadi','Request rejected','Запрос отклонён'],
    'http-410':['Hisob muddati tugadi','Quote expired','Расчёт устарел'],
    busy:['Bu loyiha boshqa oynada ishlanmoqda','Already running in another tab','Проект уже обрабатывается в другой вкладке'],
    uncertain:['Buyurtma holati aniqlanmadi. Tarixni tekshiring. «Davom etish» avvalgi buyurtmani tekshiradi.','Submission unconfirmed. Check history. Resume checks the same job.','Статус неизвестен. Проверьте историю. «Продолжить» проверит то же задание.'],
    locks:['Sayr uchun xavfsiz HTTPS ulanishi va zamonaviy brauzer kerak.','Use a modern browser over HTTPS.','Откройте страницу в современном браузере через HTTPS.'],
    stale:['Sayr boshqa oynada oʻzgardi. Yopib, qayta oching.','Tour changed in another tab. Close and reopen.','Тур изменён в другой вкладке. Закройте и откройте снова.'],
    changed:['Loyiha oʻzgargan. Bu sayr avval tasdiqlangan kadrlar bilan davom etadi.','Project changed. This tour uses the previously approved frames.','Проект изменился. Тур использует ранее подтверждённые кадры.'],
    export:['Videolarni birlashtirib boʻlmadi. Kadr oʻlchami va H.264 formatini tekshiring.','Cannot join clips. Check dimensions and H.264 encoding.','Проверьте размер видео и формат H.264.'],
    local:['400 MB gacha boʻlgan MP4 videoni tanlang.','Choose a playable MP4 up to 400 MB.','Выберите видео MP4 до 400 МБ.'],
    length:['Video tanlangan rakurslarga mos kelmadi. Har bir rakurs 6, 6,4 yoki 7 soniya boʻlishi kerak.','The video must match the selected views at 6, 6.4 or 7 seconds per view.','Видео должно соответствовать выбранным ракурсам по 6, 6,4 или 7 секунд.'],
  };
  return names[k] ? tx(...names[k]) : tx('Ulanishni tekshirib, davom eting.','Check your connection and resume.','Проверьте соединение и продолжите.');
}
