const test=require('node:test');
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const app=require('../backend/server');
test('export presets affect encoded video and reject unknown settings',async t=>{
 const server=app.listen(0,'127.0.0.1');
 t.after(()=>server.close());
 await new Promise(resolve=>server.once('listening',resolve));
 const url='http://127.0.0.1:'+server.address().port+'/api/export-soft';
 const bytes=execFileSync('ffmpeg',['-v','error','-f','lavfi','-i','testsrc2=size=320x240:duration=1:rate=15','-c:v','libx264','-f','matroska','pipe:1']);
 const render=async(quality,format='mp4',size='original')=>{
  const data=new FormData();
  data.set('video',new Blob([bytes],{type:'video/x-matroska'}),'input.mkv');
  data.set('captions',JSON.stringify([{text:'Hello',start:0,end:1}]));
  if(quality)data.set('quality',quality);
  data.set('format',format);data.set('outputSize',size);
  if(size==='custom'){data.set('customWidth','360');data.set('customHeight','240')}
  return fetch(url,{method:'POST',body:data});
 };
 const check=async (q,f,size)=>{
  const response=await render(q,f,size);
  if(!response.ok)assert.fail(await response.text());
  return Buffer.from(await response.arrayBuffer());
 };
 for(const [q,crf] of [['standard',18],['high',16],['ultra',12],[null,12]]){
  const out=await check(q);
  assert.ok(out.includes('crf='+crf+'.0'),q);
 }
 assert.ok((await check('lossless')).includes('qp=0'));
 assert.ok((await check('high','mov')).includes('crf=16.0'));
 assert.ok((await check('standard','mkv','custom')).includes('crf=18.0'));
 const sizes=[];
 for(const q of ['standard','high','ultra','lossless'])sizes.push((await check(q,'webm')).length);
 assert.equal(new Set(sizes).size,4);
 assert.equal((await render('invalid')).status,400);
});
