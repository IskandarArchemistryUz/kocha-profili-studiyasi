/* Archemistry Lab — narxlar sahifasi (18.12.2026, Loyiha paketi): maydon → pogʻona va narx; asoschilar narxi qolganmi — serverdan.
   Narxlar server/src/prices.js PASS_TIERS bilan bir xil. */
(function(){'use strict';
var T=[{id:'s',max:3,uzs:1500000,l:'3 ga gacha'},{id:'m',max:10,uzs:2900000,l:'3–10 ga'},{id:'l',max:25,uzs:4900000,l:'10–25 ga'},{id:'xl',max:60,uzs:7900000,l:'25–60 ga'},{id:'xxl',max:1e9,uzs:11900000,l:'60 ga dan katta'}];
var OFF=0.4,founder=true;
function t(s){return window.ALT?window.ALT(s):s;}
function $(i){return document.getElementById(i);}
function nf(v){var l=document.documentElement.lang;return v.toLocaleString(l==='en'?'en-US':'ru-RU',{maximumFractionDigits:0});}
function fz(u){return Math.round(u*(1-OFF)/1000)*1000;}
function draw(){var r=$('pkHa');if(!r)return;var ha=+r.value,tr=T.filter(function(x){return ha<=x.max;})[0];
  $('pkHaV').textContent=String(ha);var pt=$('pkTier');pt.setAttribute('data-t',tr.l);pt.textContent=t(tr.l);
  $('pkNow').textContent=nf(founder?fz(tr.uzs):tr.uzs);$('pkList').textContent=nf(tr.uzs);$('pkList').hidden=!founder;
  [].forEach.call(document.querySelectorAll('.pkt tr[data-tier]'),function(e){e.classList.toggle('on',e.getAttribute('data-tier')===tr.id);});}
var r=$('pkHa');if(r)r.addEventListener('input',draw);draw();
/* asoschilar narxi tugagan boʻlsa — belgini yashirish */
try{fetch('https://api.archemistry.uz/pass/founders').then(function(x){return x.json();}).then(function(j){if(j&&j.left===0){founder=false;var f=$('pkF');if(f)f.hidden=true;draw();}}).catch(function(){});}catch(e){}
})();
