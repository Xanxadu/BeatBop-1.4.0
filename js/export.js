function mp3(buf){
 return new Promise((resolve,reject)=>{
  const worker=new Worker('./mp3-worker.js'),parts=[];
  let offset=0;
  function fail(error){worker.terminate();reject(new Error(error||'MP3 encoder unavailable. Try WAV.'))}
  function next(){
   try{
    if(offset>=buf.length)return worker.postMessage({end:true});
    const channels=[0,1].map(i=>buf.getChannelData(i).slice(offset,offset+1152*96));
    worker.postMessage({init:offset===0,channels,rate:buf.sampleRate,kbps:cfg.kbps},channels.map(a=>a.buffer));
    offset+=1152*96;
   }catch(e){fail(e.message)}
  }
  worker.onerror=e=>fail(e.message);
  worker.onmessage=({data})=>{
   if(data.error)return fail(data.error);
   parts.push(...data.parts);
   if(!data.done)return next();
   worker.terminate();resolve(new Blob(parts,{type:'audio/mpeg'}));
  };
  next();
 });
}
// Native exports ask the owner to select a file before sending any bytes.
let nativeSave=null;
window.beatBopSaveResult=ok=>{if(nativeSave)nativeSave(ok)};
async function saveAndroid(blob,name){
 if(nativeSave)throw Error('Finish the previous export first.');
 try{
  const ok=await new Promise((resolve,reject)=>{
   nativeSave=resolve;
   if(!window.BeatBopFiles.choose(name,blob.type))reject(Error('Could not open the Android file picker.'));
  });
  if(!ok)throw Error('No destination selected.');
  for(let i=0;i<blob.size;i+=196608){
   const data=await toURL(blob.slice(i,i+196608));
   if(!window.BeatBopFiles.append(data.slice(data.indexOf(',')+1)))throw Error('Could not write the file. Check free space.');
  }
  if(!window.BeatBopFiles.finish())throw Error('Could not finish writing the file.');
  return 'device';
 }finally{nativeSave=null;window.BeatBopFiles.cancel()}
}
async function downloadFile(blob,filename){
 const safe=String(filename||'download').replace(/[\\/:*?"<>|]/g,'_');
 if(window.BeatBopFiles&&location.hostname==='appassets.androidplatform.net')return saveAndroid(blob,safe);
 const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=safe;a.style.display='none';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);return 'browser';
}
function audioBufferToWavBlob(b){
 const ch=b.numberOfChannels,len=b.length*ch*3;if(len>0xffffffff-36)throw new Error('This WAV is too large for the standard WAV format.');
 const v=new DataView(new ArrayBuffer(44+len));const str=(o,s)=>[...s].forEach((x,i)=>v.setUint8(o+i,x.charCodeAt(0)));
 str(0,'RIFF');v.setUint32(4,36+len,true);str(8,'WAVEfmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,ch,true);
 v.setUint32(24,b.sampleRate,true);v.setUint32(28,b.sampleRate*ch*3,true);v.setUint16(32,ch*3,true);v.setUint16(34,24,true);str(36,'data');v.setUint32(40,len,true);
 const data=Array.from({length:ch},(_,i)=>b.getChannelData(i));let o=44;
 for(let i=0;i<b.length;i++)for(const d of data){const x=Math.max(-1,Math.min(1,d[i]));const q=Math.round(x<0?x*8388608:x*8388607);v.setUint8(o++,q);v.setUint8(o++,q>>8);v.setUint8(o++,q>>16)}
 return new Blob([v],{type:'audio/wav'});
}
const table=Array.from({length:256},(_,c)=>{for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;return c>>>0});
const head=(size,fields)=>{const v=new DataView(new ArrayBuffer(size));for(const [o,x,w] of fields)w==2?v.setUint16(o,x,true):v.setUint32(o,x,true);return v};
async function zip(files){
 if(files.length>65535)throw new Error('Too many files for a single ZIP archive.');
 const body=[],dir=[];let at=0,len=0;
 for(const [name,blob] of files){
  const d=new Uint8Array(await blob.arrayBuffer()),n=new TextEncoder().encode(name);if(d.length>0xffffffff||n.length>65535)throw new Error('A stem or filename exceeds the ZIP format limit.');
  let c=-1;for(let i=0;i<d.length;i++)c=table[(c^d[i])&255]^(c>>>8);c=~c>>>0;
  body.push(head(30,[[0,0x04034b50],[4,20,2],[6,0x800,2],[14,c],[18,d.length],[22,d.length],[26,n.length,2]]),n,d);
  dir.push(head(46,[[0,0x02014b50],[4,20,2],[6,20,2],[8,0x800,2],[16,c],[20,d.length],[24,d.length],[28,n.length,2],[42,at]]),n);
  at+=30+n.length+d.length;len+=46+n.length;if(at>0xffffffff||len>0xffffffff)throw new Error('The stems archive exceeds the ZIP format limit.');
 }
 return new Blob([...body,...dir,head(22,[[0,0x06054b50],[8,files.length,2],[10,files.length,2],[12,len],[16,at]])],{type:'application/zip'});
}
async function renderMixBuffer(){
 const end=Math.max(0,...P.clips.map(c=>c.start+c.dur));if(!end)throw new Error('Add some audio first.');
 await Promise.all(P.clips.map(prepareVoice));
 const o=new OfflineAudioContext(2,Math.ceil((end+3)*ctx.sampleRate),ctx.sampleRate),m=chain(o),g=P.tracks.map(t=>{const n=channel(o,t,m.lo);n.level.gain.value=level(t);return n});
 P.clips.forEach(c=>{if(g[c.track])schedule(c,g[c.track].in,0,0)});return o.startRendering();
}
const exportSong=async format=>{
 if(!P.clips.length)return say('Add some audio first.');$('save').disabled=$('wav').disabled=true;say('Preparing autotune and rendering your mix…');
 try{const out=await renderMixBuffer();if(format==='wav')await downloadFile(audioBufferToWavBlob(out),fileName()+'.wav');else await downloadFile(await mp3(out),fileName()+'.mp3');say('Your '+format.toUpperCase()+' download is ready.');}
 catch(e){say('The export failed: '+(e.message||'try again.'))}
 finally{$('save').disabled=$('wav').disabled=false}
};
$('save').onclick=()=>exportSong('mp3');$('wav').onclick=()=>exportSong('wav');

