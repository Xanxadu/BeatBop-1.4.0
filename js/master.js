/* === PRESETS === */
const presets={flat:{ceil:-1,lo:0,mid:0,hi:0,comp:0,out:0},warm:{ceil:-1,lo:3,mid:0,hi:-2,comp:25,out:0},bright:{ceil:-1,lo:0,mid:-1,hi:4,comp:20,out:0},loud:{ceil:-1,lo:2,mid:0,hi:2,comp:60,out:3}};
/* === MASTER VOLUME === */
// One per-project value, separate from mastering presets. Old projects play at unity.
function masterVolumePercent(){
 return Number.isFinite(P.masterVolume)?Math.min(100,Math.max(0,Math.round(P.masterVolume))):100;
}
function syncMasterVolume(){
 const percent=masterVolumePercent();
 const db=percent===0?'−∞ dB':(20*Math.log10(percent/100)).toFixed(1)+' dB';
 for(const id of ['masterTop','masterMix']){
  const fader=$(id);
  if(!fader)continue;
  fader.value=percent;
  fader.style.setProperty('--fill',percent+'%');
  fader.setAttribute('aria-valuetext',percent?percent+' percent, '+db:'Muted');
  fader.title='Master · '+percent+'% · '+db;
 }
 $('masterPercent').textContent=percent+'%';
 if($('masterLevel'))$('masterLevel').textContent=db;
}
function setMasterVolume(percent){
 P.masterVolume=percent;
 syncMasterVolume();
 if(!live)return;
 const param=live.volume.gain,now=ctx.currentTime;
 const current=param.value;
 if(param.cancelAndHoldAtTime)param.cancelAndHoldAtTime(now);
 else param.cancelScheduledValues(now);
 param.setValueAtTime(current,now);
 param.linearRampToValueAtTime(masterVolumePercent()/100,now+.012);
}
for(const id of ['masterTop','masterMix']){
 const fader=$(id);if(!fader)continue;
 fader.oninput=()=>setMasterVolume(fader.valueAsNumber);
 fader.onchange=()=>save();
}
if($('masterReset'))$('masterReset').onclick=()=>{setMasterVolume(100);save()};
function chain(x){
 const f=(type,hz)=>{const n=x.createBiquadFilter();n.type=type;n.frequency.value=hz;return n};
 const n={lo:f('lowshelf',150),mid:f('peaking',1200),hi:f('highshelf',6000),comp:x.createDynamicsCompressor(),out:x.createGain()},lim=x.createDynamicsCompressor();
 lim.threshold.value=-1;lim.knee.value=0;lim.ratio.value=20;lim.attack.value=.002;n.lim=lim;
 n.volume=x.createGain();n.volume.gain.value=masterVolumePercent()/100;
 [n.lo,n.mid,n.hi,n.comp,n.out,lim,n.volume,x.destination].reduce((a,b)=>(a.connect(b),b));
 tune(n);return n;
}
function tune(n){
 const m=P.master||presets.flat;
 for(const k of ['lo','mid','hi'])n[k].gain.value=m[k];
 n.comp.threshold.value=-.3*m.comp;n.comp.ratio.value=1+m.comp/25;n.out.gain.value=10**(m.out/20);n.lim.threshold.value=m.ceil??-1;
}
let live=null,metro=false,again=false,tickAt=0,playRequest=0,starting=false;
const fxp={clean:{tape:0,gate:0,ess:0,sweep:0,chorus:0,dh:0,elo:0,emid:0,ehi:0,pan:0,dbl:0,cut:0,squash:0,drive:0,verb:0,echo:0},vocal:{cut:25,squash:55,drive:5,verb:18,echo:8},space:{cut:20,squash:30,drive:0,verb:70,echo:45},phone:{cut:100,squash:60,drive:30,verb:0,echo:0},grit:{cut:15,squash:50,drive:65,verb:10,echo:0}};
