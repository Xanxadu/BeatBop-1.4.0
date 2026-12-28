function schedule(c,dest,at,start){
 const late=Math.max(0,start-c.start);if(late>=c.dur)return;
 const x=dest.context,s=x.createBufferSource(),g=x.createGain(),t=at+Math.max(0,c.start-start);
 scheduleEnvelope(g.gain,c,t,late);
 const v=x.createGain();v.gain.value=c.gain??1;s.buffer=voice(c);s.connect(v);v.connect(g);g.connect(dest);s.start(t,c.off+late,c.dur-late);return s;
}
