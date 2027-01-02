import { test, expect } from './fx';
// @ts-ignore Node
import * as fs from 'node:fs';
import { frame } from '../../src/core/geo';
import type { XY } from '../../src/core/geo';

test('D-2: yerosti konturi, daraxtlar va ekish paneli', async ({page}) => {
  test.setTimeout(100_000);
  const doc = JSON.parse(fs.readFileSync('tests/fixtures/etalon/etalon-yt.archemistry.json','utf8')).project;
  const F = frame([69.4397168,41.2905119]);
  const ring: XY[] = [[19,-5],[30,-5],[30,5],[19,5]];
  const pts: XY[] = [[24,0],[29,0],[29,-3],[21,2]];
  doc.treeInv = pts.map((p,i) => ({ at:F.toGeo(p), sp:['Yuksak aylant','Sharq chinori','Yuksak aylant','—'][i], d:[30,30,15,0][i], c:3, h:5 }));
  doc.garages = [{id:'g',grp:'test',kind:'yer_osti',levels:1,spaces:3,ring:ring.map(F.toGeo)}];
  const json = (body: string) => ({ status:200,headers:{'access-control-allow-origin':'*'},contentType:'application/json',body });
  await page.route(/\/data\/overpass/, r=>r.fulfill(json('{"elements":[]}')));
  await page.route(/\/data\/trees/, r=>r.fulfill(json('{"trees":[]}')));
  await page.goto('./#/');
  await page.waitForFunction(async () => (await indexedDB.databases()).some(d => d.name === 'archemistry-mr'));
  await page.evaluate(async d => {
    const db = await new Promise<IDBDatabase>((ok,no)=>{const r=indexedDB.open('archemistry-mr');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
    await new Promise<void>(ok=>{const t=db.transaction('projects','readwrite');t.objectStore('projects').put(d);t.oncomplete=()=>ok()});
    db.close();
  },doc);
  await page.goto('bogshunos.html?p='+doc.id);
  await page.click('[data-mr="hovli:1"]');
  const go = async(n:number)=>{
    const btn=page.locator('[data-step="'+n+'"]');
    await btn.click();
    await expect(btn).toHaveAttribute('aria-current','step',{timeout:30000});
    await expect(page.locator('#bgStatus')).toBeHidden({timeout:40000});
  };
  await go(2); await page.click('#bgLoad');
  await expect(page.locator('[data-step="3"]')).toHaveAttribute('aria-current','step',{timeout:40000});
  await go(5); await expect(page.locator('.bg-var')).toHaveCount(3,{timeout:40000});
  await go(7);
  await expect(page.getByText('Mavjud daraxtlar',{exact:true}).first()).toBeVisible({timeout:30000});
  const mapData=await page.evaluate(()=>{
    const m=(window as any).bgMap;
    const sources=m.getStyle().sources;
    return {trees:sources['bg-trees'].data.features.map((f:any)=>f.properties.garage),garages:sources['bg-garages']?.data.features.length};
  });
  await expect.soft(page.locator('#bgLegend')).toContainText('Yer osti avtoturargohi',{timeout:1500});
  expect.soft(mapData.garages).toBe(1);
  expect.soft(mapData.trees.sort()).toEqual(['kesiladi','kochiriladi','protect','review']);
  for(const label of ['Mavjud — kesiladi (Jami)','Mavjud — koʻchiriladi (Jami)','Saqlanishi shart obyektlar','tekshirilsin']){
    await expect.soft(page.locator('.bg-row').filter({hasText:label}).locator('b')).toContainText('1',{timeout:1000});
  }
});