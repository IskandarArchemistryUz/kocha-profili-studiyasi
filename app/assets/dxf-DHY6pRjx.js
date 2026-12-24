import{t as e}from"./preload-helper-CRzLMJPS.js";import{i as t,n,t as r}from"./dxffull-tXVrUJcH.js";var i=t.replace(`
42
2.5
3
txt
`,`
42
2.5
3
arial.ttf
`),a=[[1,16711680],[2,16776960],[3,65280],[4,65535],[5,255],[6,16711935],[7,0],[8,8421504],[9,12632256],[30,16744192],[40,16760576],[62,8355584],[94,32512],[140,32767],[34,8339200]],o=(e,t)=>((e>>16)-(t>>16))**2+((e>>8&255)-(t>>8&255))**2+((e&255)-(t&255))**2,s=e=>a.reduce((t,n)=>o(n[1],e)<o(t[1],e)?n:t)[0],c=e=>{let t=n(e.replace(/(\d),(\d)/g,`$1.$2`).replace(/>/g,`›`).replace(/</g,`‹`).replace(/ \/ /g,` ∕ `).replace(/: /g,` — `));return e.includes(`’`)?t.replace(/ʻ/g,`’`):t};async function l(t){let n=await e(()=>import(`./lib-Cfc1PI_R.js`),[],import.meta.url),a=new n.DxfWriter,o=`LAB_UZUQ`;a.setUnits(n.Units.Meters),a.addLType(o,`__ __ __`,[1.2,-.6]);let l=t.qatlam.map(e=>{let t=c(e.n);return a.addLayer(t,s(e.c),e.lt?o:`CONTINUOUS`).trueColor=e.c,t}),u=(e,t,r)=>a.addLWPolyline(t.map(e=>({point:n.point2d(e[0],e[1])})),{layerName:e,flags:r.yopiq?n.LWPolylineFlags.Closed:n.LWPolylineFlags.None,...r.bal?{thickness:r.bal}:{},...r.w?{constantWidth:r.w}:{}});for(let e of t.shakl){let t=l[e.q];if(e.t===`pl`)u(t,e.pts,e);else if(e.t===`ay`)a.addCircle(n.point3d(e.c[0],e.c[1],0),e.r,{layerName:t});else if(e.t===`yoz`){let r=n.point3d(e.p[0],e.p[1],0);a.addText(r,e.h,e.s,{layerName:t,...e.chap?{}:{horizontalAlignment:n.TextHorizontalAlignment.Center,verticalAlignment:n.TextVerticalAlignment.Middle,secondAlignmentPoint:r}})}else{let r=new n.HatchBoundaryPaths;for(let t of e.rings)r.addPolylineBoundary(new n.HatchPolylineBoundary(t.map(e=>n.vertex(e[0],e[1]))));if(a.addHatch(r,n.pattern({name:n.HatchPredefinedPatterns.SOLID}),{layerName:t,trueColor:String(e.fill)}),!e.chetsiz)for(let n of e.rings)u(t,n,{yopiq:!0})}}return r(a.stringify(),i)}export{l as dxfYoz};