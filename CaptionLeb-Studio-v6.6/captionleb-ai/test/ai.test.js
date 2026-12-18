const test=require('node:test');
const assert=require('node:assert/strict');
const http=require('node:http');
const {execFileSync}=require('node:child_process');
test('mock speech, timing across chunks and instruction editing',async t=>{
 let requests=0;
 const mock=http.createServer(async(req,res)=>{
   const parts=[];for await(const part of req)parts.push(part);
   const body=Buffer.concat(parts).toString();
   requests++;
   res.setHeader('content-type','application/json');
   if(req.url.endsWith('/responses')){
     const lines=JSON.parse(JSON.parse(body).input).lines.map(x=>x+'!');
     res.end(JSON.stringify({object:'response',output:[{type:'message',content:[{type:'output_text',text:JSON.stringify({lines})}]}]}));
   }else {assert.match(body,/gpt-transcribe/);res.end(JSON.stringify({text:'original'}))}
 });
 async function listen(app){
   const server=app.listen(0,'127.0.0.1');
   t.after(()=>server.close());
   await new Promise(resolve=>server.once('listening',resolve));
   return 'http://127.0.0.1:'+server.address().port;
 }
 process.env.OPENAI_BASE_URL=await listen(mock);
 process.env.OPENAI_API_KEY='mock';
 process.env.OPENAI_CORRECTION='on';
 const url=await listen(require('../backend/server'));
 const audio=execFileSync('ffmpeg',['-v','error','-f','lavfi','-i','sine=duration=22','-b:a','32k','-f','mp3','-']);
 const form=new FormData();
 form.set('video',new Blob([audio]),'sample.mp4');
 form.set('notes','Add punctuation');
 const result=await (await fetch(url+'/api/transcribe',{method:'POST',body:form})).json();
 assert.deepEqual(result.captions?.map(c=>[Math.floor(c.start),c.text]),[[0,'original!'],[20,'original!']]);
 const edited=await (await fetch(url+'/api/edit',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({captions:result.captions,notes:'Add emphasis'})})).json();
 assert.equal(edited.captions[1].text,'original!!');
 assert.equal(requests,4);
});
