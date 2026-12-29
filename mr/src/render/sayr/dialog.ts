import { check, onAuth } from '../../account/session';
import { h } from '../../ui/dom';
import { renderApi } from '../api';
import type { RenderSrc } from '../inbox';
import { cameras, type Shot } from './cameras';
import { canOpen, confirmable, type Task, type Quote } from './plan';
import { Journey, fetchQuote, taskKey } from './flow';
import { assemble, standalone, presentMovie } from './export';
import { label, tx } from './labels';
import './sayr.css';

const div = (cls:string, ...nodes:(Node|string)[]) => h('div',{class:'sy-'+cls}, ...nodes);
const btn = (text:string, run:()=>void, cls='', disabled=false) =>
  h('button',{type:'button',class:'sy-btn '+cls,onclick:run,disabled},text);
const num = (v:number) => String(v).padStart(2,'0');
const usd = (d:number) => '$'+d.toFixed(2);
const done = (j:Journey) => j.tasks().every(t=>j.clip(t));
const name = (s:Shot) => s.view==='custom' ? s.label : label(s.view);
const taskName = (t:Task, items:Shot[]) => name(items[t.index])+(t.kind==='flight'?' → '+name(items[t.end]):'');
const blocked = (codes:string[]) => codes.some(c=>c==='decode' || c==='format' || c==='duration');

export async function openSayr(project:string, sources:RenderSrc[], preferred?:string[]) {
  const [cfg,account] = await Promise.all([renderApi.config(), check(true)]);
  if (!canOpen(cfg.owner, project) || !account?.owner || document.getElementById('ai-sayr')) return;
  const el = h('dialog',{id:'ai-sayr','aria-label':tx('AI Sayr','AI Tour','ИИ-тур')});
  const key='render-sayr-v1-'+account.id+'@'+project;
  const host=div('camera');
  const load=tx('Loyihadan rakurslar olinmoqda…','Capturing project views…','Подготовка ракурсов…');
  el.append(div('loading',load),host);
  document.body.append(el);
  el.showModal();
  let stop = new AbortController(), urls:string[]=[];
  const release=()=>{urls.forEach(u=>URL.revokeObjectURL(u)); urls=[];};
  const mediaUrl=(b:Blob)=>{const u=URL.createObjectURL(b);urls.push(u);return u;};
  const unsub=onAuth(m=>{if(!m?.owner||m.id!==account.id)el.close();});
  function onMessage(event:MessageEvent) {
    const frame=el.querySelector('iframe');
    if(frame && event.source===frame.contentWindow && event.data==='sayr-close')end();
  }
  window.addEventListener('message',onMessage);
  el.onclose=()=>{window.removeEventListener('message',onMessage);stop.abort();release();unsub();el.remove();};
  let result:Awaited<ReturnType<typeof cameras>>;
  try { result=await cameras(project,sources,host); }
  catch(e){el.close();throw e;}
  host.remove();
  if(!el.open) return;
  const title=result.title||tx('Render loyihasi','Render project','Проект визуализации');
  const revision=result.revision;
  const initial=preferred?.map(id=>result.items.find(s=>s.id==='src-'+id)).filter((s):s is Shot=>!!s);
  const starting=initial?.length?initial:result.items.slice(0,5);
  let all=result.items, selected=starting.slice(), focus=selected[0];
  let run:Journey|undefined;
  try {run=await Journey.restore(key,all,project,revision);}
  catch {el.close();throw Error('stale');}
  let speed=1.5, error='', busy=false, mode:'loop'|'flight'='flight', raw=false;
  let cost:Quote|undefined, repeat:Task|undefined, working:Task|undefined;
  let screen:Blob|undefined, reset=false;
  const closeText=tx('Yopish','Close','Закрыть');
  const nextText=tx('Davom etish','Resume','Продолжить');
  function activeTask():Task {
    const i=selected.indexOf(focus);
    return {kind:mode,index:i,end:mode==='flight'?(i+1)%selected.length:i};
  }
  function choose(s:Shot) {focus=s;raw=false;draw();}
  function end() {
    if(screen){screen=undefined;draw();return;}
    if(cost){cost=undefined;repeat=undefined;draw();return;}
    if(busy){stop.abort();return;}
    el.close();
  }
  el.oncancel=e=>{e.preventDefault();end();};
  function update(t:Task){
    working=t;focus=selected[t.index];if(t.kind!=='image')mode=t.kind;draw();
  }
  async function action(fn:()=>Promise<void>) {
    if(busy||!el.open)return;
    busy=true;error='';stop=new AbortController();draw();
    try { await fn(); }
    catch(e){error=stop.signal.aborted?tx('Navbat toʻxtatildi. Yuborilgan ish serverda davom etishi mumkin.','Paused. Submitted jobs may still finish.','Очередь остановлена. Отправленные задания могут завершиться.'):label(e instanceof Error?e.message:'');}
    finally {busy=false;working=undefined;if(el.open)draw();}
  }
  async function locked(fn:()=>Promise<void>){
    if (!navigator.locks) throw Error('locks');
    await navigator.locks.request(key,{ifAvailable:true}, async lock=>{
      if (!lock) throw Error('busy');
      await Journey.assertCurrent(key,run);
      await fn();
    });
  }
  function requestPrice(t?:Task){
    void action(async()=>{
      const q=await fetchQuote(project,selected.length,t);
      stop.signal.throwIfAborted();
      repeat=t;cost=q;
    });
  }
  async function execute(approved?:Quote, consent=false){
    const one=repeat;
    await action(()=>locked(async()=>{
      if(approved){
        if (!confirmable(approved,consent)) throw Error('quote');
        cost=undefined;repeat=undefined;
        if(!one)run=await Journey.start(key,selected,project,revision,approved,consent);
      }
      if(!run)return;
      const retry=run.state.retry;
      if(one || retry) {
        const t=one??retry!.task;
        update(t);
        await run.retry(t,approved??retry!.quote,consent||!!retry,stop.signal);
      }
      await run.run(stop.signal,update);
      if(!one && !retry){focus=selected[0];mode='flight';}
    }));
  }
  function editOrder(s:Shot, step:number) {
    const i=selected.indexOf(s);
    if(step===0){
      if(i>=0)selected.splice(i,1);
      else if(selected.length<14)selected.push(s);
    } else if(i>=0 && i+step>=0 && i+step<selected.length){
      selected.splice(i,1);selected.splice(i+step,0,s);
    }
    cost=undefined;error='';choose(s);
  }
  function row(s:Shot) {
    const i=selected.indexOf(s), on=i>=0;
    const pic=run?.media.get('image-'+i)?.data;
    const view=h('button',{type:'button',class:'sy-pick','aria-pressed':s===focus,onclick:()=>choose(s),disabled:busy},
      h('img',{src:pic?mediaUrl(pic):s.src,alt:''}),h('span',{},name(s)));
    const r=div('row');
    if(run){
      const ts=run.tasks().filter(t=>t.index===i&&t.kind!=='image');
      const count=ts.filter(t=>run!.accepted(t)).length;
      const warning=ts.some(t=>run!.clip(t)?.warnings.length);
      r.append(div('no',num(i+1)),view,div('count',count===2?'✓':(warning?'!  ':'')+count+'/2'));
    }else{
      const chk=h('input',{type:'checkbox','aria-label':name(s),checked:on,disabled:busy||(!on&&selected.length>=14),onchange:()=>editOrder(s,0)});
      r.append(chk,view);
      if(on){
        const up=btn('↑',()=>editOrder(s,-1),'move',busy||i===0);
        const down=btn('↓',()=>editOrder(s,1),'move',busy||i===selected.length-1);
        up.setAttribute('aria-label',name(s)+' '+tx('oldinga','earlier','раньше'));
        down.setAttribute('aria-label',name(s)+' '+tx('orqaga','later','позже'));
        r.append(up,down);
      }
    }
    return r;
  }
  function preview(){
    const t=activeTask(), clip=run?.clip(t);
    const image=run?.media.get('image-'+t.index)?.data;
    const stage=div('stage');
    if(!raw && clip && !busy){
      const v=h('video',{src:mediaUrl(clip.data),controls:true,playsinline:true,loop:true});
      v.muted=true;
      stage.append(v);
      void v.play().catch(()=>undefined);
    } else stage.append(h('img',{src:!raw&&image?mediaUrl(image):focus.src,alt:name(focus)}),div('cap',name(focus)));
    const left=div('left',stage);
    if(!run){
      left.append(div('line',selected.map(name).join('   →   ')+(selected.length>1?'   →   '+name(selected[0]):'')));
      return left;
    }
    const bar=div('modes');
    bar.append(btn(tx('Asl kadr','Original','Исходный кадр'),()=>{raw=true;draw();},raw?'active':'',busy));
    for(const k of ['loop','flight'] as const){
      const match=run.tasks().find(a=>a.index===t.index&&a.kind===k)!;
      bar.append(btn(label(k)+(run.accepted(match)?' ✓':''),()=>{raw=false;mode=k;draw();},!raw&&k===mode?'active':'',busy));
    }
    left.prepend(bar);
    if(clip&&!busy&&!raw){
      const summary=div('line',taskName(t,selected));
      const thumbs=div('frames',...clip.frames.map(url=>h('img',{src:url,alt:''})));
      left.append(summary,thumbs);
      if(clip.warnings.length)left.append(div('warn',clip.warnings.map(label).join(' · ')));
      const ok=run.accepted(t);
      const checkAgain=btn(tx('Qayta tekshirish','Recheck','Проверить снова'),()=>void action(()=>locked(()=>run!.recheck(t,stop.signal))),'',!!run.state.retry);
      const change=btn(tx('Qayta yaratish','Regenerate','Создать заново'),()=>requestPrice(t),'',!!run.state.retry);
      const approve=btn(ok?tx('Tasdiqni bekor qilish','Undo approval','Отменить'):tx('Tekshirdim','Approve','Проверено'),()=>void action(()=>locked(async()=>{
        await run!.accept(t,!ok);
        if(!ok){
          const pending=run!.tasks().find(a=>a.kind!=='image'&&run!.clip(a)&&!run!.accepted(a));
          if(pending){focus=selected[pending.index];mode=pending.kind==='flight'?'flight':'loop';}
        }
      })),'primary',blocked(clip.warnings)||!!run.state.retry);
      left.append(div('review',h('span',{},tx('Bino shakli va odamlar oʻlchamini tekshiring.','Check building geometry and people’s scale.','Проверьте геометрию зданий и масштаб людей.')),change,...(blocked(clip.warnings)?[checkAgain]:[]),approve));
    }
    return left;
  }
  function quoteBox(q:Quote) {
    const checkbox=h('input',{type:'checkbox',id:'sy-consent'});
    const submit=btn(tx('Yaratishni boshlash','Generate','Создать'),()=>void execute(q,checkbox.checked),'primary',true);
    checkbox.onchange=()=>{submit.disabled=!confirmable(q,checkbox.checked);};
    const box=div('price',h('h3',{},repeat?taskName(repeat,selected):tx('Xarajat hisobi','Cost estimate','Расчёт стоимости')),
      div('costline',h('span',{},'Nano Banana 3 · 2K × '+q.images),usd(q.imageUsd*q.images)),
      div('costline',h('span',{},'Happy Wan · 4 s × '+(q.loops+q.flights)),usd(q.videoUsd*(q.loops+q.flights))),
      div('costline',h('strong',{},tx('Taxminiy tannarx','Estimated cost','Примерная стоимость')),h('strong',{},usd(q.totalUsd))),
      div('line',tx('Egasi hisobidan 0 tanga. Xizmat xarajati AQSH dollarida, yakuniy narx farq qilishi mumkin.','0 owner coins. Actual provider cost in USD may vary.','0 монет владельца. Итоговая стоимость сервиса в долларах США может отличаться.')));
    if(q.allowed)box.append(h('label',{},checkbox,tx('Kadrlar, rakurs nomlari va tavsiflarini fal.ai xizmatiga yuborish hamda xarajatni tasdiqlayman.','I approve the cost and sending frames, view names and descriptions to fal.ai.','Подтверждаю стоимость и отправку кадров, названий ракурсов и описаний в fal.ai.')));
    else box.append(div('warn',label('http-402')));
    box.append(div('review',btn(tx('Orqaga','Back','Назад'),end),submit));
    return box;
  }
  function viewData(){
    return {ids:selected.map(s=>s.id),geo:run?.changed||selected.some(s=>s.view==='custom')?undefined:result.geo};
  }
  // Local playback is independent of the paid queue. Require the current route length.
  function localTour(){
    const input=h('input',{type:'file',accept:'.mp4,video/mp4'});
    input.onchange=()=>{
      const movie=input.files?.[0];
      if(!movie||!el.open)return;
      void action(async()=>{
        if(!movie.size||movie.size>400*1024*1024)throw Error('local');
        const v=document.createElement('video');
        const src=URL.createObjectURL(movie);
        try{
          const length=await new Promise<number>((ok,no)=>{
            const fail=()=>no(Error('local'));
            const timeout=setTimeout(fail,12000);
            v.onloadedmetadata=()=>{clearTimeout(timeout);ok(v.duration);};
            v.onerror=()=>{clearTimeout(timeout);fail();};
            v.preload='metadata';v.src=src;
          });
          stop.signal.throwIfAborted();
          const rate=[1.5,1.25,1].find(s=>Math.abs(length-selected.length*(4+3/s))<.15);
          if(!rate)throw Error('length');
          screen=await presentMovie(movie,rate,title,selected.map(name),viewData());
        }finally{v.removeAttribute('src');v.load();URL.revokeObjectURL(src);}
      });
    };
    input.click();
  }
  function output(format:'preview'|'mp4'|'html') {
    void action(async()=>{
      const parts=run!.parts().map((part,i)=>({...part,label:name(selected[i])}));
      let b:Blob;
      try { b=format==='mp4'?await assemble(parts,speed):await standalone(parts,speed,title,viewData()); }
      catch {throw Error('export');}
      stop.signal.throwIfAborted();
      if(format==='preview'){screen=b;return;}
      const a=h('a',{href:URL.createObjectURL(b),download:'AI_Sayr_'+project+'.'+format});
      a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000);
    });
  }
  function draw(){
    if(!el.open)return;
    const top=el.querySelector('.sy-list')?.scrollTop??0;
    release();
    const close=btn('×',end,'close');
    close.setAttribute('aria-label',closeText);
    const head=div('head',div('brand',tx('AI Sayr','AI Tour','ИИ-тур'),h('small',{},tx('Sinov','Beta','Бета'))),h('strong',{},title),close);
    el.classList.toggle('sy-present',!!screen);
    if(screen){
      const frame=h('iframe',{sandbox:'allow-scripts',allow:'fullscreen',title,src:mediaUrl(screen)});
      el.replaceChildren(frame);
      return;
    }
    const items=run?selected:[...selected,...all.filter(s=>!selected.includes(s))];
    const total=selected.length;
    const nav=div('right',h('h3',{},tx('Rakurslar','Views','Ракурсы')+' · '+total),div('list',...items.map(row)));
    const body=focus?div('body',preview(),nav):div('empty',tx('Master rejada binoli loyihani oching yoki Renderga kamida ikkita kadr qoʻshing.','Open a master plan with buildings or add at least two views to Render.','Откройте проект со зданиями или добавьте не менее двух ракурсов.'));
    const foot=div('foot');
    if(busy) {
      foot.append(div('line',working?label(working.kind)+' · '+taskName(working,selected)+'  '+(run?.media.size??0)+' / '+total*3:tx('Tayyorlanmoqda…','Preparing…','Подготовка…')),btn(tx('Toʻxtatish','Stop','Остановить'),end));
    } else if(!run){
      foot.append(div('line',total+' × 4 s  +  '+total+' × '+(3/speed)+' s  ·  '+total*(4+3/speed)+' s'),
        btn(tx('Taqdimot · MP4 ochish','Present local MP4','Презентация · Открыть MP4'),localTour,'',total<2||total>14),
        btn(tx('Xarajatni hisoblash','Estimate cost','Рассчитать стоимость'),()=>requestPrice(),'primary',total<2||total>14||!cfg.enabled));
    } else if(reset){
      foot.append(div('line',tx('Shu qurilmadagi sayr tanlovi tozalanadi. Serverdagi ishlar saqlanadi.','Reset this tour on this device? Server jobs are kept.','Сбросить тур на устройстве? Задания на сервере сохранятся.')),
        btn(tx('Bekor qilish','Cancel','Отмена'),()=>{reset=false;draw();}),
        btn(tx('Yangidan boshlash','Start over','Начать заново'),()=>void action(()=>locked(async()=>{await run!.clear();run=undefined;selected=starting.slice();focus=selected[0];raw=false;reset=false;}))));
    }else{
      foot.append(btn(tx('Yangi sayr','New tour','Новый тур'),()=>{reset=true;draw();}));
      const bad=run.tasks().find(t=>run!.state.records[taskKey(t)]?.failed);
      if(run.state.retry || !done(run)){
        if(bad&&!run.state.retry)foot.append(btn(label(bad.kind)+' · '+tx('Qayta hisoblash','Requote','Пересчитать'),()=>requestPrice(bad),'primary'));
        else foot.append(btn(nextText,()=>void execute(),'primary'));
      }else{
        const accepted=run.tasks().filter(t=>run!.accepted(t)).length;
        if(accepted<total*2)foot.append(div('line',tx('Tekshirilgan','Reviewed','Проверено')+' '+accepted+' / '+total*2));
        else {
          const speeds=div('modes',...[1,1.25,1.5].map(s=>btn(s+'×',()=>{speed=s;draw();},speed===s?'active':'')));
          speeds.setAttribute('aria-label',tx('Parvoz tezligi','Flight speed','Скорость перелёта'));
          foot.append(speeds,btn('MP4',()=>output('mp4')),btn('HTML',()=>output('html')),btn(tx('Taqdimot','Presentation','Презентация')+' · '+Number((total*(4+3/speed)).toFixed(1))+' s',()=>output('preview'),'primary'));
        }
      }
    }
    const msg=error||(run?.changed?label('changed'):!cfg.enabled?cfg.message||label('http-503'):result.unavailable?tx('3D kadrlarni olish imkoni boʻlmadi.','Could not capture the 3D scene.','Не удалось получить 3D-кадры.'):'');
    el.replaceChildren(head,body,...(msg?[div('warn',msg)]:[]),foot);
    nav.querySelector('.sy-list')!.scrollTop=top;
    if(run && window.innerWidth>820)nav.querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest'});
    if(cost&&!busy) {
      body.inert=true;foot.inert=true;
      const layer=div('layer',quoteBox(cost));
      el.append(layer);layer.querySelector('input')?.focus();
    }
  }
  if(run){
    selected=run.shots; focus=selected[0];
    await action(()=>locked(()=>run!.run(stop.signal,update,true)));
    focus=selected[0];
  }
  draw();
}
