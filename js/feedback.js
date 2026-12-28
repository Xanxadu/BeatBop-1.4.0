/* === MODAL === */
const modal=$('submitModal');let selectedSubmissionFile=null;
$('submitOpen').onclick=()=>{$('sessionInfo').textContent=(P.name||'Untitled')+' · '+P.bpm+' BPM · '+P.tracks.length+' tracks';
 refreshDiagnostics();if(typeof modal.showModal==='function')modal.showModal();else modal.setAttribute('open','')};
$('submitClose').onclick=()=>modal.close?modal.close():modal.removeAttribute('open');
modal.addEventListener('click',e=>{if(e.target===modal&&modal.close&&!modal.matches(':hover'))modal.close()});
document.querySelectorAll('[data-submit-tab]').forEach(b=>b.onclick=()=>{document.querySelectorAll('[data-submit-tab]').forEach(x=>x.setAttribute('aria-selected',x===b));document.querySelectorAll('[data-submit-page]').forEach(x=>x.hidden=x.dataset.submitPage!==b.dataset.submitTab);if(b.dataset.submitTab==='feedback')refreshDiagnostics()});
const fileRequestURL=''; // Optional publisher HTTPS file-request URL
if(fileRequestURL.startsWith('https://')){
 $('dropLink').href=fileRequestURL;$('dropLink').textContent='Upload your WAV to Vezzo910';
}
$('submitWavFile').onchange=e=>{
 const f=e.target.files[0];
 selectedSubmissionFile=null;
 if(!f||!/[.]wav$/i.test(f.name)){e.target.value='';$('wavStatus').textContent='Choose a .wav file.';return}
 selectedSubmissionFile=f;
 $('wavStatus').textContent=f.name+' · '+(f.size/1048576).toFixed(1)+' MB. Attach manually or share a link.';
};
const keyNames=['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'];
function sessionSummary(){const t=P.tracks[cur]||{name:'—'},u=tn(t),handle=$('submitHandle').value.trim()||'Not provided',notes=$('submitNotes').value.trim()||'—';return `BeatBop — Free Mix / Master Submission\nArtist: ${handle}\nProject: ${P.name||'Untitled'}\nTrack: ${t.name}\nBPM: ${P.bpm}\nTracks: ${P.tracks.length}\nKey / scale: ${keyNames[u.key]||'C'} ${u.scale} (autotune ${u.on?'on':'off'})\nNotes: ${notes}\nWAV file: ${selectedSubmissionFile?.name||'Render the current mix or attach a WAV manually'}\nUpload link: ${$('uploadLink').value.trim()||'Not provided'}\nSend to: veztechrepair@gmail.com\nCredits: Vezzo910 / @vezzo910`}
function feedbackReport(){const t=P.tracks[cur]||{name:'—',fx:{}},u=tn(t),dev=$('dev').selectedOptions[0]?.textContent||'Default microphone',latency=Math.round(((ctx.baseLatency||0)+(ctx.outputLatency||0))*1000);const fx=Object.entries({...fxp.clean,...t.fx}).map(([k,v])=>`${k}=${v}`).join(', '),preset=t.presetName||'Default / custom';return `BeatBop v1.5.0 feedback\nFeedback: ${$('feedbackNotes').value.trim()||'—'}\nBrowser: ${navigator.userAgent}\nLanguage: ${navigator.language||'unknown'}\nAudioContext sample rate: ${ctx.sampleRate} Hz\nPreferred buffer: ${cfg.buf||'browser default'} samples\nMP3 setting: ${cfg.kbps} kbps\nMicrophone: ${dev}\nReported audio latency: ${latency} ms\nCurrent track: ${t.name}\nBPM: ${P.bpm}\nTracks: ${P.tracks.length}\nAutotune: ${u.on?'on':'off'}, ${keyNames[u.key]||'C'} ${u.scale}, strength ${u.amt}, speed ${u.speed}, humanize ${u.hum}\nPreset: ${preset}\nTrack FX: ${fx}\nProject: ${P.name||'Untitled'}\nCredits: Vezzo910 / @vezzo910`}
function refreshDiagnostics(){$('diagnostics').textContent=feedbackReport()}
$('feedbackNotes').oninput=refreshDiagnostics;
$('mailFallback').onclick=()=>{
 const feedback=!$('feedbackNotes').closest('section').hidden;
 $('mailFallback').href='mailto:veztechrepair@gmail.com?subject='+encodeURIComponent(feedback?'BeatBop feedback':'BeatBop WAV submission')+'&body='+encodeURIComponent(feedback?feedbackReport():sessionSummary());
};
modal.addEventListener('close',()=>{$('manualCopy').hidden=true;$('copyStatus').textContent=''});
async function copyText(text){
 const field=$('manualCopy');field.hidden=true;
 try{await navigator.clipboard.writeText(text);$('copyStatus').textContent='Copied.'}
 catch{field.hidden=false;field.value=text;field.focus();field.select();$('copyStatus').textContent='Copy the selected message.'}
}
function openGmail(subject,body){const url='https://mail.google.com/mail/?view=cm&fs=1&to='+encodeURIComponent('veztechrepair@gmail.com')+'&su='+encodeURIComponent(subject)+'&body='+encodeURIComponent(body);if(location.hostname==='appassets.androidplatform.net')location.href=url;else window.open(url,'_blank','noopener,noreferrer')}
$('copyPitch').onclick=()=>copyText(sessionSummary());
$('gmailSubmission').onclick=()=>openGmail('BeatBop WAV submission — '+(P.name||'Untitled'),sessionSummary());
$('copyFeedback').onclick=()=>copyText(feedbackReport());
$('gmailFeedback').onclick=()=>openGmail('BeatBop feedback',feedbackReport());
$('renderWav').onclick=async()=>{const b=$('renderWav');b.disabled=true;$('wavStatus').textContent='Rendering WAV…';try{const out=await renderMixBuffer(),wav=audioBufferToWavBlob(out);const name=fileName()+'.wav';await downloadFile(wav,name);
 $('submitWavFile').value='';selectedSubmissionFile={name};$('wavStatus').textContent=`Rendered ${(wav.size/1048576).toFixed(1)} MB WAV and started the download. Attach it manually in Gmail or share it using your upload link.`;say('WAV rendered and downloaded.')}catch(e){$('wavStatus').textContent=e.message||'The WAV could not be rendered.';say('WAV render failed.')}finally{b.disabled=false}};
