const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
test('Google OAuth rejects a state mismatch and creates one account for a verified subject',async t=>{
 process.env.DATA_DIR=fs.mkdtempSync(path.join(os.tmpdir(),'google-test-'));
 process.env.PUBLIC_ORIGIN='http://127.0.0.1:3000';
 process.env.GOOGLE_CLIENT_ID='mock';process.env.GOOGLE_CLIENT_SECRET='mock';
 process.env.INVITE_CODE='';process.env.NODE_ENV='test';
 const {OAuth2Client}=require('google-auth-library');
 t.mock.method(OAuth2Client.prototype,'getToken',async()=>({tokens:{id_token:'id'}}));
 t.mock.method(OAuth2Client.prototype,'verifyIdToken',async({audience})=>{
  assert.equal(audience,'mock');
  return {getPayload:()=>({sub:'local-subject',email_verified:true,email:'google@example.test'})};
 });
 const server=require('../backend/platform').listen(0,'127.0.0.1');
 t.after(()=>{server.close();fs.rmSync(process.env.DATA_DIR,{force:true,recursive:true})});
 await new Promise(resolve=>server.once('listening',resolve));
 const origin='http://127.0.0.1:'+server.address().port;
 for(let i=0;i<2;i++){
  const start=await fetch(origin+'/auth/google',{redirect:'manual'});
  const cookie=start.headers.get('set-cookie').split(';')[0];
  const state=new URL(start.headers.get('location')).searchParams.get('state');
  const callback=s=>fetch(origin+'/auth/callback?code=fake&state='+s,{headers:{cookie},redirect:'manual'});
  assert.equal((await callback('other')).status,400);
  const ok=await callback(state);
  assert.equal(ok.status,302);
  assert.ok(ok.headers.getSetCookie().some(c=>c.startsWith('studio=')));
 }
 assert.equal(require('../backend/store').one('SELECT count(*) n FROM users').n,1);
});
