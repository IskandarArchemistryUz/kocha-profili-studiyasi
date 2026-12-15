/* Bosh sahifa — Render boʻlimi: oldin/keyin sudrovchi va koʻrinishga kirganda yuklanadigan videolar. */
(function(){
  var c=document.querySelector('.ren [data-cmp]');
  if(c){
    var top=c.querySelector('.top'),ln=c.querySelector('.ln'),kn=c.querySelector('.kn'),A=c.querySelector('.a'),B=c.querySelector('.b'),d=false;
    var cur=50,set=function(p){p=Math.max(0,Math.min(100,p));cur=p;top.style.clipPath='inset(0 '+(100-p)+'% 0 0)';ln.style.left=kn.style.left=p+'%';c.setAttribute('aria-valuenow',String(Math.round(p)));c.setAttribute('aria-valuetext',Math.round(p)+' %');};
    var mv=function(e){var r=c.getBoundingClientRect();set((e.clientX-r.left)/r.width*100);};
    c.addEventListener('pointerdown',function(e){d=true;try{c.setPointerCapture(e.pointerId)}catch(_){}mv(e);});
    c.addEventListener('pointermove',function(e){if(d)mv(e);});
    c.addEventListener('pointerup',function(){d=false;});
    c.addEventListener('pointercancel',function(){d=false;});
    c.tabIndex=0;c.setAttribute('role','slider');c.setAttribute('aria-label','Sahna va render');c.setAttribute('aria-valuemin','0');c.setAttribute('aria-valuemax','100');
    c.addEventListener('keydown',function(e){var k=e.key,p=k==='ArrowLeft'||k==='ArrowDown'?cur-5:k==='ArrowRight'||k==='ArrowUp'?cur+5:k==='Home'?0:k==='End'?100:null;if(p!==null){set(p);e.preventDefault();}});
    set(50);
    var bs=document.querySelectorAll('.ren .rtabs button');
    Array.prototype.forEach.call(bs,function(b){b.addEventListener('click',function(){
      A.src='assets/bosh/'+b.dataset.a+'.webp';B.src='assets/bosh/'+b.dataset.b+'.webp';
      Array.prototype.forEach.call(bs,function(x){x.setAttribute('aria-pressed',x===b?'true':'false');});
    });});
  }
  var still=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
  var vs=document.querySelectorAll('.ren video[data-src]');
  var go=function(v,on){
    if(on){if(!v.src){v.src=v.dataset.src;}if(!still){var p=v.play();if(p&&p.catch)p.catch(function(){});}else{v.controls=true;}}
    else if(v.src){v.pause();}
  };
  if('IntersectionObserver' in window){
    var io=new IntersectionObserver(function(es){es.forEach(function(e){go(e.target,e.isIntersecting);});},{rootMargin:'200px 0px'});
    Array.prototype.forEach.call(vs,function(v){io.observe(v);});
  }else{Array.prototype.forEach.call(vs,function(v){go(v,true);});}
})();
