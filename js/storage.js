const req=r=>new Promise((y,n)=>{r.onsuccess=()=>y(r.result);r.onerror=()=>n(r.error)});
const store=m=>db.transaction('s',m).objectStore('s');
/* === DURABLE SAVES & RELINKING === */
const pendingAudio=new Set();
let writes=0,loading=true,saveError='',readError=false,busyAudio=0,switching=false;
function missingSources(){
 return [...new Set(P.clips.map(c=>c.src).filter(id=>!bufs[id]))];
}
function recoveryUI(){
 const missing=missingSources(),box=$('lostSource'),selected=box.value;
 box.replaceChildren();
 for(const id of missing){
  const c=P.clips.find(clip=>clip.src===id);
  box.add(new Option(c.name||'Missing audio',id));
 }
 if(missing.includes(selected))box.value=selected;
 box.hidden=$('relink').hidden=!missing.length;
 $('retry').hidden=!saveError||readError;
 $('recovery').hidden=!saveError&&!missing.length;
 $('saveNotice').textContent=[saveError,missing.length?
  missing.length+' unavailable source(s). Clips kept. Locate the original audio before playback or export.':''].filter(Boolean).join(' ');
}
// A successful put request can still be followed by an aborted transaction.
function commitProject(project,ids){
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('s','readwrite'),bucket=tx.objectStore('s');
  tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error||new Error('Storage transaction canceled'));
  try{
   for(const id of ids)bucket.put(blobs[id],id);
   bucket.put(project,'p');bucket.put(project,'proj:'+project.id);
  }catch(err){tx.abort();reject(err)}
 });
}
async function save(){
 if(loading||readError||switching)return false;
 const ids=[...new Set(P.clips.map(c=>c.src).filter(id=>pendingAudio.has(id)))];
 try{
  writes++;$("saveState").textContent="Saving…";await commitProject(P,ids);
  ids.forEach(id=>pendingAudio.delete(id));saveError='';
  recoveryUI();return true;
 }catch(err){
  saveError='Unsaved changes. Keep this tab open. Export a project backup or free browser space and retry.';
  recoveryUI();return false;
 }finally{if(!--writes)$("saveState").textContent=saveError?"Unsaved":"Saved locally"}
}
$('retry').onclick=async()=>{if(await save())say('Changes saved to this browser.')};
$('backupNow').onclick=()=>$('jsave').click();
$('relink').onclick=()=>{
 if(recorder||busyAudio)return say('Finish recording or importing first.');
 $('sourcePicker').dataset.source=$('lostSource').value;
 $('sourcePicker').click();
};
$('sourcePicker').onchange=async e=>{
 const input=e.target,file=input.files[0],old=input.dataset.source;
 input.value='';if(!file||!old||recorder)return;
 busyAudio++;
 try{
  const buffer=await decodeSource(file);
  const clips=P.clips.filter(c=>c.src===old);
  if(!clips.length)return;
  if(clips.some(c=>c.off+c.dur>buffer.duration+.002))return say('That file is too short for the saved edits. Choose the full original recording.');
  const id=uid();bufs[id]=buffer;blobs[id]=file;pendingAudio.add(id);
  mark();clips.forEach(c=>c.src=id);changed();say('Linked '+file.name+' to '+clips.length+' clip(s).');
 }catch(err){say('Could not read this file. Try the original WAV, MP3 or recording.')}
 finally{busyAudio--}
};
function unsafeToLeave(){
 return writes||busyAudio||recorder||saveError||P.clips.some(c=>pendingAudio.has(c.src));
}
addEventListener('beforeunload',e=>{if(unsafeToLeave()){e.preventDefault();e.returnValue=''}});
async function load(){
 try{
  const o=indexedDB.open('loop',1);o.onupgradeneeded=()=>o.result.createObjectStore('s');db=await req(o);
  const p=await req(store('readonly').get('p'));
  if(p){
   P=p;
   const sources=new Set(P.clips.map(c=>c.src));
   if(sources.size)say('Opening '+(p.name||'your project')+'…');
   for(const id of sources){
    try{const b=await req(store('readonly').get(id));
    if(b){blobs[id]=b;bufs[id]=await decodeSource(b)}}catch(err){console.warn('Source could not be restored',id,err.name)}
   }
   if(sources.size)say('Opened '+(p.name||'your project')+'.');
  }else{try{const old=JSON.parse(localStorage.getItem('loop'));if(old&&old.lyrics)P.lyrics=old.lyrics}catch{}}
 }catch(e){
  readError=true;saveError='Could not open local storage. Saving is paused to protect existing projects. Export a backup before closing.';
 }
 loading=false;recoveryUI();
 P.master={...presets.flat,...P.master};syncMasterVolume();P.id=P.id||uid();P.name=P.name||'My song';$('proj').value=P.name;sliders();latShow();listMics();$('bpm').value=P.bpm;$('lyrics').value=P.lyrics;draw();
}
const mark=()=>{hist.push(JSON.stringify([P.tracks,P.clips]));if(hist.length>50)hist.shift()};
function changed(){if((playing||starting)&&!recorder){const p=now();stop();pos=p;play()}draw();save()}
const beat=()=>60/P.bpm;
const sn=t=>Math.max(0,snap?Math.round(t/beat())*beat():t);


