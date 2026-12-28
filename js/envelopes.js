/* === SHARED CLIP ENVELOPE === */
// Legacy clips only carry fi/fo in seconds. Zero bend reproduces a linear ramp.
const fadeSides=['fi','fo'];
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
const fadeTime=(c,k)=>clamp(Number(c[k])||0,0,c.dur/2);
const bendOf=(c,k)=>clamp(Number(c[k+'Bend'])||0,-1,1);
function setFade(c,k,seconds,bend){
 c[k]=clamp(seconds,0,c.dur/2);
 c[k+'Bend']=c[k]?clamp(bend,-1,1):0;
}
function envelope(c,k){
 const time=fadeTime(c,k),bend=bendOf(c,k),steps=bend?48:1;
 const points=new Float64Array(steps+1);
 for(let n=0;n<=steps;n++){
  const v=n/steps;
  points[n]=v+.96*bend*v*(1-v);
 }
 function gain(distance){
  if(!time||distance>=time)return 1;
  if(distance<=0)return 0;
  const f=distance/time*steps,i=Math.min(steps-1,Math.floor(f));
  return points[i]+(points[i+1]-points[i])*(f-i);
 }
 return {time,steps,points,gain};
}
// Continue at the correct gain when starting playback inside a fade.
function scheduleEnvelope(param,c,startTime,offset){
 const fi=envelope(c,'fi'),fo=envelope(c,'fo');
 const at=s=>startTime+Math.max(0,s-offset);
 param.setValueAtTime(Math.min(fi.gain(offset),fo.gain(c.dur-offset)),startTime);
 if(offset<fi.time)for(let n=1;n<=fi.steps;n++){
  const t=fi.time*n/fi.steps;
  if(t>offset)param.linearRampToValueAtTime(fi.points[n],at(t));
 }
 if(!fo.time)return;
 const tail=c.dur-fo.time;
 if(tail>offset&&tail>fi.time)param.setValueAtTime(1,at(tail));
 for(let n=fo.steps-1;n>=0;n--){
  const t=c.dur-fo.time*n/fo.steps;
  if(t>offset)param.linearRampToValueAtTime(fo.points[n],at(t));
 }
}
const sideName=k=>k==='fi'?'Fade in':'Fade out';
const fadeLabel=t=>t<1?Math.round(t*1000)+' ms':t.toFixed(2)+' s';
const bendLabel=v=>v===0?'Linear':(v>0?'Fuller ':'Softer ')+Math.round(100*Math.abs(v))+'%';
function fadeControls(el,c){
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 svg.classList.add('envelope');svg.setAttribute('aria-hidden','true');
 el.append(svg);
 const drawSides=fadeSides.map(k=>{
  const sign=k==='fi'?1:-1;
  const area=document.createElementNS(svg.namespaceURI,'polygon'),line=document.createElementNS(svg.namespaceURI,'polyline');
  svg.append(area,line);
  function handle(bending){
   const h=document.createElement('button');
   h.type='button';h.className='handle '+(bending?'bend':'length');
   h.setAttribute('aria-label',sideName(k)+(bending?' curve':' duration'));
   h.setAttribute('role','slider');h.setAttribute('aria-orientation',bending?'vertical':'horizontal');
   h.setAttribute('aria-valuemin',bending?-100:0);
   h.onpointerdown=ev=>{
    ev.stopPropagation();if(recorder||ev.button)return;
    clearTimeout(hold);sel=c.id;cur=c.track;
    document.querySelectorAll('.clip').forEach(x=>x.classList.toggle('sel',x===el));
    const before=fadeTime(c,k),bend=bendOf(c,k);
    let dragged=false;
    h.setPointerCapture(ev.pointerId);
    h.onpointermove=m=>{
     const d=bending?ev.clientY-m.clientY:sign*(m.clientX-ev.clientX);
     if(!dragged&&Math.abs(d)<2)return;
     dragged=true;
     if(bending)setFade(c,k,before,bend+d/14);
     else setFade(c,k,before+d/px,bend);
     paint();
     say(sideName(k)+' · '+fadeLabel(c[k])+' · '+bendLabel(bendOf(c,k)));
    };
    h.onpointerup=h.onpointercancel=h.onlostpointercapture=end=>{
     h.onpointermove=h.onpointerup=h.onpointercancel=h.onlostpointercapture=null;
     if(!dragged)return;
     const next=fadeTime(c,k),value=bendOf(c,k);
     setFade(c,k,before,bend);
     if(end.type!=='pointerup'||(next===before&&value===bend)){paint();return}
     mark();setFade(c,k,next,value);changed();
    };
   };
   h.ondblclick=ev=>{ev.stopPropagation();if(recorder)return;mark();setFade(c,k,bending?fadeTime(c,k):0,0);changed()};
   h.onkeydown=ev=>{
    if(recorder)return;
    const d={ArrowUp:1,ArrowRight:1,ArrowDown:-1,ArrowLeft:-1}[ev.key];
    if(!d&&ev.key!=='Home'&&ev.key!=='End'&&ev.key!=='Enter')return;
    ev.preventDefault();ev.stopPropagation();
    if(ev.key==='Enter')return editFades(c);
    const v=bending?bendOf(c,k):fadeTime(c,k);
    const next=d?v+d*(bending ? .05 : ev.shiftKey ? .1 : .01):ev.key==='Home'?0:bending?1:c.dur/2;
    mark();setFade(c,k,bending?fadeTime(c,k):next,bending?next:bendOf(c,k));changed();
    const node=Array.from(document.querySelectorAll('.clip')).find(x=>x.dataset.id===c.id);
    node?.querySelector('[data-fade="'+h.dataset.fade+'"]')?.focus({preventScroll:true});
   };
   h.dataset.fade=k+(bending?'Bend':'');el.append(h);return h;
  }
  const main=handle(false),curve=handle(true);
  return width=>{
   const env=envelope(c,k),d=env.time*px,origin=sign>0?0:width;
   const coords=Array.from(env.points,(g,i)=>(origin+sign*d*i/env.steps)+','+(65-57*g));
   area.setAttribute('points',env.time?origin+',8 '+coords.join(' '):'');
   line.setAttribute('points',env.time?coords.join(' '):'');
   main.hidden=width<32;curve.hidden=!env.time||width<40;
   // Keep both grip targets separate even where two half-clip fades meet.
   const other=fadeTime(c,k==='fi'?'fo':'fi')*px;
   const shift=Math.max(0,(20-(width-d-other))/2);
   main.style.left=clamp(origin+sign*(d-shift),8,width-8)+'px';main.style.top='8px';
   curve.style.left=clamp(origin+sign*d/2,9,width-9)+'px';
   curve.style.top=clamp(65-57*env.gain(env.time/2),20,57)+'px';
   for(const h of [main,curve]){
    const b=h===curve;
    const text=b?bendLabel(bendOf(c,k)):fadeLabel(env.time);
    h.title=sideName(k)+' · '+text+' · '+(b?'Drag vertically':'Drag horizontally')+' · Double-click to reset';
    h.setAttribute('aria-valuemax',b?100:c.dur/2);
    h.setAttribute('aria-valuenow',b?Math.round(bendOf(c,k)*100):env.time);
    h.setAttribute('aria-valuetext',text);
   }
  };
 });
 function paint(){
  const width=c.dur*px;
  svg.setAttribute('viewBox','0 0 '+Math.max(.01,width)+' 72');svg.setAttribute('preserveAspectRatio','none');
  drawSides.forEach(fn=>fn(width));
  const meta=[];
  if(Math.abs((c.gain??1)-1)>.001){const db=20*Math.log10(c.gain??1);meta.push((db>0?'+':'')+db.toFixed(1)+' dB')}
  for(const key of fadeSides)if(fadeTime(c,key))meta.push((key==='fi'?'IN ':'OUT ')+fadeLabel(fadeTime(c,key)));
  const badge=el.querySelector('.clip-meta');badge.textContent=meta.join(' · ');badge.hidden=!meta.length;
  el.title=[c.name,...meta].join(' · ');
 }
 return paint;
}
function editFades(c){
 const fields=$('fadeFields'),draft={...c};fields.replaceChildren();$('fadeName').textContent=c.name;
 for(const k of fadeSides)for(const bend of [false,true]){
  const label=document.createElement('label'),slider=document.createElement('input'),out=document.createElement('output');
  label.textContent=sideName(k)+(bend?' curve':' length');slider.type='range';slider.min=bend?-100:0;
  slider.max=bend?100:c.dur/2;slider.step=bend?1:.001;slider.value=bend?bendOf(c,k)*100:fadeTime(c,k);
  const show=()=>{out.textContent=bend?bendLabel(+slider.value/100):fadeLabel(+slider.value)};
  slider.oninput=()=>{draft[bend?k+'Bend':k]=+slider.value/(bend?100:1);show()};
  label.append(out,slider);fields.append(label);show();
 }
 $('fadeReset').onclick=()=>fields.querySelectorAll('input').forEach(i=>{i.value=0;i.oninput()});
 $('fadeCancel').onclick=()=>$('fadeDialog').close();
 $('fadeApply').onclick=()=>{mark();for(const k of fadeSides)setFade(c,k,fadeTime(draft,k),bendOf(draft,k));$('fadeDialog').close();changed()};
 $('fadeDialog').showModal();
}

