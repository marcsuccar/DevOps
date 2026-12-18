const test=require('node:test');
const assert=require('node:assert/strict');
const t=require('../backend/timing');
test('audio gaps, leading silence and offset are reflected in local estimates',()=>{
 const pcm=Buffer.alloc(640*150);
 for(let i=0;i<150;i++)if(i>=10&&i<50||i>=90&&i<130)pcm.fill(10,i*640,(i+1)*640);
 const words=t.estimate(['one','two'],t.activity(pcm));
 assert.deepEqual(t.cues(words,25,'local').map(c=>[c.start,c.end]),[[25.2,26],[26.8,27.6]]);
 assert.deepEqual(t.estimate(['ghost'],t.activity(Buffer.alloc(6400))),[]);
});
test('prefer a quiet boundary to cutting through speech',()=>{
 const frames=Array(1000).fill(true);frames.fill(false,800,850);
 assert.equal(t.cut(frames),825);
});
test('validate Arabic, punctuation, and reject mismatched or overlapping words',()=>{
 const tokens=['مرحبا،','Leb'];
 const words=[{text:'مرحبا',start:0,end:.3},{text:'Leb',start:.4,end:1}];
 const cues=t.cues(t.validate(tokens,words,1),2,'aligned');
 assert.deepEqual(cues[0].times,[[0,.3],[.4,1]]);
 assert.equal(cues[0].text,'مرحبا، Leb');
 assert.throws(()=>t.validate(tokens,words.slice(1),1));
 words[1].start=.2;
 assert.throws(()=>t.validate(tokens,words,1));
});
test('forced alignment sends a WAV with the transcript and validates the response',async ctx=>{
 ctx.mock.method(global,'fetch',async(url,settings)=>{
  assert.equal(url,'https://api.elevenlabs.io/v1/forced-alignment');
  assert.equal(settings.body.get('text'),'hi there');
  assert.equal(settings.body.get('file').type,'audio/wav');
  return Response.json({words:[{text:'hi',start:.1,end:.3},{text:'there',start:.6,end:.9}]});
 });
 const words=await t.forced(t.wav(Buffer.alloc(32000)),['hi','there'],1);
 assert.equal(words[1].start,.6);
});
