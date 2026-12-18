// Mono, signed 16-bit PCM at 16 kHz. A frame spans 20 ms.
const frameBytes=640;
function activity(pcm){
  const levels=[];
  for(let i=0;i<pcm.length;i+=frameBytes){
    let energy=0;
    for(let j=i;j<Math.min(pcm.length,i+frameBytes)-1;j+=2)energy+=pcm.readInt16LE(j)**2;
    levels.push(Math.sqrt(energy/320));
  }
  const sorted=[...levels].sort((a,b)=>a-b);
  const gate=Math.max(50,Math.min(sorted[Math.floor(sorted.length*.12)]*2.6,sorted[Math.floor(sorted.length*.95)]*.32));
  return levels.map(n=>n>=gate);
}
function cut(frames){
  if(frames.length<1000)return frames.length;
  let best=0,end=1000,quiet=0;
  for(let i=600;i<1000;i++){
    quiet=frames[i]?0:quiet+1;
    if(quiet>=8 && quiet>=best){best=quiet;end=i+1-Math.floor(quiet/2)}
  }
  return end;
}
function estimate(tokens,frames){
  const voiced=frames.flatMap((on,i)=>on?[i]:[]);
  if(!tokens.length||!voiced.length)return [];
  const weight=tokens.map(w=>Math.max(2,Array.from(w.normalize('NFD').replace(/[^\p{L}\p{N}]/gu,'')).length+1));
  const sum=weight.reduce((a,b)=>a+b,0);
  let progress=0,last=0;
  return tokens.map((text,i)=>{
    progress+=weight[i];
    const next=Math.round(progress*voiced.length/sum);
    const start=voiced[Math.min(last,voiced.length-1)]/50;
    const end=(voiced[Math.max(last,next-1)]??voiced.at(-1))/50+.02;
    last=next;
    return {text,start,end};
  });
}
function validate(tokens,words,duration){
  const clean=s=>String(s).normalize('NFC').replace(/[^\p{L}\p{N}]/gu,'').toLowerCase();
  if(!Array.isArray(words)||words.length!==tokens.length||
    words.some((w,i)=>!Number.isFinite(w.start)||!Number.isFinite(w.end)||w.start<0||
    w.end<=w.start||w.end>duration+.1||(i&&w.start<words[i-1].end-.001)||clean(w.text)!==clean(tokens[i])))
    throw Error('Word alignment mismatch');
  return words.map(({start,end},i)=>({text:tokens[i],start,end:Math.min(duration,end)}));
}
async function forced(file,tokens,duration,meter){
  const body=new FormData();
  body.set('file',new Blob([file],{type:'audio/wav'}),'speech.wav');
  body.set('text',tokens.join(' '));
  const result=await fetch('https://api.elevenlabs.io/v1/forced-alignment',{
    method:'POST',headers:{'xi-api-key':process.env.ELEVENLABS_API_KEY},body,signal:AbortSignal.timeout(90000)
  });
  if(!result.ok)throw Error('Alignment unavailable');
  meter?.("alignment",duration);
  return validate(tokens,(await result.json()).words,duration);
}
function cues(words,offset,source,limit=9){
  const result=[];
  let group=[];
  function flush(){
    const start=group[0].start,end=group.at(-1).end;
    const fraction=n=>Math.min(1,Math.max(0,(n-start)/(end-start)));
    result.push({start:+(offset+start).toFixed(3),end:+(offset+end).toFixed(3),
      text:group.map(w=>w.text).join(' '),source,
      times:group.map(w=>[fraction(w.start),fraction(w.end)])});
    group=[];
  }
  for(const w of words){
    if(group.length&&(group.length>=limit||w.start-group.at(-1).end>.46||
      w.end-group[0].start>5.5||group.reduce((n,x)=>n+x.text.length+1,0)+w.text.length>60||
      /[.!?؟…]$/u.test(group.at(-1).text)))flush();
    group.push(w);
  }
  if(group.length)flush();
  return result;
}
function wav(pcm){
  const header=Buffer.alloc(44);
  header.write('RIFF');header.writeUInt32LE(pcm.length+36,4);header.write('WAVEfmt ',8);
  header.writeUInt32LE(16,16);header.writeUInt16LE(1,20);header.writeUInt16LE(1,22);
  header.writeUInt32LE(16000,24);header.writeUInt32LE(32000,28);header.writeUInt16LE(2,32);
  header.writeUInt16LE(16,34);header.write('data',36);header.writeUInt32LE(pcm.length,40);
  return Buffer.concat([header,pcm]);
}
module.exports={activity,cut,estimate,validate,forced,cues,wav};

// Decode once. Backpressure pauses FFmpeg while a transcription request is pending.
module.exports.sections=async function* sections(file){
  const child=require('node:child_process').spawn('ffmpeg',[
    '-nostdin','-v','error','-protocol_whitelist','file,pipe','-format_whitelist','mov,matroska,webm,ogg,avi,mpegts,mp3,wav,flac','-i',file,'-map','0:a:0','-af','aresample=async=1:first_pts=0',
    '-ac','1','-ar','16000','-f','s16le','pipe:1'
  ],{stdio:['ignore','pipe','ignore']});
  const done=new Promise(resolve=>{
    child.once('error',resolve);
    child.once('close',code=>resolve(code===0?null:Error('Cannot decode audio. Check the audio track and FFmpeg.')));
  });
  let pending=Buffer.alloc(0),bytes=0;
  function take(){
    const frames=activity(pending.subarray(0,640000));
    const count=cut(frames);
    const pcm=pending.subarray(0,count*640);
    const base=bytes/32000;
    bytes+=pcm.length;
    pending=pending.subarray(pcm.length);
    return {base,pcm,active:frames.slice(0,count),duration:pcm.length/32000};
  }
  try{
    for await(const part of child.stdout){
      pending=Buffer.concat([pending,part]);
      while(pending.length>=640000)yield take();
    }
    const error=await done;
    if(error)throw error;
    if(pending.length)yield take();
  }finally{if(child.exitCode===null)child.kill()}
};
