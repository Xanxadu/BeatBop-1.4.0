const activeTrack=()=>P.tracks[cur];
function refreshBar(){
  const t=activeTrack();
  $('activeName').textContent=t?.name||'Track';
  $('freezeTrack').textContent=frozen.has(t)?'Unfreeze':'Freeze';
}
function toolEdit(fn){
  mark();fn();changed();refreshBar();
}
$('freezeTrack').onclick=()=>{
  if(recorder||busyAudio)return say('Finish recording or importing first.');
  if(playing||starting)stop();
  toggleFreeze(activeTrack());
};
$('toolDone').onclick=()=>$('trackTools').close();
for(const b of document.querySelectorAll('[data-tool]')){
  b.onclick=()=>{
    if(recorder||busyAudio)return say('Finish recording or importing first.');
    const view=b.dataset.tool,c=picked()?.track===cur?picked():null;
    $('toolTitle').textContent=b.textContent+' · '+activeTrack().name;
    $('toolNote').textContent='';
    for(const s of $('trackTools').querySelectorAll('section'))s.hidden=s.id!==view;
    $('rangeIn').value=(c?.start??now()).toFixed(3);
    $('rangeOut').value=(c?c.start+c.dur:now()+4*beat()).toFixed(3);
    $('pointTime').value=now().toFixed(3);
    $('compRange').disabled=!c||P.tracks[c.track].isComp;
    if(view==='points')drawPoints();
    if(view==='rack'){if(mon)hearOff();drawRack()}
    $('trackTools').showModal();
  };
}
function range(){
  const a=$('rangeIn').valueAsNumber,b=$('rangeOut').valueAsNumber;
  if(a>=0&&b-a>=.01&&b<=86400)return [a,b];
  $('toolNote').textContent='Choose a range of at least 0.01 seconds within 24 hours.';
}
function sectionOf(c,a,b){
  const part={...c,id:uid(),off:c.off+(a-c.start),start:a,dur:b-a};
  if(a>c.start){delete part.fi;delete part.fiBend}
  if(b<c.start+c.dur){delete part.fo;delete part.foBend}
  return part;
}
$('compRange').onclick=()=>{
  const times=range(),c=picked();if(!times||!c)return;
  const a=Math.max(times[0],c.start),b=Math.min(times[1],c.start+c.dur);
  if(b<=a)return $('toolNote').textContent='Choose a range inside the selected clip.';
  toolEdit(()=>{
    let i=P.tracks.findIndex(t=>t.isComp);
    if(i<0)i=P.tracks.push({...track('Vocal comp'),isComp:true})-1;
    P.clips=P.clips.flatMap(x=>{
      const end=x.start+x.dur;
      if(x.track!==i||end<=a||x.start>=b)return [x];
      const keep=[];
      if(x.start<a)keep.push(sectionOf(x,x.start,a));
      if(end>b)keep.push(sectionOf(x,b,end));
      return keep;
    });
    const part={...sectionOf(c,a,b),track:i};
    P.clips.push(part);sel=part.id;cur=i;
  });
  $('trackTools').close();say('Added to Vocal comp. Originals kept.');
};
let punch=null;
$('punchRange').onclick=async()=>{
  const times=range();if(!times||$('rec').disabled)return;
  $('trackTools').close();stop();seek(times[0]);
  punch={start:times[0],end:times[1]};
  try{await $('rec').onclick()}finally{if(!recorder)punch=null}
};
function action(label,fn){
  const button=document.createElement('button');
  button.textContent=label;button.onclick=fn;return button;
}
function toolRow(...children){
  const row=document.createElement('div');
  row.className='toolRow';row.append(...children);return row;
}
function plot(id,values,baseline){
  const g=$(id).getContext('2d');
  g.clearRect(0,0,800,180);
  g.fillStyle='#384558';g.fillRect(0,baseline,800,2);
  g.beginPath();g.strokeStyle='#64dfc5';g.lineWidth=4;
  for(const [x,y] of values)g.lineTo(x,y);
  g.stroke();
}
function drawPoints(){
  const pts=activeTrack().automation||[],list=$('pointList');
  list.replaceChildren();
  const end=Math.max(1,...pts.map(p=>p.time),...P.clips.map(c=>c.start+c.dur));
  const path=[[0,64]];
  pts.forEach((p,i)=>{
    path.push([800*p.time/end,164-p.value*100]);
    list.append(toolRow(p.time+' s · '+Math.round(p.value*100)+'%',action('Remove',()=>{
      toolEdit(()=>pts.splice(i,1));drawPoints();
    })));
  });
  path.push([800,path.at(-1)[1]]);
  plot('pointView',path,64);
}
$('setPoint').onclick=()=>{
  const time=$('pointTime').valueAsNumber,value=$('pointLevel').valueAsNumber/100;
  if(!(time>=0&&time<=86400&&value>=0&&value<=1.5))return $('toolNote').textContent='Use 0–86400 seconds and 0–150%.';
  $('toolNote').textContent='';
  toolEdit(()=>{
    const t=activeTrack();
    t.automation=[...(t.automation||[]).filter(p=>p.time!==time),{time,value}].sort((a,b)=>a.time-b.time);
  });
  drawPoints();
};
for(const [type,[name]] of Object.entries(insertTypes))$('insertType').add(new Option(name,type));
$('addInsert').onclick=()=>{
  const type=$('insertType').value;
  toolEdit(()=>(activeTrack().inserts??=[]).push({type,hz:insertTypes[type][3]}));
  drawRack();
};
const graphContext=new OfflineAudioContext(1,1,48000);
function drawRack(){
  const inserts=activeTrack().inserts||[],list=$('insertList');
  $('addInsert').disabled=inserts.length>=8;
  list.replaceChildren();
  function response(){
    const x=graphContext;
    const frequencies=Float32Array.from({length:401},(_,i)=>20*1000**(i/400));
    const mag=new Float32Array(401),db=new Float32Array(401);
    for(const item of inserts){
      const n=createInsert(x,item);
      n.getFrequencyResponse(frequencies,mag,new Float32Array(401));
      mag.forEach((v,i)=>db[i]+=20*Math.log10(Math.max(.0001,v)));
    }
    plot('filterView',Array.from(db,(v,i)=>[i*2,60-v*4]),60);
  }
  inserts.forEach((item,i)=>{
    const [name,min,max]=insertTypes[item.type],slider=document.createElement('input'),label=document.createElement('output');
    slider.type='range';slider.min=min;slider.max=max;slider.value=item.hz;
    slider.setAttribute('aria-label',name+' frequency in Hz');
    label.textContent=item.hz+' Hz';
    let editing=false;
    slider.oninput=()=>{
      if(!editing){mark();editing=true}
      item.hz=slider.valueAsNumber;label.textContent=item.hz+' Hz';response();
    };
    slider.onchange=()=>{editing=false;changed()};
    const up=action('Move up',()=>{toolEdit(()=>inserts.splice(i-1,0,...inserts.splice(i,1)));drawRack()});
    up.disabled=!i;
    list.append(toolRow(name,slider,label,up,action('Remove',()=>{toolEdit(()=>inserts.splice(i,1));drawRack()})));
  });
  response();
}
