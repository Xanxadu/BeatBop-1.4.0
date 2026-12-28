/* === AUDIO IMPORT === */
function readWave(bytes){
 const v=new DataView(bytes), u16=i=>v.getUint16(i,true),u32=i=>v.getUint32(i,true);
 const tag=i=>String.fromCharCode(...new Uint8Array(bytes,i,4));
 if(bytes.byteLength<12||tag(0)!=='RIFF'||tag(8)!=='WAVE')throw Error('Unsupported file');
 let fmt,start,size;
 for(let i=12;i+8<=bytes.byteLength;){
  const n=u32(i+4),p=i+8;
  if(n>bytes.byteLength-p)throw Error('Incomplete WAV');
  if(tag(i)==='fmt '&&n>=16){
   let type=u16(p);
   if(type===65534&&n>=40&&u16(p+16)>=22&&u32(p+28)===0x00100000&&u32(p+32)===0xaa000080&&u32(p+36)===0x719b3800)type=u32(p+24);
   fmt={type,ch:u16(p+2),rate:u32(p+4),stride:u16(p+12),bits:u16(p+14)};
  }
  if(tag(i)==='data'&&n){start=p;size=n}
  if(fmt&&start)break;
  i=p+n+(n%2);
 }
 if(!fmt||!size)throw Error('Missing WAV audio');
 const {type,ch,rate,stride,bits}=fmt;
 if(ch<1||ch>8||rate<8000||rate>192000||stride!==ch*bits/8||size%stride||
    !(type===1&&[8,16,24,32].includes(bits)||type===3&&bits===32))throw Error('Unsupported WAV');
 const frames=size/stride,out=ctx.createBuffer(ch,frames,rate);
 for(let c=0;c<ch;c++){
  const a=out.getChannelData(c);
  for(let j=0,i=start+c*bits/8;j<frames;j++,i+=stride){
   if(type===3){const x=v.getFloat32(i,true);a[j]=Number.isFinite(x)?x:0}
   else if(bits===24)a[j]=(u16(i)+(v.getInt8(i+2)<<16))/8388608;
   else if(bits===16)a[j]=v.getInt16(i,true)/32768;
   else if(bits===8)a[j]=(v.getUint8(i)-128)/128;
   else a[j]=v.getInt32(i,true)/2147483648;
  }
 }
 return out;
}
async function decodeSource(blob){
 if(!blob.size)throw Error('Empty file');
 const bytes=await blob.arrayBuffer();
 try{return await ctx.decodeAudioData(bytes)}
 catch(err){
  const head=new Uint8Array(await blob.slice(0,12).arrayBuffer());
  if(String.fromCharCode(...head.slice(8))!=='WAVE')throw err;
  return readWave(bytes.byteLength?bytes:await blob.arrayBuffer());
 }
}
async function addAudio(blob,name,ti,at,off=0,until){
 busyAudio++;
 try{return await insertAudio(blob,name,ti,at,off,until)}finally{busyAudio--}
}
async function insertAudio(blob,name,ti,at,off,until){
 say('Reading '+name+'…');
 let b;try{b=await decodeSource(blob)}catch(e){
  say(!blob.size?'This file is empty. Download it to your device first.':
   ['NotReadableError','NotFoundError','SecurityError'].includes(e.name)?'Save the audio on this device, then import the local copy.':
   'Couldn’t open '+name+'. Try a local 16-bit PCM WAV at 44.1 or 48 kHz.');
  return
 }
 mark();while(ti>=P.tracks.length)P.tracks.push(track('Track '+(P.tracks.length+1)));
 const src=uid();bufs[src]=b;blobs[src]=blob;pendingAudio.add(src);
 off=Math.min(off,b.duration/2);
 const c={id:uid(),src,name,track:ti,start:at,off,dur:Math.min(b.duration-off,until==null?Infinity:until-at)};
 P.clips.push(c);cur=ti;sel=c.id;changed();revealLane(ti);say(`Added ${name}.`);return true;
}
async function importFiles(files,ti,at){
 for(const f of files){
  if(await addAudio(f,f.name,ti,at))ti++;
 }
}

