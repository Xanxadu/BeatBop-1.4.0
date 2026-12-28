/* === KNOBS === */
const proto=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value');
function mountKnobs(root=document){
root.querySelectorAll('.panel input[type=range]').forEach(i=>{
 if(i.nextElementSibling?.classList.contains('knob'))return;
 const k=document.createElement('div');k.className='knob';k.tabIndex=0;k.setAttribute('role','slider');k.setAttribute('aria-label',i.parentNode.textContent.trim());k.title='Drag up or down. Double-click to reset.';
 const lo=+i.min,hi=+(i.max||100),st=+i.step||1;
 const value=document.createElement('span');value.className='knob-value';value.setAttribute('aria-hidden','true');
 const db=['lo','mid','hi','out','ceil','elo','emid','ehi'].includes(i.id);
 k.setAttribute('aria-valuemin',lo);k.setAttribute('aria-valuemax',hi);
 const paint=()=>{
  const v=+proto.get.call(i);
  value.textContent=db?((v>0?'+':'')+v+' dB'):i.id==='pan'?(v===0?'C':Math.abs(v)+(v<0?' L':' R')):i.id==='lat'?v+' ms':v+'%';
  k.setAttribute('aria-valuetext',value.textContent);
  k.style.setProperty('--v',(proto.get.call(i)-lo)/(hi-lo));k.setAttribute('aria-valuenow',proto.get.call(i))};
 Object.defineProperty(i,'value',{configurable:true,get:()=>proto.get.call(i),set:v=>{proto.set.call(i,v);paint()}});
 const set=v=>{const old=i.value;i.value=Math.round(v/st)*st;if(i.value!==old)i.dispatchEvent(new Event('input'))};
 const done=()=>i.dispatchEvent(new Event('change'));
 k.onpointerdown=e=>{e.preventDefault();const y=e.clientY,v=+i.value;k.setPointerCapture(e.pointerId);
  k.onpointermove=m=>set(v+(y-m.clientY)*(hi-lo)/150);
  k.onpointerup=k.onpointercancel=()=>{k.onpointermove=null;if(+i.value!==v)done()}};
 k.ondblclick=()=>{set(Math.max(lo,0));done()};
 k.onkeydown=e=>{const d={ArrowUp:1,ArrowRight:1,ArrowDown:-1,ArrowLeft:-1}[e.key];if(d){e.preventDefault();set(+i.value+d*Math.max(st,(hi-lo)/50));done()}};
 i.after(k);if(i.id!=='lat')k.after(value);paint();
});
}
