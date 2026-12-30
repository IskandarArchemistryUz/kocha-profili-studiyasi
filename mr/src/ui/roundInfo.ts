import type { Lang } from '../i18n';
import type { RoundIssue } from '../scene/streets3d';
import type { RoundTransit } from '../core/doc';

interface Captions {
  label: string; modes: Record<RoundTransit, string>; issue: Record<RoundIssue, string>;
}

const labels = (label: string, auto: string, through: string, turn: string, around: string,
  space: string, crossing: string, radius: string, pair: string, ambiguous: string, sweep: string): Captions => ({
  label, modes: { auto, through, turn, around }, issue: { space, crossing, radius, pair, ambiguous, sweep },
});

export const roundInfo: Record<Lang, Captions> = {
  uz: labels('Markaziy yoʻlak', 'Avtomatik', 'Toʻgʻri oʻtish', 'Burilib oʻtish', 'Markazni yopish',
    'Aylanma uchun joy tor', 'Veloyoʻlak ulanishini tekshiring', 'Burilish radiusi yetarli emas',
    'Mos davom topilmadi', 'Bir nechta yoʻnalish mos keladi', 'Avtobus tasmaga sigʻmasligi mumkin'),
  en: labels('Median transit', 'Automatic', 'Straight through', 'Curved crossing', 'Keep island closed',
    'Limited space for roundabout', 'Check cycle connection', 'Insufficient turning radius',
    'No matching transit lane', 'Multiple possible routes', 'Bus may exceed lane width'),
  ru: labels('Полоса по центру', 'Автоматически', 'Прямо', 'С поворотом', 'Закрыть центр',
    'Мало места для кольца', 'Проверьте стык велодорожек', 'Недостаточный радиус поворота',
    'Нет подходящей полосы', 'Несколько возможных направлений', 'Автобусу может не хватить полосы'),
  uk: labels('Центральна смуга', 'Автоматично', 'Прямо', 'З поворотом', 'Закрити центр',
    'Мало місця для кільця', 'Перевірте стик велодоріжок', 'Замалий радіус повороту',
    'Немає відповідної смуги', 'Кілька можливих напрямків', 'Автобусу може не вистачити смуги'),
  tr: labels('Orta şerit', 'Otomatik', 'Düz geçiş', 'Virajlı geçiş', 'Merkezi kapat',
    'Kavşak için alan dar', 'Bisiklet yolu bağlantısını kontrol edin', 'Dönüş yarıçapı yetersiz',
    'Uygun şerit bulunamadı', 'Birden fazla olası yön', 'Otobüs şeride sığmayabilir'),
  az: labels('Orta zolaq', 'Avtomatik', 'Düz keçid', 'Döngəli keçid', 'Mərkəzi bağla',
    'Dairə üçün yer azdır', 'Velosiped yolunun bağlantısını yoxlayın', 'Dönmə radiusu kifayət deyil',
    'Uyğun zolaq tapılmadı', 'Bir neçə istiqamət mümkündür', 'Avtobus zolağa sığmaya bilər'),
  kk: labels('Ортаңғы жолақ', 'Автоматты', 'Тікелей', 'Бұрылыспен', 'Ортасын жабу',
    'Айналмаға орын аз', 'Веложолдың түйісуін тексеріңіз', 'Бұрылу радиусы жеткіліксіз',
    'Сәйкес жолақ жоқ', 'Бірнеше бағыт бар', 'Автобус жолаққа сыймауы мүмкін'),
  es: labels('Carril central', 'Automático', 'Paso recto', 'Paso en curva', 'Cerrar el centro',
    'Poco espacio para la rotonda', 'Revisar la conexión ciclista', 'Radio de giro insuficiente',
    'No hay carril compatible', 'Varias rutas posibles', 'El bus podría exceder el carril'),
  pt: labels('Faixa central', 'Automático', 'Passagem reta', 'Passagem em curva', 'Fechar o centro',
    'Pouco espaço para a rotatória', 'Verifique a ligação da ciclovia', 'Raio de giro insuficiente',
    'Não há faixa compatível', 'Há várias rotas possíveis', 'O ônibus pode sair da faixa'),
  fr: labels('Voie centrale', 'Automatique', 'Tout droit', 'En courbe', 'Fermer le centre',
    'Peu de place pour le giratoire', 'Vérifier la piste cyclable', 'Rayon de giration insuffisant',
    'Aucune voie compatible', 'Plusieurs trajets possibles', 'Le bus risque de déborder de sa voie'),
};

/** Faqat eskizdagi navbat. Vaqtlar va haqiqiy svetofor dasturi hisoblanmaydi. */
export const priorityLabels: Record<Lang, [string,string,string,string,string]> = {
  uz: ['Ustuvorlik eskizi', 'Oddiy harakat', 'Kesishuvni boʻshatish', 'Faqat markaziy transport', 'Transport chiqishini kutish'],
  ru: ['Схема приоритета', 'Обычное движение', 'Освобождение пути', 'Только транспорт по центру', 'Ожидание выезда'],
  uk: ['Схема пріоритету', 'Звичайний рух', 'Звільнити перетин', 'Лише центральна смуга', 'Очікування виїзду'],
  en: ['Priority preview', 'Normal traffic', 'Clear the crossing', 'Median transit only', 'Wait for transit to exit'],
  tr: ['Öncelik taslağı', 'Normal trafik', 'Geçişi boşalt', 'Yalnız orta şerit', 'Çıkışı bekle'],
  az: ['Üstünlük sxemi', 'Adi hərəkət', 'Keçidi boşalt', 'Yalnız orta zolaq', 'Çıxışı gözlə'],
  kk: ['Басымдық сұлбасы', 'Қалыпты қозғалыс', 'Қиылысты босату', 'Тек ортаңғы жолақ', 'Шығуды күту'],
  es: ['Vista de prioridad', 'Tráfico normal', 'Despejar el cruce', 'Solo transporte central', 'Esperar la salida'],
  pt: ['Prévia da prioridade', 'Trânsito normal', 'Liberar o cruzamento', 'Só transporte central', 'Aguardar a saída'],
  fr: ['Aperçu des priorités', 'Trafic normal', 'Libérer la traversée', 'Transport axial seul', 'Attendre la sortie'],
};
