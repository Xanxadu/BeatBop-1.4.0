function showSide(on){document.querySelector('footer').hidden=!on;$('side').setAttribute('aria-pressed',on);try{localStorage.setItem('side',on?'1':'0')}catch(e){}}
$('side').onclick=()=>{
 const opening=document.querySelector('footer').hidden;
 if(opening&&innerWidth<=1050&&!$('mixer')?.hidden)showMix(false);
 showSide(opening);
};
try{if(localStorage.getItem('side')==='1')showSide(true)}catch(e){}

/* === PRESETS === */
// preset values: low cut, compress, drive, reverb, echo, doubler, EQ low, mid, high, autotune strength
const lib={
 Vocals:{Clean:[0,0,0,0,0,0,0,0,0,0],'Rap vocal':[25,55,5,18,8,0,0,0,2],'Upfront rap':[30,75,10,6,0,0,-1,2,3],'Deep voice':[10,50,5,10,0,0,5,-2,0],'Crisp and airy':[35,45,0,22,6,0,-2,-1,7],'Warm and smooth':[18,40,8,20,5,0,3,0,-3],'Doubled hook':[28,60,5,20,10,70,0,1,3],'Ad-lib':[55,60,15,35,40,30,-4,2,3]},
 Autotune:{'Hard tune':[25,60,5,20,12,0,0,0,3,100],'Melodic tune':[25,50,0,35,25,25,0,0,3,75],'Light correction':[20,40,0,12,0,0,0,0,1,45]},
 Space:{'Small room':[20,30,0,25,0,0,0,0,0],'Big hall':[25,35,0,80,10,0,0,0,1],Slapback:[20,45,5,5,25,0,0,0,0],'Echo throw':[35,45,0,25,75,0,0,0,2]},
 Character:{Phone:[100,60,30,0,0,0,-12,8,-10],Radio:[60,80,25,0,0,0,-6,5,-2],Megaphone:[90,85,70,5,8,0,-12,10,-6],'Lo-fi':[30,50,35,15,10,0,2,0,-10],Gritty:[15,50,65,10,0,0,0,0,0]},
 Beat:{'Punchy beat':[0,45,10,0,0,0,3,0,2],'Make room for vocals':[0,20,0,0,0,0,0,-5,0]}
};
if($('preset')){
const pick=$('preset');pick.add(new Option('Choose a preset',''));
for(const g in lib){const o=document.createElement('optgroup');o.label=g;for(const n in lib[g])o.append(new Option(n,g+'|'+n));pick.append(o)}
pick.onchange=()=>{if(!pick.value||recorder)return;const [g,n]=pick.value.split('|'),[cut,squash,drive,verb,echo,dbl,elo,emid,ehi,amt]=lib[g][n],t=P.tracks[cur];mark();
 t.presetName=n;t.fx={...fxp.clean,...t.fx,tape:0,gate:0,ess:0,sweep:0,chorus:0,cut,squash,drive,verb,echo,dbl,elo,emid,ehi};if(amt!=null)t.tune={...tn(t),on:amt>0,amt:amt||100};changed();say(n+' is on '+t.name+'.');pick.value=''};
}
function drawMix(){
 const mx=$('mixer'),box=$('strips');if(!mx||mx.hidden||!box)return;box.textContent='';
 P.tracks.forEach((t,i)=>{
  const d=document.createElement('div');d.className='ch'+(i==cur?' sel':'');
  d.innerHTML='<b></b><div><button title="Mute">M</button> <button title="Solo">S</button></div><div class="pair"><div class="slot"><input type="range" max="1.5" step=".01" aria-label="Volume"></div><canvas width="10" height="130"></canvas></div><small></small><small class="db"></small>';
  d.style.setProperty('--track',tone(i));d.firstChild.textContent=t.name;const f=d.querySelector('input'),v=d.querySelector('small'),show=()=>v.textContent=Math.round(t.vol*100)+'%';
  f.value=t.vol;show();f.oninput=()=>{t.vol=+f.value;levels();syncStrip(i)};f.onchange=save;
  d.querySelectorAll('button').forEach((b,k)=>{const key=k?'solo':'mute';b.setAttribute('aria-pressed',t[key]);b.onclick=()=>{t[key]=!t[key];levels();syncStrip(i);save()}});
  d.onpointerdown=e=>{cur=i;box.querySelectorAll('.ch').forEach(x=>x.classList.toggle('sel',x==d));showFx()};
  box.append(d);
 });
}
let bottom=matchMedia('(max-width:700px)').matches;
const dockKey='beatbop.fxDock';
let reopen=false;
try{
 const state=JSON.parse(localStorage.getItem(dockKey));
 if(['side','bottom'].includes(state?.dock)){bottom=state.dock==='bottom';reopen=state.collapsed===false}
}catch{}
function showMix(on){
 const mx=$('mixer');
 $('work').classList.toggle('bottom',!!(mx&&on&&bottom&&!mx.classList.contains('float')));
 $('mix').setAttribute('aria-pressed',!!mx&&on);
 if(!mx)return;
 mx.hidden=!on;
 try{localStorage.setItem(dockKey,JSON.stringify({dock:bottom?'bottom':'side',collapsed:!on}))}catch{}
 if($('dockMix'))$('dockMix').textContent=bottom?'Dock side':'Dock bottom';
 if(on){if(innerWidth<=1050&&!compact.matches)showSide(false);drawMix();showFx()}else $('mix').focus();
}
$('mix').onclick=()=>showMix(!!$('mixer')?.hidden);
if($('closeMix'))$('closeMix').onclick=()=>showMix(false);
if($('dockMix'))$('dockMix').onclick=()=>{
 const mx=$('mixer');if(!mx)return;
 mx.classList.remove('float');mx.style.left=mx.style.top='';
 if($('pop'))$('pop').textContent='Float';
 bottom=!bottom;showMix(true);
};
const cfgSave=()=>{try{localStorage.setItem('cfg',JSON.stringify(cfg))}catch(e){}};
$('guideClose').onclick=()=>$('guide').close();
$('help').onclick=()=>$('guide').showModal();
const displayDefaults={palette:'studio',grid:'soft',badges:'on',initialZoom:'40'};
function applyDisplay(zoom){
 document.body.dataset.badges=cfg.badges||'on';
 for(const [key,value] of Object.entries(displayDefaults))$(key).value=cfg[key]??value;
 if(zoom){$('zoom').value=cfg.initialZoom||40;px=+$('zoom').value}
}
applyDisplay(true);
for(const key of Object.keys(displayDefaults))$(key).onchange=e=>{
 cfg[key]=e.target.value;cfgSave();applyDisplay(key==='initialZoom');draw();
};
$('defaults').onclick=()=>{
 Object.assign(cfg,displayDefaults,{kbps:192,buf:0});cfgSave();applyDisplay(true);
 $('buf').value=0;$('kbps').value=192;draw();say('Defaults restored. Reload to apply the buffer setting.');
};
$('buf').value=cfg.buf;$('kbps').value=cfg.kbps;
$('buf').onchange=e=>{cfg.buf=+e.target.value;cfgSave();say('Press Reload to apply the new buffer size.')};
$('kbps').onchange=e=>{cfg.kbps=+e.target.value;cfgSave()};
$('reload').onclick=async()=>{if(recorder)return say('Stop recording first.');if(busyAudio)return say('Wait for audio to finish loading.');if(await save())location.reload()};
$('ts').onclick=()=>{
 $('prefMsg').textContent='';$('prefs').showModal();listMics();
};
$('chooseMic').onclick=()=>$('ts').click();
$('donePrefs').onclick=()=>$('prefs').close();
$('ts').addEventListener('click',()=>$('lag').textContent='Output delay reported by this browser: '+Math.round(((ctx.baseLatency||0)+(ctx.outputLatency||0))*1000)+' ms. A smaller buffer means less delay; a bigger one helps with crackles.');

