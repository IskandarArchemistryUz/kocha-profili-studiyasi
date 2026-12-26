import {it} from 'vitest'
import {boglar,etalon,hovli} from './bog_lib'
import {plant} from '../../src/bogshunos/planting'
import {nets} from '../../src/bogshunos/nets'
import {fauna} from '../../src/bogshunos/fauna'
import {qc} from '../../src/bogshunos/nazorat'
import {smeta} from '../../src/bogshunos/cost'
import {parkNorm} from '../../src/bogshunos/parknorm'
import fs from 'node:fs'
it('A B C',async()=>{
const dir=process.env.OUT
fs.mkdirSync(dir,{recursive:true})
const cases=[...boglar(), ...['yt:1','yt:3','mu:0','mu:1','sintetik:0'].map(name=>({name,yukla:()=>hovli(etalon(name.startsWith('sintetik')?'sintetik-4bino':'etalon-'+name.split(':')[0]),'hovli:'+name.split(':')[1])}))]
for(const [i,b] of cases.entries()){
 const {site,data,C,A,cls,DO,pods,pop}=await b.yukla(), h=!!pods
 for(const [id,d] of Object.entries(DO)){
 const V=d.V, PL=plant(C,A,d,cls), N=nets(C,A,d,PL,data,site.kind,h)
 const price=smeta({C,DO:d,PL,N,hovli:h,uya:fauna(C,d,PL).boxes.length,earth:0})
 const check=qc(C,A,d,{norm:parkNorm(site,h),hovli:h,pods,pop})
 const key=String(i+1).padStart(2,'0')+id
 const m={name:b.name,id,metrics:V.m,length:V.paths.reduce((s,p)=>s+p.g.slice(1).reduce((n,a,j)=>n+Math.hypot(a[0]-p.g[j][0],a[1]-p.g[j][1]),0),0),trees:PL.trees.length,existing:PL.counts,total:price.tot,missing:price.lines.filter(l=>l.p==null).map(l=>l.n),check}
 fs.writeFileSync(dir+'/'+key+'.json',JSON.stringify(m,null,2))
 fs.writeFileSync(dir+'/'+key+'.plan',JSON.stringify({boundary:C.boundary,paths:V.paths,prog:V.prog,pave:V.pave,gates:V.gates,blds:C.blds,lakes:C.lakes,trees:PL.trees.map(t=>t.p),bridges:V.bridges}))
 console.log(key,b.name)
 }
}
},900000)
