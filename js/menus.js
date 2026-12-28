$('logo').onclick=()=>{const m=$('brandMenu');m.hidden=!m.hidden;$('logo').setAttribute('aria-expanded',!m.hidden)};
function shutBrand(){$('brandMenu').hidden=true;$('logo').setAttribute('aria-expanded','false')}
document.addEventListener('pointerdown',e=>{if(!e.target.closest('.brand'))shutBrand()});
document.addEventListener('keydown',e=>{if(e.key==='Escape')shutBrand()});
$('kitHelp').onclick=()=>{shutBrand();$('help').click()};
$('openKit').onclick=()=>{
 kitLane=null;
 shutBrand();if(recorder)return say('Stop recording before opening the beat maker.');
 if(playing||starting)stop();
 if(!pattern){$('kit').value='0';loadBar(0)}
 $('kitTempo').textContent=P.bpm+' BPM · 4/4 · Sub in A';
 $('kitMsg').textContent='Tap steps to edit. Add a bar at the playhead, then duplicate it to repeat.';
 $('maker').showModal();
};
$('addBar').onclick=async()=>{
 if(!pattern.some(row=>row.some(Boolean))){$('kitMsg').textContent='Enable at least one step.';return}
 stopBar();const name=$('kit').selectedOptions[0].text+' · '+P.bpm+' BPM';
 const blob=audioBufferToWavBlob(buildBar());if(compact.matches)workspace('studio');
 $('maker').close();
 const destination=P.tracks.includes(kitLane)?P.tracks.indexOf(kitLane):P.tracks.length;
 await importFiles([new File([blob],name+'.wav',{type:'audio/wav'})],destination,sn(pos));
 cur=Math.min(destination,P.tracks.length-1);draw();revealLane(cur);
};

