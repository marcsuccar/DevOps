'use strict';
function pane(id){
 for(const el of document.querySelectorAll('.pane'))el.hidden=el.id!==id;
 for(const el of document.querySelectorAll('[data-pane]'))el.setAttribute('aria-pressed',el.dataset.pane===id);
 if(id==='captions')review();
}
document.querySelectorAll('[data-pane]').forEach(el=>el.onclick=()=>{
 pane(el.dataset.pane);
 if(matchMedia('(max-width: 860px)').matches)document.querySelector('aside').scrollIntoView();
});
pane('captions');
$('openBtn').onclick=()=>$('openProject').click();
$('importBtn').onclick=()=>$('srtFile').click();
$('drop').onclick=$('replace').onclick=()=>$('videoFile').click();
$('templates').hidden=!location.pathname.startsWith('/studio/');
function ask(title,label,name=false){
 const form=$('answer'),field=$('entry'),previous=document.activeElement;
 if(!form.hidden)return Promise.resolve(false);
 $('question').textContent=title;
 $('accept').textContent=label;
 field.value='';field.hidden=!name;field.required=name;field.setAttribute('aria-label',title);
 form.hidden=false;
 (name?field:$('cancel')).focus();
 return new Promise(resolve=>{
  function finish(result){
   form.hidden=true;form.onsubmit=form.onkeydown=$('cancel').onclick=null;
   previous?.focus({preventScroll:true});resolve(result);
  }
  $('cancel').onclick=()=>finish(false);
  form.onkeydown=e=>{if(e.key==='Escape')finish(false)};
  form.onsubmit=e=>{
   e.preventDefault();
   if(name&&!field.value.trim())return field.focus();
   finish(name?field.value.trim():true);
  };
 });
}
// Only commit the new file after validation and an explicit replacement decision.
const picker=$('videoFile'),loadVideo=picker.onchange;
let selected=null,choosing=false;
function setFile(file){
 const list=new DataTransfer();
 if(file instanceof File)list.items.add(file);
 picker.files=list.files;
}
async function choose(files){
 const file=files[0];
 if(choosing||picker.disabled||!file)return;
 if(files.length!==1||!file.size||!(file.type.startsWith('video/')||/\.(mp4|mov|webm|mkv|m4v|avi)$/i.test(file.name))){
  $('status').textContent='Choose one non-empty video file.';return;
 }
 choosing=true;
 try{
  if(selected&&captions.length&&!await ask('Replace the video and clear the current subtitles?','Replace video'))return;
  if(picker.disabled)return;
  selected=file;setFile(file);
  $('desk').classList.add('loaded');
  $('filename').textContent=file.name;
  for(const key of ['transfer','aiStatus','exportStatus','status'])$(key).textContent='';
  loadVideo({target:picker});pane('captions');updatePreview();
 }finally{choosing=false}
}
picker.onchange=()=>{
 const files=[...picker.files];setFile(selected);choose(files);
};
for(const name of ['dragenter','dragover','dragleave','drop']){
 document.addEventListener(name,e=>{
  if(!Array.from(e.dataTransfer.types).includes('Files')&&name!=='drop')return;
  e.preventDefault();
  if(name==='drop'||name==='dragleave'&&!e.relatedTarget)$('stage').classList.remove('dragging');
  if(name==='drop')choose([...e.dataTransfer.files]);
  else if(name==='dragover'&&!picker.disabled){e.dataTransfer.dropEffect='copy';$('stage').classList.add('dragging')}
 });
}
video.addEventListener('error',()=>{$('status').textContent='Preview unavailable for this file. Try a browser-compatible MP4 or WebM.'});
video.onplay=()=>$('playBtn').textContent='Ⅱ';
video.onpause=()=>$('playBtn').textContent='▶';
new ResizeObserver(()=>updatePreview()).observe($('stage'));

// Let the browser handle its own transport buttons and volume slider.
video.addEventListener('click',event=>{
 const rect=video.getBoundingClientRect();
 if(event.clientY>rect.bottom-Math.min(54,rect.height*.25))return;
 event.preventDefault();
 if(video.paused)video.play().catch(()=>{$('status').textContent='Playback unavailable. Check the video format.'});
 else video.pause();
});

// Capture the visible cue at press time so a cut between press and release
// cannot jump the user to the next subtitle.
let pressedCue=null;
preview.addEventListener('pointerdown',event=>{
 if(event.isPrimary&&event.button===0)pressedCue=preview.activeCue;
});
preview.addEventListener('pointercancel',()=>pressedCue=null);
async function editVisible(cue){
 if(!cue)return;
 video.pause();
 if(document.fullscreenElement)await document.exitFullscreen().catch(()=>{});
 const index=captions.indexOf(cue);
 if(index<0)return;
 const row=$('captionList').children[index];
 if(row.hidden){
  if(!cue.text.toLowerCase().includes($('search').value.toLowerCase()))$('search').value='';
  review();
  if(row.hidden&&onlyIssues)$('issues').click();
 }
 pane('captions');
 const field=row.querySelector('textarea');
 field.focus({preventScroll:true});
 field.select();
 row.scrollIntoView({block:'center',inline:'nearest'});
}
preview.addEventListener('click',event=>{
 event.stopPropagation();
 const target=event.detail&&pressedCue||preview.activeCue;
 pressedCue=null;
 editVisible(target);
});
preview.addEventListener('keydown',event=>{
 if(event.key==='Enter'||event.key===' '){
  event.preventDefault();editVisible(preview.activeCue);
 }
});
