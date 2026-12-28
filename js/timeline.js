const colors={
 studio:['#94b4d1','#d99b9e','#8cbeb4','#b4a4ce','#c9b18f','#90a2b6'],
 cool:['#8ea9c8','#99c9ca','#abaed3','#79acc3','#bacbd7'],
 mono:['#cad0d7','#97a0ac','#b5bdc4','#818e9b']
};
const tone=i=>{const a=colors[cfg.palette]||colors.studio;return a[i%a.length]};
function draw(){
 invalidatePrints();
 if(tuned.size)pruneTuned();
 syncTracks();
 recoveryUI();
 const end=Math.max(60,...P.clips.map(c=>c.start+c.dur+20)),w=end*px;
 $('inner').style.setProperty('--rail',trackWidth()+'px');
 $('inner').style.width=trackWidth()+w+'px';
 $('trackCount').textContent=P.tracks.length+(P.tracks.length===1?' track':' tracks');
 const bar=beat()*4,every=Math.ceil(50/(bar*px));let r='';
 for(let i=0;i*bar<end;i+=every)r+=`<b style="left:${i*bar*px}px">${i+1}</b>`;
 $('ruler').innerHTML=r;$('lanes').textContent='';
 const byTrack=P.tracks.map(()=>[]);
 for(const clip of P.clips)byTrack[clip.track]?.push(clip);
 const lanes=document.createDocumentFragment();
 P.tracks.forEach((t,i)=>{
  const l=document.createElement('div');l.className='lane'+(i==cur?' sel':'');l.dataset.i=i;l.style.setProperty('--track',tone(i));
  setupLane(l,t,i,!byTrack[i].length);l.classList.toggle('muted',!!t.mute);
  const [n,v]=l.querySelectorAll('input'),m=l.querySelector('.m'),s=l.querySelector('.s'),a=l.querySelector('.area');
  l.querySelector('.f').onclick=()=>{cur=i;if(compact.matches)workspace('fx');else showMix(true)};
  n.value=t.name;n.onchange=()=>{t.name=n.value;refreshBar();syncTracks();drawMix();showFx();save()};
  v.value=t.vol;v.oninput=()=>{t.vol=+v.value;levels();syncStrip(i)};v.onchange=save;
  for(const [b,k] of [[m,'mute'],[s,'solo']]){b.setAttribute('aria-pressed',t[k]);b.onclick=()=>{t[k]=!t[k];syncStrip(i);levels();save()}}

  a.style.backgroundImage=`repeating-linear-gradient(90deg,${cfg.grid==="off"?"transparent":cfg.grid==="bold"?"#505460":"#292b34"} 0 1px,transparent 1px ${bar*px}px)`;
  byTrack[i].forEach(c=>a.append(clipEl(c)));
  if(t.automation?.length)drawAutomation(a,t.automation,w);
  lanes.append(l);
 });
 $('lanes').append(lanes);
 $('inner').style.setProperty('--used',32+P.tracks.length*rowHeight()+'px');showFx();drawMix();
 syncRecordingLane();
 playhead();
}
// Each source shares a peak index across splits, duplicates and zoom levels.
const waveIndex=new WeakMap();
function wave(cv,c){
 const b=bufs[c.src],W=cv.width=Math.min(4000,Math.max(1,Math.ceil(c.dur*px*Math.min(2,devicePixelRatio))));
 cv.height=76;
 let peaks=waveIndex.get(b);
 if(!peaks){
  const d=b.getChannelData(0),right=b.numberOfChannels>1?b.getChannelData(1):d;
  peaks=new Float32Array(Math.ceil(d.length/64));
  for(let n=0;n<peaks.length;n++){
   let m=0;
   for(let i=n*64,end=Math.min(d.length,i+64);i<end;i++)m=Math.max(m,Math.abs(d[i]),Math.abs(right[i]));
   peaks[n]=m;
  }
  waveIndex.set(b,peaks);
 }
 const g=cv.getContext('2d');g.fillStyle=tone(c.track);g.globalAlpha=.98;
 const a=c.off*b.sampleRate/64,step=c.dur*b.sampleRate/(64*W);
 for(let x=0;x<W;x++){
  let m=0;
  for(let j=Math.floor(a+x*step),e=Math.min(peaks.length,Math.ceil(a+(x+1)*step));j<e;j++)m=Math.max(m,peaks[j]);
  g.fillRect(x,40-m*32,1,m*64+1);
 }
}

function drawAutomation(area,points,width){
 const ns='http://www.w3.org/2000/svg';
 const svg=document.createElementNS(ns,'svg'),line=document.createElementNS(ns,'polyline');
 const y=v=>(82-v*50)*rowHeight()/88;
 svg.classList.add('volumeLine');
 svg.setAttribute('aria-hidden','true');
 const coords=points.map(p=>p.time*px+','+y(p.value));
 coords.unshift('0,'+y(1));
 if(points.at(-1).time*px<width)coords.push(width+','+y(points.at(-1).value));
 line.setAttribute('points',coords.join(' '));
 line.setAttribute('fill','none');
 line.setAttribute('stroke','#86ffe3');
 line.setAttribute('stroke-width','2');
 svg.append(line);area.append(svg);
}
