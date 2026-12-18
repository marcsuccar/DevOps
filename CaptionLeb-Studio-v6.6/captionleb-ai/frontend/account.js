'use strict';
const platform=location.pathname.startsWith('/studio/');
async function send(url,body){
 return (await request(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})).json();
}
async function account(){
 const data=await (await request('/api/me')).json();
 $('balance').textContent=data.plan+' · '+(data.minutes+data.bonus)+' min';
 const select=$('brands');
 select.replaceChildren(new Option('Apply a brand template',''));
 for(const item of data.items)if(item.kind==='brand')select.add(new Option(item.name,item.id));
 return data;
}
function applySettings(settings){
 for(const k of projectFields){
  const v=settings?.[k],el=$(k);
  if(typeof v==='string'&&(el.tagName!=='SELECT'||[...el.options].some(o=>o.value===v)))el.value=v;
 }
 $('outputSize').dispatchEvent(new Event('change'));
}
let activeProject=null;
let saving=false;
function setProject(item){
 activeProject=item?{id:item.id,name:item.name,revision:item.revision,video:item.missing?null:item.video}:null;
 $('projectName').textContent=$('projectName').title=item?.name||'';
 $('fileProject').textContent=item?'Current project · '+item.name:'';
 if(platform){
  const url=new URL(location.href);
  url.searchParams.delete('job');
  if(item)url.searchParams.set('item',item.id);else url.searchParams.delete('item');
  history.replaceState(null,'',url);
 }
}
async function openSaved(key){
 const item=await (await request('/api/items/'+encodeURIComponent(key))).json();
 if(item.kind==='project'){
   await restoreProject(item.data,item);
 }else applySettings(item.data.settings);
}
async function storeItem(kind,copy=false){
 if(saving)return;
 saving=true;
 const project=kind==='project',source=activeProject;
 const target=project&&!copy?source:null;
 const controls=['saveCloud','saveAs','saveBrand'];
 controls.forEach(k=>$(k).disabled=true);
 try{
  const name=target?.name||await ask(project?(copy?'Save as':'Project name'):'Template name','Save',true);
  if(!name||source!==activeProject)return;
  if(project&&$('videoFile').disabled)throw Error('Wait for processing to finish, then save.');
  const current=selected;
  const media={};
  if(project){
   for(const id of ['videoFile','openProject','autoSubtitle','editAI','exportVideo','ass']){$(id).disabled=true;controls.push(id)}
   if(current&&!target?.video){
    if(source?.video)media.copyFrom=source.id;
    else if(current.url)media.copyFrom=current.projectId;
    else{
     $('cloudStatus').textContent='Saving original video…';
     media.uploadId=await upload(current);
     pending.set(current,media.uploadId);
     media.videoName=current.name;media.videoType=current.type;
    }
   }
  }
  const settings=Object.fromEntries(fields.filter(k=>!['format','quality','customW','customH','outputSize','wordsPerCue'].includes(k)).map(k=>[k,$(k).value]));
  const data=project?projectData():{version:5,captions:[],settings};
  $('cloudStatus').textContent='Saving…';
  const saved=await send('/api/items',{...target,name,kind,data,...media});
  if(media.uploadId)pending.delete(current);
  if(project&&source===activeProject){
   if(current&&!saved.video)throw Error('Video was not saved. Update and restart the server.');
   setProject(saved);
   if(current?.url){
    current.projectId=saved.id;
    current.url='/api/items/'+saved.id+'/video';
   }
  }
  $('cloudStatus').textContent='Saved '+name+(project?(saved.video?' · Video included':' · No video attached'):'');
  if(!project)await account();
 }catch(e){$('cloudStatus').textContent=e.message}
 finally{
  if(project&&controls.includes('videoFile')){$('meter').hidden=true;$('transfer').textContent=''}
  saving=false;controls.forEach(k=>$(k).disabled=false);
 }
}
async function submitJob(body,status){
 const {job}=await send('/api/queue',body);
 account().catch(()=>{});
 while(true){
  const data=await (await request('/api/jobs/'+job)).json();
  if(data.status==='failed'){account().catch(()=>{});throw Error(data.error)}
  if(data.status==='complete'){
   if(!data.result)throw Error('Result expired.');
   return data.result;
  }
  status.textContent=(data.status==='queued'?'Queued':'Processing')+' · You can return through Video history.';
  await new Promise(resolve=>setTimeout(resolve,1500));
 }
}
async function videoJob(form,file,ai,status){
 const body={...Object.fromEntries(form),kind:ai?'transcribe':'render',name:file.name,confirmed:0};
 if(ai){
   const q=await send('/api/quote',{uploadId:body.uploadId});
   if(q.minutes>q.balance){pending.set(file,body.uploadId);throw Error('Need '+q.minutes+' minutes. You have '+q.balance+'. See Plans & billing.')}
   status.textContent='Awaiting confirmation';
   if(!await ask(toTime(q.seconds).split(',')[0]+' · Use '+q.minutes+' min? '+(q.balance-q.minutes)+' min remaining. Partial minutes round up. Failed jobs are refunded.','Generate')){
     pending.set(file,body.uploadId);throw Error('Cancelled. No minutes charged.');
   }
   body.confirmed=q.minutes;
 }
 return submitJob(body,status);
}
if(platform){
 document.getElementById("restore").hidden=true;
 $('workspace').hidden=false;
 $('saveAs').hidden=false;
 $('saveAs').onclick=()=>storeItem('project',true);
 $('saveCloud').disabled=$('saveAs').disabled=true;
 $('saveCloud').onclick=()=>storeItem('project');$('saveBrand').onclick=()=>storeItem('brand');
 $('brands').onchange=e=>{if(e.target.value)openSaved(e.target.value).catch(err=>$('cloudStatus').textContent=err.message)};
 (async()=>{
  await account();
  const params=new URLSearchParams(location.search);
  if(params.has('item')){ $('cloudStatus').textContent='Loading project…';await openSaved(params.get('item')); }
  if(params.has('job')){
    const j=await (await request('/api/jobs/'+encodeURIComponent(params.get('job')))).json();
    if(!j.result?.captions)throw Error('Captions unavailable.');
    captions=j.result.captions;renderRows();updatePreview();
    $('cloudStatus').textContent='Captions loaded. Select the original video to preview.';
  }
 })().catch(e=>$('cloudStatus').textContent=e.message).finally(()=>{$('saveCloud').disabled=$('saveAs').disabled=false});
}
