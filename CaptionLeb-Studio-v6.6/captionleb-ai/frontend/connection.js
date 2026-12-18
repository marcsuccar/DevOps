async function available(action,feedback){
 const ai=action==='ai'||action==='edit';
 let health;
 try{
  const r=await fetch('/api/health',{cache:'no-store',signal:AbortSignal.timeout(4500)});
  if(r.ok)health=await r.json();
 }catch{}
 let reason='';
 if(health?.service!=='CaptionLeb API')reason='Service unavailable. Check your connection and try again.';
 else if(ai&&!health.transcriptionConfigured)reason='AI is currently unavailable. You can still import or edit subtitles.';
 else if(action==='ai'&&$('timing').value==='forced'&&!health.alignmentConfigured)reason='ElevenLabs is unavailable. Choose local timing in AI settings.';
 if(reason)(feedback||$(ai?'aiStatus':'exportStatus')).textContent=reason;
 return !reason;
}
