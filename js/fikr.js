/* Archemistry Lab — fikr-mulohaza, xato haqida xabar, egasi rejimi, tashrif statistikasi.
   (27.10.2026: beta davri yopildi — donat, sariq qator va soʻrovnoma kodi bilan yuklash cheklovi olib tashlandi; pullik qism — tanga, ilovada.)
   Sozlash: faqat quyidagi CFG qiymatlarini toʻldiring. Boʻsh qolgan tugma koʻrinmaydi. */
(function(){
var CFG={
  owner:'d334a182444e562a7b7793445d07de9716924308b1887db6b15452f719ab5560', // egasi kaliti (SHA-256)
  tg:'https://t.me/+OGltk-ZVMVQ3NzBi',            // fikr-mulohaza guruhi
  form:'https://forms.gle/7rrP3FyPdUSa6ULC9',          // Google Form havolasi
  goat:'archemistry'           // GoatCounter kodi, masalan: 'archemistry' (archemistry.goatcounter.com)
};
window.KPS_FIKR=CFG;
var ERR=[];try{ERR=JSON.parse(sessionStorage.getItem('kps_errs')||'[]');}catch(e){}
function keep(m){ERR.push({t:new Date().toISOString().slice(11,19),m:String(m).slice(0,300),p:location.pathname.split('/').pop()+location.hash});ERR=ERR.slice(-8);try{sessionStorage.setItem('kps_errs',JSON.stringify(ERR));}catch(e){}var d=document.getElementById('kbDot');if(d)d.hidden=false;}
window.addEventListener('error',function(e){keep((e.message||'xato')+(e.filename?' @'+e.filename.split('/').pop()+':'+e.lineno:''));});
window.addEventListener('unhandledrejection',function(e){keep('promise: '+(e.reason&&e.reason.message||e.reason));});
function info(){var n=navigator;return ['Sahifa: '+location.href,'Til: '+(localStorage.getItem('kps_lang')||'uz'),'Brauzer: '+n.userAgent,'Ekran: '+screen.width+'×'+screen.height+' · oyna '+innerWidth+'×'+innerHeight,'Vaqt: '+new Date().toLocaleString()].concat(ERR.length?['Xatolar:'].concat(ERR.map(function(x){return '  '+x.t+' '+x.p+' — '+x.m;})):['Xatolar: yoʻq']).join('\n');}
function css(){var s=document.createElement('style');s.textContent=
'#kbBtn{position:fixed;right:16px;bottom:16px;z-index:9000;height:36px;padding:0 14px;border-radius:18px;border:1px solid #141414;background:#141414;color:#f4f3ef;font:500 12px/34px "IBM Plex Mono",monospace;letter-spacing:.06em;cursor:pointer;box-shadow:0 2px 10px rgba(0,0,0,.18)}'+
'#kbBtn.c{right:12px;bottom:12px;width:34px;height:34px;padding:0;font:600 16px/32px Archivo,sans-serif;opacity:.82}#kbBtn.c:hover{opacity:1}#kbBtn.c #kbDot{position:absolute;top:2px;right:2px;margin:0}#kbBtn:hover{background:#2b2b2b}#kbDot{display:inline-block;width:7px;height:7px;border-radius:50%;background:#e5484d;margin-left:7px;vertical-align:1px}#kbDot[hidden]{display:none}'+
'#kbPn{position:fixed;right:14px;bottom:62px;z-index:9001;width:320px;max-width:calc(100vw - 28px);max-height:calc(100vh - 90px);overflow:auto;box-sizing:border-box;display:flex;flex-direction:column;gap:12px;padding:16px;border-radius:18px;background:var(--surface,#fff);color:var(--ink,#141414);box-shadow:0 0 0 1px var(--hairline,var(--hl,var(--sd-l,rgba(20,20,20,.13))));font:14px/1.45 Archivo,system-ui,sans-serif}'+
'#kbPn[hidden],#kbPn [hidden]{display:none}#kbPn .h{display:flex;align-items:center;justify-content:space-between;margin:-4px -6px -2px 0}#kbPn .h b{font-size:17px;font-weight:700;letter-spacing:-.015em}'+
'#kbPn textarea{width:100%;box-sizing:border-box;height:104px;padding:11px 12px;border:0;border-radius:12px;background:var(--fill,#f2f1ed);color:inherit;font:inherit;resize:vertical}#kbPn .n{margin:0;font-size:12.5px;color:var(--muted,#6b6965)}'+
'#kbPn .o{display:flex;align-items:center;gap:2px}#kbPn .i{display:inline-grid;place-items:center;width:40px;height:40px;padding:0;border:0;border-radius:12px;background:transparent;color:inherit;cursor:pointer;transition:background .2s}#kbPn .i:hover{background:var(--fill,#f2f1ed)}#kbPn .i[aria-pressed=true]{background:var(--ink,#141414);color:var(--surface,#fff)}'+
'#kbPn .p{height:40px;margin-left:auto;padding:0 16px;border:0;border-radius:12px;background:var(--ink,#141414);color:var(--surface,#fff);font:600 14px/1 Archivo,system-ui,sans-serif;white-space:nowrap;cursor:pointer}#kbPn svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}#kbPn :focus-visible{outline:2px solid var(--ink,#141414);outline-offset:2px}'+
'#kbToast{position:fixed;left:50%;bottom:20px;transform:translateX(-50%);z-index:9400;background:#141414;color:#f4f3ef;padding:8px 14px;border-radius:8px;font:13px "IBM Plex Sans",sans-serif}'+
'@media print{#kbBtn,#kbPn{display:none!important}}';document.head.appendChild(s);}
function ui(){css();
  /* sahifaning oʻz «Fikr» tugmasi boʻlsa ([data-kb-own]) — suzuvchi tugma chiqmaydi; panel KPS_openPanel() orqali ochiladi */
  var own=!!document.querySelector('[data-kb-own]');
  var home=/(^|\/)(index\.html)?$/.test(location.pathname);var b=document.createElement('button');b.id='kbBtn';b.type='button';b.title='Fikr bildirish · xato haqida xabar';if(!home)b.className='c';b.setAttribute('aria-label',L('Fikr bildirish'));b.innerHTML=(home?L('Fikr bildirish'):'<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="vertical-align:-3px"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/></svg>')+'<span id="kbDot"'+(ERR.length?'':' hidden')+'></span>';if(own)b.hidden=true;document.body.appendChild(b);
  var p=document.createElement('div');p.id='kbPn';p.hidden=true;
  var ik=function(d){return '<svg viewBox="0 0 24 24" aria-hidden="true">'+d+'</svg>';};
  var tugma=function(id,t,d,x){return '<button type="button" class="i" id="'+id+'" aria-label="'+t+'" title="'+t+'"'+(x||'')+'>'+ik(d)+'</button>';};
  p.setAttribute('role','dialog');p.setAttribute('aria-label',L('Fikr bildirish'));
  p.innerHTML='<div class="h"><b>'+L('Fikr bildirish')+'</b>'+tugma('kbX',L('Yopish'),'<path d="M6 6l12 12M18 6L6 18"/>')+'</div>'+
   '<textarea id="kbTxt" aria-label="'+L('Fikr va taklif')+'" placeholder="'+L('Nima yoqdi, nima yetishmayapti, nima noqulay?')+'"></textarea>'+
   '<p class="n" id="kbIz" hidden>'+L('Tugma sahifa, brauzer va soʻnggi xatolar haqidagi texnik maʼlumotni matnga qoʻshadi — shaxsiy maʼlumot yuborilmaydi.')+'</p>'+
   '<div class="o">'+tugma('kbBug',L('Xato maʼlumotini qoʻshish'),'<path d="M12 4l9 16H3zM12 10v4.5M12 17.4v.1"/>',' aria-pressed="false"')+
   tugma('kbCp',L('Matnni nusxalash'),'<rect x="9" y="9" width="11" height="11" rx="2.5"/><path d="M15 9V6.5A2.5 2.5 0 0 0 12.5 4h-6A2.5 2.5 0 0 0 4 6.5v6A2.5 2.5 0 0 0 6.5 15H9"/>')+
   (CFG.form?'<a class="i" href="'+CFG.form+'" target="_blank" rel="noopener" aria-label="'+L('Batafsil soʻrovnoma (Google Form)')+'" title="'+L('Batafsil soʻrovnoma (Google Form)')+'">'+ik('<path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01"/>')+'</a>':'')+
   (CFG.tg?'<button type="button" class="p" id="kbTg">'+L('Telegramda yuborish')+'</button>':'')+'</div>';
  document.body.appendChild(p);
  var T=function(){return document.getElementById('kbTxt');};
  var och=function(q){p.hidden=!q;b.setAttribute('aria-expanded',String(q));if(q&&matchMedia('(hover:hover)').matches)T().focus();};
  b.onclick=function(){och(p.hidden);};document.getElementById('kbX').onclick=function(){och(false);b.focus();};
  p.addEventListener('keydown',function(e){if(e.key==='Escape'){e.stopPropagation();och(false);b.focus();}});
  function copy(t,ok){(navigator.clipboard?navigator.clipboard.writeText(t):Promise.reject()).then(ok,function(){T().select();try{document.execCommand('copy');}catch(e){}ok();});}
  /* texnik maʼlumot — bosilsa qoʻshiladi, yana bosilsa olinadi; nima yuborilishi shu payt yoziladi */
  document.getElementById('kbBug').onclick=function(){var t=T(),y=this.getAttribute('aria-pressed')!=='true',k=t.value.indexOf('— texnik —');
    if(y)t.value=(t.value?t.value+'\n\n':'')+'— texnik —\n'+info();else if(k>=0)t.value=t.value.slice(0,k).replace(/\s+$/,'');
    this.setAttribute('aria-pressed',String(y));document.getElementById('kbIz').hidden=!y;};
  document.getElementById('kbCp').onclick=function(){copy(T().value||info(),function(){toast(L('Nusxalandi ✓'));});};
  window.KPS_openPanel=function(sec){och(true);var el=sec&&document.getElementById(sec);if(el)el.scrollIntoView({block:'nearest'});};
  var tg=document.getElementById('kbTg');if(tg)tg.onclick=function(){copy(T().value||info(),function(){window.open(CFG.tg,'_blank','noopener');});toast(L('Matn nusxalandi — Telegramda joylang (Ctrl+V)'));};
}
/* ---- egasi rejimi («?egasi=…» havolasi) ---- */
function isOwner(){try{return localStorage.getItem('kps_owner')==='1';}catch(e){return false;}}
(function(){var m=/[?&]egasi=([^&#]+)/.exec(location.search);if(!m)return;var k=decodeURIComponent(m[1]);
  if(k==='off'){try{localStorage.removeItem('kps_owner');}catch(e){}return;}
  if(!(window.crypto&&crypto.subtle))return;crypto.subtle.digest('SHA-256',new TextEncoder().encode(k)).then(function(h){var x=Array.from(new Uint8Array(h)).map(function(b){return b.toString(16).padStart(2,'0');}).join('');
    if(x===CFG.owner){try{localStorage.setItem('kps_owner','1');}catch(e){}toast(L('Egasi rejimi yoqildi.'));history.replaceState(null,'',location.pathname+location.hash);}});})();
function L(t){return window.kpsT?kpsT(t):window.ALT?ALT(t):t;}
function toast(t){var d=document.getElementById('kbToast');if(!d){d=document.createElement('div');d.id='kbToast';document.body.appendChild(d);}d.textContent=t;clearTimeout(d._t);d._t=setTimeout(function(){d.remove();},3200);}
if(CFG.goat){var g=document.createElement('script');g.async=true;g.dataset.goatcounter='https://'+CFG.goat+'.goatcounter.com/count';g.src='https://gc.zgo.at/count.js';document.head.appendChild(g);}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',ui);else ui();
})();
/* Loyiha rejimi: sahifa loyiha.html ichida (iframe) ochilganda — bosh sahifa havolasi va
   fikr tugmasi yashiriladi, boshqa boʻlimlarga havolalar loyiha oynasida qadam sifatida ochiladi. */
(function(){
var inShell=false;try{inShell=window.parent!==window&&/loyiha\.html$/.test(window.parent.location.pathname);}catch(e){}
if(!inShell)return;
document.documentElement.classList.add('kps-embed');
var st=document.createElement('style');
st.textContent='html.kps-embed header .brand,html.kps-embed header .crumb,html.kps-embed #brandCrumb,html.kps-embed #kbBtn,html.kps-embed #kbPn,html.kps-embed #kpsLang{display:none!important}';
document.head.appendChild(st);
var PAGES=['index.html','studio.html','ai.html','posadka.html','masterreja.html','data.html','shamol.html','gis.html'];
document.addEventListener('click',function(e){
  var a=e.target&&e.target.closest&&e.target.closest('a[href]');if(!a||a.target==='_blank'||a.hasAttribute('download'))return;
  var u;try{u=new URL(a.getAttribute('href'),location.href);}catch(x){return;}
  if(u.origin!==location.origin)return;
  var p=u.pathname.split('/').pop()||'index.html';if(PAGES.indexOf(p)<0)return;
  if(p===(location.pathname.split('/').pop()||'index.html')&&u.hash&&u.search===location.search)return; // sahifa ichidagi langar
  e.preventDefault();e.stopPropagation();
  window.parent.postMessage({kps:'go',href:p+u.search+u.hash},location.origin);
},true);
})();
/* Telefon va planshet: sahifa nomi html[data-page] da, moslashuv uslublari css/mobile.css da.
   Xaritali boʻlimlarda telefonda panel pastdan ochiladi, pastki qatordagi tugmalar bilan almashtiriladi. */
(function(){
var pg=(location.pathname.split('/').pop()||'index.html').replace(/\.html$/,'')||'index';
document.documentElement.dataset.page=pg;
var l=document.createElement('link');l.rel='stylesheet';l.href='css/mobile.css?v=3';document.head.appendChild(l);
var SHEETS={
  ai:[['Xarita',null],['Natija','main > aside']],
  posadka:[['Reja',null],['Koʻrsatkichlar','main > aside']],
  shamol:[['Xarita',null],['Boshqaruv','.app > aside']],
  gis:[['Xarita',null],['Tahlil','.app > aside']],
  studio:[['Xarita',null],['Panel','.work > aside.side']],
  maket:[['Varaq',null],['Materiallar','main > aside.l'],['Xususiyatlar','main > aside.r']]
};
var cfg=SHEETS[pg];if(!cfg)return;
function init(){
  var panels=cfg.map(function(c){var el=c[1]?document.querySelector(c[1]):null;if(el)el.classList.add('km-panel');return el;});
  var bar=document.createElement('nav');bar.id='kmBar';bar.setAttribute('aria-label','Koʻrinish');
  bar.innerHTML=cfg.map(function(c,i){return '<button type="button" data-i="'+i+'" aria-pressed="'+(i===0)+'">'+c[0]+'</button>';}).join('');
  document.body.appendChild(bar);
  var mq=matchMedia('(max-width:820px)'),cur=0;
  function pick(i){cur=i;panels.forEach(function(p,k){if(p)p.classList.toggle('km-on',k===i);});
    [].forEach.call(bar.children,function(b,k){b.setAttribute('aria-pressed',k===i);});
    setTimeout(function(){window.dispatchEvent(new Event('resize'));},60);}
  function apply(){document.documentElement.classList.toggle('km-sheet',mq.matches);pick(mq.matches?cur:0);}
  bar.onclick=function(e){var b=e.target.closest('button');if(!b)return;var i=+b.dataset.i;pick(i===cur&&i!==0?0:i);};
  mq.addEventListener?mq.addEventListener('change',apply):mq.addListener(apply);apply();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
