// Pin a complete release until the last window using it has closed.
const version='1.5.0',prefix='beatbop-studio:'+self.registration.scope+'|',cacheName=prefix+version;
const root=self.registration.scope,files=['arrangement.css','js/track-ui.js',"base.css","components.css","design.css","js/state.js","js/storage.js","js/importer.js","js/timeline.js","js/envelopes.js","js/clips.js","js/pitch.js","js/scheduling.js","js/master.js","js/effects.js","js/transport.js","js/recording.js","js/editing.js","js/inspector.js","js/input.js","js/mixer.js","js/meters.js","js/projects.js","js/export.js","js/feedback.js","js/knobs.js","js/beats.js","js/menus.js","js/onboarding.js","js/sharing.js","js/processing.js","js/session.js","js/workspace.js",'index.html','studio.css','offline.js','mp3-worker.js','vendor/lame.all.js','vendor/inter.woff2','vendor/NOTICE.txt','vendor/inter-license.txt','vendor/lame-license.txt','manifest.webmanifest','icon-180.png','icon-192.png','icon-512.png'];
const resources=new Set(files.map(f=>new URL(f,root).href));
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(cacheName);
 await Promise.all([...resources].map(async url=>{
  const res=await fetch(url===root+'index.html'?root:url,{cache:'reload',redirect:'error'});
  if(!res.ok)throw Error('Unavailable studio asset');
  if(url===root+'index.html'){
   if(!(await res.clone().text()).includes('name="application-version" content="'+version+'"'))throw Error('Release mismatch');
  }else if((res.headers.get('content-type')||'').includes('text/html'))throw Error('Invalid asset');
  await cache.put(url,res);
 }));
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith(prefix)&&key!==cacheName)await caches.delete(key);
 await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
 const req=event.request;if(req.method!=='GET')return;
 const url=req.url===root?root+'index.html':req.url;
 if(!resources.has(url))return;
 event.respondWith(caches.open(cacheName).then(async cache=>(await cache.match(url))||fetch(req)));
});
