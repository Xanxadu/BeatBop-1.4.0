async function openMic(){
 const base={echoCancellation:false,noiseSuppression:false,autoGainControl:false,latency:0,channelCount:1};
 let st;
 try{st=await navigator.mediaDevices.getUserMedia({audio:P.mic?{...base,deviceId:{exact:P.mic}}:base})}
 catch(e){if(!P.mic||e.name=='NotAllowedError')throw e;st=await navigator.mediaDevices.getUserMedia({audio:base});say('Your chosen mic isn’t connected, so the default one is in use.')}
 listMics();return st;
}
async function listMics(){
 try{
  const all=(await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind=='audioinput'&&d.deviceId&&d.deviceId!='default');
  const m=$('dev');m.textContent='';m.add(new Option('Default microphone',''));
  all.forEach((d,i)=>m.add(new Option(d.label||'Microphone '+(i+1),d.deviceId)));
  m.value=all.some(d=>d.deviceId==P.mic)?P.mic:'';
 }catch(e){}
}
$('dev').onchange=e=>{P.mic=e.target.value;hearOff();save();say('Mic changed. Measure the delay again for this one.')};
$('find').onclick=async()=>{try{const st=await openMic();st.getTracks().forEach(t=>t.stop());say('Pick your mic from the list.')}catch(e){say(noMic)}};
navigator.mediaDevices?.addEventListener('devicechange',listMics);
const noMic='The microphone isn’t available here. Allow access, or open this page in a web browser.';
let mon=null;
function hearOff(){if(!mon)return;mon.stream.getTracks().forEach(t=>t.stop());mon.fx.dispose?.();mon.src.disconnect();mon.fx.level.disconnect();mon=null;$('hear').setAttribute('aria-pressed',false)}
$('hear').onclick=async()=>{
 if(mon)return hearOff();
 await ctx.resume();let stream;try{stream=await openMic()}catch(e){return say(noMic)}
 if(mon||document.hidden)return stream.getTracks().forEach(t=>t.stop());
 const t=P.tracks[cur],src=ctx.createMediaStreamSource(stream),fx=channel(ctx,t,ctx.destination,0,0,true);
 fx.level.gain.value=t.vol;src.connect(fx.in);mon={stream,src,fx,an:tap(fx.level),i:cur};$('hear').setAttribute('aria-pressed',true);
 say('You’re hearing your mic with the effects from '+t.name+'. Autotune applies on playback only. Use headphones to avoid feedback.');
};
const latShow=()=>{const v=Math.round((P.lat??.08)*1000);$('lat').value=v;$('latv').textContent=v+' ms'};
$('lat').oninput=e=>{P.lat=e.target.value/1000;latShow();save()};
$('cal').onclick=async()=>{
 if(recorder||playing)return say('Stop playback first.');
 hearOff();await ctx.resume();let stream;try{stream=await openMic()}catch(e){return say(noMic)}
 $('cal').disabled=$('rec').disabled=$('play').disabled=true;say('Measuring. Stay quiet for three seconds.');
 const chunks=[];
 const release=()=>{stream.getTracks().forEach(t=>t.stop());$('cal').disabled=$('rec').disabled=$('play').disabled=false};
 let r;
 try{r=new MediaRecorder(stream)}catch{release();return say('Mic setup needs a browser with recording support.')}
 r.ondataavailable=e=>chunks.push(e.data);
 r.onstop=async()=>{
  release();
  try{
   const b=await ctx.decodeAudioData(await new Blob(chunks).arrayBuffer()),d=b.getChannelData(0),sr=b.sampleRate,found=[];
   for(let k=1;k<=4;k++){const a=k*.5*sr|0,part=d.subarray(a,a+.45*sr|0),max=part.reduce((m,x)=>Math.max(m,Math.abs(x)),0);if(max>.03)found.push(part.findIndex(x=>Math.abs(x)>max*.5)/sr)}
   found.sort((a,b)=>a-b);
   if(found.length<3||found[2]-found[0]>.03)return say('Couldn’t hear the clicks clearly. Turn the volume up, move the mic closer and try again.');
   P.lat=found[found.length>>1];latShow();save();say('Delay measured. New takes will be lined up to match.');
  }catch(e){say('The measurement didn’t work. Try again.')}
 };
 try{r.start()}catch{release();return say('Could not start mic setup. Check your input in Settings.')}
 const t=ctx.currentTime+.05;
 for(let k=1;k<=4;k++){const o=ctx.createOscillator(),g=ctx.createGain(),at=t+k*.5;o.frequency.value=2000;g.gain.setValueAtTime(.8,at);g.gain.exponentialRampToValueAtTime(.001,at+.03);o.connect(g);g.connect(ctx.destination);o.start(at);o.stop(at+.04)}
 setTimeout(()=>{if(r.state!=='inactive')r.stop()},2800);
};

