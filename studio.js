const nativeApp=!!(window.chrome?.webview&&location.hostname==='tinglan.invalid');
const host=nativeApp?window.chrome.webview:null;
const themes={
 mist:['晴空','浅蓝与瓷白','#ebf5ff','#a7d9f1','#1666af'],
 sand:['杏桃','暖杏与珊瑚','#fff4db','#ffcebd','#b94329'],
 mint:['青瓷','薄荷与湖绿','#f2fbef','#99dfd2','#006b60'],
 blue:['深海','靛蓝与浅金','#234764','#101c34','#ffda91'],
 plum:['暮紫','紫藤与月光','#61517b','#201d39','#f0c8ff'],
 rose:['樱雨','樱粉与莓红','#fff1f7','#efadca','#a32c59'],
 pine:['松林','墨绿与萤光','#226058','#0b242a','#8deac3'],
 ember:['晚霞','绛红与橙金','#874358','#301f36','#ffc18e']
};
Object.assign(paths,{
 palette:'M12 3a9 9 0 1 0 0 18c3 0 3-2 2-3s-1-4 2-4h2c5 0 4-11-6-11ZM7 10h.2M10 7h.2M15 7h.2M18 10h.2',
 captions:'M3 4h18a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1ZM6 11h4m4 0h4M6 15h12',
 upload:'M12 16V3m-5 5 5-5 5 5M4 14v5q0 2 2 2h12q2 0 2-2v-5',
 doc:'M5 2h9l5 5v15H5zM14 2v6h5M9 12h6m-6 4h6'
});
function theme(id){
 if(!Object.hasOwn(themes,id))id='mist';
 prefs.theme=id;document.body.dataset.theme=id;
 document.body.classList.toggle('light',['mist','mint','sand','rose'].includes(id));
 document.querySelector('meta[name=theme-color]').content=themes[id][2];
 document.documentElement.style.setProperty('--gold',themes[id][4]);prevWidth=-1;
 if(track)drawWave(A.currentTime/track.duration||0);
}
let selectedSkin=1,lyricSize=34;
const lyricStyles=[
 ['深海金','#132033','#FFFFFF','#FFD98D'],['透明描边','transparent','#FFFFFF','#FFDC71'],
 ['晴空蓝','#ECF6FF','#193553','#075FCC'],['杏花笺','#FFF1DA','#553129','#B82F21'],
 ['薄荷绿','#E4FAEF','#15443D','#01785B'],['暮光紫','#2A203F','#FEF6FF','#EBB5FF'],
 ['樱花粉','#FFF1F6','#54253D','#AD2258'],['萤火绿','#102F2D','#F3FFF9','#8DEAC3'],
 ['琥珀橙','#37202E','#FFF5EE','#FFC18E']
];
function skinMenu(){
 const p=modal('桌面歌词皮肤','<p class="hint">选择后独立保存，不影响主窗口。透明款只显示带描边的歌词和译文。</p><div class="skinGrid" id="skins"></div>');
 lyricStyles.forEach(([name,bg,ink,accent],id)=>{
  const b=btn(name,null,()=>{selectedSkin=id;sendHost({type:'skin',skin:id});closePanel();toast('桌面歌词 · '+name)},'skinPick');
  b.replaceChildren();const ex=el('span','skinExample');
  ex.style.backgroundColor=bg;ex.style.color=ink;
  const sung=el('b','','海风');sung.style.color=accent;ex.append(sung,'吹过');
  if(id===1)ex.classList.add('glass');
  const cap=el('span','',name);if(id===selectedSkin)cap.insertAdjacentHTML('beforeend',svg('check'));
  b.append(ex,cap);b.setAttribute('aria-pressed',id===selectedSkin);$('skins').append(b)
 });
 const controls=el('div','offsetRow'),display=el('span','',lyricSize+' px');display.id='lyricSize';
 controls.append(el('b','','歌词字号'),btn('缩小',null,()=>sendHost({type:'size',skin:-1}),'pill'),display,btn('放大',null,()=>sendHost({type:'size',skin:1}),'pill'));
 p.prepend(controls)
}
function themeMenu(){
 modal('背景主题','<p class="hint">点击上一首、下一首或自动切换到另一首歌时，背景会随机换色。</p><div id="swatches"></div>');
 for(let [id,[title,desc,a,b,accent]] of Object.entries(themes)){
  let item=btn(title,null,()=>{theme(id);save();closePanel();toast('已切换为「'+title+'」')},'swatch');
  item.replaceChildren();let pic=el('span','sw');pic.style.cssText='background:linear-gradient(135deg,'+a+','+b+');color:'+accent;
  pic.innerHTML=svg('music');const label=el('span','swLabel');label.append(el('b','',title),el('small','hint',desc));item.append(pic,label);item.setAttribute('aria-pressed',id===prefs.theme);
  if(prefs.theme===id)item.insertAdjacentHTML('beforeend',svg('check'));$('swatches').append(item)
 }
}
let pickTheme=btn('背景主题','palette',themeMenu,'toolbtn');pickTheme.id='themes';
$('full').before(pickTheme);theme(prefs.theme);
let floating=false,cc;
function sendHost(v){if(host)host.postMessage(JSON.stringify(v))}
function ccState(enabled){floating=enabled;on('cc',enabled);cc.title=enabled?'关闭桌面歌词':'开启桌面歌词';cc.setAttribute('aria-label',cc.title)}
function packet(){
 if(!floating)return;
 sendHost({type:'score',title:track.title,artist:track.artist,duration:track.duration*1000,
 trans:prefs.trans,lines:lyrics.map(l=>({text:l.text,zh:l.zh||'',start:l.start,end:l.end,
 words:(l.words||[]).map(w=>({text:w.text,start:w.start,end:w.end}))}))});
 syncTime()
}
function syncTime(){
 if(!floating)return;
 sendHost({type:'clock',ms:A.currentTime*1000+(track.offset||0),running:!A.paused&&!A.ended&&!A.seeking&&A.readyState>=3,rate:A.playbackRate})
}
function installTitleBar(){
 Object.assign(paths,{
  minimize:'M4 12h16',maximize:'M5 5h14v14H5z',
  restore:'M8 8V4h12v12h-4M4 8h12v12H4z'
 });
 const bar=el('div');bar.id='titlebar';
 const label=el('div','windowTitle',document.title);
 new MutationObserver(()=>label.textContent=document.title).observe(document.querySelector('title'),{childList:true});
 const control=(name,path,type)=>btn(name,path,()=>sendHost({type}));
 const max=control('最大化','maximize','maximize');max.id='maximize';
 const choice=$('closeChoice');
 const askClose=()=>{if(!choice.open)choice.showModal()};
 $('cancelClose').onclick=()=>choice.close();
 $('keepPlaying').onclick=()=>{choice.close();sendHost({type:'minimize'})};
 $('exitApp').onclick=()=>{choice.close();sendHost({type:'exit'})};
 const close=btn('关闭窗口','close',askClose);close.id='closeWindow';
 bar.append(label,control('最小化到托盘','minimize','minimize'),max,close);
 const edge=el('div','resizeTop');bar.append(edge);
 edge.onmousedown=e=>{e.stopPropagation();if(e.button===0)sendHost({type:'resize-top'})};
 document.body.prepend(bar);
 // Older WebView2 versions need a native caption drag fallback.
 bar.onmousedown=e=>{
  if(!bar.classList.contains('draggable')&&e.button===0&&!e.target.closest('button'))
   sendHost({type:e.detail===2?'maximize':'drag'})
 };
 host.addEventListener('message',e=>{
  if(e.data==='ask-close')askClose();
  if(e.data==='draggable')bar.classList.add('draggable');
  if(['normal','maximized','fullscreen'].includes(e.data)){
   bar.hidden=e.data==='fullscreen';
   icon('maximize',e.data==='maximized'?'restore':'maximize',e.data==='maximized'?'还原':'最大化');
   icon('full','expand',bar.hidden?'退出全屏':'全屏')
  }
 })
}
if(host){
 installTitleBar();
 sendHost({type:'title-ready'});
 paths.skin='M4 5h16v4H4zM7 12h10v2l-3 2v4h-4v-4l-3-2z';
 const skins=btn('桌面歌词皮肤与字号','skin',skinMenu,'toolbtn');skins.id='lyricStyles';
 $('add').before(skins);
 cc=btn('桌面歌词','captions',()=>{ccState(!floating);sendHost({type:'show',visible:floating});if(floating)packet()},'pill',true);
 cc.id='cc';cc.innerHTML=svg('captions')+'<span>桌面歌词</span>';skins.before(cc);ccState(false);
 host.addEventListener('message',e=>{
  if(/^size:\d+$/.test(e.data)){lyricSize=Number(e.data.slice(5));if($('lyricSize'))$('lyricSize').textContent=lyricSize+' px'}
  if(/^skin:[0-8]$/.test(e.data))selectedSkin=Number(e.data.slice(-1));
  if(e.data==='hidden')ccState(false);
  if(['prev','play','next','shuffle','loop','cc'].includes(e.data))$(e.data).click();
  if(e.data==='toggle')$('play').click()
 });
 for(const k of ['timeupdate','playing','pause','seeking','seeked','ratechange','ended','waiting','loadeddata'])A.addEventListener(k,syncTime);
 $('trans').addEventListener('click',packet);
 setInterval(syncTime,400);
 const fs=$('full');fs.onclick=()=>sendHost({type:'fullscreen'});
 window.addEventListener('keydown',e=>{if(e.key==='Escape'&&!document.querySelector('dialog[open]'))sendHost({type:'escape'})});
}
function coverEditor(t){
 let saved=t?.cover||'',pic=null,position=50,auto=false;
 const box=$('artBox'),input=$('artInput'),thumb=$('artThumb'),title=$('artTitle'),detail=$('artHint'),crop=$('crop'),shift=$('shift');
 const placeholder=originalArt(t);
 function refresh(){
  const have=!!(pic||saved);
  showArt(thumb,pic?.src||saved||placeholder);
  thumb.style.objectPosition=position+'% '+position+'%';
  $('artRemove').hidden=!have;
  $('artPick').textContent=have?'更换':'选择图片';
  title.textContent=have?(auto?'内嵌封面':'歌曲封面'):placeholder===blankCover?'封面 · 可选':'歌曲目录封面';
  crop.hidden=!pic||pic.width===pic.height;
  detail.textContent=pic?pic.width+' × '+pic.height+' px'+(Math.min(pic.width,pic.height)<600?' · 小图可能模糊':'')+(crop.hidden?'':' · 可调整取景'):saved?'已保存 · 正方形':placeholder===blankCover?'建议 1200 × 1200 px · JPG / PNG / WebP':'更换后可移除自选图片，恢复原图';
  shift.value=position;
  if(!crop.hidden)$('shiftLabel').textContent=pic.width>pic.height?'左右取景':'上下取景';
 }
 function reset(){saved='';pic=null;auto=false;position=50;refresh()}
 $('artPick').onclick=$('artPreview').onclick=()=>input.click();$('artRemove').onclick=reset;
 shift.oninput=()=>{position=Number(shift.value);thumb.style.objectPosition=position+'% '+position+'%'};
 refresh();
 return {
  async set(file,embedded=false){
   if(embedded&&(saved||pic&&!auto))return;
   if(file.size>10*1024*1024)throw Error('封面超过 10 MiB，请选更小的图片。');
   const a=new Uint8Array(await file.slice(0,12).arrayBuffer()),sig=String.fromCharCode(...a);
   if(!(a[0]===255&&a[1]===216&&a[2]===255||a[0]===137&&sig.slice(1,4)==='PNG'||sig.startsWith('RIFF')&&sig.slice(8)==='WEBP'))throw Error('请选择有效的 JPG、PNG 或 WebP 图片。');
   const data=await new Promise((ok,fail)=>{let r=new FileReader();r.onload=()=>ok(r.result);r.onerror=()=>fail(Error('读取图片失败'));r.readAsDataURL(file)});
   let im=new Image();im.src=data;try{await im.decode()}catch{throw Error('图片无法解码，请检查图片文件。')}
   if(im.width*im.height>40000000)throw Error('封面超过 4000 万像素，请先缩小图片。');
   if(!box.isConnected)return;pic=im;position=50;auto=embedded;refresh()
  },
  clearAuto(){if(auto)reset()},
  value(){
   if(!pic)return saved;
   let c=document.createElement('canvas'),d=Math.min(pic.width,pic.height);
   c.width=c.height=Math.min(1200,d);let ctx=c.getContext('2d');
   ctx.imageSmoothingQuality='high';ctx.drawImage(pic,(pic.width-d)*position/100,(pic.height-d)*position/100,d,d,0,0,c.width,c.height);
   return c.toDataURL('image/webp',.92)
  }
 }
}
function embeddedPicture(bytes,from,to){
 let i=from,encoding=bytes[i++],m=i;
 while(i<to&&bytes[i])i++;
 let type=String.fromCharCode(...bytes.subarray(m,Math.min(i,m+40))).toLowerCase();
 if(!/^image\/(jpeg|jpg|png|webp)$/.test(type))return;
 i++;let kind=bytes[i++],step=encoding===1||encoding===2?2:1;
 while(i<to&&(bytes[i]||step===2&&bytes[i+1]))i+=step;
 i+=step;if(i>=to)return;
 return {file:new Blob([bytes.subarray(i,to)],{type}),kind}
}
const dropHTML='<input id="file" type="file" hidden accept="audio/*,.mp3,.m4a,.flac,.wav,.ogg,.aac,.opus">'+
 '<button class="dropbox" id="pick" type="button"><span class="dropIcon">'+svg('upload')+'</span><span class="cut"><strong id="filetitle">点击选择或拖入音频</strong><small id="filedetail">可同时拖入一首歌、一张封面和一份歌词</small></span><span class="change">选择文件</span></button>'+
 '<div class="two"><label>歌名<input id="trackName" maxlength="150" placeholder="自动读取"></label><label>歌手<input id="singer" maxlength="90" placeholder="选填"></label></div>';
async function measure(file){
 return new Promise((res,rej)=>{
  const a=new Audio(),url=URL.createObjectURL(file),finish=d=>{URL.revokeObjectURL(url);if(d>0&&isFinite(d))res(d);else rej(Error('无法读取音频，请换用受支持的 MP3 或 WAV 文件'))};
  a.onloadedmetadata=()=>finish(a.duration);a.onerror=()=>finish(0);a.src=url
 })
}
async function tags(file){
 const bytes=new Uint8Array(await file.slice(0,10485760).arrayBuffer()),str=(i,n)=>String.fromCharCode(...bytes.subarray(i,i+n));
 const result={},size=(pos,sync)=>bytes.subarray(pos,pos+4).reduce((v,b)=>v*(sync?128:256)+b,0);
 if(str(0,3)!=='ID3'||![3,4].includes(bytes[3]))return result;
 let limit=Math.min(bytes.length,size(6,true)+10);
 for(let i=10;i+10<limit;){
  const key=str(i,4),n=size(i+4,bytes[3]===4);if(n<1||n>limit-i-10)break;
  if(key==='APIC'){const found=embeddedPicture(bytes,i+10,i+10+n);if(found&&(!result.picture||found.kind===3))result.picture=found.file}
  if(key==='TIT2'||key==='TPE1'){
   const enc=['iso-8859-1','utf-16le','utf-16be','utf-8'][bytes[i+10]];
   if(enc)result[key]=new TextDecoder(enc).decode(bytes.subarray(i+11,i+10+n)).replace(/\0/g,'').trim().slice(0,120)
  }
  i+=10+n
 }
 return result
}
function studio(t,files){
 const fresh=!t;
 const p=modal(fresh?'导入音乐':t===demo?'编辑歌词':'编辑歌曲',
 (fresh?dropHTML:t===demo?'':'<div class="two"><label>歌名<input id="trackName" maxlength="150"></label><label>歌手<input id="singer" maxlength="90"></label></div>')+
 '<div class="artBox" id="artBox"><input id="artInput" type="file" accept="image/png,image/jpeg,image/webp,.jpg,.jpeg,.png,.webp" hidden><button id="artPreview" title="选择封面"><img id="artThumb" alt="封面预览"></button><div class="metaArt"><strong id="artTitle"></strong><small id="artHint"></small></div><button id="artPick" class="minor"></button><button id="artRemove" class="minor">移除</button></div><label id="crop" hidden><span id="shiftLabel"></span><input id="shift" type="range" min="0" max="100" value="50"></label>'+
 '<div class="sect">歌词 <small>可选</small></div><div class="tabs" id="modes"></div>'+
 '<input hidden type="file" id="lyfile" accept=".lrc,.srt,.json,.vtt,.txt"><div id="source"></div>'+
 '<details id="advanced"><summary>时间校准与导出</summary><div class="offsetRow"><span>提前显示（毫秒）<small>负数为延后</small></span><input id="offset" aria-label="字幕偏移量" type="number" step="10" value="0"></div><div id="opts"></div></details>'+
 '<div class="actions" id="actions"></div>');
 let mode=t?.raw?'keep':'none',audioFile=null,duration=t?.duration||0,fileRaw='',pasted='',filename='',loadId=0;
 const artEdit=folderTrack(t)?null:coverEditor(t);$('artBox').hidden=!artEdit;$('artInput').onchange=e=>{loadFiles(e.target.files);e.target.value=''};
 let activeLoads=0;
 const error=s=>$('err')&&($('err').textContent=s);
 const fromFolder=local.has(t?.id),source=fromFolder?(t.sourceRaw??t.raw):'';
 const previous=fromFolder?diskEdits.get(t.id):null;
 let keepRaw=t?.raw,selectedSource=false;
 const draft=()=>mode==='none'?'':mode==='keep'?keepRaw:mode==='file'?fileRaw:$('text').value.trim();
 if(!fresh&&t!==demo){
  const origin=el('div','hint',lyricSourceLabel(t));origin.id='lyricOrigin';
  $('modes').before(origin);
  if(fromFolder&&previous?.raw!=null&&previous.raw!==source){
   const choose=(label,value)=>btn(label,null,()=>{
    keepRaw=value;selectedSource=true;switchTo(value?'keep':'none');
    origin.firstChild.textContent='待保存 · '+label+' '
   },'minor');
   origin.append(el('br'),choose('使用目录歌词',source),choose('使用应用内副本',previous.raw))
  }
 }
 $('offset').value=t?.offset||0;
 if(t&&t!==demo){$('trackName').value=t.title;$('singer').value=t.artist}
 function simplePreview(raw,name){
  let data=parse(raw,duration||86400);
  if(!data.length)throw Error('文件中没有可用的歌词');
  let wrap=el('div','attachment'),info=el('div','cut');
  info.append(el('strong','cut',name),el('small','cut',(data[0].approx?'按行估算':data.some(l=>l.words?.length)?'逐字同步':'逐行同步')+' · '+data.length+' 行 · '+data[0].text));wrap.innerHTML=svg('doc');wrap.append(info);
  if(mode==='file')wrap.append(btn('更换',null,()=>$('lyfile').click(),'minor'));
  if(mode==='keep'||mode==='file')wrap.append(btn('编辑',null,()=>{pasted=raw;switchTo('paste')},'minor'));
  $('source').append(wrap)
 }
 const modes={...(t?.raw||fromFolder&&(source||previous?.raw)?{keep:'保留原词'}:{}),none:fresh?'稍后添加':'无歌词',file:'字幕文件',paste:'粘贴歌词'};
 function switchTo(next){
  if($('text'))pasted=$('text').value;
  mode=next;error('');$('source').replaceChildren();$('modes').replaceChildren();
  for(const [k,title] of Object.entries(modes)){
   let b=btn(title,null,()=>switchTo(k),k===mode?'on':'');b.setAttribute('aria-pressed',k===mode);$('modes').append(b)
  }
  $('advanced').hidden=mode==='none';$('opts').hidden=!t;
  $('advanced').querySelector('summary').textContent=fresh?'时间校准':'时间校准与导出';
  if(mode==='file'&&!fileRaw){
   let b=btn('选择字幕文件','doc',()=>$('lyfile').click(),'filebtn',true);
   $('source').append(b,el('p','hint','支持 LRC、SRT、VTT、TXT 和听澜 JSON，也可直接拖入。'))
  }else if(mode==='paste'){
   const area=el('textarea');area.id='text';area.value=pasted;area.placeholder='每行一句，也可以粘贴带时间戳的 LRC';area.spellcheck=false;area.setAttribute('aria-label','歌词内容');$('source').append(area);
   if(t===track){
    const row=el('div','stamp');
    row.append(btn('播放 / 暂停',null,()=>$('play').click()),btn('标记当前行',null,()=>stampHere(area,error)),btn('回退 3 秒',null,()=>A.currentTime=Math.max(0,A.currentTime-3)));$('source').append(row)
   }
   $('source').append(el('p','hint','没有时间戳时按行均分歌曲时长，可在播放时逐行标记。'))
  }else if(mode==='file'||mode==='keep'){
   try{simplePreview(draft(),mode==='file'?filename:'当前歌词')}catch(e){error(e.message);if(mode==='file')$('source').append(btn('重新选择字幕','doc',()=>$('lyfile').click(),'filebtn',true))}
  }
 }
 async function loadFiles(list){
  const all=Array.from(list),subs=all.filter(f=>/\.(lrc|srt|txt|vtt|json)$/i.test(f.name)),pics=all.filter(f=>/\.(jpe?g|png|webp)$/i.test(f.name)||f.type.startsWith('image/')),songs=all.filter(f=>!subs.includes(f)&&!pics.includes(f));
  if(!artEdit&&pics.length)return error('请把图片保存到音频所在目录。');
  if(songs.length>1||pics.length>1||subs.length>1||(!fresh&&songs.length))return error(fresh?'每次可导入一首歌、一张封面和一份字幕。':'此处可更换封面和字幕。');
  if(!all.length)return;
  const id=++loadId;activeLoads++;submit.disabled=true;error('');
  try{
   if(songs.length){
    const f=songs[0];audioFile=null;duration=0;$('filetitle').textContent='正在读取…';$('filedetail').textContent=f.name;
    const [d,m]=await Promise.all([measure(f),tags(f).catch(()=>({}))]);
    if(id!==loadId||!p.contains(submit))return;
    audioFile=f;duration=d;$('filetitle').textContent=f.name;$('filedetail').textContent=clock(d)+'  ·  '+(f.size/1048576).toFixed(1)+' MB';$('pick').classList.add('ready');$('pick').querySelector('.change').textContent='更换';$('pick').querySelector('.dropIcon').innerHTML=svg('music');
    $('trackName').value=m.TIT2||f.name.replace(/\.[^.]+$/,'');$('singer').value=m.TPE1||''
    artEdit.clearAuto();if(!pics.length&&m.picture)await artEdit.set(m.picture,true).catch(()=>{})
   }
   if(pics.length)await artEdit.set(pics[0]);
   if(subs.length){
    const f=subs[0];if(f.size>5242880)throw Error('字幕文件超过 5 MB，请检查文件');
    const bytes=await f.arrayBuffer();if(id!==loadId||!p.contains(submit))return;
    let value;try{value=new TextDecoder('utf-8',{fatal:true}).decode(bytes)}catch{value=new TextDecoder('gb18030').decode(bytes)}
    if(!value.trim())throw Error('字幕文件为空');
    fileRaw=value;filename=f.name;switchTo('file')
   }else if(mode==='file')switchTo('file')
  }catch(e){if(id===loadId&&p.contains(submit)){if(songs.length&&!audioFile)$('filetitle').textContent='重新选择音频';error(e.message)}}
  finally{activeLoads--;submit.disabled=activeLoads>0}
 }
 if(fresh){$('pick').onclick=()=>$('file').click();$('file').onchange=e=>{loadFiles(e.target.files);e.target.value=''}}
 $('lyfile').onchange=e=>{loadFiles(e.target.files);e.target.value=''};
 p.ondragover=e=>{e.preventDefault();if($('modes'))p.classList.add('over')};p.ondragleave=()=>p.classList.remove('over');
 p.ondrop=e=>{e.preventDefault();p.classList.remove('over');if($('modes'))loadFiles(e.dataTransfer.files)};
 if(t===demo)$('opts').append(btn('恢复内置字幕',null,()=>{fileRaw=JSON.stringify(assets.lyrics,null,2);filename='内置字幕';$('offset').value=0;switchTo('file')},'minor'));
 if(t)$('opts').append(btn('导出 JSON',null,()=>{
  try{
   const lines=parse(draft(),duration),shift=Number($('offset').value)||0;if(!lines.length)throw Error('请先输入歌词');
   for(const l of lines)for(const item of [l,...(l.words||[]),...(l.words||[]).flatMap(w=>w.kana||[])]){item.start-=shift;item.end-=shift}
   let a=el('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({unit:'ms',lines},null,2)],{type:'application/json'}));a.download=t.title+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
  }catch(e){error(e.message)}
 },'minor'));
 const submit=btn(fresh?'导入并播放':'保存',null,async()=>{
  if(activeLoads)return;submit.disabled=true;
  try{
   if(fresh&&!audioFile)throw Error('请先选择一首音频。');
   let raw=draft(),ls=parse(raw,duration),offset=mode==='none'?0:Number($('offset').value)||0;
   if(mode!=='none'&&!ls.length)throw Error('请选择字幕或输入歌词，也可以切换到“'+modes.none+'”。');
   if(Math.abs(offset)>=duration*1000)throw Error('时间偏移不能超过歌曲时长。');
   const cover=artEdit?.value();
   if(t===demo){
    t.raw=raw;t.offset=offset;await persist(t)
   }
   else{
    const data={id:t?.id||crypto.randomUUID(),title:$('trackName').value.trim()||'未命名',artist:$('singer').value.trim()||'本地音乐',...(local.has(t?.id)?{}:{blob:t?.blob||audioFile,duration}),raw,offset,cover};
    if(fromFolder){
     if(local.get(t.id)!==t||(t.sourceRaw??t.raw)!==source||t.audioVersion&&!t.loaded)
      throw Error('目录歌词已更改，请重新打开编辑窗口。');
     // Metadata-only saves must never pin a copy of the directory lyrics.
     if(!selectedSource&&(mode==='keep'||mode==='none'&&!t.raw)&&previous?.raw!=null){
      data.raw=previous.raw;data.lyricsBase=previous.lyricsBase
     }else if(raw===source)delete data.raw;
     else data.lyricsBase=source;
     await persist(data);
     applyLocalEdit(t);useSourceLyrics(t,source)
    }else{
     await persist(data);if(t)Object.assign(t,data);else{tracks.push(data);select(data.id,true,ids());page(false)}
    }
   }
   if(t===track){$('title').textContent=t.title;$('artist').textContent=t.artist;document.title=t.title+' · 听澜';artwork();mount()}
   closePanel();drawLibrary();toast(ls[0]?.approx?'已保存 · 纯文本时间为估算值':t?'已保存':'已加入音乐库')
  }catch(e){error(e.name==='QuotaExceededError'?'浏览器空间不足，请先释放空间':e.message)}
  finally{submit.disabled=false}
 },'primary');
 $('actions').append(btn('取消',null,closePanel),submit);switchTo(mode);
 if(files)loadFiles(files)
}
function stampHere(input,error){
 const raw=input.value;
 if(!raw.trim()||raw.trim().startsWith('{')||raw.includes('-->')||raw.includes('<0'))return error('逐行标记适用于纯文本和逐行 LRC。');
 const start=raw.lastIndexOf('\n',input.selectionStart-1)+1;let end=raw.indexOf('\n',start);if(end<0)end=raw.length;
 let now=Math.round(A.currentTime*1000)+Number($('offset').value||0);
 if(now<0)return error('请减小延后量，或稍后再标记');
 let row=raw.slice(start,end).replace(/^(\[\d+:\d+(?:\.\d+)?\])+/,'');
 const value='['+clock(now/1000)+'.'+String(now%1000).padStart(3,'0')+']'+row;
 input.setRangeText(value,start,end,'end');let pos=Math.min(input.value.length,start+value.length+1);input.setSelectionRange(pos,pos);input.focus();error('')
}
async function editor(t){
 await readDetails(t);
 if(t.audioVersion&&(!t.loaded||local.get(t.id)!==t))return toast('目录正在更新，请稍后重新打开。');
 if(local.has(t.id)&&!t.duration){
  try{t.duration=await new Promise((resolve,reject)=>{
   const a=new Audio();
   a.onloadedmetadata=()=>resolve(a.duration);
   a.onerror=reject;
   a.src=mediaURL(t.path,t)
  })}catch{return toast('无法读取本地音频，请检查路径和格式')}
 }
 studio(t)
}
$('add').onclick=()=>studio();
window.addEventListener('dragover',e=>{if(e.dataTransfer.types.includes('Files'))e.preventDefault()});
window.addEventListener('drop',e=>{e.preventDefault();if(!$('modal').open&&e.dataTransfer.files.length)studio(null,e.dataTransfer.files)});
async function init(){
 controls();let last=prefs.last;
 try{
  await openDB();
  for(const item of await storeSong('getAll')){
   if(item.id==='_art_demo')continue;
   else if(item.id.startsWith('local:')){
    diskEdits.set(item.id,item);const song=local.get(item.id);
    if(song)applyLocalEdit(song)
   }else tracks.push(item)
  }
 }catch{toast('本地数据库不可用，导入功能需要允许浏览器存储')}
 select(find(last)?.id||'demo',false,ids());page(false);if(host)installFolders(last)
}
init();

