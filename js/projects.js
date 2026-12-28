const fileName=()=>(P.name||'beatbop-song').replace(/[^\p{L}\p{N} _-]+/gu,'').trim()||'beatbop-song';
$('proj').onchange=e=>{P.name=e.target.value.trim()||'My song';e.target.value=P.name;save().then(listProjects)};
$('keep').onclick=async()=>{if(await save()){say(missingSources().length?'Layout saved. Missing audio still needs to be linked.':'Saved '+P.name+'. Find it in the Projects tab.');listProjects()}};
async function openProject(p,importIds=[]){
 if(recorder||$('rec').disabled)return say('Finish recording first.');
 if(busyAudio||switching)return say('Wait for audio to finish loading.');
 if(!await save()||switching||busyAudio||recorder||$('rec').disabled)return;
 switching=true;
 try{
  p={...p,presets:{...P.presets,...p.presets},mic:P.mic,lat:P.lat};
  await commitProject(p,importIds);location.reload();
 }catch(err){switching=false;say('Could not open the project. Your current session is still here.')}
}
$('newp').onclick=()=>openProject({id:uid(),name:'New song',tracks:[track('Beat'),track('Vocals')],clips:[],bpm:90,lyrics:''});
async function listProjects(){
 const box=$('plist');if(!db||readError)return;
 await showCheckpoint();
 const keys=(await req(store('readonly').getAllKeys())).filter(k=>String(k).startsWith('proj:'));
 const all=await Promise.all(keys.map(k=>req(store('readonly').get(k))));
 box.textContent='';
 for(const p of all.sort((a,b)=>a.name.localeCompare(b.name))){
  const row=document.createElement('div'),name=document.createElement('span'),go=document.createElement('button'),rm=document.createElement('button'),here=p.id==P.id;
  row.className='prow';name.textContent=p.name;go.textContent=here?'Open now':'Open';go.disabled=here;rm.textContent='Delete';rm.disabled=here;
  go.onclick=()=>openProject(p);
  rm.onclick=async()=>{if(rm.textContent=='Delete'){rm.textContent='Confirm';return}const bucket=store('readwrite');bucket.delete('checkpoint:'+p.id);await req(bucket.delete('proj:'+p.id));listProjects()};
  row.append(name,go,rm);box.append(row);
 }
}
$('tp').addEventListener('click',listProjects);
$('stems').onclick=async()=>{
 const end=Math.max(0,...P.clips.map(c=>c.start+c.dur));if(!end)return say('Add some audio first.');
 $('stems').disabled=true;say('Preparing autotune and making your stems…');
 try{
  await Promise.all(P.clips.map(prepareVoice));const files=[];
  for(const [i,t] of P.tracks.entries()){
   const clips=P.clips.filter(c=>c.track==i);if(!clips.length)continue;
   const o=new OfflineAudioContext(2,Math.ceil((end+3)*ctx.sampleRate),ctx.sampleRate),g=channel(o,t,o.destination);g.level.gain.value=t.vol;
   clips.forEach(c=>schedule(c,g.in,0,0));
   const rendered=await o.startRendering();files.push([`${i+1} ${t.name.replace(/[\\/:*?"<>|]/g,'')||'Track'}.wav`,audioBufferToWavBlob(rendered)]);
  }
  if(!files.length)throw new Error('No clips to export.');
  await downloadFile(await zip(files),fileName()+'-stems.zip');say('Your stems download is ready.');
 }catch(e){say('The stem export failed: '+(e.message||'try again with shorter tracks.'))}
 finally{$('stems').disabled=false}
};

function floaty(el,name){
 const bar=document.createElement('div');bar.className='bar';bar.innerHTML=`<b>${name}</b><button>Collapse</button><button>Dock</button><button>Close</button>`;el.prepend(bar);
 const [fold,dock,close]=bar.querySelectorAll('button');
 fold.onclick=()=>el.classList.toggle('min');
 dock.onclick=()=>{const f=el.classList.toggle('float');dock.textContent=f?'Dock':'Float';el.style.left=el.style.top=''};
 close.onclick=()=>el.hidden=true;el.classList.add('float');drag(el,bar);
}
function drag(el,bar){bar.onpointerdown=e=>{
 if(!el.classList.contains('float')||e.target.tagName=='BUTTON')return;const r=el.getBoundingClientRect(),dx=e.clientX-r.left,dy=e.clientY-r.top;bar.setPointerCapture(e.pointerId);
 bar.onpointermove=m=>{el.style.left=Math.max(0,Math.min(innerWidth-80,m.clientX-dx))+'px';el.style.top=Math.max(0,Math.min(innerHeight-40,m.clientY-dy))+'px'};
 bar.onpointerup=bar.onpointercancel=()=>bar.onpointermove=null}}
floaty($('scope'),'Master scope');floaty($('pitch'),'Vocal pitch');
$('sc').onclick=()=>$('scope').hidden=!$('scope').hidden;$('pt').onclick=()=>$('pitch').hidden=!$('pitch').hidden;
let spectrum=false;$('mode').onclick=e=>{spectrum=!spectrum;e.target.textContent=spectrum?'Wave':'Spectrum'};
if($('mixer')&&$('pop')){
drag($('mixer'),$('pop').parentNode);
$('pop').onclick=e=>{const m=$('mixer');if(!m)return;const f=m.classList.toggle('float');e.target.textContent=f?'Dock mixer':'Float mixer';m.style.left=m.style.top='';showMix(true)};
}
const wavebuf=new Float32Array(2048),spec=new Uint8Array(1024);
let lastVisual=-Infinity;
function visuals(){
 requestAnimationFrame(visuals);
 if($('scope').hidden&&$('pitch').hidden)return;
 const time=performance.now();
 if(time-lastVisual<50)return;lastVisual=time;
 if(!$('scope').hidden){const g=$('scv').getContext('2d');g.clearRect(0,0,280,90);g.fillStyle='#ff5257';
  if(live?.an){if(spectrum){live.an.getByteFrequencyData(spec);for(let x=0;x<140;x++){const h=spec[Math.floor(512**(x/139))]*90/255;g.fillRect(x*2,90-h,1,h)}}else{live.an.getFloatTimeDomainData(wavebuf);for(let x=0;x<280;x++)g.fillRect(x,45-wavebuf[x*7]*44,1,2)}}}
 const an=recorder?micAn:mon?mon.an:playing?gains[cur]?.an:null;
 if($('pitch').hidden||!an)return;
 an.getFloatTimeDomainData(wavebuf);const sr=ctx.sampleRate;let best=0,lag=0,up=false,prev=1;
 for(let L=sr/900|0;L<sr/70;L++){let a=0,x=0,y=0;for(let i=0;i<900;i+=2){const p=wavebuf[i],q=wavebuf[i+L];a+=p*q;x+=p*p;y+=q*q}const c=x>.05?a/Math.sqrt(x*y||1):0;if(c>prev)up=true;if(up&&c>best+.02){best=c;lag=L}prev=c}
 if(best<.8)return;const m=69+12*Math.log2(sr/lag/440),n=Math.round(m),off=Math.round((m-n)*100);
 $('note').textContent=['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'][n%12]+(Math.floor(n/12)-1);$('cents').textContent=(off>0?'+':'')+off+' cents';
}
visuals();
const toURL=b=>new Promise((r,reject)=>{const f=new FileReader();f.onerror=()=>reject(f.error);f.onload=()=>r(f.result);f.readAsDataURL(b)});
$('jsave').onclick=async()=>{
 try{
  const project=JSON.parse(JSON.stringify(P)),missing=[];
  delete project.mic;
  const parts=['{"project":',JSON.stringify(project),',"audio":{'];
  let comma='';
  $('jsave').disabled=true;
  for(const id of new Set(project.clips.map(c=>c.src))){
   if(blobs[id]){
    const blob=blobs[id];
    parts.push(comma,JSON.stringify(id),':',JSON.stringify('data:'+(blob.type||'application/octet-stream')+';base64,').slice(0,-1));
    // A multiple of three keeps padding confined to the final Base64 block.
    const block=768*1024;
    for(let offset=0;offset<blob.size;offset+=block){
     const url=await toURL(blob.slice(offset,offset+block));
     parts.push(new Blob([url.slice(url.indexOf(',')+1)]));
    }
    parts.push('"');comma=',';
   }
   if(!bufs[id])missing.push(id);
  }
  parts.push('},"missing":',JSON.stringify(missing),'}');
  await downloadFile(new Blob(parts,{type:'application/json'}),fileName()+(missing.length?'-recovery':'')+'.json');
  say(missing.length?'Recovery JSON exported. Unavailable sources may need relinking.':'Project JSON download started.');
 }catch(e){say('The project file wasn’t saved. '+(e.message||'Try again.'))}finally{$('jsave').disabled=false}
};
$('jload').onclick=()=>$('jfile').click();
$('jfile').onchange=async e=>{
 const f=e.target.files[0];e.target.value='';if(!f||recorder)return;
 try{
  const {project,audio,missing=[]}=JSON.parse(await f.text());if(!Array.isArray(project.tracks)||!Array.isArray(project.clips))throw 0;
  if(!project.tracks.every(t=>t&&typeof t.name==="string"&&Number.isFinite(t.vol))||!project.tracks.length||!Number.isFinite(project.bpm)||project.bpm<40||project.bpm>240||!audio)throw 0;
  project.name=typeof project.name==='string'&&project.name.trim()?project.name.trim():'Imported project';
  const ids=new Map();
  validateTools(project);
  for(const preset of Object.values(project.presets||{}))validateTools({tracks:[preset]});
  for(const c of project.clips){
   if(typeof c.src!=='string'||!c.src||!Number.isInteger(c.track)||!project.tracks[c.track]||![c.start,c.off,c.dur].every(v=>Number.isFinite(v)&&v>=0))throw 0;
   if(!ids.has(c.src)){
    const url=audio[c.src];
    if(!url&&Array.isArray(missing)&&missing.includes(c.src)){const nextId=uid();ids.set(c.src,nextId);c.src=nextId;continue}
    if(typeof url!=='string'||!url.startsWith('data:'))throw 0;
    const comma=url.indexOf(',');
    if(comma<5||!url.slice(0,comma).endsWith(';base64'))throw Error('Invalid audio data');
    const chunks=[];
    for(let j=comma+1;j<url.length;j+=1048576){
     const binary=atob(url.slice(j,j+1048576)),chunk=new Uint8Array(binary.length);
     for(let k=0;k<chunk.length;k++)chunk[k]=binary.charCodeAt(k);
     chunks.push(new Blob([chunk]));
    }
    const blob=new Blob(chunks,{type:url.slice(5,comma-7)});
    try{await decodeSource(blob)}catch(err){
     if(!Array.isArray(missing)||!missing.includes(c.src))throw err
    }
    const id=uid();blobs[id]=blob;ids.set(c.src,id);
   }
   c.src=ids.get(c.src);
  }
  await openProject({...project,id:uid()},[...ids.values()].filter(id=>blobs[id]));
 }catch(err){say('That file isn’t a BeatBop project, or it couldn’t be read.')}
};


// A manual checkpoint survives autosaves. Recovery opens a separate project.
async function showCheckpoint(){
 if(!db)return;
 const snapshot=await req(store('readonly').get('checkpoint:'+P.id));
 $('recoverCopy').disabled=!snapshot;
 $('recoverCopy').textContent=snapshot?'Open copy · '+new Date(snapshot.date).toLocaleString():'No recovery point yet';
}
$('checkpoint').onclick=async()=>{
 if(recorder||busyAudio||missingSources().length)return say('Finish recording and reconnect any missing sources first.');
 if(!await save())return;
 try{
  const tx=db.transaction('s','readwrite');
  const complete=new Promise((resolve,reject)=>{tx.oncomplete=resolve;tx.onabort=reject});
  tx.objectStore('s').put({project:P,date:Date.now()},'checkpoint:'+P.id);
  await complete;await showCheckpoint();say('Recovery point updated.');
 }catch{say('Could not save recovery point. Export a project backup.')}
};
$('recoverCopy').onclick=async()=>{
 try{
  const stored=await req(store('readonly').get('checkpoint:'+P.id));
  if(stored)await openProject({...stored.project,id:uid(),name:stored.project.name+' (recovered)'});
 }catch{say('Unable to read recovery point.')}
};
