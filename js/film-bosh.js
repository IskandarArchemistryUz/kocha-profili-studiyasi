/* Bosh sahifa — Binokor filmi: bosilmaguncha faqat muqova; bosilgach film yuklanadi va tovushi bilan ijro etiladi, tugasa yoki yuklanmasa muqova qaytadi. */
(function(){
  var k=document.querySelector('.film .fkadr');if(!k)return;
  var v=k.querySelector('video'),b=k.querySelector('button');
  b.addEventListener('click',function(){
    v.src=v.dataset.src;v.controls=true;b.hidden=true;v.focus({preventScroll:true});
    var p=v.play();if(p&&p.catch)p.catch(function(){});
  });
  function muqova(){
    var fokus=document.activeElement===v;
    if(document.fullscreenElement===v)document.exitFullscreen();else if(v.webkitDisplayingFullscreen)v.webkitExitFullscreen();/* iPhone */
    v.controls=false;v.removeAttribute('src');v.load();b.hidden=false;
    if(fokus)b.focus({preventScroll:true});
  }
  v.addEventListener('ended',muqova);v.addEventListener('error',muqova);
})();
