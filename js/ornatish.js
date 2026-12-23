/* Archemistry Lab — saytni ilova sifatida oʻrnatish (23.12). Doʻkonsiz va .exe siz: oʻrnatishni brauzerning oʻzi bajaradi, shuning uchun Windows ogohlantirishi chiqmaydi.
   Chrome, Edge, Android: brauzer oynasi (beforeinstallprompt). iPhone, iPad, Mac Safari: ikki qadam rasm bilan koʻrsatiladi. Oʻrnatilgan oynada tugma chiqmaydi. */
(function () {
  'use strict';
  var joy = document.querySelector('.hero5 .hz'); if (!joy) return;
  var mos = function (q) { return !!(window.matchMedia && matchMedia(q).matches); };
  if (mos('(display-mode: standalone)') || navigator.standalone) return;
  /* [tel, kompyuter, oʻrnatildi, yopish, ulashish, bosh ekranga, manzil belgisi, oʻrnatish, Fayl, Dockka, ichki brauzer, boshqa brauzer] */
  var T = {
    uz: ['Telefonga oʻrnatish', 'Kompyuterga oʻrnatish', 'Oʻrnatildi', 'Yopish', '«Ulashish» tugmasini bosing', '«Add to Home Screen» yoki «На экран „Домой“»ni tanlang', 'Manzil qatoridagi shu belgini bosing', '«Oʻrnatish»ni tanlang', 'Yuqoridagi «File» menyusini oching', '«Add to Dock»ni tanlang', 'Sahifani Safari yoki Chrome da oching', 'Sahifani Edge yoki Chrome da oching'],
    en: ['Install on your phone', 'Install on your computer', 'Installed', 'Close', 'Tap Share', 'Choose “Add to Home Screen”', 'Click this icon in the address bar', 'Choose “Install”', 'Open the File menu', 'Choose “Add to Dock”', 'Open this page in Safari or Chrome', 'Open this page in Edge or Chrome'],
    ru: ['Установить на телефон', 'Установить на компьютер', 'Установлено', 'Закрыть', 'Нажмите «Поделиться»', 'Выберите «На экран „Домой“»', 'Нажмите этот значок в адресной строке', 'Выберите «Установить»', 'Откройте меню «Файл»', 'Выберите «Добавить в Dock»', 'Откройте страницу в Safari или Chrome', 'Откройте страницу в Edge или Chrome'],
    es: ['Instalar en el teléfono', 'Instalar en el ordenador', 'Instalada', 'Cerrar', 'Toca Compartir', 'Elige «Añadir a pantalla de inicio»', 'Haz clic en este icono de la barra de direcciones', 'Elige «Instalar»', 'Abre el menú Archivo', 'Elige «Añadir al Dock»', 'Abre esta página en Safari o Chrome', 'Abre esta página en Edge o Chrome'],
    pt: ['Instalar no telemóvel', 'Instalar no computador', 'Instalado', 'Fechar', 'Toque em Partilhar', 'Escolha “Adicionar ao ecrã principal”', 'Clique neste ícone na barra de endereço', 'Escolha “Instalar”', 'Abra o menu Ficheiro', 'Escolha “Adicionar à Dock”', 'Abra esta página no Safari ou no Chrome', 'Abra esta página no Edge ou no Chrome'],
    fr: ['Installer sur le téléphone', 'Installer sur l’ordinateur', 'Installée', 'Fermer', 'Touchez Partager', 'Choisissez « Sur l’écran d’accueil »', 'Cliquez sur cette icône dans la barre d’adresse', 'Choisissez « Installer »', 'Ouvrez le menu Fichier', 'Choisissez « Ajouter au Dock »', 'Ouvrez cette page dans Safari ou Chrome', 'Ouvrez cette page dans Edge ou Chrome'],
    az: ['Telefona quraşdır', 'Kompüterə quraşdır', 'Quraşdırıldı', 'Bağla', '«Paylaş» düyməsinə toxunun', '«Add to Home Screen» seçin', 'Ünvan sətrindəki bu nişana klikləyin', '«Quraşdır» seçin', '«File» menyusunu açın', '«Add to Dock» seçin', 'Səhifəni Safari və ya Chrome-da açın', 'Səhifəni Edge və ya Chrome-da açın'],
    uk: ['Встановити на телефон', 'Встановити на комп’ютер', 'Встановлено', 'Закрити', 'Натисніть «Поширити»', 'Виберіть «На початковий екран»', 'Натисніть цей значок в адресному рядку', 'Виберіть «Встановити»', 'Відкрийте меню «Файл»', 'Виберіть «Додати в Dock»', 'Відкрийте сторінку в Safari або Chrome', 'Відкрийте сторінку в Edge або Chrome'],
    tr: ['Telefona yükle', 'Bilgisayara yükle', 'Yüklendi', 'Kapat', 'Paylaş düğmesine dokunun', '“Ana Ekrana Ekle”yi seçin', 'Adres çubuğundaki bu simgeye tıklayın', '“Yükle”yi seçin', 'Dosya menüsünü açın', '“Dock’a Ekle”yi seçin', 'Sayfayı Safari veya Chrome’da açın', 'Sayfayı Edge veya Chrome’da açın'],
    kk: ['Телефонға орнату', 'Компьютерге орнату', 'Орнатылды', 'Жабу', '«Бөлісу» түймесін басыңыз', '«На экран „Домой“» дегенді таңдаңыз', 'Мекенжай жолындағы осы белгішені басыңыз', '«Орнату» дегенді таңдаңыз', '«Файл» мәзірін ашыңыз', '«Добавить в Dock» дегенді таңдаңыз', 'Бетті Safari немесе Chrome-да ашыңыз', 'Бетті Edge немесе Chrome-да ашыңыз']
  };
  var IK = {
    tush: '<path d="M12 4v11"/><path d="m7.5 11 4.5 4.5 4.5-4.5"/><path d="M5 20h14"/>', ok: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    ulash: '<path d="M12 15V3.5"/><path d="M8.3 7 12 3.3 15.700 7"/><path d="M8 10.500H6.500v10h11v-10H16"/>', qosh: '<rect x="4" y="4" width="16" height="16" rx="4.500"/><path d="M12 8.500v7M8.500 12h7"/>',
    ekran: '<path d="M13 4H4.500v12h15v-4"/><path d="M9 20h6M12 16v4"/><path d="M17.500 3v6"/><path d="M15 6.800 17.500 9.300 20 6.800"/>', fayl: '<path d="M6 3.500h8l4 4v13H6z"/><path d="M14 3.500v4h4"/>', dunyo: '<circle cx="12" cy="12" r="8.500"/><path d="M3.500 12h17M12 3.500c3 3 3 14 0 17M12 3.500c-3 3-3 14 0 17"/>'
  };
  var svg = function (k) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + IK[k] + '</svg>'; };
  var ua = navigator.userAgent, ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1), tel = ios || /Android/.test(ua);
  var ichki = /Telegram|Instagram|FBAN|FBAV|Line\//.test(ua) || (ios && !/Safari\//.test(ua)), firefox = /Firefox\//.test(ua), safari = !ios && /Macintosh/.test(ua) && /Version\/\d+.*Safari\//.test(ua);
  var t = function (i) { return (T[document.documentElement.lang] || T.en)[i]; };
  var taklif = null, bor = false, varaq = null;

  var b = document.createElement('button'); b.type = 'button'; b.id = 'ornat'; b.className = 'ornat';
  function yoz() { b.innerHTML = svg(bor ? 'ok' : 'tush') + '<span></span>'; b.lastChild.textContent = t(bor ? 2 : tel ? 0 : 1); b.disabled = bor; }
  function qadamlar() {
    if (ichki) return [['dunyo', 10]];
    if (ios) return [['ulash', 4], ['qosh', 5]];
    if (safari) return [['fayl', 8], ['qosh', 9]];
    if (firefox) return [['dunyo', 11]];
    return [['ekran', 6], ['tush', 7]];
  }
  function yop() { if (!varaq) return; var v = varaq; varaq = null; v.close(); v.remove(); b.focus(); }
  function och() {
    if (varaq) return; varaq = document.createElement('dialog'); varaq.className = 'ornat-v'; varaq.setAttribute('aria-label', t(tel ? 0 : 1));
    var ol = document.createElement('ol');
    qadamlar().forEach(function (q) { var li = document.createElement('li'); li.innerHTML = '<i>' + svg(q[0]) + '</i><span></span>'; li.lastChild.textContent = t(q[1]); ol.append(li); });
    var x = document.createElement('button'); x.type = 'button'; x.className = 'ornat-x'; x.textContent = t(3); x.addEventListener('click', yop);
    varaq.append(ol, x); varaq.addEventListener('cancel', function (e) { e.preventDefault(); yop(); });
    varaq.addEventListener('click', function (e) { if (e.target === varaq) yop(); });
    document.body.append(varaq); varaq.showModal();
  }
  b.addEventListener('click', function () {
    if (!taklif) { och(); return; }
    var q = taklif; taklif = null; q.prompt(); q.userChoice.then(function (r) { if (r.outcome === 'accepted') { bor = true; yoz(); } });
  });
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); taklif = e; });
  window.addEventListener('appinstalled', function () { bor = true; yoz(); yop(); });
  new MutationObserver(yoz).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  yoz(); joy.append(b);
})();
