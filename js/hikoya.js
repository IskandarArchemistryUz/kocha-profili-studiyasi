/* Bosh sahifa — 13 qadamli scroll hikoya (16.12): kadrlar Lab sahnasidan (Yangi Toshkent etalon), farq qatlamlari canvas'da, MiniMax kliplar 3/6/8-qadamda.
   Manba prototip: scroll-hikoya-13-12/statik.html. */
(function(){
const sec=document.querySelector('.hikoya');if(!sec)return;const A='assets/hikoya/';
const SEQ=['01','02','03-1','03-2','03-3','04','05-1','06-10','06-20','06-30','06-40','06-50','06-60','06-70','06-80','06-90','06-5','08-1','08-2','08','09','10-1','10-2','10'];
const ST={1:['01'],2:['02'],3:['03-1','03-2','03-3'],4:['04'],5:['04','05-1'],6:['06-10','06-20','06-30','06-40','06-50','06-60','06-70','06-80','06-90','06-5'],8:['08-1','08-2','08'],9:['09'],10:['10-1','10-2','10'],11:['09'],12:['09'],13:['09']};
const FAS=['v1-suvoq-klassik','v2-gisht-kvadrat','v3-terrakota-ravoq-tom','v4-shisha-lenta','v5-tosh-panorama','v6-rang-koshin'];
const MODE=s=>/^(02|03)/.test(s)?'drop':/^(05|06)/.test(s)?'rise':'pop';
const src=s=>({u:`${A}${s}.webp`,c:0,r:0,cols:1,rows:1,d:`${A}d_${s}.webp`,s});
const cache=new Map();const pre=u=>{if(!cache.has(u)){const i=new Image();i.src=u;cache.set(u,i)}return cache.get(u)};
let preDone=false;function preAll(){if(preDone)return;preDone=true;SEQ.forEach(s=>{pre(`${A}${s}.webp`);if(s!=='01')pre(`${A}d_${s}.webp`)})}
pre(`${A}01.webp`);
const $=s=>sec.querySelector(s);const layers=[$('.ly.a'),$('.ly.b')],fd=$('.ly.d');let li=0,curUrl='',pending=null,pendT=0;
const stage=$('.hk-stage'),cloud=$('.hk-cloud'),wipe=$('.hk-wipe'),tgA=$('.hk-tg.a'),tgB=$('.hk-tg.b'),sl=$('.slider input')||{value:0,addEventListener(){}},rail=$('.hk-rail'),fv=[...sec.querySelectorAll('.fv span')];
const beats=[...sec.querySelectorAll('.beat')],albs=[...sec.querySelectorAll('.hk-alb img')];
beats.forEach((b,i)=>{const d=document.createElement('button');d.type='button';d.onclick=()=>go(i);rail.appendChild(d)});const dots=[...rail.children];
const lenis=null;
const scY=()=>lenis?lenis.scroll:scrollY,topOf=el=>el.getBoundingClientRect().top+scY();
function go(i){const y=topOf(beats[i]);if(lenis)lenis.scrollTo(y,{duration:1.1});else scrollTo({top:y,behavior:'smooth'})}
function setBg(el,f){el.classList.toggle('zm',/zoom|\/v\d/.test(f.u));el.style.backgroundImage=`url(${f.u})`;el.style.backgroundSize=`${f.cols*100}% ${f.rows*100}%`;el.style.backgroundPosition=`${f.cols>1?f.c*100/(f.cols-1):0}% ${f.rows>1?f.r*100/(f.rows-1):0}%`}
const fc=$('.hk-fc'),fcx=fc.getContext('2d');let anim=null;const compCache=new Map();
function comps(img){if(compCache.has(img.src))return compCache.get(img.src);const W=img.naturalWidth,H=img.naturalHeight;const c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d');x.drawImage(img,0,0);const d=x.getImageData(0,0,W,H).data;
 const lab=new Int32Array(W*H).fill(-1);const cs=[];const st=new Int32Array(W*H);
 for(let i=0;i<W*H;i++){if(d[i*4+3]<24||lab[i]>=0)continue;const id=cs.length;let sp=0;st[sp++]=i;lab[i]=id;let n=0,sx=0,sy=0,x0=W,y0=H,x1=0,y1=0;
  while(sp){const q=st[--sp];const qx=q%W,qy=(q-qx)/W;n++;sx+=qx;sy+=qy;if(qx<x0)x0=qx;if(qx>x1)x1=qx;if(qy<y0)y0=qy;if(qy>y1)y1=qy;
   const nb=[q-1,q+1,q-W,q+W,q-W-1,q-W+1,q+W-1,q+W+1];for(const r of nb){if(r<0||r>=W*H)continue;const rx=r%W;if(Math.abs(rx-qx)>1)continue;if(lab[r]<0&&d[r*4+3]>=24){lab[r]=id;st[sp++]=r}}}
  cs.push({id,n,k:(sx+sy)/n,x0,y0,x1,y1})}
 cs.sort((a,b)=>a.k-b.k);const G=Math.min(cs.length,28),groups=[];
 for(let g=0;g<G;g++){const part=cs.slice(Math.floor(g*cs.length/G),Math.floor((g+1)*cs.length/G));const ids=new Set(part.map(c=>c.id));let x0=W,y0=H,x1=0,y1=0;part.forEach(c=>{x0=Math.min(x0,c.x0);y0=Math.min(y0,c.y0);x1=Math.max(x1,c.x1);y1=Math.max(y1,c.y1)});
  const w=x1-x0+1,h=y1-y0+1;const gc=document.createElement('canvas');gc.width=w;gc.height=h;const gx=gc.getContext('2d');const gd=gx.createImageData(w,h);
  for(let yy=0;yy<h;yy++)for(let xx=0;xx<w;xx++){const i=(y0+yy)*W+x0+xx;if(ids.has(lab[i])){const o=(yy*w+xx)*4;gd.data[o]=d[i*4];gd.data[o+1]=d[i*4+1];gd.data[o+2]=d[i*4+2];gd.data[o+3]=d[i*4+3]}}
  gx.putImageData(gd,0,0);groups.push({cv:gc,x:x0,y:y0,w,h})}
 const r={W,H,groups};compCache.set(img.src,r);return r}
function drawAnim(now){if(!anim)return;const t=Math.min(1,(now-anim.t0)/anim.D),G=anim.c.groups.length;fcx.clearRect(0,0,fc.width,fc.height);
 anim.c.groups.forEach((g,i)=>{const s0=G>1?i/(G-1)*.55:0,e0=Math.min(1,Math.max(0,(t-s0)/.45)),e=1-Math.pow(1-e0,3);if(e<=0)return;fcx.globalAlpha=e;
  let dy=0,sc=1;if(anim.m==='drop')dy=-44*(1-e);else if(anim.m==='rise')dy=26*(1-e);else sc=.9+.1*e;
  const cx=g.x+g.w/2,cy=g.y+g.h/2;fcx.setTransform(sc,0,0,sc,cx-sc*cx,cy-sc*cy+dy);fcx.drawImage(g.cv,g.x,g.y)});
 fcx.setTransform(1,0,0,1,0,0);fcx.globalAlpha=1;if(t>=1)finalize()}
function finalize(){if(pending){setBg(layers[li],pending);pending=null}anim=null;fcx.clearRect(0,0,fc.width,fc.height);fd.className='ly';fd.style.backgroundImage='none'}
// fx: 'delta' — faqat yangi element harakatlanadi (asos qatlam turadi); 'settle' — butun kadr; null — krossfeyd
function show(f,fx,now){const url=f.u+'#'+f.c+','+f.r;if(url===curUrl)return;const same=curUrl.split('#')[0]===f.u&&!fx;curUrl=url;finalize();
 if(same){layers[li].style.backgroundPosition=`${f.cols>1?f.c*100/(f.cols-1):0}% ${f.rows>1?f.r*100/(f.rows-1):0}%`;return}
 if(fx==='delta'){const di=pre(f.d),bi=pre(f.u);const go=()=>{if(curUrl!==url)return;const c=comps(di);fc.width=c.W;fc.height=c.H;anim={c,m:MODE(f.s),t0:performance.now(),D:1300};pending=f;pendT=Infinity};
  const w=()=>{if(di.complete&&bi.complete)go()};di.complete&&bi.complete?go():(di.onload=w,bi.onload=w);return}
 const nx=layers[1-li],old=layers[li];const img=pre(f.u);
 const put=()=>{if(curUrl!==url)return;setBg(nx,f);nx.classList.remove('settle');if(fx==='settle')nx.classList.add('settle');requestAnimationFrame(()=>{nx.classList.add('on');old.classList.remove('on')});li=1-li;
  if(fx==='cloud'){cloud.classList.remove('go');void cloud.offsetWidth;cloud.classList.add('go')}};
 img.complete?put():img.onload=put}
let curState='',wipeManual=false;const v6=$('.hk-v');const VID={3:A+'kocha.mp4',6:A+'hajm.mp4',8:A+'yashil.mp4'};const vDone={};let vBeat=0;v6.addEventListener('ended',()=>{stage.classList.remove('vid')});
const darkUI=()=>document.documentElement.getAttribute('data-theme')==='dark';
// tungi rejimda kliplar yoʻq (och fonli klip qora fonda ajralib qoladi) — kod oʻtishlari ishlaydi
function video6(n){if(VID[n]&&!vDone[n]&&!darkUI()){vDone[n]=1;vBeat=n;v6.src=VID[n];v6.load();v6.play().then(()=>stage.classList.add('vid')).catch(()=>{})}if(n!==vBeat&&stage.classList.contains('vid')){v6.pause();stage.classList.remove('vid')}
 const nx=[3,6,8].find(k=>k>n&&!vDone[k]);if(nx&&!darkUI()&&n===nx-1&&!v6.src.endsWith(VID[nx])&&!stage.classList.contains('vid')){v6.src=VID[nx];v6.load()}}
let cuDone=false;function countUp(){if(cuDone)return;cuDone=true;const t0=performance.now();const els=[...sec.querySelectorAll('.nums b')];const fmt=(v,d)=>v.toLocaleString('ru-RU',{maximumFractionDigits:d,minimumFractionDigits:d});(function tick(){const q=Math.min(1,(performance.now()-t0)/1400),e=1-Math.pow(1-q,3);els.forEach(el=>{const v=+el.dataset.v,d=+(el.dataset.d||0);el.textContent=fmt(v*e,d)+(el.dataset.s||'')});if(q<1)requestAnimationFrame(tick)})()}
sl.addEventListener('input',()=>{wipeManual=true;setWipe(sl.value/100)});
function setWipe(p){wipe.style.clipPath=`inset(0 ${100-p*100}% 0 0)`;tgA.style.opacity=p>0&&p<1?1:0;tgB.style.opacity=p>0?1:0}
function update(now){
 drawAnim(now);
 const y=scY(),vh=innerHeight,mid=y+vh*(innerWidth>900?.5:.62);
 let bi=0;for(let i=0;i<beats.length;i++){if(topOf(beats[i])<=mid)bi=i}
 const b=beats[bi],t=topOf(b),h=b.offsetHeight,p=Math.min(1,Math.max(0,(mid-t)/h)),n=bi+1;
 dots.forEach((d,i)=>d.classList.toggle('on',i===bi));
 const dark=n>=11||(bi===9&&topOf(beats[10])<y+vh*.7);
 sec.classList.toggle('dk',dark);sec.classList.toggle('zoom',n===9||n===12);
 let url,fx=null;
 if(n===9){
  if(p<.28){const k=Math.min(8,Math.floor(p/.28*9));url={u:A+'zoom.webp',c:k,r:0,cols:9,rows:1};fv.forEach(s=>s.classList.remove('on'))}
  else if(p<.86){const k=Math.min(5,Math.floor((p-.28)/.58*6));url={u:`${A}${FAS[k]}.webp`,c:0,r:0,cols:1,rows:1};fv.forEach((s,i)=>s.classList.toggle('on',i===k));if(url.u+'#0,0'!==curUrl)fx='settle'}
  else{const k=Math.max(0,8-Math.floor((p-.86)/.14*9));url={u:A+'zoom.webp',c:k,r:0,cols:9,rows:1};fv.forEach(s=>s.classList.remove('on'))}
  curState='zoom';
 }
 else if(n===7){const k=Math.round(Math.min(1,Math.max(0,(p-.08)/.8))*23);url={u:A+'sun.webp',c:k%6,r:Math.floor(k/6),cols:6,rows:4};if(curState!=='sun'){curState='sun';fx='cloud'}}
 else{const list=ST[n],k=vDone[n]?list.length-1:Math.min(list.length-1,Math.floor(p*list.length*1.15)),s=list[k];
  if(s!==curState){const a=SEQ.indexOf(curState==='sun'?'06-5':curState),bI=SEQ.indexOf(s);fx=curState===''?null:(bI===a+1)?'delta':null;curState=s}url=src(s)}
 if(n===11)countUp();video6(n);
 show(url,fx,now);
 if(n===6)pre(A+'sun.webp');if(n===8){pre(A+'zoom.webp');FAS.forEach(f=>pre(`${A}${f}.webp`))}
 if(n===12){if(!wipeManual){const w=Math.min(1,Math.max(0,(p-.15)/.6));setWipe(w);sl.value=Math.round(w*100)}}else{wipeManual=false;setWipe(0)}
 const ak=n===13?Math.min(8,Math.floor(p*1.25*8)+1):0;stage.classList.toggle('alb',n===13);albs.forEach((im,i)=>im.classList.toggle('on',i<ak));
}
let live=false,raf=0;function loop(now){update(now);raf=live?requestAnimationFrame(loop):0}
new IntersectionObserver(es=>{const on=es[0].isIntersecting;if(on&&!live){live=true;preAll();raf=requestAnimationFrame(loop)}else if(!on&&live){live=false}},{rootMargin:'60% 0px'}).observe(sec);

})();
