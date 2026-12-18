require("dotenv").config();
process.umask(0o077);
const {DatabaseSync,backup}=require('node:sqlite');
const fs=require('node:fs'),path=require('node:path');
const crypto=require('node:crypto');
const scrypt=require('node:util').promisify(crypto.scrypt);
const root=path.resolve(process.env.DATA_DIR||'private');
const media=path.join(root,'media');
const copies=path.join(root,'backups');
for(const dir of [root,media,copies])fs.mkdirSync(dir,{recursive:true,mode:0o700});
const db=new DatabaseSync(path.join(root,'studio.db'));
const run=(q,...v)=>db.prepare(q).run(...v);
const one=(q,...v)=>db.prepare(q).get(...v);
const all=(q,...v)=>db.prepare(q).all(...v);
function tx(fn){
 db.exec('BEGIN IMMEDIATE');
 try{const x=fn();db.exec('COMMIT');return x}
 catch(e){db.exec('ROLLBACK');throw e}
}
const fail=(msg,status=400)=>{throw Object.assign(Error(msg),{publicStatus:status})};
const id=()=>crypto.randomUUID();
const day=86400000;
db.exec(`
PRAGMA journal_mode=WAL;
PRAGMA busy_timeout=5000;
PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS plans(name TEXT PRIMARY KEY, cents INTEGER, minutes INTEGER);
INSERT OR IGNORE INTO plans VALUES ('Trial',0,3),('Starter',599,30),('Creator',999,60),('Professional',1999,150),('Business',3499,300),('Agency',5999,600);
CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY,email TEXT UNIQUE COLLATE NOCASE,hash TEXT,google TEXT UNIQUE,admin INTEGER DEFAULT 0,blocked INTEGER DEFAULT 0,plan TEXT DEFAULT 'Trial',minutes INTEGER DEFAULT 0,bonus INTEGER DEFAULT 0,until INTEGER DEFAULT 0,customer TEXT UNIQUE,subscription TEXT,renew INTEGER DEFAULT 0,created INTEGER);
CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,uid TEXT,expires INTEGER);
CREATE TABLE IF NOT EXISTS items(id TEXT PRIMARY KEY,uid TEXT,kind TEXT,name TEXT,data TEXT,created INTEGER);
CREATE TABLE IF NOT EXISTS jobs(id TEXT PRIMARY KEY,uid TEXT,kind TEXT,name TEXT,status TEXT,source TEXT,options TEXT,result TEXT,error TEXT,minutes INTEGER,bonus INTEGER,period INTEGER,created INTEGER,finished INTEGER,expires INTEGER);
CREATE INDEX IF NOT EXISTS jobs_user ON jobs(uid,created);
CREATE TABLE IF NOT EXISTS entries(uid TEXT,amount INTEGER,reason TEXT,created INTEGER);
CREATE TABLE IF NOT EXISTS promos(code TEXT PRIMARY KEY,minutes INTEGER,remaining INTEGER,expires INTEGER);
CREATE TABLE IF NOT EXISTS uses(code TEXT,uid TEXT,PRIMARY KEY(code,uid));
CREATE TABLE IF NOT EXISTS invoices(id TEXT PRIMARY KEY,uid TEXT,paid INTEGER,created INTEGER,url TEXT,plan TEXT);
CREATE TABLE IF NOT EXISTS usage(uid TEXT,job TEXT,metric TEXT,amount REAL,usd REAL,created INTEGER);
CREATE TABLE IF NOT EXISTS bills(month TEXT,provider TEXT,cents INTEGER,PRIMARY KEY(month,provider));
CREATE TABLE IF NOT EXISTS checkouts(uid TEXT PRIMARY KEY,expires INTEGER,url TEXT);
CREATE TABLE IF NOT EXISTS audit(actor TEXT,action TEXT,subject TEXT,created INTEGER);
`);
async function password(p,salt=crypto.randomBytes(16).toString('hex')){
 if(typeof p!=='string'||p.length<12||p.length>200)fail('Use 12 to 200 characters.');
 const key=await scrypt(p,salt,64,{N:32768,r:8,p:3,maxmem:67108864});
 return salt+':'+key.toString('hex');
}
function addUser(email,hash,google=null,admin=0){
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254)fail('Enter a valid email address.');
 const uid=id();
 return tx(()=>{
 if(one('SELECT id FROM users WHERE email=?',email))fail('Email in use. Sign in with your original method.',409);
 run("INSERT INTO users(id,email,hash,google,admin,created,minutes) VALUES(?,?,?,?,?,?,(SELECT minutes FROM plans WHERE name='Trial'))",uid,email,hash,google,admin,Date.now());
 return uid;
 });
}
function user(uid){
 const u=one('SELECT * FROM users WHERE id=?',uid);
 if(!u||u.blocked)fail('Sign in to continue.',401);
 if(u.until&&u.until<=Date.now()){
   run("UPDATE users SET plan='Expired',minutes=0,until=0 WHERE id=?",uid);
   u.plan='Expired';u.minutes=u.until=0;
 }
 return u;
}
function int(n,min,max){
 if(!Number.isSafeInteger(n)||n<min||n>max)fail('Value outside allowed range.');
 return n;
}
let copying;
async function snapshot(){
 if(copying)return copying;
 const file=path.join(copies,'studio-'+Date.now()+'.db');
 copying=backup(db,file+'.partial').then(()=>{
   fs.renameSync(file+'.partial',file);
   for(const name of fs.readdirSync(copies).filter(n=>/^studio-\d+\.db$/.test(n)).sort().slice(0,-7))fs.unlinkSync(path.join(copies,name));
 }).finally(()=>{copying=null});
 return copying;
}
module.exports={root,media,copies,run,one,all,tx,fail,id,day,password,addUser,user,int,snapshot};
if(require.main===module){
 (async()=>{
 if(process.argv[2]==='backup')return snapshot();
 const email=String(process.argv[2]||'').trim().toLowerCase();
 const secret=fs.readFileSync(0,'utf8').trim();
 addUser(email,await password(secret),null,1);
 console.log('Administrator created');
 })().catch(e=>{console.error(e.message);process.exitCode=1});
}
