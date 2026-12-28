/* === INSTALL AND SHARE === */
let installEvent=null;
const localEdition=['appassets.androidplatform.net','studio.beatbop.example'].includes(location.hostname);
const standalone=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone;
$('installStudio').hidden=localEdition||standalone()===true;
window.addEventListener('beforeinstallprompt',event=>{
 event.preventDefault();installEvent=event;$('nativeInstall').hidden=false;
});
window.addEventListener('appinstalled',()=>{$('installStudio').hidden=true;$('installSheet').close()});
$('installStudio').onclick=()=>$('installSheet').showModal();
$('nativeInstall').onclick=async()=>{
 if(!installEvent)return;
 const event=installEvent;installEvent=null;$('nativeInstall').hidden=true;
 await event.prompt();
};
let shareFile=null,shareSeq=0;
$('shareMix').hidden=localEdition||!navigator.share||!navigator.canShare;
$('shareSheet').onclose=()=>{shareSeq++;shareFile=null};
$('shareMix').onclick=async()=>{
 if(!P.clips.length)return say('Add audio before sharing a mix.');
 const seq=++shareSeq;
 $('shareSheet').showModal();$('shareState').textContent='Preparing a stereo WAV…';
 $('shareNow').disabled=$('saveInstead').disabled=true;
 try{
  const name=fileName()+'.wav',out=await renderMixBuffer();
  if(shareSeq!==seq)return;
  shareFile=new File([audioBufferToWavBlob(out)],name,{type:'audio/wav'});
  const supported=navigator.canShare({files:[shareFile]});
  $('shareNow').disabled=!supported;$('saveInstead').disabled=false;
  $('shareState').textContent=name+' · '+(shareFile.size/1048576).toFixed(1)+' MB'+(supported?'':' · Save this file, then share it from Files.');
 }catch(e){if(seq===shareSeq)$('shareState').textContent=e.message}
};
$('shareNow').onclick=async()=>{
 if(!shareFile)return;
 try{await navigator.share({files:[shareFile]});$('shareSheet').close()}
 catch(e){if(e.name!=='AbortError')$('shareState').textContent='Sharing unavailable. Save the WAV first.'}
};
$('saveInstead').onclick=async()=>{
 if(!shareFile)return;
 await downloadFile(shareFile,shareFile.name);$('shareSheet').close();
};

