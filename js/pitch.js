//TUNE
function autotune(d,sr,key,scale,amt,speed=1,hum=0){
 const H=512,D=4,r=sr/D,lo=Math.max(2,(r/600|0)-1),hi=r/70|0,W=512,f=[];
 const x=new Float32Array(W+hi+1),c=new Float32Array(hi+1);
 for(let p=0;p<d.length;p+=H){
  // Attenuate high-frequency energy before reducing the detection rate.
  for(let i=0;i<x.length;i++){
   const j=p+i*D;
   x[i]=((d[j]||0)+(d[j+1]||0)+(d[j+2]||0)+(d[j+3]||0))*.25;
  }
  let top=0;
  for(let L=lo;L<=hi;L++){let a=0,e=0,g=0;for(let i=0;i<W;i++){a+=x[i]*x[i+L];e+=x[i]*x[i];g+=x[i+L]*x[i+L]}c[L]=a/Math.sqrt(e*g||1);if(e>.05&&c[L]>top)top=c[L]}
  let L=lo+1;if(top>.6){while(L<hi&&!(c[L]>.9*top&&c[L]>=c[L-1]&&c[L]>=c[L+1]))L++;const q=c[L-1]-2*c[L]+c[L+1];f.push(r/(L+(q&&L<hi?.5*(c[L-1]-c[L+1])/q:0)))}else f.push(0);
 }
 // Reject isolated pitch jumps without flattening sustained slides.
 const raw=f.slice();
 for(let i=1;i<raw.length-1;i++){
  const a=raw[i-1],b=raw[i],c=raw[i+1];
  if(a&&b&&c&&Math.abs(Math.log2(a/c))<.045&&Math.abs(Math.log2(b/a))>.35)f[i]=Math.sqrt(a*c);
 }
 const notes={major:[0,2,4,5,7,9,11],minor:[0,2,3,5,7,8,10],all:[0,1,2,3,4,5,6,7,8,9,10,11]}[scale];
 const at=t=>f[Math.min(f.length-1,t/H|0)];
 const marks=[];
 for(let t=0;t<d.length;){
  const v=at(t),P=v?Math.round(sr/v):256;marks.push({t,P,v});
  let n=t+P;if(v){let m=-9;for(let j=n-(P>>3),e=n+(P>>3);j<=e;j++)if(d[j]>m){m=d[j];n=j}}
  t=Math.max(n,t+1);
 }
 const out=new Float32Array(d.length),sum=new Float32Array(d.length);
 let cor=0,held=0,last=0;
 for(let t=0,k=0;t<d.length;){
  while(k<marks.length-1&&Math.abs(marks[k+1].t-t)<=Math.abs(marks[k].t-t))k++;
  const {t:a,P,v}=marks[k],at0=Math.round(t);
  for(let j=-P;j<P;j++){const i=at0+j,q=a+j;if(i<0||i>=d.length||q<0||q>=d.length)continue;const w=.5+.5*Math.cos(Math.PI*j/P);out[i]+=d[q]*w;sum[i]+=w}
  let step=P;
  if(v){const m=69+12*Math.log2(v/440);let best=m,gap=99;for(let n=Math.floor(m)-3;n<=m+3;n++)if(notes.includes((n-key+120)%12)&&Math.abs(n-m)<gap){gap=Math.abs(n-m);best=n}if(held>0&&Math.abs(last-m)<gap+.08)best=last;held=best==last?held+P/sr:0;last=best;const want=(best-m)*amt*(1-.7*hum*Math.min(1,held/.2));cor+=(want-cor)*(speed>=1?1:1-Math.exp(-P/sr/((1-speed)*.2)));step=sr/(v*2**(cor/12))}else{cor=0;held=0}
  t+=Math.max(20,step);
 }
 // Crossfade back to the original consonants and breaths.
 let wet=0;
 for(let i=0;i<out.length;i++){
  wet+=((at(i)?1:0)-wet)*Math.min(1,1/(sr*.002));
  out[i]=sum[i]>.1?d[i]+wet*(out[i]/sum[i]-d[i]):d[i];
 }
 return out;
}
//END
const tuned=new Map(),tunePending=new Map(),tn=t=>({on:false,key:0,scale:'major',amt:100,speed:100,hum:0,...t.tune});
let tuneWorker=null,tuneWorkerUrl=null,tuneWorkerSeq=0;const tuneWorkerJobs=new Map();
addEventListener('pagehide',e=>{if(e.persisted)return;if(tuneWorker)tuneWorker.terminate();if(tuneWorkerUrl)URL.revokeObjectURL(tuneWorkerUrl)});
function getTuneWorker(){
 if(tuneWorker)return tuneWorker;
 if(!window.Worker||!window.Blob||!URL.createObjectURL)return null;
 try{
  const source=`const autotune=${autotune.toString()};self.onmessage=e=>{const m=e.data;try{const out=autotune(m.data,m.sr,m.key,m.scale,m.amt,m.speed,m.hum);self.postMessage({id:m.id,out},[out.buffer])}catch(err){self.postMessage({id:m.id,error:String(err&&err.message||err)})}}`;
  tuneWorkerUrl=URL.createObjectURL(new Blob([source],{type:'text/javascript'}));tuneWorker=new Worker(tuneWorkerUrl);
  tuneWorker.onmessage=e=>{const j=tuneWorkerJobs.get(e.data.id);if(!j)return;tuneWorkerJobs.delete(e.data.id);e.data.error?j.reject(new Error(e.data.error)):j.resolve(e.data.out)};
  tuneWorker.onerror=e=>{for(const j of tuneWorkerJobs.values())j.reject(new Error('Autotune worker failed'));tuneWorkerJobs.clear();tuneWorker?.terminate();tuneWorker=null;if(tuneWorkerUrl){URL.revokeObjectURL(tuneWorkerUrl);tuneWorkerUrl=null}};
  return tuneWorker;
 }catch(e){tuneWorker=null;return null}
}
function tuneSamples(data,sr,u){
 const w=getTuneWorker();
 if(!w)throw new Error('Autotune needs Web Workers. Enable workers or disable autotune.');
 return new Promise((resolve,reject)=>{const id=++tuneWorkerSeq,copy=data;tuneWorkerJobs.set(id,{resolve,reject});try{w.postMessage({id,data:copy,sr,key:u.key,scale:u.scale,amt:u.amt/100,speed:u.speed/100,hum:u.hum/100},[copy.buffer])}catch(e){tuneWorkerJobs.delete(id);reject(e)}});
}
const sourceIds=new WeakMap();let sourceSeq=0;
function voiceKey(c,u){const b=bufs[c.src];if(!sourceIds.has(b))sourceIds.set(b,++sourceSeq);return[sourceIds.get(b),u.key,u.scale,u.amt,u.speed,u.hum].join('|')}
// Keep every currently referenced tuning, plus at most 24 MiB of older settings.
function pruneTuned(){
 const active=new Set();
 for(const c of P.clips){
  const t=P.tracks[c.track],u=t&&tn(t);
  if(bufs[c.src]&&u?.on&&u.amt&&!t.bypass)active.add(voiceKey(c,u));
 }
 let budget=24*1024*1024;
 for(const [key,b] of Array.from(tuned).reverse()){
  if(active.has(key))continue;
  if(b.length*4>budget)tuned.delete(key);else budget-=b.length*4;
 }
}
let tuneQueue=Promise.resolve();
async function prepareVoice(c){
 const b=bufs[c.src],u=P.tracks[c.track].bypass?{on:false}:tn(P.tracks[c.track]);if(!b)throw new Error('Use Locate audio to reconnect missing clips.');if(!u.on||!u.amt)return b;
 const id=voiceKey(c,u);if(tuned.has(id))return tuned.get(id);if(tunePending.has(id))return tunePending.get(id);
 const job=tuneQueue.then(async()=>{const data=new Float32Array(b.getChannelData(0));const out=await tuneSamples(data,b.sampleRate,u);const o=ctx.createBuffer(1,b.length,b.sampleRate);o.copyToChannel(out,0);tuned.set(id,o);pruneTuned();return o}).finally(()=>tunePending.delete(id));
 tuneQueue=job.then(()=>{},()=>{});
 tunePending.set(id,job);return job;
}
function voice(c){const b=bufs[c.src],u=P.tracks[c.track].bypass?{on:false}:tn(P.tracks[c.track]);return !u.on||!u.amt?b:(tuned.get(voiceKey(c,u))||b)}
