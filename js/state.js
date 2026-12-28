const $=id=>document.getElementById(id);
const track=n=>({name:n,vol:.9,mute:false,solo:false});
let P={tracks:[track('Beat'),track('Vocals')],clips:[],bpm:90,lyrics:''};
let px=40,pos=0,sel=null,cur=0,snap=true,playing=false,t0=0,from=0,srcs=[],gains=[],recorder=null,hist=[],db=null;
let cfg={buf:0,kbps:192};try{Object.assign(cfg,JSON.parse(localStorage.getItem('cfg')))}catch(e){}
const ctx=new (window.AudioContext||window.webkitAudioContext)({latencyHint:cfg.buf?cfg.buf/48000:'interactive'}),bufs={},blobs={};
const say=t=>{ $('msg').textContent=t;if($('prefs').open)$('prefMsg').textContent=t };
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);

