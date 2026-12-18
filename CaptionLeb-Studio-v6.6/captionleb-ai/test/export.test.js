const test=require('node:test');
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const fs=require('node:fs');
const app=require('../backend/server');
test('retry-safe uploads and seven export features',async t=>{
 const server=app.listen(0,'127.0.0.1');
 t.after(()=>server.close());
 await new Promise(resolve=>server.once('listening',resolve));
 const base='http://127.0.0.1:'+server.address().port;
 const source=require('node:path').join(require('node:os').tmpdir(),'clip-'+process.pid+'.mp4');
 t.after(()=>fs.rmSync(source,{force:true}));
 execFileSync('ffmpeg',['-loglevel','error','-f','lavfi','-i','color=blue:s=640x360:d=2','-f','lavfi','-i','sine=duration=2','-c:v','libx264','-c:a','aac',source]);
 const bytes=fs.readFileSync(source);
 for(const format of ['ass','mkv','mp4','mov','webm']){
   const {id}=await (await fetch(base+'/api/uploads',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({size:bytes.length})})).json();
   const url=base+'/api/uploads/'+id;
   const send=(offset,data)=>fetch(url+'?offset='+offset,{method:'PUT',body:data,headers:{'Content-Type':'application/octet-stream'}});
   assert.equal((await send(0,bytes.subarray(0,100))).status,200);
   assert.equal((await send(0,bytes.subarray(0,100))).status,409);
   assert.equal((await (await fetch(url)).json()).offset,100);
   assert.equal((await send(100,bytes.subarray(100))).status,200);
   const form=new FormData();
   form.set('uploadId',id);form.set('format',format);
   form.set('captions',JSON.stringify([{start:0,end:2,text:'مرحبا Hello Hello',marks:[2]}]));
   form.set('style',JSON.stringify({motion:'bounce',accent:'#ff0000'}));
   const res=await fetch(base+'/api/export-soft',{method:'POST',body:form});
   if(!res.ok)assert.fail(await res.text());
   if(format==='ass'){
     const text=await res.text();
     assert.ok(text.includes('Hello {\\1c&H0000FF&}Hello'));
     assert.ok(text.includes('\\fscx110'));continue;
   }
   const out=Buffer.from(await (await fetch(base+(await res.json()).url)).arrayBuffer());
   const info=JSON.parse(execFileSync('ffprobe',['-v','error','-show_streams','-of','json','pipe:0'],{input:out}));
   assert.equal(info.streams[0].width,640);
   assert.equal(info.streams[1].codec_type,'audio');
   if(format==='mkv'){
     assert.equal(info.streams[2].codec_name,'ass');
     const hash=input=>execFileSync('ffmpeg',['-v','error','-i','pipe:0','-map','0:v','-map','0:a','-c','copy','-f','streamhash','-'],{input}).toString();
     assert.equal(hash(out),hash(bytes));
   }
 }
});
