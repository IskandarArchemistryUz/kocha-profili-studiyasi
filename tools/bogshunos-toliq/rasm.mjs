import fs from 'node:fs'
import {chromium} from 'playwright'
const dir=process.argv[2]
const browser=await chromium.launch({executablePath:process.env.PW_CHROMIUM})
try {
const page=await browser.newPage()
await page.setContent('<canvas width="900" height="740"></canvas>')
for(const name of fs.readdirSync(dir).filter(s=>s.endsWith('.plan')).sort()){
 const data=JSON.parse(fs.readFileSync(dir+'/'+name))
 const out=await page.evaluate(d=>{
 const canvas=document.querySelector('canvas'),c=canvas.getContext('2d')
 c.resetTransform();c.fillStyle='#f5f4ef';c.fillRect(0,0,900,740)
 const X=d.boundary.map(p=>p[0]),Y=d.boundary.map(p=>p[1]),x=Math.min(...X),y=Math.min(...Y),w=Math.max(...X)-x,h=Math.max(...Y)-y,k=Math.min(854/w,700/h)
 c.setTransform(k,0,0,-k,450-(x+w/2)*k,370+(y+h/2)*k)
 function path(r){r.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y))}
 function fill(mp,col){c.fillStyle=col;for(const pg of mp){c.beginPath();pg.forEach(path);c.fill('evenodd')}}
 fill([[d.boundary]],'#c8dbae');c.beginPath();path(d.boundary);c.closePath();c.strokeStyle='#486447';c.lineWidth=1/k;c.stroke();c.clip()
 for(const [n,mp] of Object.entries(d.prog))fill(mp,/gazon|yashil|maysa|daraxt/.test(n)?'#b9d398':/sport/.test(n)?'#ba8870':/suv/.test(n)?'#86c6db':'#ebc998')
 fill(d.lakes.flat(),'#86c6db');fill(d.blds.flat(),'#959b9a')
 function line(p){c.beginPath();path(p.g);c.strokeStyle='#fffef8';c.lineWidth=p.w;c.lineCap=c.lineJoin='round';c.stroke()}
 if(d.pave)fill(d.pave,'#fffef8');else d.paths.forEach(line)
 d.bridges.forEach(line)
 function dot([x,y],r,col){c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()}
 d.trees.forEach(p=>dot(p,1.6,'#387856b0'));d.gates.forEach(g=>dot(g.p,4/k,'#d44a29'))
 const url=canvas.toDataURL();c.reset();return url.split(',')[1]
 },data)
 fs.writeFileSync(dir+'/'+name.replace('.plan','.png'),Buffer.from(out,'base64'))
}
}finally{await browser.close()}
