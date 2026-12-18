require('dotenv').config();
process.umask(0o077);
const {run,one,all,tx,fail,id,user,day,password,addUser,int,snapshot,root,media,copies}=require('./store');
const pay=require('./payments'),jobs=require('./jobs');
const express=require('express'),app=express(),crypto=require('node:crypto'),os=require('node:os'),fs=require('node:fs'),path=require('node:path');
const cookie=require('cookie'),{rateLimit}=require('express-rate-limit');
const env=process.env,port=Number(env.PORT||3000);
const origin=env.PUBLIC_ORIGIN||'http://127.0.0.1:'+port;
const secure=origin.startsWith('https://');
if(env.NODE_ENV==='production'&&!secure)throw Error('Set PUBLIC_ORIGIN to an HTTPS origin.');
const options={httpOnly:true,secure,sameSite:'lax',path:'/'};
const hash=x=>crypto.createHash('sha256').update(x).digest('hex');
const google=env.GOOGLE_CLIENT_ID&&env.GOOGLE_CLIENT_SECRET?new (require('google-auth-library').OAuth2Client)(env.GOOGLE_CLIENT_ID,env.GOOGLE_CLIENT_SECRET,origin+'/auth/callback'):null;
if(env.TRUST_PROXY==='1')app.set('trust proxy',1);
app.use(require('helmet')({contentSecurityPolicy:{directives:{'script-src':["'self'"],'media-src':["'self'",'blob:','data:'],'upgrade-insecure-requests':secure?[]:null,'frame-ancestors':["'none'"]}}}));
app.post('/stripe/webhook',express.raw({type:'application/json'}),pay.webhook);
app.use((req,res,next)=>{
 res.set('Cache-Control','private, no-store');
 if(req.method!=='GET'&&req.method!=='HEAD'&&req.get('origin')!==origin)return res.status(403).json({error:'Incorrect origin. Open '+origin});
 req.cookies=cookie.parseCookie(req.headers.cookie||'');
 next();
});
app.use('/auth',rateLimit({windowMs:600000,limit:30}));
app.use('/api/redeem',rateLimit({windowMs:60000,limit:10}));
app.use('/api/quote',rateLimit({windowMs:60000,limit:12}));
app.use('/auth/register',rateLimit({windowMs:3600000,limit:5}));
app.use(express.json({limit:'8mb'}));
function route(method){
 return (url,fn)=>app[method](url,async(req,res,next)=>{
  try{const x=await fn(req,res);if(!res.headersSent)res.json(x??{ok:true})}catch(e){next(e)}
 });
}
const get=route('get'),post=route('post');
app.use(express.static(path.resolve(__dirname,'../portal'),{index:false}));
function login(uid,res){
 user(uid);
 const key=crypto.randomBytes(32).toString('hex');
 run('INSERT INTO sessions VALUES(?,?,?)',hash(key),uid,Date.now()+day*7);
 res.cookie('studio',key,{...options,maxAge:day*7});
}
get('/auth/config',()=>({google:!!google,invite:!!env.INVITE_CODE}));
post('/auth/register',async(req,res)=>{
 if(env.INVITE_CODE&&req.body.invite!==env.INVITE_CODE)fail('An invitation code is required.');
 const email=String(req.body.email||'').trim().toLowerCase();
 login(addUser(email,await password(req.body.password)),res);
});
post('/auth/login',async(req,res)=>{
 const u=one('SELECT id,hash FROM users WHERE email=?',String(req.body.email||'').trim());
 const candidate=await password(req.body.password,u?.hash?.split(':')[0]);
 if(!u?.hash||!crypto.timingSafeEqual(Buffer.from(candidate),Buffer.from(u.hash)))fail('Incorrect credentials.',401);
 login(u.id,res);
});
post('/auth/logout',(req,res)=>{
 run('DELETE FROM sessions WHERE token=?',hash(req.cookies.studio||''));res.clearCookie('studio',options);
});
get('/auth/google',(_,res)=>{
 if(!google)fail('Google sign-in is not configured.');
 const state=id();res.cookie('oauth',state,{...options,maxAge:600000});
 res.redirect(google.generateAuthUrl({scope:['openid','email'],state,prompt:'select_account'}));
});
get('/auth/callback',async(req,res)=>{
 if(!google||!req.cookies.oauth||req.cookies.oauth!==req.query.state)fail('Invalid login state.');
 res.clearCookie('oauth',options);
 const {tokens}=await google.getToken(String(req.query.code));
 const info=(await google.verifyIdToken({idToken:tokens.id_token,audience:env.GOOGLE_CLIENT_ID})).getPayload();
 if(!info?.email_verified||!info.sub)fail('Verified Google email required.');
 const existing=one('SELECT id FROM users WHERE google=?',info.sub);
 if(!existing&&env.INVITE_CODE)fail('New Google accounts are disabled during invite-only testing.');
 const uid=existing?.id||addUser(info.email.toLowerCase(),null,info.sub);
 login(uid,res);res.redirect('/');
});
app.use((req,res,next)=>{
 const session=one('SELECT uid FROM sessions WHERE token=? AND expires>?',hash(req.cookies.studio||''),Date.now());
 if(!session)return req.path.startsWith('/api/')?res.status(401).json({error:'Sign in again.'}):res.redirect('/login.html');
 req.uid=session.uid;req.account=user(req.uid);next();
});
app.get('/',(_,res)=>res.sendFile(path.resolve(__dirname,'../portal/home.html')));
app.use('/studio',express.static(path.resolve(__dirname,'../frontend')));
get('/api/health',()=>({service:'CaptionLeb API',platform:true,alignmentConfigured:!!env.ELEVENLABS_API_KEY,transcriptionConfigured:!!env.OPENAI_API_KEY}));
get('/api/me',req=>{
 const {id,email,admin,plan,minutes,bonus,until,subscription,renew,customer}=req.account;
 return {id,email,admin,plan,minutes,bonus,until,subscribed:!!subscription,renew,customer:!!customer,billing:pay.enabled,
 plans:all('SELECT * FROM plans ORDER BY cents'),checkout:one('SELECT url FROM checkouts WHERE uid=? AND expires>?',id,Date.now())?.url,
 items:all('SELECT id,name,kind,created FROM items WHERE uid=? ORDER BY created DESC',id),
 jobs:all('SELECT id,kind,name,status,error,minutes,created,expires,result IS NOT NULL AS ready FROM jobs WHERE uid=? ORDER BY created DESC LIMIT 100',id),
 entries:all('SELECT * FROM entries WHERE uid=? ORDER BY created DESC LIMIT 100',id),
 invoices:all('SELECT * FROM invoices WHERE uid=? ORDER BY created DESC',id)};
});
post('/api/checkout',req=>pay.checkout(req.account,String(req.body.plan),origin));
post('/api/portal',req=>pay.portal(req.account,origin));
post('/api/renew',req=>pay.renewal(req.account,req.body.renew===true));
// SQLite NOCASE is ASCII-only. Compare normalized Unicode within an account.
const projectKey=name=>name.normalize('NFKC').trim().replace(/\s+/gu,' ').toLowerCase();
const revision=item=>hash(JSON.stringify([item.name,item.data]));
// The project directory is outside transient job storage and all static routes.
const originals=path.join(root,'projects');
fs.mkdirSync(originals,{recursive:true,mode:0o700});
run('CREATE TABLE IF NOT EXISTS project_video(item TEXT PRIMARY KEY REFERENCES items(id) ON DELETE CASCADE, file TEXT NOT NULL, name TEXT NOT NULL, mime TEXT NOT NULL, bytes INTEGER NOT NULL)');
const findVideo=(uid,key)=>one("SELECT v.* FROM project_video v JOIN items i ON i.id=v.item WHERE i.uid=? AND i.kind='project' AND v.item=?",uid,key);
const videoInfo=v=>v?{name:v.name,type:v.mime,size:v.bytes}:null;
function savedPath(v){
 if(!v||!fs.existsSync(path.join(originals,v.file)))fail('Saved video unavailable. Reconnect your original file.',404);
 return path.join(originals,v.file);
}
app.get('/api/items/:id/video',(req,res,next)=>{
 try{
  const v=findVideo(req.uid,req.params.id);
  const file=savedPath(v);
  res.type(v.mime).set('Cache-Control','private, no-store');
  res.sendFile(file,{cacheControl:false});
 }catch(e){next(e)}
});
post('/api/items/:id/upload',async req=>{
 const v=findVideo(req.uid,req.params.id);
 const transfer=await uploads.fromSaved(savedPath(v),v.bytes,req.uid);
 if(!transfer)fail('Upload quota reached. Try later.',429);
 return transfer;
});
post('/api/items',req=>{
 let moved;
 try{
 const result=tx(()=>{
 const {kind,data,id:key,revision:expected}=req.body;
 const name=String(req.body.name||'').trim();
 if(!['project','brand'].includes(kind)||!name||name.length>100||!data?.settings||!Array.isArray(data.captions))fail('Invalid project.');
 const encoded=JSON.stringify(data);
 if(key!=null){
  if(kind!=='project'||typeof key!=='string')fail('Invalid project.');
  const current=one("SELECT name,data FROM items WHERE id=? AND uid=? AND kind='project'",key,req.uid);
  if(!current)fail('Project unavailable. Use Files → Save as to keep your edits.',404);
  if(expected!==revision(current))fail('Another tab saved changes. Use Files → Save as to keep your version.',409);
  if(current.name!==name)fail('Use Save as to create a differently named project.',409);
  run('UPDATE items SET data=? WHERE id=? AND uid=?',encoded,key,req.uid);
 }else{
  if(kind==='project'&&all("SELECT name FROM items WHERE uid=? AND kind='project'",req.uid)
     .some(item=>projectKey(item.name)===projectKey(name)))
   fail('A project with this name already exists. Choose a different name or open the saved project.',409);
  if(one('SELECT count(*) n FROM items WHERE uid=?',req.uid).n>=250)fail('Remove some saved items first.');
 }
 const itemId=key??id();
 if(key==null)run('INSERT INTO items VALUES(?,?,?,?,?,?)',itemId,req.uid,kind,name,encoded,Date.now());
 let v=findVideo(req.uid,itemId);
 if(kind==='project'&&v&&req.body.uploadId&&!fs.existsSync(path.join(originals,v.file))){
  run('DELETE FROM project_video WHERE item=?',itemId);v=null;
 }
 if(kind==='project'&&!v){
  if(req.body.uploadId){
   const entry=uploads.entry(req.body.uploadId,req.uid);
   if(!entry)fail('Video upload incomplete. Retry saving.',409);
   const usage=one('SELECT coalesce(sum(bytes),0) n FROM (SELECT v.file,v.bytes FROM project_video v JOIN items i ON v.item=i.id WHERE i.uid=? GROUP BY v.file)',req.uid).n;
   if(usage+entry.size>Number(env.STORAGE_GB||20)*1024**3)fail('Saved video storage limit reached.',413);
   const mime=['video/mp4','video/webm','video/quicktime','video/x-matroska','video/x-msvideo'].includes(req.body.videoType)?req.body.videoType:'application/octet-stream';
   v={file:id(),name:String(req.body.videoName||'video').slice(0,255),mime,bytes:entry.size};
   const dest=path.join(originals,v.file);
   fs.renameSync(entry.path,dest);
   moved={dest,source:entry.path};
  }else if(req.body.copyFrom){
   v=findVideo(req.uid,req.body.copyFrom);
   savedPath(v);
  }
  if(v)run('INSERT INTO project_video VALUES(?,?,?,?,?)',itemId,v.file,v.name,v.mime,v.bytes);
 }else if(req.body.uploadId||req.body.copyFrom)fail('Create a separate project for a new video.',409);
 return {id:itemId,name,revision:revision({name,data:encoded}),video:videoInfo(v)};
 });
 if(moved)uploads.consume(req.body.uploadId);
 return result;
 }catch(e){
  if(moved)fs.renameSync(moved.dest,moved.source);
  throw e;
 }
});
get('/api/items/:id',req=>{
 const item=one('SELECT * FROM items WHERE uid=? AND id=?',req.uid,req.params.id);
 if(!item)fail('Project unavailable.',404);
 const v=findVideo(req.uid,item.id);
 return {...item,revision:revision(item),data:JSON.parse(item.data),video:videoInfo(v),missing:!!v&&!fs.existsSync(path.join(originals,v.file))};
});
post('/api/remove',req=>{
 const orphan=tx(()=>{
  const key=String(req.body.id),v=findVideo(req.uid,key);
  run('DELETE FROM items WHERE uid=? AND id=?',req.uid,key);
  return v&&!one('SELECT 1 FROM project_video WHERE file=?',v.file)?v.file:null;
 });
 if(orphan)fs.rmSync(path.join(originals,orphan),{force:true});
});
post('/api/redeem',req=>tx(()=>{
 const code=String(req.body.code).toUpperCase().trim();
 const p=one('SELECT * FROM promos WHERE code=? AND remaining>0 AND expires>?',code,Date.now());
 if(!p||!run('INSERT OR IGNORE INTO uses VALUES(?,?)',code,req.uid).changes)fail('Invalid, expired or previously redeemed code.');
 run('UPDATE promos SET remaining=remaining-1 WHERE code=?',code);
 run('UPDATE users SET bonus=bonus+? WHERE id=?',p.minutes,req.uid);
 run('INSERT INTO entries VALUES(?,?,?,?)',req.uid,p.minutes,'Promotion '+code,Date.now());
}));
app.use('/api/admin',(req,res,next)=>req.account.admin?next():res.sendStatus(403));
get('/api/admin',req=>{
 const month=String(req.query.month||new Date().toISOString().slice(0,7));
 if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(month))fail('Invalid month.');
 const from=Date.parse(month+'-01T00:00:00Z'),d=new Date(from),to=d.setUTCMonth(d.getUTCMonth()+1);
 run("UPDATE users SET plan='Expired',minutes=0,until=0 WHERE until>0 AND until<=?",Date.now());
 const disk=fs.statfsSync(root);
 return {month,uptime:process.uptime(),memory:process.memoryUsage().rss,load:os.loadavg()[0],free:disk.bavail*disk.bsize,
 storage:fs.readdirSync(originals).reduce((n,f)=>n+fs.statSync(path.join(originals,f)).size,0)+fs.readdirSync(media).reduce((n,f)=>n+fs.statSync(path.join(media,f)).size,0),
 backups:fs.readdirSync(copies).filter(f=>f.endsWith('.db')).sort(),
 revenue:one('SELECT coalesce(sum(paid),0) n FROM invoices WHERE created>=? AND created<?',from,to).n,
 users:all(`SELECT u.id,u.email,u.admin,u.blocked,u.plan,u.minutes,u.bonus,u.until,u.renew,u.subscription IS NOT NULL AS linked,
 coalesce(sum(CASE WHEN m.metric='alignment' THEN m.usd ELSE 0 END),0) eleven,
 coalesce(sum(CASE WHEN m.metric!='alignment' THEN m.usd ELSE 0 END),0) openai
 FROM users u LEFT JOIN usage m ON u.id=m.uid AND m.created>=? AND m.created<? GROUP BY u.id ORDER BY u.created DESC`,from,to),
 bills:all('SELECT * FROM bills WHERE month=?',month),promos:all('SELECT * FROM promos ORDER BY expires DESC'),
 jobs:all("SELECT email,kind,status,error,j.created FROM jobs j JOIN users u ON u.id=j.uid WHERE j.status!='complete' ORDER BY j.created DESC LIMIT 100"),
 audit:all('SELECT * FROM audit ORDER BY created DESC LIMIT 50')};
});
post('/api/admin',async req=>{
 const b=req.body,action=b.action,target=String(b.target||'');
 const u=one('SELECT * FROM users WHERE id=?',target);
 if(['credits','block','renew','grant'].includes(action)&&!u)fail('Unknown customer.');
 if(action==='renew')await pay.renewal(u,b.renew===true);
 else if(action==='backup')await snapshot();
 else tx(()=>{
 switch(action){
 case 'grant':{
  if(u.subscription)fail('Manage this subscription through Stripe.');
  const p=one('SELECT * FROM plans WHERE name=?',String(b.plan));
  if(!p)fail('Choose a plan.');
  run('UPDATE users SET plan=?,minutes=?,until=? WHERE id=?',p.name,p.minutes,Date.now()+30*day,target);
  run('INSERT INTO entries VALUES(?,?,?,?)',target,p.minutes,'30-day manual plan reset',Date.now());break;
 }
 case 'block':
  if(u.admin)fail('Cannot suspend an administrator.');
  run('UPDATE users SET blocked=1-blocked WHERE id=?',target);run('DELETE FROM sessions WHERE uid=?',target);break;
 case 'credits':{
  const delta=int(b.amount,-100000,100000);
  if(u.bonus+u.minutes+delta<0)fail('Balance cannot become negative.');
  run('UPDATE users SET bonus=?,minutes=? WHERE id=?',Math.max(0,u.bonus+delta),u.minutes+Math.min(0,u.bonus+delta),target);
  run('INSERT INTO entries VALUES(?,?,?,?)',target,delta,'Admin adjustment',Date.now());break;
 }
 case 'plan':
  if(!run('UPDATE plans SET cents=?,minutes=? WHERE name=?',target==='Trial'?0:int(b.cents,50,1000000),int(b.minutes,1,100000),target).changes)fail('Unknown plan.');break;
 case 'promo':
  if(!/^[A-Z0-9_-]{3,30}$/.test(target)||!run('INSERT OR IGNORE INTO promos VALUES(?,?,?,?)',target,int(b.minutes,1,10000),int(b.uses,1,100000),Date.now()+int(b.days,1,730)*day).changes)fail('Use a new uppercase code of 3–30 characters.');break;
 case 'bill':
  if(!['OpenAI','ElevenLabs'].includes(target)||!/^\d{4}-(0[1-9]|1[0-2])$/.test(b.month))fail('Invalid provider or month.');
  run('INSERT OR REPLACE INTO bills VALUES(?,?,?)',b.month,target,int(b.cents,0,100000000));break;
 default:fail('Unknown action.');
 }
 });
 run('INSERT INTO audit VALUES(?,?,?,?)',req.uid,action,target,Date.now());
});
app.use('/api/queue',rateLimit({windowMs:60000,limit:12}));
const uploads=jobs.register(app,post,get);
app.use((e,req,res,next)=>{
 if(res.headersSent)return next(e);
 if(!e.publicStatus)console.error('Request error',e.name,e.code);
 res.status(e.publicStatus||500).json({error:e.publicStatus?e.message:'Request failed. Check service configuration and retry.'});
});
module.exports=app;
if(require.main===module){
 jobs.start();
 const backup=()=>snapshot().catch(e=>console.error('Backup failed',e.code));
 backup();setInterval(backup,day).unref();
 app.listen(port,env.HOST||'127.0.0.1',()=>console.log('CaptionLeb '+origin));
}
