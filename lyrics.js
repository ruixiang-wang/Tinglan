function parse(raw,duration){
 raw=raw.replace(/^\uFEFF/,'').trim().replace(/\r/g,'');
 if(!raw)return [];
 const dur=Math.round(duration*1000),time=t=>{let parts=t.replace(',','.').split(':');return Math.round(parts.reduce((v,n)=>v*60+Number(n),0)*1000)};
 let a=[],offset=Number(raw.match(/\[offset:([+-]?\d+)\]/i)?.[1]||0);
 if(raw[0]=='{'||raw.startsWith('[{')||/^\[\s*\{/.test(raw)){
  const j=JSON.parse(raw);a=j.lines||j;
  if(!Array.isArray(a)||!a.every(l=>typeof l.text=='string'&&Number.isFinite(l.start)&&Number.isFinite(l.end)&&(!l.words||Array.isArray(l.words)&&l.words.every(w=>typeof w.text=='string'&&Number.isFinite(w.start)&&w.end>w.start&&(!w.kana||Array.isArray(w.kana)&&w.kana.every(k=>typeof k.text=='string'&&Number.isFinite(k.start)&&k.end>k.start))))))throw Error('JSON 需要毫秒时间轴，请参照示例文件');
 }else if(raw.includes('-->')){
  for(const block of raw.split(/\n\s*\n/)){
   const m=block.match(/([\d:.,]+)\s*-->\s*([\d:.,]+)[^\n]*\n([\s\S]+)/);
   if(m){const [text,...rest]=m[3].replace(/<[^>]+>/g,'').split('\n');a.push({start:time(m[1]),end:time(m[2]),text,zh:rest.join(' ')})}
  }
 }else{
  for(let row of raw.split('\n')){
   let stamps=[...row.matchAll(/\[(\d+:\d{1,2}(?:\.\d+)?)\]/g)];
   if(!stamps.length)continue;
   const content=row.replace(/\[\d+:\d{1,2}(?:\.\d+)?\]/g,'').trim();
   const tags=[...content.matchAll(/<(\d+:\d+(?:\.\d+)?)>([^<]*)/g)];
   for(const m of stamps){
    let text=content.replace(/<[\d:.]+>/g,''),start=time(m[1])+offset;
    let l={start,text},delta=start-time(stamps[0][1]);
    if(tags.length){
     l.words=tags.filter(t=>t[2]).map((t,i)=>({text:t[2],start:time(t[1])+offset+delta,end:tags[i+1]?time(tags[i+1][1])+offset+delta:null}));
     if(!tags.at(-1)[2])l.end=time(tags.at(-1)[1])+offset+delta;
    }
    a.push(l)
   }
  }
  if(a.length&&raw.split('\n').some(r=>r.trim()&&!r.trim().startsWith('[')))throw Error('还有未标记的行，请补齐时间戳或使用纯文本。');
  if(!a.length&&!raw.includes('[')){
   let lines=raw.split('\n').map(v=>v.trim()).filter(Boolean);
   a=lines.map((text,i)=>({text,start:Math.round(i*dur/lines.length),end:Math.round((i+1)*dur/lines.length),approx:true}));
  }
 }
 a.sort((x,y)=>x.start-y.start);
 a.forEach((l,i)=>{
  l.end??=a[i+1]?.start??dur;
  l.words?.forEach(w=>{w.end??=l.end});
 });
 a=a.filter(l=>l.text.trim()&&l.start<dur&&l.end>0);
 if(!a.length||a.some(l=>!(l.end>l.start)||l.words?.some(w=>!(w.end>w.start))))throw Error('时间轴为空、重复或超出歌曲时长，请检查字幕');
 return a
}
let lyrics=[],index=-1,preview=-1,focus=-1,parts=[],resetTimer,allNodes=new Map();
function mount(){
 clearTimeout(resetTimer);index=focus=preview=-1;parts=[];allNodes.clear();$('lines').replaceChildren();
 try{lyrics=track.duration?parse(track.raw,track.duration):[]}catch(e){lyrics=[];toast(e.message)}
 if(!lyrics.length){let b=btn('添加歌词','plus',()=>editor(track),'pill',true);b.style.cssText='position:absolute;top:45%;left:50%;translate:-50% 0';$('lines').append(b)}
 $('kana').hidden=!lyrics.some(l=>l.words?.some(w=>w.kana?.length));$('trans').hidden=!lyrics.some(l=>l.zh);
 styleLyrics();render(true);packet()
}
function styleLyrics(){
 for(let k of ['space','kana','trans'])on(k,prefs[k]);
 $('lines').classList.toggle('nok',!prefs.kana);$('lines').classList.toggle('noz',!prefs.trans)
}
for(let k of ['space','kana','trans'])$(k).onclick=()=>{prefs[k]=!prefs[k];styleLyrics();save();render(true)};
function makeLine(i){
 const l=lyrics[i],b=el('button','lyric'),jp=el('span','jp',l.text);b.append(jp);b.lang='ja';
 // Keep longer CJK lines clear of the adjacent lyrics, including on narrow screens.
 jp.style.setProperty('--chars',Math.max(1,Array.from(l.text).length));
 b.title=clock(l.start/1000)+' · 点击跳转';b.setAttribute('aria-label',l.text);
 if(l.zh)b.append(el('span','zh',l.zh));
 b.onclick=()=>{if(swiped)return;preview=-1;A.currentTime=Math.max(0,(l.start-(track.offset||0))/1000);render(true);play()};
 b.dataset.seq=i;$('lines').append(b);allNodes.set(i,b);return b
}
function highlight(jp,l){
 parts=[];if(!l.words?.length)return;
 jp.replaceChildren();let pos=0;
 for(let w of l.words){
  const j=l.text.indexOf(w.text.trim(),pos);if(j>pos)jp.append(l.text.slice(pos,j));pos=(j<0?pos:j)+w.text.trim().length;
  let g=el('span','glyph'),kana=el('small'),c=el('b','',w.text.trim());c.dataset.ch=c.textContent;
  if(/^[a-z']$/i.test(w.text)){
   g.classList.add('latin');
   if(w.kana?.length===1&&w.kana[0].text===w.text)kana.style.visibility='hidden'
  }
  for(let n of w.kana||[])kana.append(el('em','',n.text));
  if(l.words.some(v=>v.kana?.length))g.append(kana);g.append(c);jp.append(g);parts.push({w,g,kana,c})
 }
}
function arrange(){
 const h=$('stage').clientHeight,space=prefs.space&& !matchMedia('(prefers-reduced-motion:reduce)').matches;
 let e=focus,step=Math.min(h*.166,89),bias=e===0?-h*.108:e===lyrics.length-1?h*.07:0;
 if(h<230)step=h*.208;
 for(let [i,b] of allNodes)if(Math.abs(i-e)>4){b.remove();allNodes.delete(i)}
 for(let i=Math.max(0,e-4);i<=Math.min(lyrics.length-1,e+4);i++){
  let b=allNodes.get(i)||makeLine(i),d=i-e,r=Math.abs(d),jp=b.firstChild;
  b.classList.toggle('past',d<0);
  if(!r){highlight(jp,lyrics[i]);b.classList.add('focus')}else if(b.classList.contains('focus')){jp.textContent=lyrics[i].text;b.classList.remove('focus')}
  const y=bias+Math.sign(d)*(r*step+(r?Math.min(48,h*.084):0)),scale=[1,.72,.66,.6,.55][r];
  let angle=space?-d*12:0,z=space?-r*28:0;
  b.style.transform='translate3d(0,calc(-50% + '+y+'px),'+z+'px) rotateX('+angle+'deg) scale('+scale+')';
  b.style.opacity=[1,.66,.43,.23,0][r];b.style.filter='blur('+(space?[0,0,.35,1,2][r]:0)+'px)';b.style.pointerEvents=r>=4?'none':'auto';b.tabIndex=r>=3?-1:0;
  if(r===0){b.style.maxHeight=h*.7+'px';b.style.overflow='auto'}else{b.style.maxHeight=step/scale+'px';b.style.overflow='hidden'}
 }
}
function render(force=false){
 if(!lyrics.length){$('gap').replaceChildren();$('stage').classList.remove('interlude');return}
 const ms=A.currentTime*1000+(track.offset||0);
 let lo=0,hi=lyrics.length;while(lo<hi){let m=(lo+hi)>>1;if(lyrics[m].start<=ms)lo=m+1;else hi=m}
 index=lo-1;const prev=lyrics[index],next=lyrics[lo],intro=index<0,after=prev&&ms>=prev.end;
 let gap=intro?'前奏':after&&!next?'尾奏':after&&next.start-prev.end>4500?'间奏':'';
 let curr=preview>=0?preview:intro?0:gap=='间奏'?lo:index;
 if(preview<0&&after&&next&&next.start-ms<=260)curr=lo;
 if(force||focus!==curr){focus=curr;arrange()}
 const tag=$('gap'),label=preview>=0?'':gap;
 if(tag.dataset.label!==label||force){
  tag.dataset.label=label;$('stage').classList.toggle('interlude',label==='间奏');tag.replaceChildren();if(label){tag.append(label);let dots=el('span');for(let i=0;i<3;i++)dots.append(el('i'));tag.append(dots)}
 }
 if(label){let total=(next?.start??track.duration*1000)-(prev?.end||0);let pct=1-((next?.start??track.duration*1000)-ms)/total;
  Array.from(tag.lastChild.children).forEach((n,i)=>n.style.opacity=pct>i/3?1:.3);
  tag.style.top=(label=='尾奏'?79:16)+'%';
 }
 for(const {w,g,kana,c} of parts){
  let t=preview>=0&&preview!==index?-Infinity:ms;
  let progress=Math.min(1,Math.max(0,(t-w.start)/(w.end-w.start)));
  if(w.kana?.length>1&&progress>0&&progress<1){
   let j=w.kana.findIndex(n=>t>=n.start&&t<n.end);
   if(j>=0){let n=w.kana[j];progress=(j+(t-n.start)/(n.end-n.start))/w.kana.length}
  }
  let cut=(100-progress*100).toFixed(1)+'%';
  if(c.style.getPropertyValue('--cut')!==cut)c.style.setProperty('--cut',cut);
  g.classList.toggle('sound',progress>0&&progress<1);
  (w.kana||[]).forEach((n,i)=>kana.children[i].classList.toggle('lit',t>=n.start));
 }
}
let lastWheel=0,startY=0,swiped=false;
function browse(d){
 if(!lyrics.length)return;preview=Math.min(lyrics.length-1,Math.max(0,focus+d));render(true);
 clearTimeout(resetTimer);resetTimer=setTimeout(()=>{preview=-1;render(true)},3200)
}
$('stage').onwheel=e=>{e.preventDefault();if(Date.now()-lastWheel>180){browse(Math.sign(e.deltaY));lastWheel=Date.now()}};
$('stage').onpointerdown=e=>{startY=e.clientY;swiped=false};
$('stage').onpointerup=e=>{if(Math.abs(e.clientY-startY)>25){swiped=true;browse(Math.round((startY-e.clientY)/55)||Math.sign(startY-e.clientY))}};

