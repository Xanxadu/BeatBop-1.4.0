let micAn=null,recTrack=0;const holds=[];
function tap(node){const an=ctx.createAnalyser();an.fftSize=2048;node.connect(an);return an}
const samples=new Float32Array(2048);
function read(an,key){
 let p=0;if(an){an.getFloatTimeDomainData(samples);for(const x of samples)p=Math.max(p,Math.abs(x))}
 const db=p?20*Math.log10(p):-99,h=holds[key]||(holds[key]={db:-99,t:0}),now=performance.now();
 if(db>=h.db||now-h.t>1200){h.db=db;h.t=now}
 return {db,hold:h.db,f:Math.max(0,Math.min(1,(db+60)/60)),h:Math.max(0,Math.min(1,(h.db+60)/60)),text:h.db>-60?h.db.toFixed(1)+' dB':'−∞ dB'};
}
const color=db=>db>-3?'#ff4247':db>-12?'#e8c14a':'#4ccb6b';
function drawVerticalPeak(canvas,r){
 const c=canvas.getContext('2d');
 c.fillStyle='#000';c.fillRect(0,0,10,130);
 c.fillStyle=color(r.db);c.fillRect(0,130-r.f*130,10,r.f*130);
 c.fillStyle='#fff';if(r.h)c.fillRect(0,130-r.h*130,10,2);
}
let lastMeter=-Infinity;
function meters(){
 requestAnimationFrame(meters);
 const now=performance.now();
 if(now-lastMeter<(recorder||playing||mon?32:300))return;
 lastMeter=now;
 const trackPeaks=[];
 const mic=recorder?micAn:mon&&!playing?mon.an:null;
 const master=read(playing?live?.an:null,0);
 const m=mic?read(mic,'input'):master,g=$('vu').getContext('2d');
 g.clearRect(0,0,160,24);g.fillStyle='#000';g.fillRect(0,0,160,10);g.fillStyle=color(m.db);g.fillRect(0,0,m.f*160,10);g.fillStyle='#fff';if(m.h)g.fillRect(m.h*158,0,2,10);
 g.fillStyle='#9d9da3';g.font='9px sans-serif';for(const d of [-48,-36,-24,-12,-6,0]){const x=(d+60)/60*160;g.fillRect(x-1,11,1,3);g.textAlign=d?'center':'right';g.fillText(d,x,23)}
 const label=mic?'Mic':'Out';
 if($('vul').textContent!==label)$('vul').textContent=label;
 if($('dbv').textContent!==m.text)$('dbv').textContent=m.text;
 document.querySelectorAll('#lanes .peak').forEach((el,i)=>{
  const an=recorder&&i===recTrack?micAn:mon&&mon.i===i?mon.an:playing?gains[i]?.an:null;
  const peak=trackPeaks[i]=read(an,i+1);
  el.classList.toggle('clipwarn',peak.hold>=0);
  const label=peak.hold>=0?'CLIP':peak.text;
  if(el.textContent!==label)el.textContent=label;
 });
 const mx=$('mixer'),strips=$('strips');
 if(!mx||mx.hidden||!strips)return;
 const meter=$('masterVU'),peak=$('masterPeak');
 if(meter)drawVerticalPeak(meter,master);
 if(peak&&peak.textContent!==master.text)peak.textContent=master.text;
 strips.querySelectorAll('.ch').forEach((d,i)=>{
  const an=recorder&&i==recTrack?micAn:playing?gains[i]?.an:mon&&mon.i==i?mon.an:null,r=trackPeaks[i]||read(an,i+1);
  drawVerticalPeak(d.querySelector('canvas'),r);
  const dbLabel=d.querySelector('.db');if(dbLabel.textContent!==r.text)dbLabel.textContent=r.text;
 });
}
meters();

