mountKnobs();selectFxTab('vocal');
/* === FIRST VISIT === */
const introKey='beatbop.welcome.v1';
function needsWelcome(){
 try{return localStorage.getItem(introKey)!=='seen'}catch{return true}
}
function welcome(){
 const w=$('welcome');
 if(!w.open){$('welcomeTerms').open=false;w.showModal();w.scrollTop=0}
}
$('welcomeText').innerHTML=$('termsCopy').innerHTML;
$('waveBars').setAttribute('d',Array.from({length:174},(_,n)=>{
 const x=2+n*4,v=Math.min(1,x/171,(700-x)/171);
 const h=v*(5+13*Math.sin(n*.083)**2+12*Math.sin(n*8.3)**4);
 return 'M'+x+' '+(37-h)+'v'+(2*h);
}).join(' '));
$('enterStudio').onclick=()=>$('welcome').close();
$('welcome').onclose=()=>{try{localStorage.setItem(introKey,'seen')}catch{}};
$('reopenWelcome').onclick=()=>{$('guide').close();welcome()};
if(needsWelcome())welcome();
// Avoid editing a temporary blank project while a long session is loading.
