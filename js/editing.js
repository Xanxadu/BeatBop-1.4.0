document.addEventListener('visibilitychange',()=>{
 if(!document.hidden||(!compact.matches&&!navigator.maxTouchPoints&&location.hostname!=='appassets.androidplatform.net'))return;
 if(recorder||playing||starting)stop();
 if(mon)hearOff();
});
const picked=()=>!recorder&&P.clips.find(c=>c.id==sel);
$('del').onclick=()=>{const c=picked();if(!c)return say('Select a clip first.');mark();P.clips=P.clips.filter(x=>x!=c);changed()};
$('dup').onclick=()=>{const c=picked();if(!c)return say('Select a clip first.');mark();const n={...c,id:uid(),start:c.start+c.dur};P.clips.push(n);sel=n.id;changed()};
$('split').onclick=()=>{
 const c=picked(),k=c&&now()-c.start;
 if(!c||k<=0||k>=c.dur)return say('Select a clip and put the red line inside it.');
 mark();P.clips.push({...c,id:uid(),start:c.start+k,off:c.off+k,dur:c.dur-k});c.dur=k;delete c.fo;delete c.foBend;delete P.clips[P.clips.length-1].fi;delete P.clips[P.clips.length-1].fiBend;changed();
};
$('undo').onclick=()=>{if(recorder||busyAudio||!hist.length)return;if(mon)hearOff();[P.tracks,P.clips]=JSON.parse(hist.pop());cur=Math.min(cur,P.tracks.length-1);changed()};

// Leave the picker unfiltered for Files providers that mislabel WAVs.
let importNewTrack=false;
$('add').onclick=()=>{importNewTrack=false;$('file').click()};
$('file').onchange=e=>{
 const files=Array.from(e.target.files),ti=importNewTrack?P.tracks.length:cur;
 importNewTrack=false;e.target.value='';
 if(files.length){if(compact.matches)workspace('studio');importFiles(files,ti,sn(pos))}
};

$('view').ondragover=e=>e.preventDefault();
$('view').ondrop=e=>{
 e.preventDefault();if(recorder)return;
 const l=e.target.closest('.lane');
 importFiles([...e.dataTransfer.files],l?+l.dataset.i:e.target.closest('#drop')?P.tracks.length:cur,sn((e.clientX-$('ruler').getBoundingClientRect().left)/px));
};
$('snap').onclick=e=>{snap=!snap;e.target.setAttribute('aria-pressed',snap)};
$('bpm').onchange=e=>{P.bpm=Math.min(240,Math.max(40,+e.target.value||90));e.target.value=P.bpm;draw();save()};
let zoomFrame;
$('zoom').oninput=e=>{
 px=+e.target.value;
 if(!zoomFrame)zoomFrame=requestAnimationFrame(()=>{zoomFrame=0;draw()});
};
$('lyrics').oninput=e=>{P.lyrics=e.target.value;save()};
onkeydown=e=>{
 if(e.defaultPrevented||e.isComposing||e.repeat||document.querySelector('dialog[open]'))return;
 if((e.ctrlKey||e.metaKey)&&!e.altKey&&!e.shiftKey&&e.key.toLowerCase()==='s'){
  e.preventDefault();document.activeElement?.blur();$('keep').click();return;
 }
 if(e.target.isContentEditable||e.target.closest?.('input,textarea,select,[role=textbox],[role=slider]'))return;
 const key=e.key.toLowerCase();
 if(e.ctrlKey||e.metaKey){
  if(key==='z'&&!e.shiftKey&&!e.altKey){e.preventDefault();$('undo').click()}
  return;
 }
 if(e.altKey)return;
 if(e.code==='Space'){
  if(e.target.closest?.('a,summary')||e.target.closest?.('button')&&e.target.matches(':focus-visible')&&!['play','split','undo'].includes(e.target.id))return;
  e.preventDefault();$('play').click();
 }else if(key==='s'){e.preventDefault();$('split').click()}
 else if(key==='delete'||key==='backspace'){e.preventDefault();$('del').click()}
};

const sliders=()=>Object.keys(presets.flat).forEach(k=>$(k).value=P.master[k]);
const setMaster=()=>{live&&tune(live);sliders();save()};
Object.keys(presets.flat).forEach(k=>$(k).oninput=e=>{P.master[k]=+e.target.value;setMaster()});
document.querySelectorAll('[data-p]').forEach(b=>b.onclick=()=>{P.master={...presets[b.dataset.p]};setMaster()});
const tabs=[['tm','master'],['tl','words'],['tr','mic'],['tp','projects']];
for(const [b,p] of tabs)$(b).onclick=()=>{const open=true;for(const [a,q] of tabs){$(q).hidden=true;$(a).setAttribute('aria-pressed',false)}$(p).hidden=!open;$(b).setAttribute('aria-pressed',open)};
let copied=null,hold;
const shut=()=>$('menu').hidden=true;
async function normalizeTrack(i){
 const clips=P.clips.filter(c=>c.track===i),track=P.tracks[i];
 if(!clips.length)return say('Add audio to this track first.');
 if(recorder)return say('Stop recording first.');
 const snapshot=()=>JSON.stringify([P.tracks[i]?.tune,P.clips.filter(c=>c.track===i)]);
 const initial=snapshot();
 say('Measuring track peak…');
 try{
  const sources=await Promise.all(clips.map(prepareVoice));
  const sr=ctx.sampleRate,block=65536;
  const parts=clips.map((c,j)=>{
   const b=sources[j],start=Math.round(c.start*sr);
   return {c,b,start,fi:envelope(c,'fi'),fo:envelope(c,'fo'),end:start+Math.round(c.dur*sr),off:Math.round(c.off*sr)};
  });
  const left=new Float32Array(block),right=new Float32Array(block);
  let peak=0,last=performance.now();
  const end=Math.max(...parts.map(p=>p.end));
  for(let base=Math.min(...parts.map(p=>p.start));base<end;base+=block){
   left.fill(0);right.fill(0);
   for(const p of parts){
    if(p.end<=base||p.start>=base+block)continue;
    const {c,b,start,off}=p,L=b.getChannelData(0),R=b.numberOfChannels>1?b.getChannelData(1):L;
    const {fi,fo}=p;
    for(let n=Math.max(base,start);n<Math.min(base+block,p.end);n++){
     const k=n-start,g=(c.gain??1)*Math.min(fi.gain(k/sr),fo.gain((p.end-n)/sr));
     left[n-base]+=(L[off+k]||0)*g;right[n-base]+=(R[off+k]||0)*g;
    }
   }
   for(let n=0;n<block;n++)peak=Math.max(peak,Math.abs(left[n]),Math.abs(right[n]));
   if(performance.now()-last>16){await new Promise(resolve=>setTimeout(resolve,0));last=performance.now()}
  }
  if(recorder||track!==P.tracks[i]||initial!==snapshot())return say('Track changed. Run Normalize again.');
  if(!(peak>1e-7))return say('No measurable audio on this track.');
  const factor=10**(-1/20)/peak;
  if(Math.abs(factor-1)<.0001)return say('Track already normalized.');
  mark();for(const c of clips)c.gain=(c.gain??1)*factor;
  changed();say(track.name+' normalized to −1 dB before effects and volume. Undo to revert.');
 }catch(e){say('Could not normalize track. '+e.message)}
}
function menu(target,x,y){
 if(recorder||busyAudio)return;
 const lane=target.closest('.lane');if(!lane)return;
 const i=+lane.dataset.i,el=target.closest('.clip'),c=el&&P.clips.find(k=>k.id==el.dataset.id),t=sn((x-$('ruler').getBoundingClientRect().left)/px);
 const edit=f=>()=>{mark();f();changed()};
 let items;
 if(c){sel=c.id;items=[
  ['Split here',()=>{if(playing||starting)stop();pos=t;playhead();$('split').click()}],
  ['Copy',()=>copied={...c}],
  ['Duplicate',()=>$('dup').click()],
  ['Rename',()=>{const n=document.createElement('input');n.value=c.name;el.append(n);n.focus();n.onkeydown=e=>{if(e.key=='Enter')n.blur()};n.onblur=()=>{mark();c.name=n.value||c.name;changed()}}],
  ['Edit fades…',()=>editFades(c)],
  [c.fi?'Remove fade in':'Fade in',edit(()=>setFade(c,'fi',c.fi?0:2*beat(),0))],
  [c.fo?'Remove fade out':'Fade out',edit(()=>setFade(c,'fo',c.fo?0:2*beat(),0))],
  ['Louder',edit(()=>c.gain=Math.min(Math.max(4,c.gain??1),(c.gain??1)*1.4))],
  ['Quieter',edit(()=>c.gain=(c.gain??1)/1.4)],
  ['Delete',()=>$('del').click()]];
 }else{items=[
  ['Rename track',()=>{const n=lane.querySelector('.name');n.focus();n.select()}],
  ...(i>0?[['Move up',()=>moveLane(i,i-1)]]:[]),
  ...(i<P.tracks.length-1?[['Move down',()=>moveLane(i,i+1)]]:[]),
  ...(copied?[['Paste here',edit(()=>P.clips.push({...copied,id:uid(),track:i,start:t}))]]:[]),
  ['Import audio here',()=>{cur=i;pos=t;playing&&stop();playhead();importNewTrack=false;$('file').click()}],
  ['Add track',()=>$('addt').click()],
  ...(P.tracks.length>1?[['Delete track',edit(()=>{if(mon)hearOff();P.tracks.splice(i,1);P.clips=P.clips.filter(k=>k.track!=i);P.clips.forEach(k=>{if(k.track>i)k.track--});cur=0})]]:[])];
 }
 items.unshift(['Normalize track (−1 dB)',()=>normalizeTrack(i)]);
 const m=$('menu');m.textContent='';
 for(const [label,f] of items){const b=document.createElement('button');b.textContent=label;b.onclick=()=>{shut();f()};m.append(b)}
 m.hidden=false;m.style.left=Math.max(4,Math.min(x,innerWidth-m.offsetWidth-4))+'px';m.style.top=Math.max(4,Math.min(y,innerHeight-m.offsetHeight-4))+'px';
}
$('view').oncontextmenu=e=>{if(!e.target.closest('.lane'))return;e.preventDefault();clearTimeout(hold);menu(e.target,e.clientX,e.clientY)};
addEventListener('pointerdown',e=>{
 if(!e.target.closest('#menu'))shut();
 clearTimeout(hold);
 if(!e.target.closest('button')&&e.pointerType=='touch'&&!e.target.closest('.handle')&&e.target.closest('.clip,.area')){const {target,clientX:x,clientY:y}=e;hold=setTimeout(()=>menu(target,x,y),550);
  const off=m=>{if(m.type!='pointermove'||Math.hypot(m.clientX-x,m.clientY-y)>8){clearTimeout(hold);['pointermove','pointerup','pointercancel'].forEach(n=>removeEventListener(n,off,true))}};
  ['pointermove','pointerup','pointercancel'].forEach(n=>addEventListener(n,off,true))}
},true);
addEventListener('keydown',e=>{if(e.key=='Escape')shut()});

