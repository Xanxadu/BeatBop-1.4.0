(() => {
 const status=document.getElementById('offlineStatus');
 async function connect(){
  if(location.protocol==='file:'||location.hostname==='appassets.androidplatform.net'||location.hostname==='studio.beatbop.example'){
   status.textContent='Local edition · Studio files are on this device.';return;
  }
  if(!window.isSecureContext||!navigator.serviceWorker){
   status.textContent='Offline install requires HTTPS and service worker support.';return;
  }
  try{
   const reg=await navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'});
   const ready=()=>status.textContent=reg.waiting?'Update ready · Close all studio tabs and reopen.':'Ready offline · Back up projects before clearing browser data.';
   function monitor(){
    const next=reg.installing;
    if(!next)return;
    next.addEventListener('statechange',()=>{
     if(next.state==='redundant'&&!reg.active)status.textContent='Offline setup failed. Reopen while connected to retry.';
     if(next.state==='installed'&&reg.active)status.textContent='Update ready · Close all studio tabs and reopen.';
    });
   }
   monitor();reg.addEventListener('updatefound',monitor);
   await navigator.serviceWorker.ready;ready();
  }catch(e){status.textContent='Offline install unavailable. Try the hosted studio over HTTPS.'}
 }
 connect();
})();
