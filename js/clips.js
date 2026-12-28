function clipEl(c){
 const e=document.createElement('div');e.className='clip'+(c.id==sel?' sel':'');
 e.dataset.id=c.id;e.style.borderTop=`4px solid ${tone(c.track)}`;e.innerHTML='<canvas></canvas><span></span><small class="clip-meta"></small><i class="l"></i><i class="r"></i>';
 e.querySelector('span').textContent=c.name;
 const online=!!bufs[c.src];
 const paint=online?fadeControls(e,c):()=>{};
 const place=()=>{e.style.left=c.start*px+'px';e.style.width=c.dur*px+'px';paint()};
 place();
 if(online)wave(e.firstChild,c);
 else{
  e.classList.add('offline');e.querySelector('span').textContent='Missing · '+c.name;
  e.title='Missing audio · '+c.name+' · Use Locate audio above the timeline';
 }
 e.onpointerdown=ev=>{
  if(recorder||ev.target.tagName=='INPUT')return;
  sel=c.id;document.querySelectorAll('.clip').forEach(x=>x.classList.toggle('sel',x==e));
  if(ev.button||!online)return;
  const mode=ev.target.tagName=='I'?ev.target.className:'move',o={...c},x=ev.clientX,len=bufs[c.src].duration;let moved=false;
  e.setPointerCapture(ev.pointerId);
  e.onpointermove=m=>{
   const d=(m.clientX-x)/px;
   if(!moved){if(Math.abs(m.clientX-x)<4&&Math.abs(m.clientY-ev.clientY)<20)return;mark();moved=true}
   if(mode=='move'){
    c.start=sn(o.start+d);
    const l=document.elementsFromPoint(m.clientX,m.clientY).find(n=>n.classList.contains('lane'));
    if(l){c.track=+l.dataset.i;e.style.transform=`translateY(${(c.track-o.track)*rowHeight()}px)`}
   }else if(mode=='l'){
    const k=Math.max(-o.off,-o.start,Math.min(d,o.dur-.1));c.start=o.start+k;c.off=o.off+k;c.dur=o.dur-k;
   }else c.dur=Math.max(.1,Math.min(o.dur+d,len-c.off));
   place();
  };
  e.onpointerup=e.onpointercancel=()=>{e.onpointermove=null;if(moved){cur=c.track;changed()}};
 };
 return e;
}

const fmt=t=>Math.floor(t/60)+':'+(t%60).toFixed(1).padStart(4,'0');
const now=()=>playing?from+Math.max(0,ctx.currentTime-t0):pos;
function playhead(){
 const t=now(),label=fmt(t);
 if(takeProgress)takeProgress.style.width=Math.max(2,(t-from)*px)+'px';
 $('head').style.transform='translateX('+(trackWidth()+t*px)+'px)';
 if($('time').textContent!==label)$('time').textContent=label;
}
const level=t=>t.mute||(P.tracks.some(x=>x.solo)&&!t.solo)?0:t.vol;
function syncStrip(i){
 const lane=$('lanes').children[i],ch=$('strips')?.children[i],t=P.tracks[i];
 if(!lane||!t)return;
 lane.querySelector('.volRead').textContent=Math.round(t.vol*100)+'%';
 lane.classList.toggle('muted',!!t.mute);
 lane.querySelector('input[type=range]').value=t.vol;
 for(const [k,sel] of [['mute','.m'],['solo','.s']])lane.querySelector(sel).setAttribute('aria-pressed',!!t[k]);
 if(!ch)return;
 ch.querySelector('input').value=t.vol;
 ch.querySelector('small').textContent=Math.round(t.vol*100)+'%';
 ch.querySelectorAll('button').forEach((el,k)=>el.setAttribute('aria-pressed',!!t[k?'solo':'mute']));
}
function levels(){gains.forEach((g,i)=>g.level.gain.setTargetAtTime(level(P.tracks[i]),ctx.currentTime,.006))}
