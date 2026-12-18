// Startup helper for a local Windows installation of CaptionLeb Studio.
const fs = require('node:fs');
const { spawn, spawnSync } = require('node:child_process');
const path = require('node:path');
process.chdir(__dirname);
if (!fs.existsSync('.env')) fs.copyFileSync('.env.example', '.env', fs.constants.COPYFILE_EXCL);
require('dotenv').config();
const port = Number(process.env.PORT || 3000);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw Error('Set PORT in .env to an integer from 1 to 65535.');
const origin = 'http://127.0.0.1:' + port;
// Force local-only settings in this process without rewriting the user's .env.
Object.assign(process.env, {HOST:'127.0.0.1', PUBLIC_ORIGIN:origin, TRUST_PROXY:'0', NODE_ENV:'development', DATA_DIR:path.resolve(process.env.DATA_DIR||'private')});
const app = require('./backend/platform');
const jobs = require('./backend/jobs');
const store = require('./backend/store');
async function createOwner(){
  const readline = require('node:readline/promises');
  const { Writable }=require('node:stream');
  let hidden=false;
  const output=new Writable({write(chunk,enc,done){if(!hidden)process.stdout.write(chunk);done()}});
  const prompt=readline.createInterface({input:process.stdin,output,terminal:true});
  try {
    const email=(await prompt.question('New owner email (use an unregistered address): ')).trim().toLowerCase();
    process.stdout.write('New password (12-200 characters, hidden): ');
    hidden=true;
    const secret=(await prompt.question('')).trim();
    process.stdout.write('\nRepeat password (hidden): ');
    const confirm=(await prompt.question('')).trim();
    process.stdout.write('\n');
    if(secret!==confirm)throw Error('Passwords do not match.');
    store.addUser(email,await store.password(secret),null,1);
    console.log('Owner created. Sign in with the address and password you chose.');
  }finally{prompt.close()}
}
async function start(){
  if(process.argv.includes('--owner'))await createOwner();
  const server=app.listen(port,'127.0.0.1',()=>{
    jobs.start();
    const backup=()=>store.snapshot().catch(e=>console.error('Database backup failed', e.code));
    backup();setInterval(backup,store.day).unref();
    const mediaOK=['ffmpeg','ffprobe'].every(bin=>spawnSync(bin,['-version'],{stdio:'ignore'}).status===0);
    if(!mediaOK)console.warn('Video tools unavailable. You can still try login, manual editing and the API.');
    console.log('CaptionLeb is running at '+origin+'/');

    console.log('Keep this window open. Press Ctrl+C to stop.');
    if(process.platform==='win32'){
      const browser=spawn('rundll32.exe',['url.dll,FileProtocolHandler',origin+'/'],{detached:true,stdio:'ignore'});
      browser.on('error',()=>console.log('Open the address above in your browser.'));
      browser.unref();
    }
  });
  server.on('error',e=>{
    console.error(e.code==='EADDRINUSE'?'Port already in use. Close the other server or edit PORT in captionleb-ai/.env and reopen.':e.message);
    process.exitCode=1;
  });
}
start().catch(e=>{console.error(e.message);process.exitCode=1});
