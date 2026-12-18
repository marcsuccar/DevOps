'use strict';
const fields=['motion','accent','font','fontSize','textColor','textStyle','outlineColor','outline','bgColor','bgOpacity','position','align','outputSize','customW','customH','wordsPerCue','format','quality'];
const words=c=>c.text.trim().split(/\s+/).filter(Boolean);
const seconds=(c,n)=>c.start+n*(c.end-c.start);
const round=n=>Math.round(n*1000)/1000;
function wordPairs(c){
 const count=words(c).length;
 return c.times?.length===count?c.times:Array.from({length:count},(_,i)=>[i/count,(i+1)/count]);
}
function seek(n){if(video.src)video.currentTime=n;updatePreview()}
$('timing').onchange=()=>{
 $('privacy').textContent=$('timing').value==='forced'?
 'OpenAI receives audio for transcription and text for edits. ElevenLabs receives audio and the transcript for timing.':
 'OpenAI receives audio for transcription and text for edits.';
};
$('prev').onclick=()=>seek(captions.filter(c=>c.start<video.currentTime-.05).at(-1)?.start??0);
$('next').onclick=()=>seek(captions.find(c=>c.start>video.currentTime+.05)?.start??video.currentTime);
$('slower').onclick=()=>{
 const speeds=[1,.75,.5,1.25,1.5];
 video.playbackRate=speeds[(speeds.indexOf(video.playbackRate)+1)%speeds.length];
 $('slower').textContent=video.playbackRate+'×';
};
const timeline=$('timeline');
let lastPlaying=null,onlyIssues=false;
function drawTimeline(){
 const d=video.duration;
 if(!Number.isFinite(d)||!d)return;
 const t=video.currentTime;
 $('clock').textContent=toTime(t).replace(',','.');
 const width=timeline.clientWidth;
 if(!width)return;
 if(timeline.width!==width||timeline.height!==48){timeline.width=width;timeline.height=48}
 const ctx=timeline.getContext('2d');
 ctx.clearRect(0,0,width,48);
 let playing=null;
 captions.forEach((c,i)=>{
   const on=t>=c.start&&t<c.end;
   if(on)playing=$('captionList').children[i];
   ctx.fillStyle=on?'#76edd2':'#8879ff';
   ctx.fillRect(width*c.start/d,10,Math.max(1,width*(c.end-c.start)/d-1),28);
 });
 if(lastPlaying!==playing){
   lastPlaying?.classList.remove('playing');playing?.classList.add('playing');lastPlaying=playing;
   const list=$('captionList');
   if(playing&&!playing.hidden&&!video.paused&&$('follow').checked&&!list.contains(document.activeElement)&&list.clientHeight){
    const y=playing.offsetTop;
    if(y<list.scrollTop||y+playing.offsetHeight>list.scrollTop+list.clientHeight)list.scrollTop=Math.max(0,y-12);
   }
 }
 ctx.fillStyle='white';ctx.fillRect(width*t/d,1,2,46);
}
timeline.onclick=e=>{if(Number.isFinite(video.duration))seek(video.duration*e.offsetX/timeline.clientWidth)};
function review(){
 let count=0,visible=0;
 const query=$('search').value.toLowerCase();
 let latest=0;
 captions.forEach((c,i)=>{
  const row=$('captionList').children[i];if(!row)return;
  const flags=[];
  if(!c.text.trim())flags.push('Empty');
  if(c.end<=c.start)flags.push('Check time');
  if(c.start<latest-.001)flags.push('Overlap');
  if(c.end>video.duration+.05)flags.push('Past end');
  if(c.text.length/(c.end-c.start)>21)flags.push('Fast');
  latest=Math.max(latest,c.end);
  if(flags.length)count++;
  const label=row.querySelector('.cuebar span');
  label.textContent=flags.join(' · ');
  label.style.color=flags.length?'#ffd590':'';
  row.hidden=!!((onlyIssues&&!flags.length)||!c.text.toLowerCase().includes(query));if(!row.hidden)visible++;
 });
 $('empty').hidden=visible>0;
 $('empty').querySelector('strong').textContent=captions.length?'No matching lines':'No subtitles yet';
 $('empty').lastChild.textContent=captions.length?'Try changing your filters.':'Generate, import or add your first line.';
 $('tip').hidden=!visible;
 $('review').textContent=(query||onlyIssues?visible+' of ':'')+captions.length+(captions.length===1?' line':' lines')+(count?' · '+count+' to review':'');
}
$('search').oninput=review;
$('issues').onclick=()=>{onlyIssues=!onlyIssues;$('issues').textContent=onlyIssues?'Show all':'Review issues';review()};
function timed(c){
 const pairs=wordPairs(c);
 return words(c).map((word,i)=>({word,a:seconds(c,pairs[i][0]),b:seconds(c,pairs[i][1]),style:c.styles?.[i],original:originalToken(c,i),marked:c.marks?.includes(i)}));
}
function makeCue(items,start,end,source){
 return {start,end,source,original:rebuildOriginal(items),styles:items.map(x=>x.style||null),text:items.map(x=>x.word).join(' '),
  marks:items.flatMap((x,i)=>x.marked?[i]:[]),
  times:items.map(x=>[x.a,x.b].map(n=>(n-start)/(end-start)))};
}
function divide(i){
 const c=captions[i],items=timed(c);
 if(items.length<2||c.end<=c.start){$('review').textContent='Split needs two or more words and valid times.';return}
 const t=video.currentTime>c.start&&video.currentTime<c.end?video.currentTime:(c.start+c.end)/2;
 let k=1;
 for(let j=2;j<items.length;j++)if(Math.abs(items[j].a-t)<Math.abs(items[k].a-t))k=j;
 captions.splice(i,1,makeCue(items.slice(0,k),c.start,items[k-1].b,c.source),makeCue(items.slice(k),items[k].a,c.end,c.source));
 renderRows();updatePreview();
}
function merge(i){
 const a=captions[i],b=captions[i+1];
 if(a.end>b.start||a.start>=a.end||b.start>=b.end){$('review').textContent='Correct overlapping or invalid times before merging.';return}
 captions.splice(i,2,makeCue([...timed(a),...timed(b)],a.start,b.end,a.source===b.source?a.source:'estimated'));
 renderRows();updatePreview();
}
const aiFields=['speechLanguage','speechPrompt','speechNotes','timing'];
const projectFields=[...fields,...aiFields];
const defaults=Object.fromEntries(projectFields.map(k=>[k,$(k).value]));
function projectData(){
 return {version:5,captions,settings:Object.fromEntries(projectFields.map(k=>[k,$(k).value])),
  playhead:Number.isFinite(video.currentTime)?video.currentTime:0};
}
// Portable projects use a small length-prefixed UTF-8 manifest followed by
// the source bytes. File.slice avoids parsing the whole video as JSON.
$('saveProject').onclick=async()=>{
 const data=projectData(),source=selected,button=$('saveProject');
 const title=(activeProject?.name||'CaptionLeb').replace(/[^\p{L}\p{N} _.-]/gu,'_');
 if(!source){
  download(new Blob([JSON.stringify(data)],{type:'application/json'}),title+'.json');return;
 }
 button.disabled=true;
 try{
  $('status').textContent='Preparing portable project…';
  const file=source.url?await (await request(source.url)).blob():source;
  if(file.size!==source.size)throw Error('Incomplete video. Please retry.');
  const metadata=new TextEncoder().encode(JSON.stringify({...data,video:{name:source.name,type:source.type,size:source.size}}));
  const header=new Uint8Array(8);header.set([67,76,80,49]);
  new DataView(header.buffer).setUint32(4,metadata.length);
  download(new Blob([header,metadata,file],{type:'application/octet-stream'}),title+'.cleb');
  $('status').textContent='Portable project prepared with video.';
 }catch(e){$('status').textContent=e.message}
 finally{button.disabled=false}
};
async function restoreProject(data,cloudItem=null,localVideo=null){
 if(data?.version!==5||!Array.isArray(data.captions))throw Error('Unsupported project file.');
 let repaired=0;
 for(const c of data.captions){
  if(typeof c?.text!=='string'||!Number.isFinite(c.start)||!Number.isFinite(c.end))throw Error('Invalid subtitle data.');
  const count=words(c).length;
  if(c.marks!=null)c.marks=Array.isArray(c.marks)?c.marks.filter(i=>Number.isInteger(i)&&i>=0&&i<count):[];
  if(c.times!=null&&(!Array.isArray(c.times)||c.times.length!==count||
    c.times.some((p,i)=>!Array.isArray(p)||p.length!==2||!p.every(Number.isFinite)||p[0]<0||p[1]>1||p[0]>=p[1]||i&&p[0]<c.times[i-1][1]))){
   delete c.times;c.source='estimated';repaired++;
  }
 }
 const remote=cloudItem?.video&&!cloudItem.missing?{...cloudItem.video,url:'/api/items/'+encodeURIComponent(cloudItem.id)+'/video',projectId:cloudItem.id}:null;
 const source=localVideo||remote;
 if(!cloudItem&&(selected||captions.length)&&!await ask('Open this project and replace the current edits?','Open project'))return;
 video.pause();clearTimeout(timer);
 if(source||cloudItem||selected?.url){
  if(videoUrl?.startsWith('blob:'))URL.revokeObjectURL(videoUrl);
  selected=source||null;setFile(localVideo);
  videoUrl=source?(source.url||URL.createObjectURL(source)):null;
  $('desk').classList.toggle('loaded',!!source);
  $('filename').textContent=source?.name||'Video preview';
  if(source)video.src=videoUrl;else video.removeAttribute('src');
  draftKey='';
  video.load();
 }
 for(const id of projectFields)$(id).value=defaults[id];
 applySettings(data.settings);
 $('timing').dispatchEvent(new Event('change'));
 setProject(cloudItem);
 for(const id of ['cloudStatus','transfer','aiStatus','exportStatus','search'])$(id).textContent='';
 $('search').value='';onlyIssues=false;$('issues').textContent='Review issues';
 captions=data.captions;last=JSON.stringify(captions);
 renderRows();historyBack.length=historyNext.length=0;
 pane('captions');updatePreview();
 if(selected&&Number.isFinite(data.playhead)&&data.playhead>0){
  const current=selected;
  const resume=()=>{if(current===selected&&Number.isFinite(video.duration))seek(Math.min(data.playhead,video.duration))};
  if(video.readyState)resume();else video.addEventListener('loadedmetadata',resume,{once:true});
 }
 $('status').textContent=(selected?'Project loaded.':'Project loaded without video. Choose the original file and save again.')+
  (repaired?' Estimated word timing on '+repaired+' lines.':'');
}
$('openProject').onchange=async e=>{
 const file=e.target.files[0];if(!file)return;
 try{
  const header=new Uint8Array(await file.slice(0,8).arrayBuffer());
  let data,source=null;
  if(String.fromCharCode(...header.slice(0,4))==='CLP1'){
   const end=8+new DataView(header.buffer).getUint32(4);
   if(end>file.size||end>67108864)throw Error('Invalid project header.');
   data=JSON.parse(await file.slice(8,end).text());
   if(!data.video?.size||file.size-end!==data.video.size)throw Error('Incomplete project video.');
   source=new File([file.slice(end)],data.video.name,{type:data.video.type});
  }else{
   if(file.size>67108864)throw Error('Choose a .cleb or JSON project.');
   data=JSON.parse(await file.text());
  }
  await restoreProject(data,null,source);
 }catch(e){$('status').textContent=e instanceof SyntaxError?'Invalid project file.':e.message}
 finally{e.target.value=''}
};
renderRows();stylePreview();
