// Self-contained player for both the sandboxed preview and the offline HTML export.
'use strict';
const marks={
 levels:'M4 7l8-4 8 4-8 4zM4 12l8 4 8-4M4 17l8 4 8-4',
 house:'M5 21V3h14v18M2 21h20M9 7h1m4 0h1M9 11h1m4 0h1M9 15h1m4 0h1M11 21v-3h2v3',
 balcony:'M6 12V3h12v9M3 12h18M4 12v8h16v-8M8 12v8m4-8v8m4-8v8',
 paving:'M3 5h18v14H3zM3 12h18m-9-7v7m-5 0v7m10-7v7',
 trees:'M8 21v-5m-5 5h18M8 3C4 3 3 9 3 12c0 3 2 4 5 4s5-1 5-4c0-3-1-9-5-9zM15 7c4-2 6 4 6 7 0 2-2 3-4 3h-2m2 0v4',
 grass:'M19 3C16 6 9 4 5 9c-3 4 0 10 4 10 8 1 11-6 10-16zM3 21L14 10',
 play:'M2 20L8 4h8l6 16M8 4l4 16m0-12h6M5 12h5M6 8h3m-6 8h8m2-8v7m4-7v7m-5 0h6',
 sun:'M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0',
 door:'M4 21V3h16v18M8 21V7h8v14M2 21h20M13 14h.5',
 roof:'M3 21V8h18v13M2 21h20M2 5h20M7 12h3v4H7zm7 0h3v4h-3z',
 grid:'M3 3h7v7H3zm11 0h7v7h-7zM3 14h7v7H3zm11 0h7v7h-7z'
};
const paths={
 full:'M3 9V4h5m8 0h5v5m0 6v5h-5m-8 0H3v-5',height:'M3 20h18M8 9l4-5 4 5M12 4v12',info:'M12 17v-5m0-4v-.5M3 12a9 9 0 1 1 18 0 9 9 0 1 1-18 0',
 pause:'M7 5h3v14H7zM14 5h3v14h-3z',play:'M6 4l13 8-13 8Z',next:'M4 5l11 7-11 7zM19 5v14',prev:'M20 5 9 12l11 7zM5 5v14',
 loop:'M4 11V9a3 3 0 0 1 3-3h13m-4-4 4 4-4 4M20 13v2a3 3 0 0 1-3 3H4m4 4-4-4 4-4',
 expand:'M13 4h7v7m0-7-7 7M4 13v7h7m-7 0 7-7',map:'M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15m6-12v15',
 data:'M5 19v-6m7 6V4m7 15V8',close:'M6 6l12 12m0-12L6 18',slide:'M9 8l-4 4 4 4m6-8 4 4-4 4'
};
const $=id=>document.getElementById(id);
const {title,labels,hold,span,text,route,map,stats,more,shots,buildings}=JSON.parse($('meta').textContent);
const count=labels.length, dlg=$('details'),stage=$('stage'),theatre=$('theatre');
let active=$('main'),spare=$('spare'),stay=-1,shot=-1,previous='',resume=false;
const two=i=>String(i+1).padStart(2,'0');
const clamp=u=>Math.min(1,Math.max(0,u));
const ease=u=>clamp(u)**2*(3-2*clamp(u));
const el=(tag,s)=>{const node=document.createElement(tag);if(s!=null)node.textContent=s;return node};
function svg(tag,attrs={},parent){
  const node=document.createElementNS($('site').namespaceURI,tag);
  for(const [k,v] of Object.entries(attrs))node.setAttribute(k,v);
  if(parent)parent.append(node);
  return node;
}
function icon(name,mark=false){
  const s=svg('svg',{viewBox:'0 0 24 24','aria-hidden':true});
  svg('path',{d:(mark?marks:paths)[name]||marks.grid,fill:['pause','play','prev','next'].includes(name)?'currentColor':'none'},s);
  return s;
}
function tip(btn,label){btn.title=label;btn.setAttribute('aria-label',label)}
for(const i of document.querySelectorAll('[data-icon]'))i.append(icon(i.dataset.icon));
document.title=title;
$('name').textContent=title;
if(map?.place)$('address').textContent=map.place;
$('shMeta').hidden=!stats.length;
$('shBrand').disabled=!stats.length;
if(stats.length)$('shBrand').title=text.info;
for(const [key,value] of stats){
  const item=el('span');
  item.append(el('b',value),key);
  $('shMeta').append(item);
}
const tabs=labels.map((s,i)=>{
  const b=el('button'), label=el('span',s);
  b.className='routeStop';label.className='label';
  b.append(el('small',two(i)),label);
  tip(b,s);
  b.onclick=()=>jump(i);
  $('shPlaces').append(b);return b;
});
function select(i){
  const item=shots[i];
  $('shTitle').textContent=item.title;
  const kicker=$('shKicker');
  kicker.replaceChildren();
  if(item.place)kicker.append(el('b',item.place));
  if(item.section){if(item.place)kicker.append(el('span'));kicker.append(item.section)}
  $('shFacts').replaceChildren(...item.facts.map(([k,value])=>{
    const line=el('span');line.append(icon(k,true),value);return line;
  }));
  tabs.forEach((b,j)=>b.setAttribute('aria-current',String(j===i)));
  const tab=tabs[i],bar=$('shPlaces');
  if(tab.offsetLeft-bar.offsetLeft<bar.scrollLeft||tab.offsetLeft-bar.offsetLeft+tab.offsetWidth>bar.scrollLeft+bar.clientWidth)
    bar.scrollLeft=tab.offsetLeft-bar.offsetLeft-(bar.clientWidth-tab.offsetWidth)/2;
  shot=i;
}
function phase(){
  const t=active.currentTime;
  const i=Math.min(count-1,Math.floor(t/span));
  return {i,to:(i+1)%count,u:clamp((t-i*span-hold)/(span-hold))};
}
// Use native route samples, including the final segment back to the first view.
// Imported frames with no camera never inherit the previous position.
function camera({i,to,u}){
  if(!route[i]||!u)return route[i]?.pose;
  const points=route[i].track;
  if(!route[to]||!points?.length)return null;
  const at=u*(points.length-1),j=Math.floor(at),a=points[j],b=points[j+1]||a;
  return a.map((v,k)=>v+(at-j)*(k===3?(b[k]-v+540)%360-180:b[k]-v));
}
function prepareMap(){
  const root=$('site');
  const defs=svg('defs',{},root);
  const gradient=svg('linearGradient',{id:'beam',x1:0,y1:1,x2:0,y2:0},defs);
  for(const [offset,opacity] of [[0,.98],[.65,.65],[1,.12]])
    svg('stop',{offset,'stop-color':'#ffd476','stop-opacity':opacity},gradient);
  const [x0,y0,x1,y1]=map.bounds;
  const unit=Math.max(1,x1-x0,y1-y0)/250;
  const outline=[map.site,...map.holes||[]].map(ring=>'M'+ring+'Z').join('');
  svg('path',{d:outline,'fill-rule':'evenodd',fill:'#3d5046',stroke:'#abb7aa','stroke-width':unit},root);
  for(const points of map.roads){
    for(const [w,color] of [[13,'#a5b5a9'],[11.5,'#263531']])
      svg('polyline',{points,fill:'none',stroke:color,'stroke-width':w},root);
  }
  for(const d of map.green)svg('path',{d,fill:'#56745e','fill-rule':'evenodd'},root);
  for(const p of map.play)svg('polygon',{points:p.pts,fill:'#b79e79'},root);
  for(const [cx,cy,r] of map.trees)svg('circle',{cx,cy,r,fill:'#86a982',stroke:'#476150','stroke-width':.5},root);
  map.footprints.forEach((points,j)=>{
    svg('polygon',{points,fill:'#152320',transform:'translate('+unit+' '+unit+')'},root);
    svg('polygon',{points,class:'foot','data-id':j,'stroke-width':.55*unit},root);
  });
  const trail=svg('polyline',{fill:'none',stroke:'#ffda84','stroke-linecap':'round'},root);
  const dot=svg('g',{'pointer-events':'none'},root);
  const cone=svg('path',{fill:'url(#beam)',stroke:'#ffe299','stroke-width':.88},dot);
  svg('circle',{r:11.5,fill:'#15385f50',stroke:'white'},dot);
  svg('circle',{r:6.8,fill:'#107df6',stroke:'white','stroke-width':2.3},dot);
  svg('path',{d:'M0-19 L-5-11 L0-12 L5-11Z',fill:'white',stroke:'#172a42','stroke-width':.5},dot);
  // Fit the complete route for the overview and zoom toward the active courtyard close to the ground.
  const all=route.flatMap(s=>s?[s.pose,...s.track||[]]:[]);
  const lowX=Math.min(x0,...all.map(p=>p[0])),highX=Math.max(x1,...all.map(p=>p[0]));
  const lowY=Math.min(y0,...all.map(p=>p[1])),highY=Math.max(y1,...all.map(p=>p[1]));
  const w=Math.max(1,highX-lowX),h=Math.max(1,highY-lowY),cx=(highX+lowX)/2,cy=(highY+lowY)/2;
  const maxH=Math.max(50,...all.map(p=>p[2]));
  const overview=[lowX-w*.1,lowY-h*.1,1.2*w,1.2*h].join(' ');
  const footprints=[...root.querySelectorAll('.foot')];
  let last='',ratio=1.43,prior=-1;
  new ResizeObserver(([e])=>{const {width,height}=e.contentRect;if(height){ratio=width/height;last=''}}).observe($('sitePlan'));
  function update(state,selected){
    const {i,u}=state,stamp=i+' '+u;
    if(last===stamp)return;
    last=stamp;
    const loc=camera(state);
    $('shMap').hidden=!loc;
    if(!loc)return;
    if(prior!==selected){
      prior=selected;
      footprints.forEach((b,k)=>b.classList.toggle('on',shots[selected].ids.includes(k)));
    }
    const [x,y,z,r,fov]=loc;
    const zoom=ease((z-15)/(maxH-15));
    const size=Math.max(w,h*ratio)*(1.22-.66*(1-zoom));
    const centre=(v,c,width)=>c+Math.max(-width*.27,Math.min(width*.27,(v-c)*.67))*(1-zoom);
    const midX=centre(x,cx,w),midY=centre(y,cy,h);
    root.setAttribute('viewBox',[midX-size/2,midY-size/(ratio*2),size,size/ratio].join(' '));
    const s=size/251;
    dot.setAttribute('transform','translate('+x+' '+y+') rotate('+r+') scale('+s+')');
    const a=fov*Math.PI/360,radius=58+zoom*23,wide=radius*Math.sin(a),d=radius*Math.cos(a);
    cone.setAttribute('d','M0 0L'+(-wide)+' '+(-d)+'A'+radius+' '+radius+' 0 0 1 '+wide+' '+(-d)+'Z');
    const track=route[i].track;
    if(track&&u>0){
      const pts=track.slice(0,Math.floor(u*(track.length-1))+1).concat([loc]);
      trail.setAttribute('points',pts.map(p=>p[0]+','+p[1]).join(' '));
      trail.setAttribute('stroke-width',s*2.5);
      trail.setAttribute('opacity',1-ease((u-.7)/.3));
    }else trail.removeAttribute('points');
    $('shHeight').textContent=(+z.toFixed(1)).toLocaleString(document.documentElement.lang==='en'?'en-US':'ru-RU')+' '+text.unit;
  }
  $('shMap').onclick=()=>{
    const loc=camera(phase());
    if(!loc)return;
    show(text.map);
    const copy=root.cloneNode(true);
    copy.removeAttribute('id');
    copy.setAttribute('viewBox',overview);
    copy.querySelector('defs').remove();
    copy.querySelector('g').setAttribute('transform','translate('+loc[0]+' '+loc[1]+') rotate('+loc[3]+') scale('+Math.max(w,h)/350+')');
    const interactive=copy.querySelectorAll('.foot');
    for(const b of interactive){
      const k=Number(b.dataset.id),name=text.building+' '+two(k);
      b.setAttribute('role','button');b.setAttribute('tabindex','0');b.setAttribute('aria-label',name);
      b.onclick=()=>{for(const other of interactive)other.classList.toggle('on',other===b);rows(name,buildings[k])};
      b.onkeydown=e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();b.onclick()}};
    }
    $('bigMap').append(copy);
    rows(shots[shot].title,[[text.camera,Math.round((loc[3]+360)%360)%360+'° · '+$('shHeight').textContent]]);
    $('facts').append(el('p',text.hint));
  };
  return update;
}
const updateMap=map&&route.some(Boolean)?prepareMap():null;
function rows(name,pairs){
  const list=$('facts');
  list.replaceChildren(el('h3',name));
  for(const [key,value] of pairs){
    const item=el('div');item.className='datum';item.append(el('span',key),el('b',value));list.append(item);
  }
}
function show(name){
  resume=!active.paused;active.pause();$('topic').textContent=name;
  $('bigMap').replaceChildren();dlg.showModal();
}
$('shMeta').onclick=$('shBrand').onclick=()=>{show(text.info);rows(title,[...stats,...more])};
$('close').onclick=()=>dlg.close();
dlg.onclose=()=>{if(resume)start()};
function start(){if(!dlg.open)active.play().catch(()=>{previous=''})}
function prime(){if(stay>=0&&spare.readyState)spare.currentTime=stay*span}
function jump(i){
  const n=(i+count)%count;
  if(stay>=0)stay=n;
  if(active.readyState)active.currentTime=n*span;
  prime();start();
}
function draw(){
  let state=phase();
  if(state.i===stay&&state.u>0&&!active.paused&&!active.seeking){
    if(spare.readyState>=2&&!spare.seeking&&Math.abs(spare.currentTime-stay*span)<.03){
      active.pause();active.hidden=true;spare.hidden=false;
      [active,spare]=[spare,active];start();prime();
    }else active.currentTime=stay*span;
    state=phase();
  }
  const {i,to,u}=state;
  const selected=u<.5?i:to;
  if(selected!==shot)select(selected);
  const fade=1-ease((u-.01)/.26)+ease((u-.72)/.28);
  if(u||$('sceneInfo').style.opacity!=='1'){
    $('sceneInfo').style.opacity=fade;
    $('sceneInfo').style.transform='translateY('+((1-fade)*.82)+'em)';
  }
  if(updateMap)updateMap(state,selected);
  const key=[active.paused,stay,u>0].join('/');
  if(key!==previous){
    previous=key;
    $('play').firstChild.replaceChildren(icon(active.paused?'play':'pause'));
    tip($('play'),active.paused?text.play:text.pause);
    const caption=stay>=0?text.resume:u?text.wait:text.hold;
    $('keep').setAttribute('aria-pressed',String(stay>=0));
    $('keep').querySelector('span').textContent=caption;tip($('keep'),caption);
  }
  requestAnimationFrame(draw);
}
$('play').onclick=$('main').onclick=$('spare').onclick=()=>active.paused?start():active.pause();
$('keep').onclick=()=>{
  const {i,to,u}=phase();
  stay=stay>=0?-1:u?to:i;prime();start();
};
$('next').onclick=()=>jump(phase().i+1);
$('prev').onclick=()=>jump(phase().i-1);
$('full').hidden=!document.fullscreenEnabled;
$('full').onclick=()=>{
  if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});
  else document.documentElement.requestFullscreen?.().catch(()=>{});
};
$('shClose').hidden=parent===window;
$('shClose').onclick=()=>parent.postMessage('sayr-close','*');
$('shClean').onclick=()=>{
  const hidden=theatre.classList.toggle('clearView');
  tip($('shClean'),hidden?text.show:text.hide);
  $('shClean').blur();wake();
};
let idle;
function wake(){
  theatre.classList.remove('idle');
  clearTimeout(idle);
  idle=setTimeout(()=>theatre.classList.add('idle'),2300);
}
stage.onpointermove=stage.onpointerdown=wake;
document.addEventListener('keydown',e=>{
  if(dlg.open||e.repeat||e.ctrlKey||e.metaKey||e.altKey)return;
  if(e.code==='Space'&&e.target.tagName!=='BUTTON'){e.preventDefault();$('play').click()}
  if(e.key==='ArrowRight')$('next').click();
  if(e.key==='ArrowLeft')$('prev').click();
  if(e.code==='KeyI')$('shClean').click();
  if(e.code==='KeyF'&&!$('full').hidden)$('full').click();
  if(e.key==='Escape'&&!document.fullscreenElement&&!$('shClose').hidden)$('shClose').click();
});
function load(){
  const value=$('media').textContent;
  $('media').remove();
  const chunks=[];
  for(let i=0;i<value.length;i+=524288){
    const data=atob(value.slice(i,i+524288)),block=new Uint8Array(data.length);
    for(let j=0;j<data.length;j++)block[j]=data.charCodeAt(j);
    chunks.push(block);
  }
  return URL.createObjectURL(new Blob(chunks,{type:'video/mp4'}));
}
active.onerror=spare.onerror=()=>{$('error').textContent=text.fail};
spare.onloadedmetadata=prime;
active.src=spare.src=load();
start();draw();
