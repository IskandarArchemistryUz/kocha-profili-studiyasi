// The model never leaves this worker. Only the two local decoder modules are imported.
type Part = { verts: Float32Array; indices: Uint32Array; };
type Instance = { key: number; matrix: number[]; rgba: number[]; id: number };
type IfcVector = { size(): number; get(i:number):{geometryExpressID:number; flatTransformation:number[]; color:{x:number;y:number;z:number;w:number}} };
type Geometry = { GetVertexData():number; GetVertexDataSize():number; GetIndexData():number; GetIndexDataSize():number; delete():void };
interface Ifc {
  Init(locate:(name:string)=>string, single:boolean):Promise<void>;
  OpenModel(data:Uint8Array, settings:{COORDINATE_TO_ORIGIN:boolean}):number;
  StreamAllMeshes(id:number, cb:(m:{expressID:number;geometries:IfcVector})=>void):void;
  GetGeometry(id:number,key:number):Geometry;
  GetVertexArray(ptr:number,n:number):Float32Array;
  GetIndexArray(ptr:number,n:number):Uint32Array;
  CloseModel(id:number):void;
}
self.onmessage = async (e:MessageEvent<{base:string; ext:string; data:ArrayBuffer}>)=>{
  const {base,ext,data}=e.data;
  try {
    const dir=new URL('model-codecs/',base);
    if(dir.origin!==self.location.origin) throw Error();
    if(ext==='skp'){
      const skp=await import(/* @vite-ignore */ new URL('skp-1110.js',dir).href);
      const bytes:Uint8Array=skp.toGLB(skp.buildScene(new Uint8Array(data)));
      const glb=bytes.slice().buffer;
      self.postMessage({glb},{transfer:[glb]});
      return;
    }
    const module=await import(/* @vite-ignore */ new URL('ifc-0081.js',dir).href);
    const api:Ifc=new module.IfcAPI();
    await api.Init(()=>new URL('ifc-0081.wasm',dir).href,true);
    const id=api.OpenModel(new Uint8Array(data),{COORDINATE_TO_ORIGIN:true});
    if(id<0) throw Error();
    const parts=new Map<number,Part>(), instances:Instance[]=[], transfer:Transferable[]=[];
    let total=0;
    try{
      api.StreamAllMeshes(id,m=>{
        for(let i=0;i<m.geometries.size();i++){
          const entry=m.geometries.get(i), key=entry.geometryExpressID;
          if(!parts.has(key)){
            const g=api.GetGeometry(id,key);
            try{
              const verts=api.GetVertexArray(g.GetVertexData(),g.GetVertexDataSize()).slice();
              const indices=api.GetIndexArray(g.GetIndexData(),g.GetIndexDataSize()).slice();
              total+=verts.byteLength+indices.byteLength;
              if(total>256*1024*1024) throw Error();
              parts.set(key,{verts,indices}); transfer.push(verts.buffer,indices.buffer);
            }finally{g.delete();}
          }
          if(instances.length>=150000) throw Error();
          const {x,y,z,w}=entry.color;
          instances.push({id:m.expressID,key,matrix:Array.from(entry.flatTransformation),rgba:[x,y,z,w]});
        }
      });
    }finally{api.CloseModel(id);}
    self.postMessage({parts,instances},{transfer});
  }catch{self.postMessage({error:true});}
};
export type { Part, Instance };
