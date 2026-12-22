// Windows sends an index, then loads only the active song's large sidecars.
const diskEdits=new Map(),pendingDetails=new Map();
let resumeSong='',demoImages={},requestedRefresh=false;
// Local edits used to snapshot raw lyrics even for a title-only change.
// An intentional override is valid only against the source it was edited from.
function useSourceLyrics(t,source){
 const edit=diskEdits.get(t.id);
 t.sourceRaw=source||'';
 const matches=edit?.lyricsBase===t.sourceRaw ||
  (edit?.lyricsBase===undefined&&!t.sourceRaw);
 t.usingEdit=edit?.raw!=null&&edit.raw!==t.sourceRaw&&matches;
 t.raw=t.usingEdit?edit.raw:t.sourceRaw
}
function applyLocalEdit(t){
 const edit=diskEdits.get(t.id);
 if(edit)for(const key of ['title','artist','offset'])if(edit[key]!=null)t[key]=edit[key];
 if(!t.audioVersion)useSourceLyrics(t,t.sourceRaw??t.raw);
 return t
}
function lyricSourceLabel(t){
 if(t===demo)return '内置示例';
 if(!local.has(t.id))return '导入的独立副本，未关联音乐目录';
 const native=!!t.audioVersion,root=native?$('folderStatus')?.title:'';
 const file=decodeURIComponent(t.path),dir=file.slice(0,file.lastIndexOf('/')+1);
 const relative=t.lyricsName?dir+t.lyricsName:file;
 const full=root?root.replace(/[\\/]$/,'')+'\\'+relative.replaceAll('/','\\'):relative;
 const label=t.usingEdit?'使用应用内编辑':t.sourceRaw?(native?'使用目录歌词':'使用打包歌词'):'未找到配套歌词';
 return label+' · '+full
}
function readDetails(t){
 if(!t?.audioVersion||t.loaded)return Promise.resolve();
 if(!pendingDetails.has(t.id)){
  const promise=new Promise(resolve=>{
   const finish=()=>{clearTimeout(timeout);pendingDetails.delete(t.id);resolve()};
   const timeout=setTimeout(finish,5000);
   pendingDetails.set(t.id,{finish});
  });
  pendingDetails.get(t.id).promise=promise;
  sendHost({type:'details',id:t.id})
 }
 return pendingDetails.get(t.id).promise
}
function applyDetails(data){
 const t=local.get(data.id);
 if(!t||t.version!==data.version)return;
 t.loaded=true;
 useSourceLyrics(t,data.raw);
 try{
  const values=JSON.parse(data.wave);
  if(Array.isArray(values)&&values.length===720&&values.every(Number.isFinite))t.wave=values
 }catch{}
 pendingDetails.get(t.id)?.finish();
 if(track===t){prevWidth=-1;mount();update()}
}
function diskSong(item){
 let meta={};
 try{meta=JSON.parse(item.metadata)||{}}catch{}
 const t={...item,artist:'本地音乐',album:'',duration:0,offset:0,raw:''};
 for(const k of ['title','artist','album'])if(typeof meta[k]==='string'&&meta[k].trim())t[k]=meta[k];
 if(Number.isFinite(meta.duration)&&meta.duration>0)t.duration=meta.duration;
 return applyLocalEdit(t)
}
function updateFolder(data){
 const status=$('folderStatus');
 status.title=data.path;
 const name=data.path.split(/[\\/]/).filter(Boolean).pop()||data.path;
 if(data.type==='library-error'){
  status.textContent=name+' · 暂时无法读取，正在重试';requestedRefresh=false;return
 }
 status.textContent=name+' · '+data.songs.length+' 首 · '+(data.watching?'自动更新':'定时更新')+(data.skipped?' · 已跳过 '+data.skipped+' 个目录':'');
 const sameQueue=queue.length===tracks.length&&tracks.every((t,i)=>queue[i]===t.id);
 const imports=tracks.filter(t=>t!==demo&&!local.has(t.id));
 const next=new Map();
 if(data.standard&&assets.embedded)for(const item of assets.local)next.set(item.id,applyLocalEdit({...item,offset:0}));
 for(const item of data.songs){
  const old=local.get(item.id),song=diskSong(item);
  if(old?.audioVersion===item.audioVersion){
   song.duration=old.duration||song.duration;
   if(!requestedRefresh&&old.version===item.version){
    song.raw=old.raw;song.wave=old.wave;song.loaded=old.loaded
   }else pendingDetails.get(item.id)?.finish();
   Object.assign(old,song);
   if(!song.loaded){old.loaded=false;old.wave=null;old.sourceRaw=undefined;old.usingEdit=false}
   next.set(item.id,old)
  }else next.set(item.id,song)
 }
 for(const [id,request] of pendingDetails)if(next.get(id)!==local.get(id))request.finish();
 local.clear();for(const [id,t] of next)local.set(id,t);
 demoImages=data.images;
 demoPaths.splice(1,demoPaths.length,...new Set([...Object.keys(assets.demoExtras||{}),...Object.keys(demoImages)].filter(n=>n.toLowerCase()!=='harbor.jpg')));
 tracks=[demo,...local.values(),...imports];
 queue=sameQueue?ids():queue.filter(find);
 historyIds=historyIds.filter(find);
 const restore=resumeSong&&local.has(resumeSong)&&track===demo&&A.paused&&!A.currentTime;
 if(restore)select(resumeSong,false,ids());
 else if(!find(track.id))select('demo',false,ids());
 else if(find(track.id)!==track||A.error)select(track.id,!A.paused);
 else{
  $('title').textContent=track.title;$('artist').textContent=track.artist;$('album').textContent=track.album||'';
  document.title=track.title+' · 听澜';
  artwork();readDetails(track);drawLibrary();packet()
 }
 resumeSong='';
 if(requestedRefresh){toast('已刷新 · '+data.songs.length+' 首本地音乐');requestedRefresh=false}
}
function installFolders(last){
 if(last.startsWith('local:')&&!find(last))resumeSong=last;
 paths.folder='M3 5h7l2 2h9v12H3zM3 10h18';
 paths.refresh='M20 6v5h-5M4 18v-5h5M20 11a8 8 0 0 0-14-4M4 13a8 8 0 0 0 14 4';
 const row=el('div','folderBar'),status=el('span','','正在读取音乐目录…');
 status.id='folderStatus';
 const pick=btn('选择目录','folder',()=>sendHost({type:'folder'}),'pill',true);pick.id='folderPick';
 const refresh=btn('刷新曲库','refresh',()=>{requestedRefresh=true;sendHost({type:'scan'})});refresh.id='folderRefresh';
 row.append(pick,status,refresh);$('search').before(row);
 host.addEventListener('message',e=>{
  const data=e.data;
  if(data==='details-error')toast('歌词文件过大，无法读取');
  if(data==='folder-save-error')toast('无法保存目录，请检查本地存储权限');
  if(data?.type==='details')applyDetails(data);
  if(data?.type==='library'||data?.type==='library-error')updateFolder(data)
 });
 sendHost({type:'scan'})
}
