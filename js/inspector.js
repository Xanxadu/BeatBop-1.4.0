function selectFxTab(name){document.querySelectorAll('[data-fx-tab]').forEach(b=>b.setAttribute('aria-selected',b.dataset.fxTab===name));document.querySelectorAll('[data-fx-page]').forEach(p=>p.hidden=p.dataset.fxPage!==name);if($('fx'))mountKnobs($('fx'))}
document.querySelectorAll('[data-fx-tab]').forEach(b=>b.onclick=()=>selectFxTab(b.dataset.fxTab));
$('bypass').onclick=()=>{
 if(recorder)return say('Stop recording before switching FX.');
 const t=P.tracks[cur];if(!t)return;
 if(mon?.i===cur)hearOff();
 mark();t.bypass=!t.bypass;changed();
 say(t.bypass?'B · Dry track. Track effects are bypassed for playback and export.':'A · Track effects restored.');
};
function showFx(){
 refreshBar();
 $('fxTrack').value=String(cur);
 $('rec').title='Record on '+(P.tracks[cur]?.name||'selected track');if(!$('fxname'))return;mountKnobs($('fx'));const t=P.tracks[cur];if(!t)return;$('bypass').textContent=t.bypass?'B · Dry — restore FX':'A · FX on — bypass';
 $('bypass').setAttribute('aria-pressed',!!t.bypass);
 $('fxname').style.setProperty('--track',tone(cur));$('fxname').textContent=t.name;const u=tn(t);$('at').setAttribute('aria-pressed',u.on);for(const k of ['key','scale','amt','speed','hum'])$(k).value=u[k];for(const k in fxp.clean)$(k).value={...fxp.clean,...t.fx}[k];
 $('dryWidth').textContent=t.fx?.chorus?'Bypass chorus':'Enable chorus';
 const m=$('mine'),sel0=m.value;m.textContent='';m.add(new Option('My presets',''));Object.keys(P.presets||{}).forEach(n=>m.add(new Option(n,n)));m.value=P.presets&&Object.hasOwn(P.presets,sel0)?sel0:''}
function setTune(k,v){if(recorder)return showFx();mark();const t=P.tracks[cur];t.tune={...tn(t),[k]:v};if(t.tune.on)say('Tuning…');setTimeout(()=>{changed();say(t.tune.on?'Autotune is on for '+t.name+'.':'Autotune is off.')},30)}
if($('at')){
$('at').onclick=()=>setTune('on',!tn(P.tracks[cur]).on);
$('key').onchange=e=>setTune('key',+e.target.value);$('scale').onchange=e=>setTune('scale',e.target.value);$('speed').onchange=e=>setTune('speed',+e.target.value);$('hum').onchange=e=>setTune('hum',+e.target.value);$('amt').onchange=e=>setTune('amt',+e.target.value);
function adjustExtras(values){
 const t=P.tracks[cur];if(!t||recorder)return;
 mark();t.fx={...fxp.clean,...t.fx,...values};t.presetName='Custom';showFx();applyFx();
}
$('phoneBand').onclick=()=>adjustExtras({cut:34,sweep:49});
$('resetBand').onclick=()=>adjustExtras({cut:0,sweep:0});
$('dryWidth').onclick=()=>{
 const t=P.tracks[cur];if(!t||recorder)return;
 if(t.fx?.chorus)t.lastWidth=t.fx.chorus;
 adjustExtras({chorus:t.fx?.chorus?0:t.lastWidth||35});
};
const applyFx=()=>{if(frozen.delete(P.tracks[cur]))return changed();gains[cur]&&gains[cur].set();mon&&mon.fx.set();save()};
for(const k in fxp.clean)$(k).oninput=e=>{const t=P.tracks[cur];t.presetName='Custom';t.fx={...fxp.clean,...t.fx,[k]:+e.target.value};if(k==='chorus')$('dryWidth').textContent=t.fx.chorus?'Bypass chorus':'Enable chorus';applyFx()};
$('psave').onclick=()=>{const n=$('pname').value.trim(),t=P.tracks[cur];if(!n)return say('Type a name for the preset first.');P.presets={...P.presets,[n]:{fx:{...fxp.clean,...t.fx},tune:{...tn(t)},inserts:structuredClone(t.inserts||[])}};showFx();$('mine').value=n;$('pname').value='';save();say('Saved preset '+n+'.')};
$('mine').onchange=e=>{const p=P.presets?.[e.target.value];if(!p||recorder)return;mark();const t=P.tracks[cur];t.presetName=e.target.value;t.fx={...p.fx};t.tune={...p.tune};t.inserts=structuredClone(p.inserts||[]);changed()};
$('pdel').onclick=()=>{const n=$('mine').value;if(!n)return say('Pick one of your presets first.');delete P.presets[n];showFx();save();say('Deleted preset '+n+'.')};
}
$('click').onclick=e=>{metro=!metro;e.target.setAttribute('aria-pressed',metro);tickAt=Math.ceil(now()/beat())};
$('rep').onclick=e=>{again=!again;e.target.setAttribute('aria-pressed',again)};
$('drop').onclick=()=>{if(recorder)return;importNewTrack=true;$('file').click()};
$('file').onclick=e=>e.stopPropagation();
$('file').oncancel=()=>cur=Math.min(cur,P.tracks.length-1);

