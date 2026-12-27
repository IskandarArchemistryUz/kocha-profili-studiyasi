import { apiBase } from '../../account/config';
import { cachePut, cacheGet, cacheDel } from '../../storage/db';
import { renderApi, toUpload, waitJob } from '../api';
import type { Shot } from './cameras';
import { confirmable, loadQuote, plan, type Quote, type Task } from './plan';
import { inspectClip } from './quality';
import type { Part } from './export';

interface Input { key: string; w: number; h: number }
type JobRequest = {
  project: string; quote: string; index: number; kind: Task['kind']; confirmed: true;
  input: Input; end?: Input; view: string; toView: string; hint?: string;
};
interface Entry { job?: string; request?: JobRequest; failed?: boolean; accepted?: boolean }
interface Run {
  project: string; ids: string[]; revision:string; quote: Quote; records: Record<string,Entry>; version:number;
  retry?: { task:Task; entry:Entry; quote:Quote };
}
export interface Clip { data:Blob; frames:string[]; warnings:string[] }
export const taskKey = (t: Task) => t.kind + '-' + t.index;
const url = (p: string) => apiBase() + '/render/' + p;
async function post<T>(path: string, body: object): Promise<T> {
  const r = await fetch(url('sayr/'+path), {method:'POST', credentials:'include',
    headers:{'Content-Type':'application/json'}, body:JSON.stringify(body), signal:AbortSignal.timeout(45000)});
  if (!r.ok) throw Error('http-'+r.status);
  return r.json() as Promise<T>;
}
export async function fetchQuote(project:string, stops:number, one?:Task) {
  return loadQuote(project, stops, one?.kind, b => post<Quote>('quote',b), one?.index);
}
async function file(id: string) {
  const r = await fetch(url('jobs/'+encodeURIComponent(id)+'/file?role=out'), {credentials:'include',signal:AbortSignal.timeout(120000)});
  if (!r.ok) throw Error('http-'+r.status);
  return r.blob();
}
async function upload(src:string | Blob) {
  // Some 2K outputs differ by a few border pixels. Centre-crop once without stretching the architecture.
  let u:string;
  if (typeof src === 'string') u=src;
  else {
    const im=await createImageBitmap(src);
    try {
      const ratio=im.width/im.height;
      if(Math.abs(ratio-16/9)>.025)throw Error('ratio');
      if(Math.abs(im.width*9-im.height*16)<=8) u=URL.createObjectURL(src);
      else {
        const units=Math.floor(Math.min(im.width/16,im.height/9,128));
        if(!units)throw Error('ratio');
        const canvas=document.createElement('canvas');
        canvas.width=units*16; canvas.height=units*9;
        const scale=Math.max(canvas.width/im.width,canvas.height/im.height);
        const w=im.width*scale,h=im.height*scale;
        canvas.getContext('2d')!.drawImage(im,(canvas.width-w)/2,(canvas.height-h)/2,w,h);
        u=URL.createObjectURL(await new Promise<Blob>((ok,no)=>canvas.toBlob(b=>b?ok(b):no(Error('ratio')))));
      }
    } finally {im.close();}
  }
  try {
    const {blob,w,h} = await toUpload(u);
    if (src instanceof Blob && Math.abs(w*9 - h*16) > 16) throw Error('ratio');
    return {key:await renderApi.upload(blob), w, h};
  } finally { if (src instanceof Blob) URL.revokeObjectURL(u); }
}

// Persist IDs and submission bodies before POST so a retry after a lost response
// reuses the same server key and quote. Signed download links stay out of storage.
export class Journey {
  readonly media = new Map<string,Clip>();
  changed=false;
  private uploads = new Map<number,Input>();
  private constructor(readonly key:string, readonly shots:Shot[], readonly state:Run) {}
  static async start(key:string, shots:Shot[], project:string, revision:string, quote:Quote, consent:boolean) {
    if (!confirmable(quote,consent) || shots.length!==quote.stops) throw Error('quote');
    const j = new Journey(key,shots,{project,revision,quote,ids:shots.map(s=>s.id),records:{},version:0});
    // Keep the approved originals locally so a project edit cannot change an in-flight request.
    await cachePut(key+'-sources',shots);
    await j.save();
    return j;
  }
  static async restore(key:string, all:Shot[], project:string, revision:string) {
    const s = await cacheGet<Run>(key);
    if (!s) return;
    const shots=await cacheGet<Shot[]>(key+'-sources');
    if(s.project!==project || !shots || shots.length!==s.ids.length || shots.some((a,i)=>a.id!==s.ids[i])) throw Error('stale');
    const j=new Journey(key,shots,s);
    j.changed=s.revision!==revision || shots.some(a=>!all.some(b=>b.id===a.id && (b.view!=='custom' || b.src===a.src)));
    return j;
  }
  static async assertCurrent(key:string, run?:Journey) {
    const stored=await cacheGet<Run>(key);
    if(stored?.quote.quote!==run?.state.quote.quote || stored?.version!==run?.state.version)throw Error('stale');
  }
  private save() { ++this.state.version; return cachePut(this.key,this.state); }
  async clear() { await cacheDel(this.key); await cacheDel(this.key+'-sources'); }
  tasks() { return plan(this.shots.length); }
  clip(t:Task) { return this.media.get(taskKey(t)); }
  accepted(t:Task) { return !!this.state.records[taskKey(t)]?.accepted; }
  async accept(t:Task, ok:boolean) {
    const e=this.state.records[taskKey(t)];
    if (e && this.clip(t)) {e.accepted=ok; await this.save();}
  }
  private async image(i:number) {
    const old=this.uploads.get(i);
    if (old) return old;
    const img = await upload(this.media.get('image-'+i)!.data);
    this.uploads.set(i,img);
    return img;
  }
  private async runTask(t:Task, entry:Entry, quote:Quote, signal:AbortSignal, restoreOnly:boolean) {
    const {index,kind,end}=t, a=this.shots[index], b=this.shots[end];
    if (!entry.job) {
      if (restoreOnly) return;
      if (!entry.request) {
        const input=kind==='image' ? await upload(a.src) : await this.image(index);
        const last=kind==='flight' ? await this.image(end) : undefined;
        entry.request={project:this.state.project, quote:quote.quote, kind, index, confirmed:true,
          input, end:last, view:a.view, toView:b.view, hint:a.hint?.slice(0,480)};
        await this.save();
      }
      signal.throwIfAborted();
      const result=await post<{id:string;uncertain?:boolean}>('jobs',entry.request).catch(async error=>{
        // A lost response may already have started a job. Keep its exact request for replay.
        if (/^http-(400|402|409|410)$/.test(error.message)) {entry.failed=true;await this.save();}
        throw error;
      });
      if(!result.id) throw Error('job');
      entry.job=result.id;
      await this.save();
      if(result.uncertain)throw Error('uncertain');
    }
    signal.throwIfAborted();
    const pending=new AbortController();
    const check=AbortSignal.any([pending.signal,signal,AbortSignal.timeout(20*60_000)]);
    const j=await waitJob(entry.job,job=>{
      if('uncertain' in job && job.uncertain)pending.abort();
    },check).catch(e=>{if(pending.signal.aborted)throw Error('uncertain');throw e;});
    if(pending.signal.aborted)throw Error('uncertain');
    if(j.status!=='done') {entry.failed=true; await this.save(); throw Error('failed');}
    const data=await file(entry.job);
    if (kind==='image') {
      const img=await createImageBitmap(data);
      const ratio=img.width/img.height;
      img.close();
      if (Math.abs(ratio-16/9)>.025) {entry.failed=true; await this.save(); throw Error('ratio');}
      return {data,warnings:[],frames:[]};
    }
    const {warnings,frames}=await inspectClip(data,this.media.get('image-'+index)!.data,
      this.media.get('image-'+end)!.data,kind==='loop'?'hold':'flight');
    return {data,warnings,frames};
  }
  async recheck(t:Task, signal:AbortSignal) {
    const entry=this.state.records[taskKey(t)];
    if(!entry?.job)throw Error('job');
    const media=await this.runTask(t,entry,this.state.quote,signal,true);
    if(media) {
      entry.accepted=false;
      this.media.set(taskKey(t),media);
      await this.save();
    }
  }
  async run(signal:AbortSignal, update:(t:Task)=>void, restoreOnly=false) {
    for(const t of this.tasks()) {
      signal.throwIfAborted();
      if(this.clip(t)) continue;
      const key=taskKey(t), e=this.state.records[key] ??= {};
      if(e.failed) throw Error('failed');
      if(restoreOnly&&!e.job) break;
      update(t);
      const media=await this.runTask(t,e,this.state.quote,signal,restoreOnly);
      if(media)this.media.set(key,media);
    }
  }
  async retry(t:Task, quote:Quote, consent:boolean, signal:AbortSignal) {
    if(!confirmable(quote,consent)) throw Error('quote');
    const key=taskKey(t);
    if (t.kind==='image' && this.clip(t)) throw Error('image');
    const prev=this.state.retry;
    if(prev && (taskKey(prev.task)!==key || prev.quote.quote!==quote.quote)) throw Error('pending');
    const job=this.state.retry ??= {task:t,entry:{},quote};
    try {
      const media=await this.runTask(t,job.entry,quote,signal,false);
      if(media) {
        this.media.set(key,media);
        this.state.records[key]=job.entry;
        delete this.state.retry;
      }
    } finally { if(job.entry.failed) delete this.state.retry; await this.save(); }
  }
  parts():Part[] {
    if(this.state.retry || this.tasks().some(t=>!this.clip(t) || (t.kind!=='image' && !this.accepted(t)))) throw Error('review');
    return this.shots.map((s,i)=>({label:s.label,hold:this.media.get('loop-'+i)!.data,flight:this.media.get('flight-'+i)!.data}));
  }
}
