
const $=id=>document.getElementById(id);
const video=$('video'), preview=$('captionPreview');
let videoUrl=null, captions=[];
function fmt(t){return Math.max(0,Number(t)||0)}
function currentCaption(){const t=video.currentTime||0;return captions.find(c=>t>=c.start&&t<c.end)}
function outSize(){
 const v=$('outputSize').value;
 if(v==='custom'){const w=Math.max(160,Number($('customW').value)||1920),h=Math.max(160,Number($('customH').value)||1080);return{w,h}}
 if(v!=='original'){const [w,h]=v.split('x').map(Number);return{w,h}}
 return{w:video.videoWidth||1920,h:video.videoHeight||1080};
}
// Mirror of the export: the picture is scaled to fit the chosen output size (letterboxed), and the
// caption is sized/positioned relative to THAT canvas, so what you see is what the export draws.
function layoutFrame(){
 const wrap=document.querySelector('.previewWrap'),{w,h}=outSize();
 wrap.style.aspectRatio=`${w} / ${h}`;
 const fs=document.fullscreenElement===wrap,maxH=fs?window.innerHeight:wrap.parentElement.clientHeight||520,maxW=fs?window.innerWidth:wrap.parentElement.clientWidth;
 wrap.style.maxHeight=maxH+'px';
 wrap.style.width=Math.min(maxW,maxH*w/h)+'px';
 const fr=$('frame');fr.style.left=fr.style.top='0';fr.style.width='100%';fr.style.height='100%';
 const cw=fr.clientWidth||1,ch=fr.clientHeight||1;
 const hasBox=Number($('bgOpacity').value)>0;
 // Same formula as the server: fontSize * width / 900 on a canvas of the output width.
 const px=Math.max(8,Number($('fontSize').value)*cw/900);
 preview.style.fontSize=px+'px';
 preview.style.bottom=(Number($('position').value)/100*ch)+'px';
 $('sizeInfo').textContent=`${w} × ${h}${$('outputSize').value==='original'?' (original)':''}`;
 return hasBox;
}
function stylePreview(){
 const hasBox=layoutFrame();
 preview.style.fontFamily=$('font').value;
 preview.style.color=$('textColor').value;
 preview.style.background=hexRgba($('bgColor').value,Number($('bgOpacity').value)/100);
 preview.className='al-'+$('align').value;
 preview.style.textAlign=$('align').value;
 preview.style.fontWeight=$('textStyle').value.includes('bold')?'800':'400';
 preview.style.fontStyle=$('textStyle').value.includes('italic')?'italic':'normal';
 const o=Number($('outline').value), oc=$('outlineColor').value;
 // As in the export: with a background box the box replaces the text outline.
 preview.style.textShadow=hasBox?'none':o===0?'none':o===1?`0 1px 2px ${oc}, 1px 1px 2px ${oc}`:`-2px -2px 0 ${oc},2px -2px 0 ${oc},-2px 2px 0 ${oc},2px 2px 0 ${oc}`;
}
function hexRgba(hex,a){const n=parseInt(hex.slice(1),16);return `rgba(${n>>16},${(n>>8)&255},${n&255},${a})`}
function updatePreview(){
 drawTimeline();
 stylePreview();
 const c=currentCaption();
 preview.activeCue=c;
 preview.replaceChildren();
 const motion=$('motion').value, color=$('accent').value;
 document.documentElement.style.setProperty('--accentWord',color);
 preview.style.opacity=1;preview.style.transform='none';
 if(c){
   const t=video.currentTime-c.start,d=c.end-c.start,p=Math.min(1,t/Math.min(.22,d/3));
   if(motion==='fade')preview.style.opacity=Math.min(p,(d-t)/Math.min(.22,d/3));
   if(motion==='slide')preview.style.transform='translateY('+((1-p)*$('frame').clientHeight*.06)+'px)';
   if(motion==='pop')preview.style.transform='scale('+(.75+.25*p)+')';
   if(motion==='bounce')preview.style.transform='scale('+(.75+.35*p-.1*Math.min(1,Math.max(0,t/Math.min(.22,d/3)-1)))+')';
   const fraction=t/d, pairs=wordPairs(c);
   const active=pairs.findIndex(([a,b])=>fraction>=a&&fraction<b);
   let i=0;
   for(const word of c.text.split(/(\s+)/)){
     if(!word.trim()){preview.append(word);continue}
     const span=document.createElement('span');span.textContent=word;
     if(c.marks?.includes(i)||motion==='karaoke'&&i===active)span.style.color=color;
     paintWord(span,c.styles?.[i]);
     if(motion==='reveal'&&fraction<(pairs[i]?.[0]??0))span.style.visibility='hidden';
     preview.append(span);i++;
   }
 }
 // Use RTL paragraph direction for Arabic captions so punctuation and mixed Latin words
 // follow the Unicode bidirectional algorithm instead of jumping to the line's start.
 preview.dir=c && /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/.test(c.text)?'rtl':'auto';
}
const historyBack=[],historyNext=[];
let last='[]',draftKey='',timer;
function record(){
 const now=JSON.stringify(captions);
 if(now===last)return;
 historyBack.push(last);if(historyBack.length>25)historyBack.shift();
 historyNext.length=0;last=now;save();review();
}
function save(){
 if(draftKey)try{localStorage.setItem(draftKey,last)}catch{$('status').textContent='Draft storage full. Export subtitles to save.'}
}
function travel(from,to){
 if(!from.length)return;
 to.push(last);last=from.pop();captions=JSON.parse(last);renderRows();updatePreview();save();
}
$('undo').onclick=()=>travel(historyBack,historyNext);
$('redo').onclick=()=>travel(historyNext,historyBack);
$('restore').onclick=()=>{
 const saved=draftKey&&localStorage.getItem(draftKey);
 if(!saved){$('status').textContent='No saved draft for this video.';return}
 captions=JSON.parse(saved);renderRows();updatePreview();
};
function renderRows(){
 captions.forEach(rememberTiming);record();
 const root=$('captionList'),scroll=root.scrollTop;root.innerHTML='';
 captions.forEach((c,i)=>{
  const row=document.createElement('div');row.className='captionRow';
  const start=document.createElement('input');start.type='number';start.step='.001';start.min='0';start.value=c.start;start.title='Start seconds';
  const end=document.createElement('input');end.type='number';end.step='.001';end.min='0';end.value=c.end;end.title='End seconds';
  const text=document.createElement('textarea');text.rows=1;text.setAttribute('aria-label','Subtitle '+(i+1));text.value=c.text;text.placeholder='Subtitle text';text.dir='auto';
  const del=document.createElement('button');del.className='del';del.textContent='×';del.title='Delete line';
  start.onchange=()=>{captions[i].start=fmt(start.value);record();updatePreview()};
  end.onchange=()=>{captions[i].end=fmt(end.value);record();updatePreview()};
  const tokens=document.createElement('div');tokens.className='tokens';tokens.dir='auto';
  function chips(){
   tokens.replaceChildren();
   c.text.trim().split(/\s+/).filter(Boolean).forEach((word,k)=>{
    const chip=document.createElement('button');chip.textContent=word;
    if(c.styles?.[k])chip.className='customized';
    chip.setAttribute('aria-pressed',!!c.marks?.includes(k));
    chip.onclick=()=>{
     const marked=new Set(c.marks||[]);if(marked.has(k))marked.delete(k);else marked.add(k);
     c.marks=[...marked];chip.setAttribute('aria-pressed',marked.has(k));
     if(video.src)video.currentTime=c.start+wordPairs(c)[k][0]*(c.end-c.start);record();updatePreview();
    };tokens.append(chip);
   });
  }
  chips();
  text.oninput=()=>{if(c.styles)c.styles=remapStyles(c,text.value);c.text=text.value;c.marks=[];delete c.times;c.source="estimated";chips();updatePreview();clearTimeout(timer);timer=setTimeout(record,350)};
  text.onchange=record;
  del.onclick=()=>{captions.splice(i,1);renderRows();updatePreview()};
  const bar=document.createElement('div');bar.className='cuebar';
  function action(label,fn){
    const button=document.createElement('button');button.className='secondary';button.textContent=label;button.onclick=fn;bar.append(button);return button;
  }
  action('▶ '+(i+1),()=>seek(c.start));
  const assistant=action('✦ AI Assistant',()=>openLineAssistant(row,c,assistant));
  assistant.classList.add('assist');
  assistant.setAttribute('aria-expanded','false');
  action('Word style',()=>styleWord(c));
  action('Split',()=>divide(i));
  if(i<captions.length-1)action('Merge ↓',()=>merge(i));
  bar.append(document.createElement('span'));
  const index=bar.firstChild;
  index.title='Seek to subtitle '+(i+1);
  start.setAttribute('aria-label','Start seconds');end.setAttribute('aria-label','End seconds');
  const arrow=document.createElement('span');arrow.textContent='→';
  row.append(index,start,arrow,end,del,text,tokens,bar);root.append(row);
 });
 review();root.scrollTop=scroll;
}
function addCaption(start=video.currentTime||0,end=(video.currentTime||0)+2,text=''){
 const cue={start:Number(start.toFixed(2)),end:Number(end.toFixed(2)),text};
 $('search').value='';if(onlyIssues)$('issues').click();
 captions.push(cue);captions.sort((a,b)=>a.start-b.start);renderRows();updatePreview();
 $('captionList').children[captions.indexOf(cue)].querySelector('textarea').focus();
}
$('videoFile').onchange=e=>{
 const f=e.target.files[0];if(!f)return;
 if(videoUrl){
  setProject(null);$('cloudStatus').textContent='';$('format').value='mp4';$('quality').value='ultra';showQuality();
  clearTimeout(timer);captions=[];last='[]';historyBack.length=historyNext.length=0;renderRows();
 }
 draftKey=platform?'':'captionleb:'+JSON.stringify([f.name,f.size,f.lastModified]);
 if(videoUrl?.startsWith('blob:'))URL.revokeObjectURL(videoUrl);
 videoUrl=URL.createObjectURL(f);video.src=videoUrl;video.load();
 
};
$('playBtn').onclick=()=>video.paused?video.play().catch(()=>{$('status').textContent='Playback unavailable.'}):video.pause();

$('addLine').onclick=()=>addCaption();
video.addEventListener('timeupdate',updatePreview);
video.addEventListener('seeked',updatePreview);
video.addEventListener('play',function tick(){if(!video.paused){updatePreview();requestAnimationFrame(tick)}});
['accent','motion','font','fontSize','textColor','bgColor','bgOpacity','position','outline','align','textStyle','outlineColor','customW','customH'].forEach(id=>$(id).addEventListener('input',updatePreview));
$('outputSize').addEventListener('change',()=>{$('customSize').style.display=$('outputSize').value==='custom'?'flex':'none';updatePreview()});
video.addEventListener('loadedmetadata',updatePreview);window.addEventListener('resize',updatePreview);document.addEventListener('fullscreenchange',()=>{document.querySelector('.previewWrap').classList.toggle('fs',!!document.fullscreenElement);updatePreview()});
$('fsBtn').onclick=()=>{const w=document.querySelector('.previewWrap');document.fullscreenElement?document.exitFullscreen():w.requestFullscreen?.()};
$('srtFile').onchange=async e=>{
 const f=e.target.files[0];if(!f)return;const txt=await f.text();
 const blocks=txt.trim().replace(/\r/g,'').split(/\n\s*\n/);const parsed=[];
 for(const b of blocks){const lines=b.split('\n');const ti=lines.findIndex(x=>x.includes('-->'));if(ti<0)continue;
  const m=lines[ti].match(/(\d{2}):(\d{2}):(\d{2})[,.](\d{3})\s*-->\s*(\d{2}):(\d{2}):(\d{2})[,.](\d{3})/);if(!m)continue;
  const sec=(h,mi,s,ms)=>+h*3600+ +mi*60+ +s+ +ms/1000;
  parsed.push({start:sec(...m.slice(1,5)),end:sec(...m.slice(5,9)),text:lines.slice(ti+1).join('\n')});
 }
 e.target.value='';if(!parsed.length){$('status').textContent='No valid subtitles found.';return}
 captions=parsed;renderRows();updatePreview();$('status').textContent=`Imported ${parsed.length} subtitle lines.`;
};
function toTime(t){t=Math.round(Math.max(0,t)*1000)/1000;const h=Math.floor(t/3600),m=Math.floor(t%3600/60),s=Math.floor(t%60),ms=Math.round((t-Math.floor(t))*1000);return `${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')},${String(ms).padStart(3,'0')}`}
$('exportSrt').onclick=()=>{
 const data=captions.map((c,i)=>`${i+1}\n${toTime(c.start)} --> ${toTime(c.end)}\n${c.text}`).join('\n\n');
 download(new Blob([data],{type:'text/plain;charset=utf-8'}),'captionleb-subtitles.srt');
};
function download(blob,name){const a=document.createElement('a');const u=URL.createObjectURL(blob);a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),3000)}

$('vtt').onclick=()=>{
 const time=t=>toTime(t).replace(',','.');
 const data=captions.map(c=>time(c.start)+' --> '+time(c.end)+'\n'+c.text.replaceAll('&','&amp;').replaceAll('<','&lt;')).join('\n\n');
 download(new Blob(['WEBVTT\n\n'+data+'\n'],{type:'text/vtt'}),'captionleb.vtt');
};
// The same server edit API supports either one cue or the full project.
async function editText(lines,notes,status,name){
 if($('editAI').disabled)throw Error('Wait for the current task to finish.');
 const controls=['videoFile','exportVideo','ass','editAI','autoSubtitle'];
 controls.forEach(id=>$(id).disabled=true);
 try{
  status.textContent='Checking AI availability…';
  if(!await available('edit',status))return;
  const body={captions:lines,notes,vocabulary:$('speechPrompt').value};
  status.textContent='Editing…';
  const data=platform?await submitJob({...body,kind:'edit',name},status):await send('/api/edit',body);
  if(!Array.isArray(data?.captions)||data.captions.length!==lines.length||
    data.captions.some(c=>typeof c?.text!=='string'))throw Error('Invalid response. Your subtitles were kept.');
  return data.captions;
 }finally{controls.forEach(id=>$(id).disabled=false)}
}
$('editAI').onclick=async()=>{
 const status=$('aiStatus'),notes=$('speechNotes').value.trim();
 if(!notes||!captions.length){status.textContent='Enter instructions and add captions first.';return}
 const before=JSON.stringify(captions);
 try{
  const result=await editText(JSON.parse(before),notes,status,'All subtitles');
  if(!result)return;
  if(before!==JSON.stringify(captions))throw Error('Subtitles changed during editing. Your changes were kept.');
  result.forEach((c,i)=>{
   const prior=captions[i];
   if(prior.styles&&c.text!==prior.text)c.styles=remapStyles(prior,c.text);
  });
  record();captions=result;renderRows();updatePreview();
  status.textContent='Edits applied. Review or undo the changes.';
 }catch(e){status.textContent=e.message}
};
function openLineAssistant(row,c,trigger){
 const existing=document.querySelector('.lineAssistant');
 if(existing){
  const same=existing.parentElement===row;
  existing.querySelector('.dismiss').click();
  if(same)return;
 }
 video.pause();
 const panel=$('assistantTemplate').content.firstElementChild.cloneNode(true);
 const get=selector=>panel.querySelector(selector);
 const notes=get('textarea'),status=get('[role=status]'),preview=get('.suggestion');
 const generate=get('.generate'),accept=get('.acceptLine');
 const number=captions.indexOf(c)+1;
 get('strong').textContent='AI Assistant · Line '+number;
 trigger.setAttribute('aria-expanded','true');
 row.append(panel);
 let source,suggestion;
 function dismiss(){
  panel.remove();trigger.setAttribute('aria-expanded','false');trigger.focus({preventScroll:true});
 }
 function clear(){
  preview.hidden=accept.hidden=true;status.textContent='';suggestion=null;
  generate.textContent='Preview edit';generate.classList.remove('secondary');
 }
 function reveal(){panel.scrollIntoView({block:'nearest',inline:'nearest'})}
 get('.dismiss').onclick=get('.cancelLine').onclick=dismiss;
 notes.oninput=clear;
 for(const b of panel.querySelectorAll('[data-notes]')){
  b.onclick=()=>{clear();notes.value=b.dataset.notes;notes.focus()};
 }
 panel.onkeydown=e=>{
  if(e.key==='Escape')dismiss();
  if((e.ctrlKey||e.metaKey)&&e.key==='Enter'){e.preventDefault();generate.click()}
 };
 generate.onclick=async()=>{
  clear();
  if(!c.text.trim()){status.textContent='Add text to this subtitle first.';return}
  if(!notes.value.trim()){status.textContent='Choose a shortcut or enter instructions.';notes.focus();return}
  source=c.text;
  const fields=panel.querySelectorAll('textarea,button[data-notes],.generate');
  fields.forEach(el=>el.disabled=true);
  try{
   // Do not include any other lines, original captions or style metadata.
   const result=await editText([{text:source,start:c.start,end:c.end}],notes.value.trim(),status,'AI Assistant · Line '+number);
   if(!result||!panel.isConnected)return;
   if(c.text!==source)throw Error('This line changed. Preview the edit again.');
   const proposed=result[0].text.trim();
   if(!proposed||proposed===source){status.textContent='No change suggested. Try different instructions.';return}
   suggestion=proposed;
   preview.lastElementChild.textContent=proposed;
   status.textContent='';preview.hidden=accept.hidden=false;
   generate.textContent='Try again';generate.classList.add('secondary');
  }catch(e){status.textContent=e.message}
  finally{fields.forEach(el=>el.disabled=false);if(panel.isConnected)reveal()}
 };
 accept.onclick=()=>{
  if(!suggestion||!panel.isConnected||!captions.includes(c))return;
  if(c.text!==source){clear();status.textContent='This line changed. Preview the edit again.';return}
  record();
  const map=matches(c,{text:suggestion});
  if(c.styles)c.styles=remapStyles(c,suggestion);
  if(c.marks)c.marks=map.flatMap((id,k)=>id!=null&&c.marks.includes(id)?[k]:[]);
  if(words(c).length!==words({text:suggestion}).length||map.some((j,i)=>j!==i)){
   delete c.times;c.source='estimated';
  }
  c.text=suggestion;
  const i=captions.indexOf(c);
  renderRows();updatePreview();
  const current=$('captionList').children[i];
  if(!current.hidden){current.querySelector('.assist').focus({preventScroll:true});current.scrollIntoView({block:'nearest'})}
  $('aiStatus').textContent='Updated line '+(i+1)+'. Use Undo to revert.';
 };
 notes.focus({preventScroll:true});reveal();
}
const pending=new WeakMap();
async function request(url,options){
 const response=await fetch(url,options);
 if(!response.ok)throw Error((await response.json().catch(()=>({}))).error||'Request failed '+response.status);
 return response;
}
async function upload(file){
 let id=pending.get(file), offset=0;
 if(id){
   const result=await fetch('/api/uploads/'+id);
   if(result.ok)offset=(await result.json()).offset;else id=null;
 }
 if(!id&&file.url)return (await send('/api/items/'+file.projectId+'/upload',{})).id;
 if(!id){
   id=(await (await request('/api/uploads',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({size:file.size})})).json()).id;
   pending.set(file,id);
 }
 const meter=$('meter'), begin=performance.now(), initial=offset;
 meter.hidden=false;meter.max=file.size;meter.value=offset;
 function progress(n){
   meter.value=n;
   const rate=(n-initial)*1000/Math.max(1,performance.now()-begin);
   $('transfer').textContent='Uploading '+(100*n/file.size).toFixed(1)+'% · '+(rate/1048576).toFixed(1)+' MB/s'+(rate?' · '+Math.ceil((file.size-n)/rate)+' s left':'');
 }
 let failures=0;
 while(offset<file.size){
   progress(offset);
   try{
     offset=await new Promise((resolve,reject)=>{
       const xhr=new XMLHttpRequest();
       xhr.open('PUT','/api/uploads/'+id+'?offset='+offset);
       xhr.timeout=180000;
       xhr.upload.onprogress=e=>progress(offset+e.loaded);
       xhr.onload=()=>xhr.status===200?resolve(JSON.parse(xhr.responseText).offset):reject(Error('Upload failed '+xhr.status));
       xhr.onerror=xhr.ontimeout=()=>reject(Error('Upload interrupted'));
       xhr.send(file.slice(offset,offset+8388608,'application/octet-stream'));
     });
     failures=0;
   }catch(e){
     if(++failures>3)throw e;
     await new Promise(done=>setTimeout(done,500*failures));
     offset=(await (await request('/api/uploads/'+id)).json()).offset;
   }
 }
 pending.delete(file);meter.hidden=true;$('transfer').textContent='Upload complete · 100%';
 return id;
}
async function processVideo(format){
 
 const ai=format==='ai',status=$(ai?'aiStatus':'exportStatus'),file=selected;
 if(!file){status.textContent='Select a video first.';return}
 if(!ai&&!captions.length){status.textContent='Add subtitles first.';return}
 if(!await available(format)||$('editAI').disabled||$('videoFile').disabled||file!==selected)return;
 if(ai&&captions.length&&!await ask('Replace current subtitles with AI results?','Continue'))return;
 if($('videoFile').disabled||file!==selected)return;
 const controls=['editAI','autoSubtitle','videoFile','exportVideo','ass'];
 controls.forEach(k=>$(k).disabled=true);
 const form=new FormData();
 const before=JSON.stringify(captions);
 if(ai){
   form.set('wordsPerCue',$('wordsPerCue').value);form.set('timing',$('timing').value);form.set('language',$('speechLanguage').value);form.set('prompt',$('speechPrompt').value);form.set('notes',$('speechNotes').value);
 }else{
   form.set('format',format);form.set('captions',before);
   if(format!=='ass'&&!$('quality').disabled)form.set('quality',$('quality').value);
   form.set('style',JSON.stringify(Object.fromEntries(['font','fontSize','textColor','textStyle','outlineColor','outline','bgColor','bgOpacity','position','align','motion','accent'].map(k=>[k,$(k).value]))));
   form.set('outputSize',$('outputSize').value);form.set('customWidth',$('customW').value);form.set('customHeight',$('customH').value);
 }
 try{
   status.textContent=file.url?'Preparing saved video…':'Uploading video…';
   form.set('uploadId',await upload(file));
   status.textContent=ai?'Transcribing and refining captions…':'Preparing '+format.toUpperCase()+'…';
   const queued=platform?await videoJob(form,file,ai,status):null;
   const response=platform?null:await request(ai?'/api/transcribe':'/api/export-soft',{method:'POST',body:form});
   if(ai){
     const data=queued||await response.json();
     if(before!==JSON.stringify(captions)&&!await ask('Replace edits made during transcription?','Replace edits')){status.textContent='Kept your edits.';return}
     captions=data.captions;renderRows();updatePreview();
     pane('captions');status.textContent=captions.length+' subtitles generated.';
   }else if(format==='ass'&&!platform){
     download(await response.blob(),'captionleb.ass');status.textContent='ASS ready.';
   }else{
     const a=document.createElement('a');a.href=(queued||await response.json()).url;a.download='captionleb.'+format;
     a.textContent='Download '+format.toUpperCase()+' again';a.style.color='inherit';
     status.replaceChildren(a);a.click();
   }
 }catch(e){status.textContent=e.message;$('transfer').textContent=''}
 finally{controls.forEach(k=>$(k).disabled=false);$('meter').hidden=true;$('transfer').textContent=''}
}
$('autoSubtitle').onclick=()=>processVideo('ai');
$('exportVideo').onclick=()=>processVideo($('format').value);
$('ass').onclick=()=>processVideo('ass');

function showQuality(){
 const format=$('format').value,select=$('quality'),hint=$('qualityHint');
 const copy=format==='mkv'&&$('outputSize').value==='original';
 select.hidden=select.disabled=copy;
 $('copyQuality').hidden=!copy;
 if(copy){
  hint.textContent='Original video and audio are copied unchanged. Subtitles are selectable.';
  return;
 }
 const vp9=format==='webm';
 const codec=vp9?'VP9':'H.264';
 if(select.value==='lossless'){
  hint.textContent=codec+' · Lossless encoding of the rendered frames. Very large files and limited playback compatibility. Resizing, color conversion and audio encoding can still change the source.';
  return;
 }
 const crf=(vp9?{standard:28,high:22,ultra:18}:{standard:18,high:16,ultra:12})[select.value];
 const text={standard:'Smaller files for quick sharing.',high:'Balances detail and file size.',ultra:'Preserves more detail with a larger file.'};
 hint.textContent=codec+' · CRF '+crf+' · '+text[select.value];
}
for(const key of ['format','quality','outputSize'])$(key).addEventListener('change',showQuality);
showQuality();
