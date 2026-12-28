// Track inserts precede the existing channel strip. Automation follows its returns.
const insertTypes = {
  notch: ['Notch', 80, 8000, 500],
  lowpass: ['Low pass', 200, 18000, 6500],
  highpass: ['High pass', 20, 2000, 90],
  allpass: ['Phase shift', 80, 8000, 1000],
  peaking: ['Presence +4 dB', 200, 8000, 2500]
};
function createInsert(x,item){
  const node=x.createBiquadFilter();
  node.type=item.type;
  node.frequency.value=item.hz;
  node.Q.value=item.type==='notch'?5:0.8;
  node.gain.value=4;
  return node;
}
function channel(x,t,dest,at=0,start=0,monitor=false){
  const output=x.createGain();
  output.connect(dest);
  const points=monitor?[]:t.automation||[];
  const param=output.gain;
  let prev={time:0,value:1};
  for(const p of points){
    if(p.time<=start){prev=p;continue}
    if(prev.time<=start){
      const fraction=(start-prev.time)/(p.time-prev.time);
      param.setValueAtTime(prev.value+(p.value-prev.value)*fraction,at);
    }
    param.linearRampToValueAtTime(p.value,at+p.time-start);
    prev=p;
  }
  if(prev.time<=start)param.setValueAtTime(prev.value,at);
  const cached=!monitor&&x===ctx&&frozen.get(t);
  const g=strip(x,cached?{bypass:true}:t,output);
  if(cached)g.print=cached.buffer;
  else if(!t.bypass){
    for(const item of [...(t.inserts||[])].reverse()){
      const node=createInsert(x,item);
      node.connect(g.in);
      g.in=node;
    }
  }
  const dispose=g.dispose;
  g.dispose=()=>{dispose?.();output.disconnect()};
  g.meter=output;
  return g;
}

// Session-local render cache. Source clips stay editable and travel in backups.
const frozen=new Map();
function fingerprint(t){
  return JSON.stringify([P.bpm,t.fx,t.tune,t.bypass,t.inserts,P.clips.filter(c=>P.tracks[c.track]===t)]);
}
function invalidatePrints(){
  for(const [t,entry] of frozen){
    if(!P.tracks.includes(t)||entry.key!==fingerprint(t))frozen.delete(t);
  }
}
async function toggleFreeze(t){
  if(frozen.delete(t)){draw();return say('Track unfrozen.')}
  const clips=P.clips.filter(c=>P.tracks[c.track]===t);
  if(!clips.length)return say('Add audio to this track first.');
  const key=fingerprint(t),sr=ctx.sampleRate;
  const frames=Math.ceil((Math.max(...clips.map(c=>c.start+c.dur))+3)*sr);
  const used=[...frozen.values()].reduce((sum,f)=>sum+f.buffer.length*8,0);
  if(used+frames*8>128*1024*1024)return say('Freeze cache limit reached (128 MB). Shorten this track or unfreeze another.');
  busyAudio++;
  say('Rendering '+t.name+'…');
  try{
    await Promise.all(clips.map(prepareVoice));
    const x=new OfflineAudioContext(2,frames,sr);
    const g=channel(x,{...t,automation:[]},x.destination);
    clips.forEach(c=>schedule(c,g.in,0,0));
    const buffer=await x.startRendering();
    if(key!==fingerprint(t)||!P.tracks.includes(t))throw Error('Track changed during freeze.');
    frozen.set(t,{key,buffer});
    draw();say('Frozen for this session. Editing clips or effects unfreezes the track.');
  }catch(e){say(e.message)}finally{busyAudio--}
}
function scheduleTracks(){
  const sources=[];
  for(const g of gains){
    if(!g.print||from>=g.print.duration)continue;
    const s=ctx.createBufferSource();
    s.buffer=g.print;s.connect(g.in);s.start(t0,from);sources.push(s);
  }
  for(const c of P.clips){
    const g=gains[c.track];
    if(!g.print){
      const s=schedule(c,g.in,t0,from);
      if(s)sources.push(s);
    }
  }
  return sources;
}
function validateTools(project){
  for(const t of project.tracks){
    if(t.inserts!==undefined&&(!Array.isArray(t.inserts)||t.inserts.length>8||
      t.inserts.some(i=>!Object.hasOwn(insertTypes,i.type)||!Number.isFinite(i.hz)||i.hz<20||i.hz>18000)))throw Error('Invalid insert chain');
    if(t.automation!==undefined&&(!Array.isArray(t.automation)||t.automation.some((p,i,a)=>
      !Number.isFinite(p.time)||p.time<0||(i&&p.time<=a[i-1].time)||!Number.isFinite(p.value)||p.value<0||p.value>1.5)))throw Error('Invalid volume automation');
  }
}
