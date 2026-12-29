import * as T from 'three';
import type { Part, Instance } from './cad.worker';
type Decoded = {glb?:ArrayBuffer;parts:Map<number,Part>;instances:Instance[];error?:boolean};

// Direct DXF primitives only. Keep plan linework as lines, with no invented storeys.
export function parseDxf(text:string) {
  const lines=text.replace(/^\uFEFF/,'').split(/\r?\n/);
  const faces:number[]=[], edges:number[]=[];
  let unit=0, entity='', closed=false, points:number[][]=[], inEntities=false, section=false, units=false;
  function finish(){
    const p=points;
    if(['3DFACE','SOLID','TRACE'].includes(entity)&&p.length>=3){
      faces.push(...p[0],...p[1],...p[2]);
      if(p[3])faces.push(...p[entity==='3DFACE'?0:1],...p[entity==='3DFACE'?2:3],...p[entity==='3DFACE'?3:2]);
    }else if(entity==='LINE'||entity==='LWPOLYLINE'){
      for(let j=1;j<p.length;j++)edges.push(...p[j-1],...p[j]);
      if(closed&&p.length>2)edges.push(...p[p.length-1],...p[0]);
    }
    points=[];closed=false;
  }
  for(let i=0;i+1<lines.length;i+=2){
    const code=Number(lines[i]),v=lines[i+1].trim();
    if(code===9&&v==='$INSUNITS'){units=true;continue;}
    if(units){if(code===70)unit=Number(v);units=false;}
    if(code===0){
      finish();entity=v;section=v==='SECTION';
      if(v==='ENDSEC')inEntities=false;
      continue;
    }
    if(section&&code===2){inEntities=v==='ENTITIES';section=false;continue;}
    if(!inEntities)continue;
    if(code===70)closed=!!(Number(v)&1);
    if(code<10||code>33||code%10>3)continue;
    const axis=Math.floor(code/10)-1,index=entity==='LWPOLYLINE'?points.length-(axis===0?0:1):code%10;
    if(index<0)continue;
    (points[index]??=[0,0,0])[axis]=Number(v);
  }
  finish();
  const group=new T.Group();
  group.userData.units=({4:'mm',5:'cm',6:'m',2:'ft'} as Record<number,string>)[unit];
  if(unit===1){group.scale.setScalar(.0254);group.userData.units='m';}
  function geo(data:number[]){
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(data,3));return g;
  }
  if(faces.length){const g=geo(faces);g.computeVertexNormals();group.add(new T.Mesh(g,new T.MeshLambertMaterial({color:0xe3ded4,side:T.DoubleSide})));}
  if(edges.length)group.add(new T.LineSegments(geo(edges),new T.LineBasicMaterial({color:0x273a4a})));
  if(!group.children.length)throw Error('empty');
  return group;
}
export async function readCad(ext:string, data:ArrayBuffer, readGltf:(b:ArrayBuffer)=>Promise<T.Object3D>,signal?:AbortSignal){
  if(ext==='dxf')return parseDxf(new TextDecoder().decode(data));
  const worker=new Worker(new URL('./cad.worker.ts',import.meta.url),{type:'module'});
  const result=await new Promise<Decoded>((resolve,reject)=>{
    const abort=()=>{finish();reject(Error('format'));};
    const timeout=setTimeout(abort,90000);
    signal?.addEventListener('abort',abort,{once:true});
    const finish=()=>{clearTimeout(timeout);signal?.removeEventListener('abort',abort);worker.terminate();};
    worker.onmessage=e=>{finish();resolve(e.data);};
    worker.onerror=abort;
    worker.postMessage({base:document.baseURI,ext,data},[data]);
    worker.onmessageerror=abort;
  }).finally(()=>worker.terminate());
  if(result.error)throw Error('format');
  if(result.glb)return readGltf(result.glb);
  const group=new T.Group(), shapes=new Map<number,T.BufferGeometry>(), colors=new Map<string,T.Material>();
  group.userData.upAxis='y';group.userData.units='m';
  for(const {key,matrix,rgba,id} of result.instances){
    if(!shapes.has(key)){
      const {verts,indices}=result.parts.get(key)!;
      if(!indices.length)continue;
      const g=new T.BufferGeometry(),attr=new T.InterleavedBuffer(verts,6);
      g.setAttribute('position',new T.InterleavedBufferAttribute(attr,3,0));
      g.setAttribute('normal',new T.InterleavedBufferAttribute(attr,3,3));
      g.setIndex(new T.BufferAttribute(indices,1));shapes.set(key,g);
    }
    const k=rgba.join(',');
    if(!colors.has(k))colors.set(k,new T.MeshLambertMaterial({color:new T.Color(...rgba.slice(0,3) as [number,number,number]),side:T.DoubleSide,transparent:rgba[3]<1,opacity:rgba[3]}));
    const mesh=new T.Mesh(shapes.get(key)!,colors.get(k)!);
    mesh.name='IFC '+id;mesh.userData.expressID=id;
    mesh.matrix.fromArray(matrix);mesh.matrixAutoUpdate=false;
    group.add(mesh);
  }
  if(!group.children.length)throw Error('empty');
  return group;
}
