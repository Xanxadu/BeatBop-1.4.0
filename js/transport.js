let playEnd=0,playTail=0;
async function play(){
 if(playing||starting)return;const request=++playRequest;starting=true;$('play').textContent='Preparing…';
 const resume=ctx.resume();
 try{
  invalidatePrints();await Promise.all(P.clips.filter(c=>!frozen.has(P.tracks[c.track])).map(prepareVoice));await resume;
  if(request!==playRequest)return;
  live=live||chain(ctx);tune(live);if(!live.an){live.an=ctx.createAnalyser();live.an.fftSize=1024;live.volume.connect(live.an)}playing=true;from=pos;t0=ctx.currentTime+(recorder ? .05 : .025);
  playTail=P.tracks.some(t=>!t.bypass&&(t.fx?.verb||t.fx?.echo))?3:0;
  playEnd=P.clips.reduce((end,c)=>Math.max(end,c.start+c.dur),0);
  gains=P.tracks.map(t=>{const g=channel(ctx,t,live.lo,t0,from);g.level.gain.value=level(t);g.an=tap(g.meter);return g});
  srcs=scheduleTracks();
  $('play').textContent='Stop';$('play').classList.add('on');tickAt=Math.ceil(from/beat());loop();
 }catch(e){if(request===playRequest){stop();say('Playback setup failed: '+(e.message||'check audio settings and try again.'))}}finally{if(request===playRequest){starting=false;if(!playing){$('play').textContent='Play';$('play').classList.remove('on')}}}
}
let loopFrame;
function loop(){
 if(!playing)return;
 cancelAnimationFrame(loopFrame);playhead();
 while(metro&&tickAt*beat()<now()+.15){const t=t0+tickAt*beat()-from;if(t>=ctx.currentTime){const o=ctx.createOscillator(),g=ctx.createGain();o.frequency.value=tickAt%4?900:1400;g.gain.setValueAtTime(.25,t);g.gain.exponentialRampToValueAtTime(.001,t+.05);o.connect(g);g.connect(ctx.destination);o.start(t);o.stop(t+.06)}tickAt++}
 const end=playEnd;
 if(punch&&recorder&&now()>=punch.end){stop();return}
 if(!recorder&&!(metro&&!end)&&now()>end+(again||!end?0:playTail)){stop();pos=0;if(again&&end)play();else playhead();return}
 loopFrame=requestAnimationFrame(loop);
}
function stop(){
 cancelAnimationFrame(loopFrame);
 gains.forEach(g=>g.dispose?.());gains=[];
 if(starting){playRequest++;starting=false;$('play').textContent='Play'}
 pos=now();playing=false;srcs.forEach(s=>{try{s.stop()}catch(e){}});srcs=[];$('play').textContent='Play';$('play').classList.remove('on');
 if(recorder&&recorder.state!='inactive')recorder.stop();
}
function seek(t){if(recorder)return;const was=playing;if(was)stop();pos=t;if(was)play();playhead()}
$('play').onclick=()=>playing||starting?stop():play();
$('home').onclick=()=>seek(0);
$('ruler').onclick=e=>seek(sn((e.clientX-$('ruler').getBoundingClientRect().left)/px));

