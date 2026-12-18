'use strict';
const keyWord=s=>s.normalize('NFC').toLowerCase().replace(/[\u064b-\u0652\u0670]/gu,'').replace(/^\p{P}+|\p{P}+$/gu,'')||s;
function rememberTiming(c){
 const o=c.original;
 if(o&&typeof o.text==='string'&&Number.isFinite(o.start)&&o.start>=0&&Number.isFinite(o.end)&&o.end>o.start&&
   (o.times==null||Array.isArray(o.times)&&o.times.length===words(o).length&&o.times.every((p,i)=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&p[0]>=0&&p[1]<=1&&p[0]<p[1]&&(!i||p[0]>=o.times[i-1][1]))))return;
 if(c.end>c.start&&c.text.trim())c.original={text:c.text,start:c.start,end:c.end,source:c.source,times:c.times?.map(p=>p.slice())};
}
// Match by position for substitutions and by unchanged ends for insertions/deletions.
function matches(old,current){
 const a=words(old).map(keyWord),b=words(current).map(keyWord),map=[];
 if(a.length===b.length)return b.map((w,i)=>w===a[i]?i:null);
 let left=0;
 while(left<Math.min(a.length,b.length)&&a[left]===b[left]){map[left]=left;left++}
 for(let i=a.length-1,j=b.length-1;i>=left&&j>=left&&a[i]===b[j];i--,j--)map[j]=i;
 return map;
}
function remapStyles(c,text){
 return matches(c,{text}).map(i=>i==null?null:c.styles[i]);
}
function originalToken(c,i){
 if(!c.original)return;
 const o=c.original,j=matches(o,c)[i];
 if(j==null)return;
 const [a,b]=wordPairs(o)[j];
 return {a:seconds(o,a),b:seconds(o,b),source:o.source};
}
function rebuildOriginal(items){
 if(!items.every(x=>x.original))return;
 const start=items[0].original.a,end=items.at(-1).original.b;
 return {text:items.map(x=>x.word).join(' '),start,end,source:items[0].original.source,
  times:items.map(x=>[x.original.a,x.original.b].map(n=>(n-start)/(end-start)))};
}
function paintWord(el,s){
 if(!s)return;
 if(typeof s.color==='string'&&/^#[a-f0-9]{6}$/i.test(s.color))el.style.color=s.color;
 if(Number.isFinite(s.size)&&s.size>=50&&s.size<=250)el.style.fontSize=s.size+'%';
 if(['normal','bold','italic','bolditalic'].includes(s.format)){
  el.style.fontWeight=s.format.includes('bold')?'800':'400';
  el.style.fontStyle=s.format.includes('italic')?'italic':'normal';
 }
 if(s.underline===true)el.style.textDecoration='underline';
}
function styleWord(c){
 const tokens=words(c);
 if(!tokens.length){$('review').textContent='Enter subtitle text first.';return}
 const root=$('styleWords');
 root.replaceChildren();
 let index=0;
 function choose(i){
  index=i;
  [...root.children].forEach((el,k)=>el.setAttribute('aria-pressed',k===i));
  const s=c.styles?.[i]||{};
  $('wordSize').value=s.size||100;$('wordSize').oninput();
  $('wordFormat').value=s.format||'';
  $('wordColor').value=s.color||$('accent').value;
  $('useColor').checked=!!s.color;$('underline').checked=!!s.underline;
  $('wordFeedback').textContent='';
  const [a,b]=wordPairs(c)[i];seek(seconds(c,(a+b)/2));
 }
 function apply(clear){
  if(!captions.includes(c))return pane('captions');
  record();
  const styles=tokens.map((_,k)=>c.styles?.[k]||null);
  const s={};
  if($('useColor').checked)s.color=$('wordColor').value;
  if($('wordSize').valueAsNumber!==100)s.size=$('wordSize').valueAsNumber;
  if($('wordFormat').value)s.format=$('wordFormat').value;
  if($('underline').checked)s.underline=true;
  styles[index]=clear||!Object.keys(s).length?null:s;
  c.styles=styles;renderRows();updatePreview();choose(index);
  $('wordFeedback').textContent=(clear?'Style reset for “':'Applied to “')+tokens[index]+'”.';
 }
 $('wordSize').oninput=()=>$('sizeValue').textContent=$('wordSize').value+'%';
 $('wordColor').oninput=()=>$('useColor').checked=true;
 $('applyWord').onclick=()=>apply(false);$('clearWord').onclick=()=>apply(true);
 tokens.forEach((word,i)=>{
  const b=document.createElement('button');b.textContent=word;b.onclick=()=>choose(i);root.append(b);
 });
 video.pause();pane('wordStyle');choose(0);
}
