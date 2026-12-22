let prefs={artById:{},last:'demo',favs:[],lists:[],shuffle:false,mode:0,speed:1,vol:.8,space:!matchMedia('(prefers-reduced-motion:reduce)').matches,kana:true,trans:true};
try{Object.assign(prefs,JSON.parse(localStorage.tinglan2||'{}'))}catch{}
function save(){try{localStorage.tinglan2=JSON.stringify(prefs)}catch{toast('浏览器限制了本地保存，请导出歌词备份')}}
const demo={id:'demo',...assets.demo,wave:assets.wave,raw:JSON.stringify(assets.lyrics,null,2),offset:0,...prefs.demo};
const local=new Map(assets.local.map(item=>[item.id,{...item,offset:0}]));
let tracks=[demo,...local.values()],track=demo,queue=tracks.map(t=>t.id),db,lib='all',lastURL,historyIds=[],timer=0;
const find=id=>local.get(id)||tracks.find(t=>t.id===id),ids=()=>tracks.map(t=>t.id);
const openDB=()=>new Promise((res,rej)=>{
 let r=indexedDB.open('tinglan-v1',1);r.onupgradeneeded=()=>r.result.createObjectStore('songs',{keyPath:'id'});
 r.onsuccess=()=>{db=r.result;res()};r.onerror=()=>rej(r.error)
});
const storeSong=(method,arg)=>new Promise((res,rej)=>{
 if(!db)return rej(new Error('本地存储不可用'));
 let tr=db.transaction('songs',method==='getAll'?'readonly':'readwrite');
 const r=tr.objectStore('songs')[method](arg);tr.oncomplete=()=>res(r.result);tr.onabort=()=>rej(tr.error)
});
async function persist(t){
 if(t.id==='demo'){prefs.demo={offset:t.offset};if(t.raw!==JSON.stringify(assets.lyrics,null,2))prefs.demo.raw=t.raw;save();return}
 await storeSong('put',t);if(local.has(t.id))diskEdits.set(t.id,t)
}
function favorite(id){
 if(prefs.favs.includes(id))prefs.favs=prefs.favs.filter(x=>x!==id);else prefs.favs.push(id);
 save();badge();drawLibrary();toast(prefs.favs.includes(id)?'已收藏':'已取消收藏')
}
function badge(){const b=prefs.favs.includes(track.id);on('fav',b);$('fav').title=b?'取消收藏':'收藏';$('fav').setAttribute('aria-label',$('fav').title)}
// Give unillustrated tracks a stable record label without writing image files.
function recordLabel(t){
 const title=t?.title||'听澜',chars=Array.from(title);
 const hue=chars.reduce((h,c)=>(h*31+c.codePointAt(0))%360,150);
 const text=el('span','',chars.slice(0,14).join('')+(chars.length>14?'…':'')).innerHTML;
 return 'data:image/svg+xml,'+encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 300">
   <defs><linearGradient id="bg" x2=".6" y2="1"><stop stop-color="hsl(${hue},58%,51%)"/><stop offset="1" stop-color="hsl(${(hue+40)%360},46%,21%)"/></linearGradient></defs>
   <rect width="300" height="300" fill="url(#bg)"/>
   <circle cx="150" cy="126" r="94" fill="#10182b"/>
   <g fill="none" stroke="#fff" opacity=".13">${[53,59,66,76,79,84,90].map(r=>`<circle cx="150" cy="126" r="${r}"/>`).join('')}</g>
   <circle cx="150" cy="126" r="39" fill="hsl(${hue},80%,79%)"/><circle cx="150" cy="126" r="7" fill="#121728"/>
   <text x="150" y="264" text-anchor="middle" font-family="sans-serif" font-weight="bold" fill="white" font-size="${Math.min(23,255/Math.max(1,Math.min(15,chars.length)))}">${text}</text>
  </svg>`)
}
const blankCover=recordLabel();
const demoPaths=['harbor.jpg',...Object.keys(assets.demoExtras||{})];
const folderTrack=t=>t===demo||local.has(t?.id);
const artPaths=t=>t===demo?demoPaths:t?.coverPaths||[];
function originalArt(t){
 const paths=artPaths(t),saved=prefs.artById[t?.id];
 const path=paths.includes(saved)?saved:paths[0];
 if(t===demo&&Object.hasOwn(demoImages,path))return 'https://album.tinglan.invalid/'+encodeURIComponent(path)+'?v='+demoImages[path];
 if(t===demo)return path==='harbor.jpg'?assets.demoCover:assets.demoExtras[path];
 return path?mediaURL(path,t):recordLabel(t)
}
function currentArt(t){return folderTrack(t)?originalArt(t):t.cover||recordLabel(t)}
function showArt(img,src){
 img.onerror=()=>{img.onerror=null;img.src=blankCover};
 img.src=src
}
function artwork(){
 const src=currentArt(track);
 const title=folderTrack(track)?'切换同目录封面 · '+artPaths(track).length+' 张':'已导入的封面';
 $('picture').title=title;$('picture').setAttribute('aria-label',title);
 showArt($('cover'),src);
 $('scene').style.setProperty('--back','url("'+src+'")')
}
$('picture').onclick=()=>{
 if(!folderTrack(track))return toast('手动导入的歌曲请通过编辑按钮管理封面');
 const paths=artPaths(track);
 if(paths.length<2){
  if(host)sendHost({type:'scan'});
  return toast(host?'把图片放在歌曲旁边即可自动识别':'请在歌曲目录中添加其他图片')
 }
 const index=(Math.max(0,paths.indexOf(prefs.artById[track.id]))+1)%paths.length;
 prefs.artById[track.id]=paths[index];save();artwork();drawLibrary();
 toast('封面 '+(index+1)+' / '+paths.length)
};
$('fav').onclick=()=>favorite(track.id);$('toList').onclick=()=>chooseList(track.id);$('edit').onclick=()=>editor(track);
async function play(){try{await A.play()}catch(e){if(e.name!=='AbortError')toast('无法播放，请检查音频格式或再次点击播放')}}
function mediaURL(path,t){
 if(t?.audioVersion)return 'https://music.tinglan.invalid/'+path+'?v='+(t.covers[path]||t.audioVersion);

 return assets.embedded?.[path]||(nativeApp?'https://music.tinglan.invalid/':'../media/local/')+path
}
function select(id,autoplay=false,newQ){
 const t=find(id);if(!t)return;
 if(newQ){queue=newQ.slice();historyIds=[]}
 A.pause();if(lastURL)URL.revokeObjectURL(lastURL);lastURL=null;
 track=t;prefs.last=id;save();
 if(t===demo)A.src=assets.mp3;
 else if(local.has(id))A.src=mediaURL(t.path,t);
 else A.src=lastURL=URL.createObjectURL(t.blob);
 A.playbackRate=prefs.speed;
 $('title').textContent=t.title;$('artist').textContent=t.artist;$('album').textContent=t.album||'';
 document.title=t.title+' · 听澜';artwork();badge();mount();drawLibrary();update();
 readDetails(t);if(autoplay)play()
}
function move(d,ended=false){
 if(ended&&prefs.mode===1){A.currentTime=0;play();return}
 let q=queue.filter(find);if(!q.includes(track.id))q=ids();queue=q;
 let idx=q.indexOf(track.id),id;
 if(prefs.shuffle&&q.length>1){
  if(d<0&&historyIds.length)id=historyIds.pop();
  if(!id||!q.includes(id)){let rest=q.filter(x=>x!==track.id);id=rest[Math.floor(Math.random()*rest.length)];if(d>0)historyIds.push(track.id)}
 }else{
  if(ended&&prefs.mode===2&&idx===q.length-1){A.pause();A.currentTime=0;return}
  id=q[(idx+d+q.length)%q.length]
 }
 if(id===track.id){A.currentTime=0;play();return}
 const choices=Object.keys(themes).filter(key=>key!==prefs.theme);
 theme(choices[Math.floor(Math.random()*choices.length)]);
 select(id,true)
}
$('prev').onclick=()=>move(-1);$('next').onclick=()=>move(1);$('play').onclick=()=>A.paused?play():A.pause();
A.onended=()=>move(1,true);
function transport(){
 sendHost({type:'transport',running:!A.paused&&!A.ended,shuffle:prefs.shuffle,mode:prefs.mode})
}
function markPlay(){
 transport();
 let go=!A.paused;icon('play',go?'pause':'play',go?'暂停':'播放');document.body.classList.toggle('playing',go);
 cancelAnimationFrame(timer);if(go)frame();else update()
}
function frame(){update();if(!A.paused)timer=requestAnimationFrame(frame)}
A.onplay=A.onpause=markPlay;A.ontimeupdate=()=>{if(A.paused)update()};A.onseeked=()=>{preview=-1;update()};
A.onloadedmetadata=()=>{
 if(Number.isFinite(A.duration)){
  const unknown=!track.duration;
  track.duration=A.duration;
  if(unknown){mount();drawLibrary()}
 }
 update()
};
A.onerror=()=>toast(local.has(track.id)?'请检查文件路径和格式，或在音乐库中刷新目录':'无法解码这首歌，请尝试 MP3 或 WAV');
function controls(){
 transport();
 on('shuffle',prefs.shuffle);const mode=['列表循环','单曲循环','顺序播放'][prefs.mode];
 icon('loop',['loop','one','order'][prefs.mode],mode);on('loop',prefs.mode===1);
 $('speed').textContent=prefs.speed+'×';$('speed').title='播放速度';A.playbackRate=prefs.speed;A.volume=prefs.vol;$('volume').value=prefs.vol;
 icon('mute',prefs.vol?'volume':'quiet',prefs.vol?'静音':'恢复音量');return mode
}
$('loop').onclick=()=>{prefs.mode=(prefs.mode+1)%3;if(prefs.mode!=0)prefs.shuffle=false;toast(controls());save()};
$('shuffle').onclick=()=>{prefs.shuffle=!prefs.shuffle;if(prefs.shuffle)prefs.mode=0;controls();save();toast(prefs.shuffle?'随机播放':'已关闭随机播放')};
$('speed').onclick=()=>{const s=[.5,.75,1,1.25,1.5,2];prefs.speed=s[(s.indexOf(prefs.speed)+1)%s.length];controls();save();toast('播放速度 '+prefs.speed+'×')};
$('volume').oninput=e=>{prefs.vol=+e.target.value;controls();save()};
$('mute').onclick=()=>{if(prefs.vol){prefs.resume=prefs.vol;prefs.vol=0}else prefs.vol=prefs.resume||.8;controls();save()};
$('seek').oninput=e=>{preview=-1;A.currentTime=track.duration*e.target.value/10000;update()};
$('full').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{toast('当前浏览器不支持全屏')}};
document.onfullscreenchange=()=>icon('full','expand',document.fullscreenElement?'退出全屏':'全屏');
document.onkeydown=e=>{
 if(document.querySelector('dialog[open]')||e.target.matches('input,textarea,select')||e.ctrlKey||e.altKey||e.metaKey)return;
 if(e.code==='Space'){e.preventDefault();$('play').click()}
 if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();A.currentTime=Math.min(track.duration,Math.max(0,A.currentTime+(e.key==='ArrowLeft'?-5:5)))}
};
let prevPos=-1,prevTrack,prevWidth;
function update(){
 const t=A.currentTime||0,p=t/track.duration||0;
 $('seek').value=p*10000;$('elapsed').textContent=clock(t);$('duration').textContent=clock(track.duration);
 $('seek').setAttribute('aria-valuetext',clock(t)+' / '+clock(track.duration));
 render();drawWave(p)
}
function drawWave(p){
 let c=$('wave'),w=c.clientWidth,h=c.clientHeight,dpr=devicePixelRatio||1;
 if(!w||!h)return;
 if(prevTrack===track&&prevWidth===w&&prevPos===Math.round(p*w*dpr))return;
 prevTrack=track;prevWidth=w;prevPos=Math.round(p*w*dpr);
 c.width=w*dpr;c.height=h*dpr;let ctx=c.getContext('2d');ctx.scale(dpr,dpr);ctx.lineCap='round';
 const css=getComputedStyle(document.body),gold=css.getPropertyValue('--gold'),quiet=css.getPropertyValue('--waves');
 if(track.wave){
  let n=Math.floor(w/4);ctx.lineWidth=2.3;
  for(let i=0;i<n;i++){
   let val=track.wave[Math.floor(i/n*track.wave.length)],v=Math.min(h*.74,Math.max(3,h*(val+26)/21)),x=(i+.5)*w/n;
   ctx.strokeStyle=x<p*w?gold:quiet;ctx.beginPath();ctx.moveTo(x,(h-v)/2);ctx.lineTo(x,(h+v)/2);ctx.stroke()
  }
 }else{ctx.fillStyle=quiet;ctx.fillRect(0,h/2-2,w,4);ctx.fillStyle=gold;ctx.fillRect(0,h/2-2,w*p,4)}
 ctx.fillStyle=gold;ctx.beginPath();ctx.arc(Math.max(5,Math.min(w-5,p*w)),h/2,5,0,Math.PI*2);ctx.fill()
}
new ResizeObserver(()=>{prevWidth=-1;drawWave(A.currentTime/track.duration||0);if(lyrics.length)render(true)}).observe($('stage'));
function page(show){
 $('lib').hidden=!show;$('player').hidden=show;on('now',!show);on('library',show);
 if(show)drawLibrary();else render(true)
}
$('now').onclick=()=>page(false);$('library').onclick=()=>page(true);
function collection(){
 let a=lib==='all'?ids():lib==='stars'?prefs.favs:prefs.lists.find(l=>l.id===lib)?.songs||[];
 let q=$('search').value.trim().toLowerCase();return a.filter(id=>{let t=find(id);return t&&(t.title+' '+t.artist).toLowerCase().includes(q)})
}
function changeLib(id){lib=id;$('search').value='';drawLibrary()}
$('all').onclick=()=>changeLib('all');$('stars').onclick=()=>changeLib('stars');$('search').oninput=drawLibrary;
function drawLibrary(){
 if($('lib').hidden)return;
 on('all',lib==='all');on('stars',lib==='stars');let list=prefs.lists.find(l=>l.id===lib);
 $('lists').replaceChildren(...prefs.lists.map(l=>btn(l.name,'list',()=>changeLib(l.id),l===list?'on':'',true)));
 let q=collection();$('heading').textContent=(list?.name||(lib==='all'?'全部音乐':'我的收藏'))+' · '+q.length;
 $('manage').hidden=!list;$('manage').onclick=()=>listForm(list);$('playall').disabled=!q.length;
 $('playall').onclick=()=>{page(false);select(q[0],true,q)};
 $('songs').replaceChildren(...q.map(id=>row(find(id),q,false)));
 if(!q.length){let empty=el('div','',$('search').value?'没有匹配的歌曲':list?'到「全部音乐」点歌曲旁的加号，添加到这个歌单。':'点击歌曲旁的爱心即可收藏');empty.id='empty';$('songs').append(empty)}
}
function row(t,q,isQueue){
 let r=el('div','row'),b=btn(t.title,null,()=>{closePanel();page(false);select(t.id,true,q)},'song'+(track===t?' on':''));
 b.replaceChildren();let image=el('img');image.loading='lazy';showArt(image,currentArt(t));image.alt='';let info=el('div','cut');info.append(el('strong','',t.title),el('small','',t.artist));b.append(image,info);r.append(b,el('time','',t.duration?clock(t.duration):'--:--'));
 if(!isQueue)r.append(btn('收藏','heart',()=>favorite(t.id),'heart'+(prefs.favs.includes(t.id)?' on':'')),btn('添加到歌单','addlist',()=>chooseList(t.id)),btn('更多','more',()=>more(t)));
 return r
}
$('queue').onclick=()=>{let q=queue.filter(find);modal('播放队列 · '+q.length).append(...q.map(id=>row(find(id),q,true)))};
$('create').onclick=()=>listForm();
function listForm(list,addId){
 let p=modal(list?'管理歌单':'创建歌单','<label>歌单名称<input id="name" maxlength="50" placeholder="输入歌单名称"></label>');
 $('name').value=list?.name||'';$('name').focus();
 let actions=el('div','actions');
 if(list)actions.append(btn('删除歌单',null,()=>{if(!confirm('删除歌单？音乐库内的歌曲会保留。'))return;prefs.lists=prefs.lists.filter(l=>l!==list);changeLib('all');save();closePanel()},'danger'));
 let submit=btn(list?'保存':'创建',null,()=>{
  let name=$('name').value.trim();if(!name||prefs.lists.some(l=>l!==list&&l.name===name))return $('err').textContent='请输入不重复的歌单名称';
  if(list)list.name=name;else{let item={id:crypto.randomUUID(),name,songs:addId?[addId]:[]};prefs.lists.push(item);if(!addId)changeLib(item.id)}
  save();closePanel();drawLibrary();toast(addId?'已添加到「'+name+'」':'歌单已保存')
 },'primary');$('name').onkeydown=e=>{if(e.key==='Enter')submit.click()};actions.append(submit);p.append(actions)
}
function chooseList(id){
 let p=modal('添加到歌单');p.append(btn('新建歌单','plus',()=>listForm(null,id),'choice on',true));
 for(const l of prefs.lists){
  let has=l.songs.includes(id);
  p.append(btn(l.name+(has?' · 已添加，点击移除':''),has?'check':'list',()=>{
   if(has)l.songs=l.songs.filter(x=>x!==id);else l.songs.push(id);
   save();closePanel();drawLibrary();toast(has?'已从歌单移除':'已加入「'+l.name+'」')
  },'choice',true))
 }
}
function more(t){
 let p=modal(t.title);p.append(btn('编辑歌曲和歌词','edit',()=>editor(t),'choice',true),btn('添加到歌单','addlist',()=>chooseList(t.id),'choice',true));
 if(local.has(t.id))p.append(el('p','hint',t.audioVersion&&!t.loaded?'本地文件 · '+decodeURIComponent(t.path):lyricSourceLabel(t)));
 else if(t!==demo)p.append(btn('从音乐库删除','close',async()=>{
  if(!confirm('删除这首歌的本地副本和字幕？原始文件会保留。'))return;
  try{await storeSong('delete',t.id)}catch(e){$('err').textContent=e.message;return}
  tracks=tracks.filter(x=>x!==t);prefs.favs=prefs.favs.filter(i=>i!==t.id);prefs.lists.forEach(l=>l.songs=l.songs.filter(i=>i!==t.id));queue=queue.filter(i=>i!==t.id);
  if(track===t)select(demo.id,false,ids());save();closePanel();drawLibrary()
 },'choice danger',true))
}

