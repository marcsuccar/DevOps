const {media,run,one,all,tx,fail,id,user,day}=require('./store');
const fs=require('node:fs'),path=require('node:path');
const exec=require('node:util').promisify(require('node:child_process').execFile);
process.env.STUDIO_MEDIA=media;
const engine=require('./server');
const {randomUUID}=require('node:crypto');
const rates={audio:Number(process.env.AUDIO_PER_MINUTE||.0045)/60,
 alignment:Number(process.env.ALIGN_PER_HOUR||.22)/3600,
 input:Number(process.env.INPUT_PER_MILLION||8)/1e6,
 output:Number(process.env.OUTPUT_PER_MILLION||40)/1e6};
const ttl=Number(process.env.RETENTION_HOURS||24)*3600000;
const cost=seconds=>Math.ceil(seconds/60);
function syncQuote(body,duration){
 if(!process.env.ELEVENLABS_API_KEY)fail('ElevenLabs is unavailable.');
 try{return {seconds:require('./resync').plan(body,duration).seconds,minutes:0}}catch(e){fail(e.message)}
}
async function measure(entry){
 if(entry.seconds)return entry.seconds;
 try{
  const {stdout}=await exec('ffprobe',['-v','error','-protocol_whitelist','file,pipe','-format_whitelist','mov,matroska,webm,ogg,avi,mpegts','-show_entries','format=duration:stream=codec_type,duration','-of','json',entry.path],{timeout:30000});
  const data=JSON.parse(stdout);
  const seconds=Math.max(Number(data.format.duration)||0,...data.streams.map(s=>Number(s.duration)||0));
  if(!data.streams.some(s=>s.codec_type==='video')||!Number.isFinite(seconds)||seconds<=0)throw Error();
  entry.seconds=seconds;return seconds;
 }catch{fail('Could not measure the video. Try MP4, MOV, WebM or MKV.')}
}
function enqueue(uid,kind,source,body,minutes){
 const key=id();
 if(!Number.isSafeInteger(minutes)||minutes<0)fail('Invalid allowance.');
 tx(()=>{
  const u=user(uid);
  if(one("SELECT count(*) n FROM jobs WHERE uid=? AND status IN ('queued','running')",uid).n>=3)fail('Three jobs are already pending.',429);
  if(one("SELECT count(*) n FROM jobs WHERE uid=? AND created>?",uid,Date.now()-day).n>=Number(process.env.JOBS_PER_DAY||100))fail('Daily job limit reached.',429);
  if(minutes>u.minutes+u.bonus)fail('Insufficient minutes. Check your plan.',402);
  const extra=Math.max(0,minutes-u.minutes);
  run('UPDATE users SET minutes=minutes-?,bonus=bonus-? WHERE id=?',minutes-extra,extra,uid);
  if(minutes)run('INSERT INTO entries VALUES(?,?,?,?)',uid,-minutes,'AI generation reserved',Date.now());
  const name=String(body.name||'Caption edit').slice(0,160);
  run("INSERT INTO jobs(id,uid,kind,name,status,source,options,minutes,bonus,period,created) VALUES(?,?,?,?,'queued',?,?,?,?,?,?)",key,uid,kind,name,source,JSON.stringify(body),minutes,extra,u.until,Date.now());
 });
 return {job:key};
}
function finish(job,error,result){
 tx(()=>{
 const now=Date.now();
 if(!run("UPDATE jobs SET status=?,error=?,result=?,options=NULL,finished=?,expires=? WHERE id=? AND status IN ('queued','running')",error?'failed':'complete',error||null,result?JSON.stringify(result):null,now,now+ttl,job.id).changes)return;
 if(error&&job.minutes){
   const u=one('SELECT until FROM users WHERE id=?',job.uid);
   const refunded=u.until===job.period&&(!u.until||u.until>now)?job.minutes-job.bonus:0;
   run('UPDATE users SET minutes=minutes+?,bonus=bonus+? WHERE id=?',refunded,job.minutes-refunded,job.uid);
   run("INSERT INTO entries VALUES(?,?,'Failed job refund',?)",job.uid,job.minutes,now);
 }
 });
 if(job.source)fs.rmSync(path.join(media,job.source),{force:true});
}
let busy=false;
async function work(){
 if(busy)return;
 const job=one("SELECT * FROM jobs WHERE status='queued' ORDER BY created LIMIT 1");
 if(!job)return;
 busy=true;
 try{
  run("UPDATE jobs SET status='running' WHERE id=?",job.id);
  user(job.uid);
  const req={background:true,body:JSON.parse(job.options),file:job.source?{path:path.join(media,job.source),mimetype:'application/octet-stream'}:null,
    meter(metric,n){run('INSERT INTO usage VALUES(?,?,?,?,?,?)',job.uid,job.id,metric,n,rates[metric]*n,Date.now())}};
  let code=200,output;
  const res={status(n){code=n;return this},json(x){if(code<400)output=x},
   download(file,name,cb){
    const target=randomUUID();
    fs.renameSync(file,path.join(media,target));output={file:target,name};cb();
   }};
  await engine[job.kind==='render'?'renderVideo':job.kind](req,res);
  if(!output)throw Error();
  finish(job,null,output);
 }catch(e){finish(job,job.kind==='resync'?'Sync failed. Check the audio, spoken words and ElevenLabs access. Your timing was kept.':job.kind==='render'?'Rendering failed. Check source, captions, format and available space.':'AI job failed. Check audio, account access and API limits.')}
 finally{busy=false}
}
function purge(){
 const now=Date.now();
 for(const j of all('SELECT id,result FROM jobs WHERE result IS NOT NULL AND expires<=?',now)){
  const result=JSON.parse(j.result);
  if(result.file)fs.rmSync(path.join(media,result.file),{force:true});
  run('UPDATE jobs SET result=NULL WHERE id=?',j.id);
 }
 run('DELETE FROM sessions WHERE expires<?',now);
}
function start(){
 for(const j of all("SELECT * FROM jobs WHERE status='running'"))finish(j,'Processing interrupted. Please retry.');
 const kept=new Set(all("SELECT source FROM jobs WHERE status='queued'").map(j=>j.source));
 for(const j of all('SELECT result FROM jobs WHERE result IS NOT NULL'))kept.add(JSON.parse(j.result).file);
 for(const name of fs.readdirSync(media))if(!kept.has(name))fs.rmSync(path.join(media,name),{force:true});
 purge();setInterval(purge,60000).unref();setInterval(work,500).unref();
}
function register(app,post,get){
 const limit=Number(process.env.STORAGE_GB||20)*1024**3;
 const uploads=require('./uploads')(app,media,limit,limit);
 const entry=req=>uploads.entry(req.body.uploadId,req.uid)||fail('Upload incomplete or expired.');
 post('/api/quote',async req=>{
  const seconds=await measure(entry(req)),u=user(req.uid);
  if(req.body.kind==='resync')return syncQuote(req.body,seconds);
  return {seconds,minutes:cost(seconds),balance:u.minutes+u.bonus};
 });
 post('/api/queue',async req=>{
  const kind=req.body.kind;
  if(!['render','transcribe','edit','resync'].includes(kind))fail('Unknown action.');
  if(['edit','transcribe'].includes(kind)&&!process.env.OPENAI_API_KEY)fail('OpenAI is not configured.');
  if(kind==='edit'){
    if(one("SELECT count(*) n FROM jobs WHERE uid=? AND kind='edit' AND created>?",req.uid,Date.now()-day).n>=Number(process.env.EDITS_PER_DAY||10))fail('Daily AI edit limit reached.',429);
    if(!Array.isArray(req.body.captions)||req.body.captions.length>600||JSON.stringify(req.body).length>120000)fail('Edit up to 600 lines and 120,000 characters at once.');
    return enqueue(req.uid,kind,null,req.body,0);
  }
  if(kind==='transcribe'&&JSON.stringify(req.body).length>16000)fail('Shorten instructions or vocabulary.');
  const e=entry(req);
  const duration=await measure(e);
  if(kind==='resync')syncQuote(req.body,duration);
  const minutes=kind==='transcribe'?cost(duration):0;
  req.body.verifiedDuration=duration;
  if(entry(req)!==e||minutes!==req.body.confirmed)fail('Confirm the measured minutes first.');
  const result=enqueue(req.uid,kind,req.body.uploadId,req.body,minutes);
  uploads.consume(req.body.uploadId);
  return result;
 });
 get('/api/jobs/:id',req=>{
  const j=one('SELECT status,error,result FROM jobs WHERE uid=? AND id=?',req.uid,req.params.id);
  if(!j)fail('Job unavailable.',404);
  const data=JSON.parse(j.result);
  return {status:j.status,error:j.error,result:data?.file?{url:'/api/file/'+req.params.id}:data};
 });
 app.get('/api/file/:id',(req,res)=>{
  const j=one('SELECT result FROM jobs WHERE uid=? AND id=? AND expires>?',req.uid,req.params.id,Date.now());
  const data=j&&JSON.parse(j.result);
  if(!data?.file)return res.sendStatus(404);
  res.download(path.join(media,data.file),data.name);
 });
 return uploads;
}
module.exports={register,start,purge,cost,enqueue,work,finish};
