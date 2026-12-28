// Keep drag offsets, ruler, playhead and sticky headers on the same geometry.
function trackWidth(){return innerWidth<=600?128:innerWidth<=960?184:236}
function rowHeight(){return document.body.classList.contains('dense')?82:116}
const trackIcons={
 beat:'M4 5h6v6H4zM14 5h6v6h-6zM4 15h6v5H4zM14 15h6v5h-6z',
 vocal:'M9 6a3 3 0 0 1 6 0v5a3 3 0 0 1-6 0zM5 10v1a7 7 0 0 0 14 0v-1M12 18v3M9 21h6',
 audio:'M3 10v4m4-8v12m5-15v18m5-14v10m4-7v4',
 upload:'M12 16V3m-5 5 5-5 5 5M4 15v5h16v-5',
 menu:'M5 12h.1M12 12h.1M19 12h.1'
};
function trackIcon(key){
 return '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="'+(key==='menu'?3:1.8)+'" stroke-linecap="round" stroke-linejoin="round"><path d="'+trackIcons[key]+'"/></svg>';
}
function selectLane(i){
 cur=i;
 if(sel&&!P.clips.some(c=>c.id===sel&&c.track===i)){
  sel=null;document.querySelector('.clip.sel')?.classList.remove('sel');
 }
 document.querySelectorAll('.lane').forEach((row,j)=>row.classList.toggle('sel',j===i));
 document.querySelectorAll('#strips .ch').forEach((strip,j)=>strip.classList.toggle('sel',j===i));
 showFx();
}
function moveLane(i,j){
 if(recorder||busyAudio||j<0||j>=P.tracks.length)return;
 if(mon)hearOff();
 mark();
 [P.tracks[i],P.tracks[j]]=[P.tracks[j],P.tracks[i]];
 for(const c of P.clips){
  if(c.track===i)c.track=j;
  else if(c.track===j)c.track=i;
 }
 cur=j;changed();revealLane(j);
}
function revealLane(i){
 const view=$('view'),lane=$('lanes').children[i];
 if(!lane)return;
 const row=lane.getBoundingClientRect(),box=view.getBoundingClientRect();
 if(row.bottom>box.top+view.clientHeight)view.scrollTop+=row.bottom-box.top-view.clientHeight;
 else if(row.top<box.top+32)view.scrollTop+=row.top-box.top-32;
}
function setupLane(l,t,i,empty){
 const kind=Object.hasOwn(trackIcons,t.kind)?t.kind:/vocal|voice|take|mic/i.test(t.name)?'vocal':/beat|drum/i.test(t.name)?'beat':'audio';
 l.append($('laneTemplate').content.cloneNode(true));
 const q=s=>l.querySelector(s);
 q('.symbol').innerHTML=trackIcon(kind);
 q('.options').innerHTML=trackIcon('menu');
 q('.options').onclick=e=>{
  selectLane(i);
  const rect=e.currentTarget.getBoundingClientRect();
  if(recorder||busyAudio)return;
  menu(l,rect.left,rect.bottom);
  $('menu').querySelector('button')?.focus();
 };
 q('.name').setAttribute('aria-label','Track '+(i+1)+' name');
 q('.name').onkeydown=e=>{if(e.key==='Enter')e.target.blur()};
 q('.volRead').textContent=Math.round(t.vol*100)+'%';
 q('.volRead').onclick=()=>{t.vol=1;syncStrip(i);levels();save()};
 l.onpointerdown=l.onfocusin=()=>{if(cur!==i||sel)selectLane(i)};
 q('.area').onclick=e=>{
  if(e.target===q('.area')&&$('menu').hidden){
   seek(sn((e.clientX-$('ruler').getBoundingClientRect().left)/px));
  }
 };
 if(!empty)return;
 const box=document.createElement('div');
 box.className='laneStart';
 function add(label,icon,fn){
  const b=document.createElement('button');
  b.innerHTML=trackIcon(icon)+label;
  b.title=label+' on '+t.name+' at the playhead';
  b.onclick=()=>{
   if(recorder||busyAudio||$('rec').disabled)return say('Finish the current recording or import first.');
   selectLane(i);fn();
  };
  box.append(b);
 }
 const record=()=>add('Record','vocal',()=>$('rec').click());
 const upload=()=>add('Import','upload',()=>$('add').click());
 if(kind==='vocal'){record();upload()}else{
  upload();
  if(kind==='beat')add('Make beat','beat',()=>{$('openKit').click();kitLane=t});
  else record();
 }
 q('.area').append(box);
}
let kitLane=null;
$('addt').onclick=()=>{
 if(recorder||busyAudio)return say('Finish recording or importing first.');
 $('newTrack').showModal();
};
$('cancelTrack').onclick=()=>$('newTrack').close();
for(const b of $('newTrack').querySelectorAll('[data-kind]')){
 const kind=b.dataset.kind;
 b.insertAdjacentHTML('afterbegin',trackIcon(kind));
 b.onclick=()=>{
  const base={beat:'Beat',vocal:'Vocals',audio:'Audio'}[kind];
  let name=base,n=2;
  while(P.tracks.some(t=>t.name===name))name=base+' '+n++;
  $('newTrack').close();
  mark();cur=P.tracks.push({...track(name),kind})-1;sel=null;
  changed();revealLane(cur);
  const input=$('lanes').children[cur].querySelector('.name');
  input.focus({preventScroll:true});input.select();
 };
}
$('density').onclick=()=>{
 const dense=document.body.classList.toggle('dense');
 $('density').setAttribute('aria-pressed',dense);
 draw();
 revealLane(cur);
};
$('fitSong').onclick=()=>{
 const end=P.clips.reduce((max,c)=>Math.max(max,c.start+c.dur),0);
 const zoom=$('zoom');
 const scale=end?Math.max(.001,($('view').clientWidth-trackWidth()-16)/end):40;
 zoom.min=scale<8?scale:8;
 zoom.step=scale<8?'any':1;
 zoom.value=scale<8?scale:Math.floor(scale);
 px=+zoom.value;$('view').scrollLeft=0;draw();
};
const toolToggle=$('toolToggle'),toolList=$('toolList');
function expandTools(open){
 toolList.hidden=!open;
 toolToggle.setAttribute('aria-expanded',open);
}
toolToggle.onclick=()=>expandTools(toolList.hidden);
toolList.onclick=()=>expandTools(false);
document.addEventListener('pointerdown',e=>{if(!e.target.closest('.trackToolsMenu'))expandTools(false)});
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&!toolList.hidden){expandTools(false);toolToggle.focus()}
});
let lastWidth=trackWidth();
window.addEventListener('resize',()=>{
 if(lastWidth!==trackWidth()){lastWidth=trackWidth();if(!loading)draw()}
});


let takeProgress=null;
function syncRecordingLane(){
 takeProgress?.remove();takeProgress=null;
 for(const lane of $('lanes').children){
  const recording=!!recorder&&+lane.dataset.i===recTrack;
  lane.classList.toggle('capturing',recording);
  if(!recording)continue;
  takeProgress=document.createElement('div');
  takeProgress.className='recordingProgress';
  takeProgress.style.left=(playing?from:pos)*px+'px';
  lane.querySelector('.area').append(takeProgress);
 }
}
