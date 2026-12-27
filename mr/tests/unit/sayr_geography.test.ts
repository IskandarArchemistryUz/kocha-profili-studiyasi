import { describe, expect, it } from 'vitest';
import { newMrProject, type Project } from '../../src/core/doc';
import { frame, type XY } from '../../src/core/geo';
import type { RkCam } from '../../src/scene/rakurslar';
import { geography } from '../../src/render/sayr/geography';
import { viewer } from '../../src/render/sayr/viewer';

function sample() {
  const doc = newMrProject('Private test name');
  doc.origin = [40, 40];
  const fr = frame(doc.origin);
  const ring = (...pts: XY[]) => pts.map(fr.toGeo);
  doc.site = { rings: [ring([0,0],[90,0],[90,60],[0,60])] };
  doc.buildings = [{
    id: 'hidden-building-id', use: 'turar', floors: 6, nonRes: 1,
    footprint: ring([5,5],[25,5],[25,20],[5,20]), mat: 'tosh', roof: 'tort'
  }];
  doc.settings.yards = false;
  const a: RkCam = {
    id:'balkon', nom:'', hint:'hidden-prompt', facts:{}, pos:[25.3,8.2,10], tgt:[55,8.2,10],
    lens:24, two:false, fg:{ at:[25,10], n:[1,0], y:6.6, w:3, d:1, z0:1 }
  };
  const b: RkCam = { id:'hovli', nom:'', hint:'', facts:{}, pos:[50,1.6,24], tgt:[50,1.6,40], lens:24, two:true };
  return {doc,a,b};
}

describe('AI Sayr · geography', () => {
  it('exports only the selected route, reordered captions and safe project facts',async()=>{
    const {doc,a,b}=sample();
    const geo=(await geography(doc,[a,b]))!;
    const movie=new Blob(['test']);
    const file=await viewer(movie,'</script><div data-unsafe>', ['Hovli','Balkon','Boshqa'],4,2,'uz',
      {geo,ids:['hovli','balkon','src-x']});
    const html=await file.text();
    const meta=JSON.parse(html.split('id="meta">')[1].split('</script>')[0]);
    expect(html).not.toMatch(/hidden-prompt|hidden-building-id|<div data-unsafe>|Private test name/);
    expect(meta.shots[0].title).toBe('Ichki hovli');
    expect(meta.shots[1].ids).toEqual([0]);
    expect(meta.route[0].track.at(-1)).toEqual(meta.route[1].pose);
    expect(meta.route[2]).toBeNull();
    expect(meta.stats[2][1]).toBe('1');
    expect(meta.buildings[0][0][1]).toBe('6');
    expect(meta.span).toBe(6);
  });
  it('returns just the public plan, derived project totals and native lens directions', async () => {
    const {doc,a,b}=sample();
    const geo=(await geography(doc,[a,b]))!;
    expect(geo.bounds).toEqual([0,-60,90,0]);
    expect(geo.site).toBe('0,0 90,0 90,-60 0,-60');
    expect(geo.b[0]).toMatchObject({area:300,floors:6,mat:'tosh',roof:'tort'});
    expect(geo.totals).toMatchObject({buildings:1,minFloors:6,maxFloors:6,flat:0});
    expect(geo.totals.siteHa).toBeCloseTo(.54);
    expect(geo.shots.balkon).toMatchObject({x:25.3,y:-10,h:8.2,bearing:90,ids:[0],floor:3});
    expect(geo.shots.hovli).toMatchObject({bearing:0,ids:[]});
    expect(geo.shots.balkon.fov).toBeCloseTo(78.55,1);
    expect(JSON.stringify(geo)).not.toMatch(/hidden|Private test name/);
  });

  it('preserves both travel directions and the exact endpoints after reordering', async () => {
    const {doc,a,b}=sample();
    const geo=(await geography(doc,[b,a]))!;
    for (const [from,to] of [['balkon','hovli'],['hovli','balkon']]) {
      const route=geo.tracks[from+'>'+to];
      const pose=(key:string)=>{const s=geo.shots[key];return [s.x,s.y,s.h,s.bearing,s.fov];};
      expect(route.length).toBe(25);
      expect(route[0]).toEqual(pose(from));
      expect(route.at(-1)).toEqual(pose(to));
      expect(route.flat().every(Number.isFinite)).toBe(true);
    }
    expect(geo.shots['src-1']).toBeUndefined();
  });

  it('does not infer poses for uploads or invalid cameras and accepts a project without a site', async () => {
    const {doc,a}=sample();
    const noSite:Project={...doc,site:null};
    const geo=(await geography(noSite,[{...a,lens:NaN}]))!;
    expect(geo.bounds).toEqual([5,-20,25,-5]);
    expect(geo.site).toBe('');
    expect(geo.shots).toEqual({});
    expect(await geography({...noSite,buildings:[]},[])).toBeUndefined();
  });

  it('uses a facade target for entries and omits the active block for aerial views', async () => {
    const {doc,a,b}=sample();
    const c:RkCam={...b,id:'kirish',tgt:[26,3,10]};
    const d:RkCam={...b,id:'dron',pos:[40,70,30]};
    const geo=(await geography(doc,[a,b,c,d]))!;
    expect(geo.shots.kirish.ids).toEqual([0]);
    expect(geo.shots.kirish.block).toBe(0);
    expect(geo.shots.dron.block).toBeUndefined();
    expect(Object.keys(geo.tracks)).toHaveLength(12);
    expect(await geography(doc,[a,b],()=>true)).toBeUndefined();
  });
});
