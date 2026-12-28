/* === OPTIONAL STRIP MODULES === */
// Native envelope follower driving a smooth threshold curve before compression.
function dynamicsInsert(x,input,amount,sibilance){
 const gain=x.createGain(),rect=x.createWaveShaper(),env=x.createBiquadFilter(),shape=x.createWaveShaper(),smooth=x.createBiquadFilter();
 let detector=input;
 if(sibilance){
  detector=x.createBiquadFilter();detector.type='highpass';detector.frequency.value=5200;
  input.connect(detector);
 }
 input.connect(gain);detector.connect(rect);rect.curve=new Float32Array([1,0,1]);
 env.frequency.value=sibilance?90:20;smooth.frequency.value=sibilance?100:35;
 env.Q.value=smooth.Q.value=-5;
 rect.connect(env);
 const threshold=.1,scale=x.createGain(),depth=x.createGain();
 gain.gain.value=sibilance?1:.07;
 shape.curve=Float32Array.from({length:1025},(_,i)=>{
  const v=Math.max(0,i/512-1),a=Math.min(1,Math.max(0,(v/threshold-.45)/.9));
  return a*a*(3-2*a);
 });
 env.connect(scale);scale.connect(shape);shape.connect(smooth);smooth.connect(depth);depth.connect(gain.gain);
 return {out:gain,set(value){
  scale.gain.value=threshold/(sibilance?.035:10**((-68+value*.48)/20));
  depth.gain.value=sibilance?-.72*value/100:.93;
 }};
}
function stripExtras(x,input,compressor,level,dest){
 let last='',head=input,lp,osc,send,gate,ess;
 function stopWidth(){
  if(!osc)return;
  osc.stop();osc.disconnect();level.disconnect(send);send.disconnect();osc=null;
 }
 function update(f){
  const key=[!!f.gate,!!f.ess,!!f.sweep].join('/');
  if(key!==last){
   input.disconnect();if(head!==input)head.disconnect();
   head=input;lp=gate=ess=null;
   if(f.sweep){lp=x.createBiquadFilter();lp.type='lowpass';lp.Q.value=-3;head.connect(lp);head=lp}
   if(f.gate){gate=dynamicsInsert(x,head,f.gate,false);head=gate.out}
   if(f.ess){ess=dynamicsInsert(x,head,f.ess,true);head=ess.out}
   head.connect(compressor);last=key;
  }
  gate?.set(f.gate);ess?.set(f.ess);
  if(lp)lp.frequency.setTargetAtTime(Math.min(x.sampleRate*.46,20000*Math.pow(.025,f.sweep/100)),x.currentTime,.009);
  if(!f.chorus){stopWidth();return}
  if(!osc){
   send=x.createGain();send.gain.value=0;level.connect(send);
   osc=x.createOscillator();osc.frequency.value=.73;
   for(const side of [-1,1]){
    const delay=x.createDelay(.05),mod=x.createGain(),pan=x.createStereoPanner();
    delay.delayTime.value=.018+side*.002;mod.gain.value=side*.0026;pan.pan.value=side;
    osc.connect(mod);mod.connect(delay.delayTime);send.connect(delay);delay.connect(pan);pan.connect(dest);
   }
   osc.start();
  }
  send.gain.setTargetAtTime(f.chorus*.0035,x.currentTime,.01);
 }
 return {update,stopWidth};
}
const impulses=new WeakMap();
function strip(x,t,dest){
 if(t.bypass){
  const level=x.createGain();level.connect(dest);
  return {in:level,level,set(){}};
 }
 const i=x.createBiquadFilter(),c=x.createDynamicsCompressor(),d=x.createWaveShaper(),level=x.createGain(),rv=x.createConvolver(),rg=x.createGain(),dl=x.createDelay(2),fb=x.createGain(),eg=x.createGain();
 i.type='highpass';d.oversample='4x';c.knee.value=12;c.attack.value=.005;c.release.value=.15;const lo=x.createBiquadFilter(),mid=x.createBiquadFilter(),hi=x.createBiquadFilter(),pan=x.createStereoPanner(),dd=x.createDelay(),dg=x.createGain();lo.type='lowshelf';lo.frequency.value=150;mid.type='peaking';mid.frequency.value=1500;hi.type='highshelf';hi.frequency.value=6000;dd.delayTime.value=.028;fb.gain.value=.4;
 function loadRoom(){
 let ir=impulses.get(x);
 if(!ir){
 ir=x.createBuffer(2,x.sampleRate*2,x.sampleRate);
 // Stable stereo impulse across playback, freeze and export.
 let seed=93417;
 for(let n=0;n<2;n++){
  const a=ir.getChannelData(n);
  let damp=0;
  for(let k=0;k<a.length;k++){
   seed=(Math.imul(seed,1664525)+1013904223)>>>0;
   damp=.42*damp+.58*(seed/2147483648-1);
   a[k]=damp*(1-k/a.length)**3;
  }
 }
 impulses.set(x,ir);
 }
 rv.buffer=ir;
 }
 const damping=x.createBiquadFilter();
 damping.type='lowpass';damping.frequency.value=5400;
 const extra=stripExtras(x,i,c,level,dest);c.connect(d);d.connect(lo);lo.connect(mid);mid.connect(hi);const ds=x.createBiquadFilter();ds.type="highshelf";ds.frequency.value=7500;hi.connect(ds);ds.connect(pan);pan.connect(level);level.connect(dd);dd.connect(dg);dg.connect(dest);level.connect(dest);
 level.connect(rv);rv.connect(rg);rg.connect(dest);
 level.connect(dl);dl.connect(damping);damping.connect(fb);fb.connect(dl);dl.connect(eg);eg.connect(dest);
 let curveKey;
 function adjust(param,value){
  if(curveKey===undefined)param.value=value;
  else param.setTargetAtTime(value,x.currentTime,.012);
 }
 const n={in:i,level,dispose:extra.stopWidth,set(){
  const f={...fxp.clean,...t.fx},k=f.drive/8;
  adjust(lo.gain,f.elo);adjust(mid.gain,f.emid);adjust(hi.gain,f.ehi);
  adjust(pan.pan,f.pan/100);adjust(dg.gain,f.dbl/110);adjust(ds.gain,-f.dh*.12);
  if(f.verb&&!rv.buffer)loadRoom();
  adjust(rg.gain,f.verb/100);adjust(eg.gain,f.echo/130);
  adjust(dl.delayTime,beat()*.75);
  adjust(i.frequency,20+f.cut*9);
  adjust(c.threshold,-.35*f.squash);adjust(c.ratio,1+f.squash/20);
  extra.update(f);
  const signature=k+'|'+f.tape;
  if(curveKey!==signature){
   curveKey=signature;
   d.curve=f.tape?Float32Array.from({length:2049},(_,j)=>{
    const v=j/1024-1,w=k?Math.tanh(v*(1+k))/Math.tanh(1+k):v;
    const a=f.tape/100;
    return w*(1-a)+a*Math.tanh(w*(1+2*a))/(1+.3*a);
   }):k?Float32Array.from({length:1024},(_,j)=>{const v=j/511.5-1;return Math.tanh(v*(1+k))/Math.tanh(1+k)}):null;
  }
  
 }};
 n.set();return n;
}
