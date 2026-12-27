/** Sayrning ommaviy reja maʼlumoti. Faqat chizma va uning koʻrsatkichlari.
 * Geografik koordinatalar, loyiha identifikatorlari va promptlarni eksport qilmaymiz.
 * SVG: sharq oʻngga, shimol yuqoriga, birlik metr. Azimut shimoldan soat yoʻnalishida. */
import type { Project } from '../../core/doc';
import { demoRow } from '../../core/demography';
import { deriveMemo, ringDist } from '../../core/derive';
import { frame, area, type XY } from '../../core/geo';
import { landscape } from '../../core/landscape';
import { floorAt } from '../../core/levels';
import { computePlan, pointIn } from '../../core/plan';
import { isMat, shapeOf, wallColor } from '../../core/roof';
import type { RkCam } from '../../scene/rakurslar';
import { hajmlar } from '../../taqdimot/joylar';
import { joyHol, Tosiq, yol, type Hol } from '../../taqdimot/parvoz';

export type GeoSample = [x:number, y:number, h:number, bearing:number, fov:number];
export interface GeoShot {
  x:number; y:number; h:number; bearing:number; fov:number;
  ids:number[];
  block?:number;
  floor?:number;
  local?:{ trees:number; green:number; play:number };
}
export interface Geography {
  place?:string;
  bounds:[number,number,number,number];
  site:string;
  holes?:string[];
  roads:string[];
  b:{ pts:string; floors:number; area:number; mat:string; roof:string; col:string }[];
  trees:[number,number,number][];
  green:string[];
  play:{kind:string;pts:string}[];
  totals:{
    siteHa:number; blocks:number; buildings:number; apartments:number; population:number;
    footprint:number; gfa:number; green:number; parking:number; trees:number;
    minFloors:number; maxFloors:number; roofGreen:number; flat:number;
  };
  shots:Record<string,GeoShot>;
  tracks:Record<string,GeoSample[]>;
}

const round = (v:number) => Math.round(v*1000)/1000 || 0;
const points = (ring:XY[]) => ring.map(([x,y])=>round(x)+','+round(-y)).join(' ');
const degrees = 180/Math.PI;
function sample(a:Hol):GeoSample {
  return [round(a.p.x),round(a.p.z),round(a.p.y),round((360-a.yaw*degrees%360)%360)%360,
    round(2*Math.atan(a.tv*16/9)*degrees)];
}
function camera(c:RkCam):Hol {
  const [x,h,y]=c.pos,[tx,th,ty]=c.tgt;
  // Kechki variantlarda ham kadr olingan haqiqiy kamerani saqlaymiz.
  return joyHol({
    id:c.id==='kech'?'balkon':c.id==='tun'?'kocha':c.id,
    p:[x,y,h], t:[tx,ty,th], ikki:c.two, obj:c.lens,
    nom:c.nom, qisqa:'', matn:'', tik:0, yaqin:0,
    chiq:c.fg?[...c.fg.n,0.35]:undefined,
  });
}

function route(a:Hol,b:Hol, obstacles:Tosiq):GeoSample[] {
  // Lab 3D yoʻli. AI videodagi har bir obyektning oʻlchangan harakati emas.
  const path=yol(a,b,obstacles);
  return Array.from({length:25},(_,k)=>{
    if(!k)return sample(a);
    if(k===24)return sample(b);
    return sample(path.at(k/24));
  });
}

export async function geography(doc:Project, cameras:RkCam[], cancelled?:()=>boolean):Promise<Geography|undefined> {
  const local=frame(doc.origin).toLocal;
  const buildings=doc.buildings.filter(b=>b.floors>0 && b.footprint.length>=3);
  if(!buildings.length)return;
  const rings=buildings.map(b=>b.footprint.map(local));
  const boundary=doc.site?.rings[0]?.map(local)??[];
  const extent=boundary.length>=3 ? boundary : rings.flat();
  let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;
  for(const [x,y] of extent) {
    x0=Math.min(x0,x);y0=Math.min(y0,-y);
    x1=Math.max(x1,x);y1=Math.max(y1,-y);
  }
  if(![x0,y0,x1,y1].every(Number.isFinite)||x1<=x0||y1<=y0)return;
  const data=deriveMemo(doc), blocks=computePlan(doc).blocks;
  const yards=doc.settings.yards?landscape(doc):[];
  const b=buildings.map((item,i)=>({
    pts:points(rings[i]), floors:item.floors, area:round(area(rings[i])),
    mat:isMat(item.mat)?item.mat:'', roof:shapeOf(item.roof),
    col:'#'+wallColor(item).toString(16).padStart(6,'0'),
  }));
  const floors=b.map(item=>item.floors);
  const totals={
    siteHa:data.siteHa, blocks:data.blocks, buildings:b.length, apartments:data.apartments,
    population:Math.round(data.population), footprint:data.footprint, gfa:data.gfa,
    green:data.yardGreen, parking:data.parkingProv, trees:data.yardTrees,
    minFloors:Math.min(...floors), maxFloors:Math.max(...floors), roofGreen:data.greenRoof,
    flat:b.filter(item=>item.roof==='tekis').length,
  };
  // Toj radiusi va markaz balandligi sahnadagi treeMeshes oʻlchamlariga mos.
  const trees=yards.flatMap(y=>y.trees).map(([x,y],i):[number,number,number]=>
    [round(x),round(-y),round(2.4+((i*37)%10)/10)]);
  const green=yards.flatMap(y=>y.green).map(polygon=>
    polygon.map(ring=>'M'+points(ring)+'Z').join(''));
  const play=yards.flatMap(y=>y.play).map(p=>({kind:p.kind,pts:points(p.ring)}));
  const poses=new Map<string,Hol>();
  const shots:Geography['shots']={};
  for(const cam of cameras) {
    if(cam.axo || cam.lens<=0 || ![cam.lens,...cam.pos,...cam.tgt].every(Number.isFinite))continue;
    const pose=camera(cam);
    const [x,y,h,bearing,fov]=sample(pose);
    const s:GeoShot={x,y,h,bearing,fov,ids:[]};
    // Balkon va xona uchun old plan, fasad va kirish uchun kamera nishoni.
    const target=cam.fg?.at ?? (cam.id==='kirish'||cam.id==='detal' ? [cam.tgt[0],cam.tgt[2]] as XY : undefined);
    if(target) {
      let nearest=-1, dist=cam.id==='kirish'?4:.5;
      for(let i=0;i<rings.length;i++) {
        const d=ringDist(rings[i],[target]);
        if(d<dist){dist=d;nearest=i;}
      }
      if(nearest>=0) {
        s.ids.push(nearest);
        if(cam.fg)s.floor=floorAt(doc.settings,buildings[nearest],cam.pos[1]);
      }
    }
    if(!pose.baland) {
      const xy:XY=target??[cam.pos[0],cam.pos[2]];
      const j=blocks.findIndex(block=>pointIn(xy,block.rings));
      if(j>=0) {
        s.block=j;
        const localYards=yards.filter(y=>y.block===j && !y.social);
        if(localYards.length)s.local=localYards.reduce((a,y)=>({
          trees:a.trees+y.trees.length,green:a.green+y.areas.green,play:a.play+y.areas.play
        }),{trees:0,green:0,play:0});
      }
    }
    shots[cam.id]=s;
    poses.set(cam.id,pose);
  }
  const tracks:Geography['tracks']={};
  if (poses.size>1) {
    const obstacles=new Tosiq(hajmlar(doc),trees.map(([x,z,r],i)=>({x,z,r,h:3.5+((i*53)%10)/5+r*.6})));
    // Bir xil kadrning kunduzgi va kechki variantlari bir yoʻldan foydalanadi.
    // Har ikki yoʻnalishni ham rejalaymiz: rakurslar tartibini egasi oʻzgartira oladi.
    const cache=new Map<string,GeoSample[]>();
    let checkpoint=Date.now();
    for(const [from,a] of poses)for(const [to,b] of poses) {
      if(from===to)continue;
      if(Date.now()-checkpoint>40) {
        await new Promise<void>(resolve=>setTimeout(resolve,0));
        checkpoint=Date.now();
      }
      if(cancelled?.())return;
      const pair=JSON.stringify([a,b]);
      const samples=cache.get(pair)??route(a,b,obstacles);
      cache.set(pair,samples);
      tracks[from+'>'+to]=samples;
    }
  }
  return {
    place:doc.settings.district.length>4
      ? [demoRow(doc.settings.district.slice(0,4))?.name,demoRow(doc.settings.district)?.name].filter(Boolean).join(' · ')
      : undefined,
    bounds:[round(x0),round(y0),round(x1),round(y1)],site:points(boundary),
    holes:doc.site?.rings.slice(1).map(r=>points(r.map(local))),
    roads:doc.streets.map(s=>points(s.axis.map(local))),b,green,play,trees,totals,shots,tracks,
  };
}
