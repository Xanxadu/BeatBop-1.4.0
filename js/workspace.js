/* === WORKSPACE === */
const compact=matchMedia('(max-width: 820px), (max-height: 500px) and (max-width: 960px)');
const rail=document.querySelector('footer');
const syncTracks=()=>{
 const select=$('fxTrack');
 if(select.options.length!==P.tracks.length||P.tracks.some((t,i)=>select.options[i]?.text!==t.name)){
  select.replaceChildren(...P.tracks.map((t,i)=>new Option(t.name,i)));
 }
 select.value=String(cur);
};
$('fxTrack').onchange=e=>{cur=+e.target.value;draw()};
$('drop').onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();$('drop').click()}};
let desktopRail= !rail.hidden,desktopMixer=reopen;
function workspace(view){
 const mobile=compact.matches;
 if(mobile){$('scope').hidden=true;$('pitch').hidden=true}
 document.body.dataset.view=mobile?view:'desktop';
 const mix=$('mixer');
 if(mobile){
  rail.hidden=view!=='projects';
  if(mix)mix.hidden=!['mix','fx'].includes(view);
  $('work').classList.remove('bottom');
  if(view==='projects')$('tp').click();
  if(view==='mix'||view==='fx'){drawMix();showFx();if(mix)mix.scrollTop=0}
  if(view==='studio')document.querySelectorAll('.lane').forEach((l,i)=>l.classList.toggle('sel',i===cur));
  document.querySelectorAll('#mobileNav button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.view===view));
 }else{
  showSide(desktopRail);if(mix)showMix(desktopMixer);
 }
}
function resizeWorkspace(){
 if(compact.matches){desktopRail=!rail.hidden;desktopMixer=!$('mixer')?.hidden}
 workspace('studio');
}
compact.addEventListener('change',resizeWorkspace);
document.querySelectorAll('#mobileNav button').forEach(b=>b.onclick=()=>workspace(b.dataset.view));
if(compact.matches)workspace('studio');else document.body.dataset.view='desktop';
$('goProjects').onclick=()=>{
 if(compact.matches)return workspace('projects');
 if(rail.hidden)$('side').click();$('tp').click();
};
$('brandMenu').addEventListener('click',shutBrand);
for(const id of ['more','exportMenu']){
 const trigger=$(id),box=$(trigger.getAttribute('aria-controls'));
 function toggle(open){box.hidden=!open;trigger.setAttribute('aria-expanded',open)}
 trigger.onclick=()=>toggle(box.hidden);
 box.addEventListener('click',e=>{if(e.target.closest('button'))toggle(false)});
 document.addEventListener('pointerdown',e=>{if(!trigger.parentElement.contains(e.target))toggle(false)});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!box.hidden){toggle(false);trigger.focus()}});
 document.addEventListener('focusin',e=>{if(!trigger.parentElement.contains(e.target))toggle(false)});
}

const studioAreas=document.querySelectorAll('body > header,body > .tools,#work,#dock,#mobileNav,#trackBar');
studioAreas.forEach(area=>area.inert=true);
load().then(()=>{if(reopen&&!compact.matches)showMix(true);syncTracks()}).finally(()=>studioAreas.forEach(area=>area.inert=false));
