// One bounded stereo block at a time. The UI retains the original mix.
importScripts('./vendor/lame.all.js');
let encoder;
self.onmessage=({data})=>{
 try{
  if(data.init)encoder=new lamejs.Mp3Encoder(2,data.rate,data.kbps);
  if(data.end){
   const tail=encoder.flush();
   postMessage({done:true,parts:[tail]},[tail.buffer]);return;
  }
  const parts=[],pcm=data.channels.map(channel=>Int16Array.from(channel,x=>Math.max(-1,Math.min(1,x))*32767));
  for(let i=0;i<pcm[0].length;i+=1152){
   const frame=encoder.encodeBuffer(pcm[0].subarray(i,i+1152),pcm[1].subarray(i,i+1152));
   if(frame.length)parts.push(frame);
  }
  postMessage({parts},parts.map(f=>f.buffer));
 }catch(e){postMessage({error:e.message||'MP3 encoding failed'})}
};
