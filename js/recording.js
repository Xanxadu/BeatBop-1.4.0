$('countIn').value=cfg.countIn===1?'1':'0';
$('countIn').onchange=e=>{cfg.countIn=+e.target.value;cfgSave()};
function countBar(){
 const interval=beat(),start=ctx.currentTime+.06,nodes=[],dialog=$('lead');
 return new Promise(resolve=>{
  let timer,done=false;
  const cancel=()=>finish(false),hidden=()=>{if(document.hidden)cancel()};
  const finish=ok=>{
   if(done)return;
   done=true;clearTimeout(timer);
   dialog.oncancel=null;dialog.onclose=null;$('cancelLead').onclick=null;
   document.removeEventListener('visibilitychange',hidden);
   for(const osc of nodes)try{osc.stop()}catch{}
   if(dialog.open)dialog.close();resolve(ok);
  };
  $('cancelLead').onclick=cancel;
  dialog.onclose=cancel;
  dialog.oncancel=e=>{e.preventDefault();cancel()};
  document.addEventListener('visibilitychange',hidden);
  try{
   $('remaining').textContent='4';dialog.showModal();
  for(let i=0;i<4;i++){
   const o=ctx.createOscillator(),g=ctx.createGain(),t=start+i*interval;
   o.frequency.value=i?880:1320;g.gain.setValueAtTime(.15,t);g.gain.exponentialRampToValueAtTime(.001,t+.055);
   o.connect(g);g.connect(ctx.destination);nodes.push(o);o.start(t);o.stop(t+.06);
  }
  function tick(){
   const elapsed=ctx.currentTime-start;
   if(elapsed>=4*interval)return finish(!document.hidden&&elapsed<4*interval+.2);
   $('remaining').textContent=4-Math.max(0,Math.floor(elapsed/interval));
   timer=setTimeout(tick,Math.min(20,1000*(4*interval-elapsed)));
  }
  tick();
  }catch{cancel()}
 });
}
$('rec').onclick=async()=>{
 if(recorder){stop();return}
 if(busyAudio||switching)return say('Wait for audio to finish loading.');
 const target=P.tracks[cur];
 $('rec').disabled=true;let stream;
 try{await ctx.resume();stream=await openMic()}
 catch(e){$('rec').disabled=false;say(e.name==='NotAllowedError'?'Allow microphone access in browser or device settings, then tap Record again.':'No input available. Check Settings → Recording input or connect a microphone.');return}
 if(playing||starting)stop();
 try{
  await Promise.all(P.clips.map(prepareVoice));
  if(playing||starting)stop();
  if(document.hidden||switching||(cfg.countIn===1&&!await countBar())||document.hidden){
   stream.getTracks().forEach(t=>t.stop());return say('Recording canceled.');
  }
 }catch(e){stream.getTracks().forEach(t=>t.stop());return say(e.message)}
 finally{$('rec').disabled=false}
 const region=punch,chunks=[],at=region?.start??pos,ti=P.tracks.indexOf(target);
 if(ti<0||switching||busyAudio){
  stream.getTracks().forEach(t=>t.stop());
  return say('The track changed. Select it and record again.');
 }
 pos=at;selectLane(ti);revealLane(ti);
 let r;
 try{r=new MediaRecorder(stream)}
 catch(e){stream.getTracks().forEach(t=>t.stop());return say('Recording is unavailable in this browser. Try the latest Safari or Chrome.')}
 holds[ti+1]=null;
 r.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
 r.onstop=async()=>{
  if(playing||starting)stop();
  stream.getTracks().forEach(t=>t.stop());recorder=null;syncRecordingLane();punch=null;micAn=null;$('rec').textContent='Record';$('rec').className='';
  if(!chunks.length)return say('No audio received. Check the microphone.');
  const take=new Blob(chunks,{type:r.mimeType});
  const ok=await addAudio(take,'Take '+new Date().toLocaleTimeString(),region?P.tracks.length:ti,at,P.lat??.08,region?.end);
  if(!ok) say('Take could not be decoded. Check your recording input.');
 };
 try{
  micAn=tap(ctx.createMediaStreamSource(stream));recTrack=ti;r.start(1000);recorder=r;syncRecordingLane();
  stream.getAudioTracks()[0]?.addEventListener("ended",()=>{if(recorder===r)stop()},{once:true});
 }catch(e){stream.getTracks().forEach(t=>t.stop());micAn=null;return say('Could not start the microphone. Check your input in Settings.')}
 r.onerror=()=>{if(recorder===r)stop();say('Recording interrupted. Check the saved take.')};
 play();$('rec').textContent='Stop recording';$('rec').className='rec';say(region?'Recording a new punch take':'Recording on '+P.tracks[ti].name);
};

