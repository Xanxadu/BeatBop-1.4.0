/* === BEAT MAKER === */
const kits=[
 ['Pocket', [0,6,10,13],[4,12],[0,2,4,6,8,10,12,14],[3,11,15],[0,7,10,14]],
 ['Half light',[0,3,7,11,14],[8],[0,2,3,5,6,8,10,12,13,14,15],[4,10],[0,3,7,11]],
 ['Club floor',[0,4,8,12],[4,12],[2,6,10,14],[1,7,9,15],[2,6,9,10,14]],
 ['Broken glass',[0,5,9,11,15],[4,12,14],[0,1,3,6,8,10,11,13],[2,7,10],[0,5,8,11]]
];
const voices=['Kick','Snare','Hat','Rim','Sub'];
let pattern,preview,frame;
function buildBar(){
 const sr=ctx.sampleRate,len=Math.round(sr*240/P.bpm);
 const b=ctx.createBuffer(1,len,sr),data=b.getChannelData(0);
 let seed=8251;
 const sin=x=>Math.sin(2*Math.PI*x);
 for(let row=0;row<5;row++)for(let step=0;step<16;step++){
  if(!pattern[row][step])continue;
  let prev=0;const at=Math.round(step*len/16),duration=Math.min(len,[.44,.24,.09,.09,.85][row]*sr);
  for(let j=0;j<duration;j++){
   const t=j/sr,noise=(seed=Math.imul(seed,1664525)+1013904223>>>0)/2147483648-1;
   let v;
   switch(row){
    case 0:v=.77*sin(52*t+2.65*(1-Math.exp(-54*t)))*Math.exp(-10*t);break;
    case 1:v=(.32*noise+.22*sin(184*t))*Math.exp(-19*t);break;
    case 2:v=.115*(noise-prev)*Math.exp(-62*t)*(step%4?.74:1);break;
    case 3:v=.15*(sin(514*t)+sin(837*t))*Math.exp(-52*t);break;
    case 4:v=.36*(sin(55*t)+.19*sin(110*t))*(1-Math.exp(-350*t))*Math.exp(-4*t);
   }
   prev=noise;data[(at+j)%len]+=v*Math.min(1,(duration-j)/(.012*sr));
  }
 }
 let peak=1;for(const v of data)peak=Math.max(peak,Math.abs(v));
 for(let i=0;i<len;i++)data[i]*=.88/peak;
 return b;
}
function stopBar(){
 cancelAnimationFrame(frame);
 if(preview){preview.stop();preview.disconnect();preview=null}
 $('listen').textContent='Preview';$('steps').querySelectorAll('.now').forEach(el=>el.classList.remove('now'));
}
function playBar(){
 stopBar();ctx.resume();const p=preview=ctx.createBufferSource();
 p.buffer=buildBar();p.loop=true;p.connect(ctx.destination);
 const start=ctx.currentTime;p.start(start);$('listen').textContent='Stop';
 let last=-1;
 function cursor(){
  const n=Math.floor((ctx.currentTime-start)*16/p.buffer.duration)%16;
  if(n!==last){$('steps').querySelectorAll('[data-step]').forEach(el=>el.classList.toggle('now',+el.dataset.step===n));last=n}
  frame=requestAnimationFrame(cursor);
 }
 cursor();
}
function editBar(){
 $('kitMsg').textContent='Changes restart preview. Add the bar to keep it in your project.';
 if(preview)playBar();
}
function loadBar(index){
 pattern=voices.map((name,r)=>Array.from({length:16},(_,i)=>!!kits[index]?.[r+1].includes(i)));
 const box=$('steps');box.replaceChildren();
 for(const [r,name] of voices.entries()){
  const title=document.createElement('b');title.textContent=name;box.append(title);
  pattern[r].forEach((on,i)=>{
   const cell=document.createElement('button');cell.dataset.step=i;cell.setAttribute('aria-label',name+' step '+(i+1));cell.setAttribute('aria-pressed',on);
   cell.onclick=()=>{cell.setAttribute('aria-pressed',pattern[r][i]=!pattern[r][i]);editBar()};
   box.append(cell);
  });
 }
 editBar();
}
kits.forEach(([name],i)=>$('kit').add(new Option(name,i)));
$('kit').onchange=e=>loadBar(+e.target.value);
$('clearKit').onclick=()=>{$('kit').value='-1';loadBar(-1)};
$('listen').onclick=()=>preview?stopBar():playBar();
$('maker').onclose=stopBar;
$('closeKit').onclick=()=>$('maker').close();
