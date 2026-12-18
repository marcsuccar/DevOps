'use strict';
const timing=require('./timing');
const rate=16000;
const tokens=c=>c.text.trim().split(/\s+/);
function plan({captions,indices},duration){
 if(!Array.isArray(captions)||!captions.length||!Array.isArray(indices)||!indices.length)
  throw Error('Select at least one subtitle.');
 const chosen=new Set(indices);
 if(chosen.size!==indices.length||indices.some(i=>!Number.isInteger(i)||i<0||i>=captions.length))
  throw Error('Invalid selection.');
 let last=0;
 const groups=[];
 captions.forEach((c,i)=>{
  if(!c||!Number.isFinite(c.start)||!Number.isFinite(c.end)||c.start<last||c.end<=c.start||c.end>duration+.001||typeof c.text!=='string')
   throw Error('Fix overlapping or out-of-range subtitle times first.');
  last=c.end;
  if(!chosen.has(i))return;
  if(!c.text.trim())throw Error('Fill in empty selected lines before syncing.');
  if(c.end-c.start>60)throw Error('Split lines longer than 60 seconds before syncing.');
  const prev=captions[i-1],next=captions[i+1];
  // Extend into silence only, stopping at the midpoint between neighboring cues.
  const start=Math.round(rate*Math.max(0,c.start-.45,prev?(prev.end+c.start)/2:0));
  const end=Math.round(rate*Math.min(duration,c.end+.3,next?(c.end+next.start)/2:duration));
  if(!(end>start))throw Error('Invalid audio range.');
  const g=groups.at(-1);
  if(g&&g.ids.at(-1)===i-1&&start===g.end&&end-g.start<=rate*60){
   g.end=end;g.ids.push(i);
  }else groups.push({start,end,ids:[i]});
 });
 return {groups,seconds:groups.reduce((n,g)=>n+g.end-g.start,0)/rate};
}
async function resync(file,body,meter){
 const {groups}=plan(body,body.verifiedDuration);
 const result=body.captions.slice();
 let index=0,parts=[];
 async function alignRange(start,ids){
   const audio=Buffer.concat(parts);

   const list=ids.flatMap(i=>tokens(result[i]));
   const aligned=await timing.forced(timing.wav(audio),list,audio.length/(2*rate),meter);
   let pos=0,previous=0;
   for(const i of ids){
    const c=result[i],n=tokens(c).length;
    const words=aligned.slice(pos,pos+n);pos+=n;
    for(const w of words){
     w.start=Math.max(previous,w.start);
     if(w.end<=w.start)throw Error('Invalid aligned word.');
     previous=w.end;
    }
    const a=words[0].start,b=words.at(-1).end;
    const fraction=t=>(t-a)/(b-a);
    result[i]={...c,start:+(start/rate+a).toFixed(6),end:+(start/rate+b).toFixed(6),source:'aligned',
      times:words.map(w=>[fraction(w.start),fraction(w.end)])};
   }
 }

 // Use the same decoded timeline as generation. Only selected ranges leave the server.
 for await(const {base,pcm} of timing.sections(file)){
  const left=Math.round(base*rate),right=left+pcm.length/2;
  while(index<groups.length){
   const {start,end,ids}=groups[index];
   if(start>=right)break;
   parts.push(pcm.subarray(2*Math.max(0,start-left),2*Math.min(right-left,end-left)));
   if(end>right)break;
   await alignRange(start,ids);
   parts=[];index++;
  }
  if(index===groups.length)return {captions:result};
 }
 // The video track can outlast the audio by a few frames. Discard missing
 // tail padding, but never manufacture silent samples for missing speech.
 const tail=groups[index];
 if(index===groups.length-1&&parts.length){
  const available=(tail.start+parts.reduce((n,p)=>n+p.length/2,0))/rate;
  if(available>=result[tail.ids.at(-1)].end-.1){
   await alignRange(tail.start,tail.ids);
   return {captions:result};
  }
 }
 throw Error('Missing audio for the selected range.');
}
module.exports={plan,resync};
