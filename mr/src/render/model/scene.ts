import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { normalizeModel, type ModelOptions } from './normalize';

export function releaseModel(obj:T.Object3D) {
  const mats=new Set<T.Material>(), tex=new Set<T.Texture>();
  obj.traverse(n=>{
    const m=n as T.Mesh;
    m.geometry?.dispose();
    if(m.material) for(const a of Array.isArray(m.material)?m.material:[m.material]) mats.add(a);
  });
  for(const m of mats){
    for(const value of Object.values(m))if(value instanceof T.Texture)tex.add(value);
    m.dispose();
  }
  for(const t of tex){t.dispose();if(typeof ImageBitmap!=='undefined'&&t.source?.data instanceof ImageBitmap)t.source.data.close();}
}

export function preview(host:HTMLElement, raw:T.Object3D, ext:string){
  const world=new T.Scene(), cam=new T.PerspectiveCamera(39,16/9,.05,10000);
  let model=normalizeModel(raw,ext);
  const gpu=new T.WebGLRenderer({antialias:true,alpha:false,preserveDrawingBuffer:false});
  const controls=new OrbitControls(cam,gpu.domElement);
  gpu.domElement.setAttribute('aria-label','3D');
  host.replaceChildren(gpu.domElement);
  world.background=new T.Color(0xe1e9ef);
  const floor=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshLambertMaterial({color:0xe6e3dc,side:T.DoubleSide}));
  floor.receiveShadow=true;floor.rotation.x=-Math.PI/2;
  const key=new T.DirectionalLight(0xfff1d8,2.05);
  key.castShadow=true;key.shadow.mapSize.set(1536,1536);key.shadow.bias=-.00025;
  world.add(key,new T.HemisphereLight(0xf5f8ff,0xcebcaa,2.05),floor);
  gpu.shadowMap.enabled=true;
  gpu.shadowMap.type=T.PCFShadowMap;
  gpu.shadowMap.autoUpdate=false;
  raw.traverse(n=>{
    const m=n as T.Mesh;if(!m.isMesh)return;
    m.receiveShadow=true;m.castShadow=!(m.material as T.Material)?.transparent;
    if((m as T.SkinnedMesh).isSkinnedMesh)m.frustumCulled=false;
  });
  let frame=0,closed=false;
  function draw(){if(!closed)gpu.render(world,cam);}
  function request(){if(!frame&&!closed)frame=requestAnimationFrame(()=>{frame=0;draw();});}
  function resize(){
    if(closed)return;
    const width=Math.min(1920,Math.max(320,Math.round(host.clientWidth*Math.min(2,devicePixelRatio))));
    gpu.setSize(width,Math.round(width*9/16),false);request();
  }
  const observer=new ResizeObserver(resize);observer.observe(host);
  controls.addEventListener('change',request);
  controls.maxPolarAngle=Math.PI*.499;
  // Horizontal orbit around the narrow side yields both façades and high oblique views.
  function pose(index=0){
    const {size:s,focus}=model;
    const [az,el]=[[32,21],[-29,7],[0,2],[141,16],[-134,40]][index];
    const a=(az+(s.z>s.x?90:0))*Math.PI/180, e=el*Math.PI/180;
    const dir=new T.Vector3(Math.sin(a)*Math.cos(e),Math.sin(e),Math.cos(a)*Math.cos(e));
    const target=focus.getCenter(new T.Vector3());
    if(floor.visible)target.y=Math.max(0,focus.max.y)*.48;
    const width=Math.abs(Math.cos(a))*s.x+Math.abs(Math.sin(a))*s.z;
    const depth=Math.abs(Math.sin(a))*s.x+Math.abs(Math.cos(a))*s.z;
    const height=floor.visible?focus.max.y:s.y;
    const dist=Math.max(.02,Math.max(width*9/16,height*Math.cos(e)+depth*Math.sin(e))*.56/Math.tan(cam.fov*Math.PI/360)+(depth*Math.cos(e)+height*Math.sin(e))*.5);
    cam.position.copy(target).addScaledVector(dir,dist);
    controls.target.copy(target);controls.update();request();
  }
  function install(){
    const d=Math.max(model.size.length(),.1);
    world.add(model.root);
    floor.visible=model.size.y>1e-5&&model.focus.max.y>0;
    floor.position.y=-d*.0002;
    floor.scale.setScalar(d*100);
    key.position.set(.5*d,1.4*d,.85*d);
    Object.assign(key.shadow.camera,{left:-d,right:d,bottom:-d,top:d,near:.01*d,far:4*d});
    key.shadow.camera.updateProjectionMatrix();key.shadow.normalBias=d*.0004;gpu.shadowMap.needsUpdate=true;
    cam.near=Math.max(.0001,d*.0002);cam.far=d*110;cam.updateProjectionMatrix();
    controls.minDistance=d*.006;controls.maxDistance=d*22;
    pose();resize();
  }
  install();
  return {
    get model(){return model;},
    pose,
    adjust(options:ModelOptions){
      world.remove(model.root);
      model=normalizeModel(raw,ext,options);install();
    },
    capture(poses?:number[]){
      const position=cam.position.clone(),target=controls.target.clone();
      try{
        gpu.setSize(2048,1152,false);
        return (poses??[-1]).map(i=>{
          if(i>=0)pose(i);
          draw();
          if(gpu.getContext().isContextLost())throw Error('webgl');
          const img=gpu.domElement.toDataURL('image/webp',.95);
          if(img.length<100)throw Error('webgl');
          return img;
        });
      }finally{cam.position.copy(position);controls.target.copy(target);controls.update();resize();}
    },
    dispose(){
      closed=true;observer.disconnect();cancelAnimationFrame(frame);
      controls.dispose();key.shadow.dispose();releaseModel(world);gpu.dispose();gpu.forceContextLoss();gpu.domElement.remove();
    }
  };
}
