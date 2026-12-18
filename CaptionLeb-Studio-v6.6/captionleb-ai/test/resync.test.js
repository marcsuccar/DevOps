const test=require('node:test');
const assert=require('node:assert/strict');
const timing=require('../backend/timing');
const {resync,plan}=require('../backend/resync');
const captions=[{start:0,end:1,text:'Hello there',styles:[null,{size:150}]},
 {start:1,end:2,text:'Do not send'},{start:2,end:3,text:'أهلاً'}];
test('rejects duplicate or invalid selections, overlap and late times',()=>{
 for(const indices of [[],[1,1],[9],[-1],['0']])assert.throws(()=>plan({captions,indices},3));
 assert.throws(()=>plan({captions,indices:[0]},2));
 assert.throws(()=>plan({captions:captions.slice().reverse(),indices:[0]},3));
});
function fakeAudio(t){
 t.mock.method(timing,'sections',async function*(){
  yield {base:0,pcm:Buffer.alloc(16000)};
  yield {base:.5,pcm:Buffer.alloc(80000)};
 });
}
test('only selected words and audio leave the server and output preserves formats',async t=>{
 fakeAudio(t);
 const sent=[],usage=[];
 t.mock.method(global,'fetch',async(url,{body})=>{
  const text=body.get('text');
  sent.push([text,body.get('file').size]);
  return Response.json({words:text.split(' ').map((text,i)=>({text,start:.1+i*.5,end:.4+i*.5}))});
 });
 const out=await resync('x',{indices:[0,2],captions,verifiedDuration:3.05},(...args)=>usage.push(args));
 assert.deepEqual(sent,[['Hello there',32044],['أهلاً',32044]]);
 assert.deepEqual(usage,[['alignment',1],['alignment',1]]);
 assert.deepEqual(out.captions[1],captions[1]);
 assert.equal(out.captions[2].start,2.1);
 assert.deepEqual(out.captions[0].styles,captions[0].styles);
 assert.equal(out.captions[0].times.length,2);
});
test('failed later range leaves original captions untouched',async t=>{
 fakeAudio(t);
 const before=JSON.stringify(captions);
 t.mock.method(global,'fetch',async(url,{body})=>Response.json({words:body.get('text')==='Hello there'?
 [{text:'Hello',start:.1,end:.3},{text:'there',start:.4,end:.6}]:[]}));
 await assert.rejects(resync('x',{indices:[0,2],captions,verifiedDuration:3}));
 assert.equal(JSON.stringify(captions),before);
});
