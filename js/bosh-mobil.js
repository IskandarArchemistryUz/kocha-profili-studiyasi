/* Bosh sahifaning ixcham ko‘rinishi. Media sharti CSS bilan bir xil. */
(function () {
  'use strict';
  const byId = id => document.getElementById(id);
  const small = matchMedia(byId('mobileCss').media);
  const links = byId('phoneLinks'), tools = byId('phoneTools');
  const install = byId('ornat'), theme = byId('phoneTheme');

  function wide() {
    const template = byId('wideScripts');
    if (!template) return;
    document.querySelectorAll('.lavha video[data-poster]').forEach(v => { v.poster = v.dataset.poster; });
    document.querySelectorAll('.ren [data-cmp] img[data-src]').forEach(img => { img.src = img.dataset.src; });
    // Chizma modullari bir-biriga bogʻliq. Shu tartibda, faqat bir marta ishga tushadi.
    for (const node of template.content.querySelectorAll('script')) {
      const script = document.createElement('script');
      script.async = false;
      script.src = node.src;
      document.head.append(script);
    }
    template.remove();
  }

  function resize() {
    if (links.open) links.close();
    if (tools.open) tools.close();
    const sample = byId('ctaNamuna').firstElementChild;
    const label = small.matches ? 'Namunani koʻrish' : 'Namuna';
    sample.dataset.t = label;
    sample.textContent = window.ALT ? window.ALT(label) : label;
    if (small.matches) {
      document.querySelectorAll('.lavha video').forEach(v => v.pause());
      if (install) links.append(install);
    } else {
      if (install) document.querySelector('.hero5 .hz').append(install);
      wide();
    }
  }

  // Xizmat nomlari va havolalari uchun asosiy sahifadagi yagona roʻyxat ishlatiladi.
  byId('phoneServices').onclick = () => {
    const nav = tools.querySelector('nav');
    nav.replaceChildren();
    for (const item of document.querySelectorAll('.xg a.xk')) {
      const a = document.createElement('a');
      a.href = item.href;
      a.textContent = item.querySelector('b').textContent;
      a.append(byId('phoneServices').lastElementChild.cloneNode(true));
      nav.append(a);
    }
    tools.showModal();
  };
  byId('phoneMenu').onclick = () => {
    theme.checked = document.documentElement.dataset.theme === 'dark';
    links.showModal();
  };
  if (install) install.addEventListener('click', () => links.close());
  theme.onchange = () => byId('themeBtn').click();
  for (const sheet of [links, tools]) {
    sheet.addEventListener('click', e => {
      if (e.target.closest('a')) sheet.close();
      if (e.target !== sheet) return;
      const r = sheet.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) sheet.close();
    });
  }
  if (byId('oldNote').hidden) byId('phoneOld').remove();
  resize();
  if (small.addEventListener) small.addEventListener('change', resize);
  else small.addListener(resize);
})();
