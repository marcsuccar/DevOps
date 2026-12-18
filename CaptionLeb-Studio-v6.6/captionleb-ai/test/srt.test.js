const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const source = fs.readFileSync(require.resolve('../backend/server.js'), 'utf8');
// Keep parser tests independent of starting the web server by evaluating the pure functions in a tiny isolated module.
const vm = require('node:vm');
const extracted = source.match(/function srtTimeToSeconds[\s\S]*?function captionsToSrt[\s\S]*?\n}\n/);
assert.ok(extracted, 'SRT helpers should be present');
const sandbox = {};
vm.runInNewContext(extracted[0] + '\nthis.parseSrt=parseSrt; this.srtTimeToSeconds=srtTimeToSeconds; this.captionsToSrt=captionsToSrt;', sandbox);
test('parses SRT timestamps and multiline captions', () => {
  const rows = sandbox.parseSrt('1\n00:00:01,250 --> 00:00:03,500\nHello\nمرحبا\n\n2\n00:00:04,000 --> 00:00:05,000\nWorld');
  assert.equal(rows.length, 2);
  assert.equal(rows[0].start, 1.25);
  assert.equal(rows[0].end, 3.5);
  assert.equal(rows[0].text, 'Hello\nمرحبا');
});
test('formats edited captions back to SRT', () => {
  const srt = sandbox.captionsToSrt([{start: 1.2, end: 2.34, text: 'Bonjour'}]);
  assert.match(srt, /00:00:01,200 --> 00:00:02,340/);
  assert.match(srt, /Bonjour/);
});

const assSource = source.match(/function assColor[\s\S]*?function captionsToAss[\s\S]*?\n}\n/);
assert.ok(assSource, 'ASS styling helpers should be present');
const assSandbox = {};
vm.runInNewContext(assSource[0] + '\nthis.captionsToAss=captionsToAss;', assSandbox);
test('ASS subtitles use smart wrapping and selected video dimensions', () => {
  const ass = assSandbox.captionsToAss([{start: 0, end: 2, text: 'A long subtitle line'}], {fontSize: 30}, {width: 1080, height: 1920});
  assert.match(ass, /WrapStyle: 0/);
  assert.match(ass, /PlayResX: 1080/);
  assert.match(ass, /PlayResY: 1920/);
  assert.match(ass, /A long subtitle line/);
});

const promptSrc = source.match(/const LANG_ANCHOR[\s\S]*?function arabicRatio[\s\S]*?\n}\n/);
assert.ok(promptSrc, 'speech prompt helpers should be present');
const pSandbox = {};
vm.runInNewContext(promptSrc[0] + '\nthis.build=speechPrompt; this.ratio=arabicRatio; this.split=splitTerms;', pSandbox);
test('Arabic prompt ends with an Arabic anchor so the language hint survives truncation', () => {
  const terms = Array.from({ length: 80 }, (_, i) => `Name${i} Surname${i}`).join(', ');
  const { prompt, usedTerms, totalTerms } = pSandbox.build('ar', terms);
  assert.ok(prompt.length <= 320, 'prompt stays inside the budget');
  assert.ok(/[\u0600-\u06FF]\.?$/.test(prompt), 'ends with Arabic text');
  assert.ok(usedTerms < totalTerms, 'extra terms are dropped, not the anchor');
  assert.ok(prompt.startsWith('Name0 Surname0'), 'most important (first) terms are kept');
});
test('vocabulary is split on Latin and Arabic separators and de-duplicated', () => {
  assert.deepEqual(Array.from(pSandbox.split('Freddy Atalah, true؛ True\nCaptionLeb')), ['Freddy Atalah', 'true', 'CaptionLeb']);
});
test('arabicRatio flags translated output', () => {
  assert.ok(pSandbox.ratio('Hello this is English') < 0.1);
  assert.ok(pSandbox.ratio('مرحبا كيفك اليوم') > 0.9);
});
test('background box colour goes to OutlineColour and margins scale with width', () => {
  const ass = assSandbox.captionsToAss([{ start: 0, end: 1, text: 'x' }], { bgColor: '#ff0000', bgOpacity: 100, fontSize: 30 }, { width: 1920, height: 1080 });
  assert.match(ass, /Style: Default,[^,]*,[\d.]+,&H00FFFFFF,&H00FFFFFF,&H000000FF,/);
  assert.match(ass, /,3,\d+,0,2,115,115,/);
});

test('Arabic ASS captions force RTL direction for mixed English and punctuation', () => {
  const ass = assSandbox.captionsToAss([{start: 0, end: 2, text: '، True مرحبا؟'}], {fontSize: 100}, {width: 1920, height: 1080});
  assert.ok(ass.includes('\\u202B') || ass.includes('\u202B'), 'Arabic line should start with an RTL embedding');
  assert.ok(ass.includes('\\u202C') || ass.includes('\u202C'), 'Arabic line should close its RTL embedding');
  assert.match(ass, /,213\.33333333333334,&H00FFFFFF/, 'maximum font size scales up on a 1920px-wide video');
});
test('karaoke export keeps custom offsets and silences',()=>{
 const ass=assSandbox.captionsToAss([{start:4,end:6,text:'one two',times:[[0,.2],[.6,1]]}],{motion:'karaoke'});
 assert.ok(ass.includes('\\t(400,401,'));
 assert.ok(ass.includes('\\t(1200,1201,'));
});
test('word styling applies to one occurrence and resets before the next word',()=>{
 const ass=assSandbox.captionsToAss([{start:0,end:3,text:'go go go',styles:[null,{color:'#ff9933',size:150,format:'bolditalic',underline:true}]}],{fontSize:40,textStyle:'normal'},{width:900,height:600});
 assert.ok(ass.includes('go {\\1c&H3399FF&\\fs60.00\\b1\\i1\\u1}go{\\fs40.00\\b0\\i0\\u0'));
 assert.equal(ass.match(/3399FF/g).length,1);
});
