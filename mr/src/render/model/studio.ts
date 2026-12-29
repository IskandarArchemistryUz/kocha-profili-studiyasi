import { h } from '../../ui/dom';
import { tx } from '../sayr/labels';
import { loadModel, acceptModels, maxModelBytes } from './load';
import { preview, releaseModel } from './scene';
import type { ModelOptions, Up } from './normalize';
import './studio.css';

type Shot={name:string;img:string};
export function openModelStudio(allowTour:boolean,save:(shots:Shot[],tour:boolean)=>Promise<void>){
  if(document.getElementById('model-studio'))return;
  const label=tx('3D model','3D model','3D-модель');
  const dlg=h('dialog',{id:'model-studio','aria-label':label});
  const button=(s:string,fn:()=>void,id='',cls='')=>h('button',{type:'button',class:cls,id:id||undefined,onclick:fn},s);
  const file=h('input',{type:'file',hidden:true,accept:acceptModels});
  const change=button(tx('Faylni almashtirish','Replace file','Заменить файл'),()=>file.click());
  const name=h('span',{class:'md-filename'});
  const close=button('×',()=>dlg.close(),'','md-close');
  close.setAttribute('aria-label',tx('Yopish','Close','Закрыть'));
  const video=h('div',{class:'md-view'});
  const drop=button(tx('3D model yuklash','Open a 3D model','Загрузить 3D-модель'),()=>file.click(),'model-browse','md-primary');
  const alert=h('p',{role:'alert',hidden:true});
  const progress=h('div',{role:'status',hidden:true});
  const hero=h('div',{class:'md-hero'},
    h('div',{class:'md-glyph','aria-hidden':true},h('div',{})),
    h('h2',{},tx('Modelni shu yerga tashlang','Drop a model here','Перетащите модель сюда')),
    h('p',{},'OBJ · GLB · glTF · IFC · FBX · SKP · 3DS · DXF'),
    drop,h('small',{},tx('128 MB gacha. Model shu qurilmada ochiladi.','Up to 128 MB. The model opens locally.','До 128 МБ. Модель открывается на этом устройстве.')));
  const tools=h('div',{class:'md-tools'}), strip=h('div',{class:'md-strip'}), size=h('span',{class:'md-size'});
  const workspace=h('div',{class:'md-work',hidden:true},video,tools,strip);
  const footer=h('footer',{hidden:true});
  const title=h('header',{},h('b',{},label),name,size,change,close);
  change.hidden=true;
  dlg.append(file,title,hero,workspace,progress,alert,footer);
  document.body.append(dlg);dlg.showModal();
  const stop=new AbortController();
  const shots:Shot[]=[];
  let scene:ReturnType<typeof preview>|undefined, busy=false, options:ModelOptions={};
  function error(s:string){alert.hidden=!s;alert.textContent=s;}
  function wait(state:boolean){
    busy=state;
    for(const b of dlg.querySelectorAll('button,select'))b.toggleAttribute('disabled',state&&b!==close);
    progress.hidden=!state;
    if(!state)paint();
  }
  const add=button(tx('+ Kadr olish','+ Capture view','+ Добавить ракурс'),()=>capture(false),'model-add');
  const auto=button(tx('5 ta tayyor rakurs','5 automatic views','5 авторакурсов'),()=>capture(true),'model-auto');
  const home=button(tx('Markazga','Recenter','По центру'),()=>scene?.pose());
  const send=button(tx('Renderga olish','Use in Render','В Render'),()=>void submit(false),'model-use','md-primary');
  const tour=button(tx('AI Sayr','AI Tour','ИИ-тур'),()=>void submit(true),'model-tour');
  function paint(){
    strip.replaceChildren(...shots.map((s,i)=>{
      const del=button('×',()=>{shots.splice(i,1);paint();});
      del.setAttribute('aria-label',tx('Oʻchirish','Remove','Удалить')+' '+(i+1));
      return h('div',{class:'md-shot'},h('img',{src:s.img,alt:s.name}),h('span',{},String(i+1)),del);
    }));
    strip.hidden=shots.length===0;
    send.disabled=busy||!scene;
    tour.disabled=busy||shots.length<2;
    add.disabled=busy||shots.length>=14;
    auto.disabled=busy||shots.length>9;
    send.textContent=tx('Renderga olish','Use in Render','В Render')+(shots.length?' · '+shots.length:'');
  }
  function adjust(){
    if(!scene)return;
    const m=scene.model;
    size.textContent=[m.size.x,m.size.z,m.size.y].map(n=>Number(n.toFixed(2))).join(' × ')+' m';
    function field(id:keyof ModelOptions,title:string,values:string[][]){
      const select=h('select',{id:'model-'+id,'aria-label':title},...values.map(([v,t])=>h('option',{value:v},t)));
      select.value=m[id];
      select.onchange=()=>{
        options={...options,[id]:select.value};
        scene!.adjust(options);shots.length=0;paint();adjust();
      };
      return h('label',{},title,select);
    }
    tools.replaceChildren(
      field('units',tx('Birlik','Unit','Единицы'),['m','mm','cm','ft'].map(x=>[x,x])),
      field('up',tx('Tepa','Up','Верх'),(['y','z'] as Up[]).map(x=>[x,x.toUpperCase()])),
      field('ground',tx('Yer','Ground','Земля'),[['zero','±0.00'],['bottom',tx('Tagi','Base','Низ')]]),
      field('center',tx('Koʻrinish','Frame','Вид'),[['building',tx('Bino','Building','Здание')],['all',tx('Atrofi bilan','Full site','С окружением')]]), home);
  }
  function capture(multiple:boolean){
    if(!scene||busy||shots.length+(multiple?5:1)>14)return;
    try{
      error('');
      const data=scene.capture(multiple?[0,1,2,3,4]:undefined);
      for(const img of data)if(!shots.some(s=>s.img===img))shots.push({img,name:name.textContent!.replace(/\.[^.]+$/,'')+' · '+(shots.length+1)});
      shots.forEach((s,i)=>s.name=name.textContent!.replace(/\.[^.]+$/,'')+' · '+(i+1));
      paint();strip.scrollLeft=strip.scrollWidth;
    }catch{error(tx('Kadr olinmadi.','Could not capture view.','Не удалось получить ракурс.'));}
  }
  async function submit(asTour:boolean){
    if(!shots.length)capture(false);
    if(!shots.length||busy||asTour&&shots.length<2)return;
    progress.textContent=tx('Kadrlar saqlanmoqda…','Saving views…','Сохранение ракурсов…');
    wait(true);close.disabled=true;
    try{await save(shots,asTour);dlg.close();}
    catch{error(tx('Kadrlarni saqlab boʻlmadi. Qurilmadagi boʻsh joyni tekshiring.','Unable to save views. Check free space.','Не удалось сохранить ракурсы. Проверьте свободное место.'));}
    finally{wait(false);}
  }
  async function load(f?:File){
    if(!f||busy)return;
    error('');progress.textContent=tx('Model ochilmoqda…','Opening model…','Открытие модели…');wait(true);
    try{
      if(!f.size||f.size>maxModelBytes)throw Error('size');
      const raw=await loadModel(f.name,await f.arrayBuffer(),stop.signal);
      if(!dlg.open){releaseModel(raw);return;}
      const next=h('div',{class:'md-view'});
      let ready:ReturnType<typeof preview>;
      try{ready=preview(next,raw,f.name);}catch(e){releaseModel(raw);throw e;}
      scene?.dispose();scene=ready;
      workspace.firstElementChild?.replaceWith(next);
      name.textContent=f.name; options={};shots.length=0;
      hero.hidden=true;workspace.hidden=false;change.hidden=false;footer.hidden=false;adjust();
    }catch(e){
      const code=e instanceof Error?e.message:'';
      error(code==='size'?tx('Fayl hajmi 1 baytdan 128 MB gacha boʻlishi kerak.','Choose a non-empty file up to 128 MB.','Выберите непустой файл до 128 МБ.'):
        code==='external'?tx('Tekstura va geometriyani bitta GLB fayliga joylang.','Embed geometry and textures in one GLB.','Сохраните геометрию и текстуры в одном GLB.'):
        /webgl/i.test(code)?tx('WebGL 2 ishlamayapti.','WebGL 2 is unavailable.','WebGL 2 недоступен.'):
        tx('Model ochilmadi. 3D geometriyani tekshiring yoki GLB faylini tanlang.','Could not read model. Check the geometry or choose a GLB file.','Модель не открылась. Проверьте геометрию или выберите GLB.'));
    }finally{wait(false);}
  }
  footer.append(add,auto,h('span',{class:'md-space'}),...(allowTour?[tour]:[]),send);
  file.onchange=()=>{const f=file.files?.[0];file.value='';void load(f);};
  dlg.ondragover=e=>{e.preventDefault();};
  dlg.ondrop=e=>{e.preventDefault();void load(e.dataTransfer?.files[0]);};
  dlg.oncancel=e=>{if(close.disabled)e.preventDefault();};
  dlg.onclose=()=>{stop.abort();scene?.dispose();shots.length=0;dlg.remove();};
}
