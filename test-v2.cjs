const {chromium}=require('playwright'),path=require('path'),assert=require('assert'),fs=require('fs');
(async()=>{
 const b=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{channel:'chrome'}),headless:true});let errors=[];
 try{
  const p=await b.newPage({viewport:{width:1366,height:820}});p.setDefaultTimeout(6500);p.on('pageerror',e=>{errors.push(e.message);console.log('ERROR',e.message)});p.on('dialog',d=>d.accept());
  const click=s=>p.locator(s).first().click(),ev=s=>p.evaluate(s),wait=ms=>p.waitForTimeout(ms),go=()=>p.waitForFunction('typeof lyrics!=="undefined" && A.readyState>=1 && document.querySelector("#title").textContent.length>0');
  const shot=async name=>{await p.mouse.move(2,2);await wait(600);await p.screenshot({path:path.resolve(process.argv[2],name+'.png')})}
  await p.addInitScript(()=>{window.fromApp=data=>nativeEvents.dispatchEvent(new MessageEvent('message',{data}));Object.defineProperty(window.chrome,"webview",{value:{postMessage(data){window.received=JSON.parse(data)},addEventListener(name,fn){window.nativeEvents??=new EventTarget();window.nativeEvents.addEventListener(name,fn)}}})});
  await p.route('https://tinglan.invalid/',route=>route.fulfill({path:path.resolve('dist/Tinglan-V2.html'),contentType:'text/html;charset=utf-8'}));
  await p.goto('https://tinglan.invalid/');await go();
  assert.equal(await ev('lyrics.length'),34);assert(await ev('!!host'));console.log(await ev('[A.duration,lyrics.length,document.title,!!db]'));
  for(const [width,height] of [[852,530],[840,529],[1280,500],[680,395],[1024,640]]){
   await p.setViewportSize({width,height});
   await p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
   assert(await ev('document.documentElement.scrollHeight===innerHeight && document.documentElement.scrollWidth===innerWidth'));
   assert(await ev('["play","seek","queue","lytools"].every(id=>$(id).getBoundingClientRect().bottom<=innerHeight)'));
  }
  await p.setViewportSize({width:1366,height:820});
  // Feed the same messages as the desktop watcher, without accessing private files.
  await click('#library');await click('#folderPick');assert.equal(await ev('received.type'),'folder');
  await click('#folderRefresh');assert.equal(await ev('received.type'),'scan');
  await ev(`window.fixture={id:'local:a/song.mp3',path:'a/song.mp3',title:'song',metadata:'{"title":"目录测试"}',coverPaths:[],covers:{},audioVersion:'1',version:'1'};
   window.publish=songs=>fromApp({type:'library',path:'Test',songs,images:{},skipped:0,watching:true,standard:true});
   publish([fixture]);`);
  assert(await ev('tracks.length===2&&queue.length===2&&tracks[1].title==="目录测试"'));
  // Simulate the old editor snapshotting lyrics on metadata-only saves.
  await ev(`diskEdits.set(fixture.id,{raw:'old',offset:120,title:'标题'});
   window.deliver=(version,raw)=>fromApp({type:'details',id:fixture.id,version,raw,wave:''});
   deliver('1','corrected')`);
  assert(await ev('tracks[1].raw==="corrected" && !tracks[1].usingEdit'));
  await ev(`diskEdits.set(fixture.id,{raw:'custom',lyricsBase:'corrected',offset:120,title:'标题'});
   deliver('1','corrected')`);
  assert(await ev('tracks[1].raw==="custom" && tracks[1].usingEdit'));
  await ev(`publish([{...fixture,version:'2'}]);deliver('2','new');deliver('1','corrected')`);
  assert(await ev('tracks[1].raw==="new" && tracks[1].offset===120 && tracks[1].title==="标题"'));
  await click('#folderRefresh');await ev(`publish([{...fixture,version:'2'}])`);
  assert(await ev('!tracks[1].loaded'));
  await ev('diskEdits.delete(fixture.id)');
  await ev('publish([])');assert(await ev('tracks.length===1&&queue.length===1&&track===demo'));
  await click('#now');
  await click('#picture');assert(await ev('!$("modal").open&&$("cover").src===assets.demoCover'));
  await click('#edit');assert(await ev('$("artBox").hidden'));await click('#close');
  await click('#maximize');assert.equal(await ev('received.type'),'maximize');
  await ev('fromApp("maximized")');assert.equal(await ev('$("maximize").title'),'还原');
  await ev('fromApp("fullscreen")');assert(await ev('$("titlebar").hidden'));
  await ev('fromApp("normal")');assert(await ev('!$("titlebar").hidden'));
  await click('#closeWindow');assert(await ev('$("closeChoice").open'));
  await shot('Close-Choice');await p.keyboard.press('Escape');assert(await ev('!$("closeChoice").open'));
  await click('#closeWindow');await click('#keepPlaying');assert(await ev('!$("closeChoice").open && received.type==="minimize"'));
  await click('#closeWindow');await click('#exitApp');assert(await ev('!$("closeChoice").open && received.type==="exit"'));
  await click('#add');await ev('fromApp("ask-close");fromApp("ask-close")');
  await click('#cancelClose');assert(await ev('$("modal").open && !$("closeChoice").open && !!$("pick")'));await click('#close');
  await ev('fromApp("shuffle")');assert(await ev('prefs.shuffle && received.shuffle'));
  await ev('fromApp("loop")');assert(await ev('!prefs.shuffle && received.mode===1'));
  await ev('fromApp("loop");fromApp("loop")');
  await click('#cc');await click('#play');await p.waitForFunction('A.currentTime>0');await ev('A.currentTime=48.4');await shot('Tinglan-V2');await click('#play');
  await click('#add');assert(await ev('$("text")===null && !$("source").children.length'));await shot('Import-V2');
  console.log('initial height',await ev('[$("modal").scrollHeight,$("modal").clientHeight]'));
  await p.setInputFiles('#file',path.resolve('media/meguru-kisetsu/めぐる季節.mp3'));await p.waitForFunction('$("trackName").value.length>0');
  console.log('tags',await ev('[$("trackName").value,$("singer").value]'));assert.equal(await ev('$("trackName").value'),'めぐる季節');
  await p.setInputFiles('#artInput',path.resolve('media/meguru-kisetsu/harbor.jpg'));await p.waitForSelector('#shift');await ev('$("shift").value=72;$("shift").oninput()');
  await p.fill('#trackName','导入测试');await click('#modes button:nth-child(2)');await p.setInputFiles('#lyfile',path.resolve('media/meguru-kisetsu/lyrics.json'));
  await p.waitForSelector('.attachment');assert(await ev('!$("text")'));await shot('paired');
  await click('#actions .primary');await p.waitForFunction('track.title=="导入测试"&&!A.paused');await click('#play');
  await click('#fav');await click('#toList');await click('.choice');await p.fill('#name','海岸');await click('#panel .primary');
  await click('#edit');await click('#modes button:last-child');await p.fill('#text','[00:00.000]第一行\n[00:05.000]第二行');await click('summary');await p.fill('#offset','200');await click('#actions .primary');
  await p.reload();await go();assert(await ev('track.offset===200&&lyrics.length===2&&tracks.length===assets.local.length+2&&prefs.favs.length===1&&prefs.lists.length===1'));
  assert(await ev('track.cover?.startsWith("data:image/webp") && $("cover").src===track.cover'));
  await p.waitForFunction('$("cover").naturalWidth===1086&&$("cover").naturalHeight===1086');
  await click('#edit');await p.setInputFiles('#artInput',{name:'replacement.png',mimeType:'image/png',buffer:await p.screenshot()});await p.waitForFunction('$("artHint").textContent.includes("1366")');await click('#actions .primary');await p.waitForFunction('!$("modal").open');
  await p.waitForFunction('$("cover").naturalWidth===820&&$("cover").naturalHeight===820');
  await click('#edit');await click('#artRemove');await click('#actions .primary');await p.waitForFunction('!$("modal").open&&!track.cover');
  await click('#next');await p.waitForFunction('track.id==="demo"');await click('#play');
  for(const theme of ['blue','plum','sand','mint','rose','pine','ember','mist']){
   await click('#themes');await p.locator('.swatch').nth(['mist','sand','mint','blue','plum','rose','pine','ember'].indexOf(theme)).click();
   assert.equal(await ev('prefs.theme'),theme);await shot('theme-'+theme);
  }
  await click('#themes');assert.equal(await p.locator('#modal #lyricStyles').count(),0);await shot('Themes-V2');await click('#close');
  await click('#lyricStyles');assert.equal(await p.locator('.skinPick').count(),9);await shot('Lyric-Skins');
  await p.locator('.skinPick').last().click();assert(await ev('received.skin===8 && prefs.theme==="mist"'));
  const state=()=>ev('[track.id,document.body.dataset.theme]');
  for(const command of ['#next','#prev','next','prev','#next']){
   const [before,background]=await state();
   if(command.startsWith('#'))await click(command);
   else await p.evaluate(key=>fromApp(key),command);
   const [after,changed]=await state();
   assert.notEqual(after,before,command);assert.notEqual(changed,background,command);
   assert.equal(await ev('JSON.parse(localStorage.tinglan2).theme'),changed);
   await ev('A.pause()')
  }
  await p.waitForFunction('A.readyState>=1&&Number.isFinite(A.duration)');
  const [before,background]=await state();
  await ev('A.currentTime=A.duration-.15;play()');await p.waitForFunction(id=>track.id!==id,before);
  const replay=await state();assert.equal(replay[0],'demo');assert.notEqual(replay[1],background);
  await ev('A.pause();fromApp("loop");move(1,true);A.pause()');
  assert.deepEqual(await state(),replay);assert.equal(await ev('prefs.mode'),1);
  await ev('fromApp("loop");fromApp("loop")');
  await click('#library');await click('#stars');assert.equal(await p.locator('.row').count(),1);await click('#now');
  await p.setViewportSize({width:900,height:660});await click('#add');await shot('compact');await click('#close');
  await p.setViewportSize({width:390,height:844});await click('#add');await click('#modes button:last-child');await shot('mobile-import');await click('#close');
  await p.goto(process.env.TINGLAN_TEST_URL||require('url').pathToFileURL(path.resolve('dist/Tinglan-V2.html')).href);await go();assert(await ev('!host&&$("cc")===null'));await shot('mobile');
  await click('#add');await p.setInputFiles('#file',path.resolve('media/meguru-kisetsu/めぐる季節.mp3'));await p.waitForFunction('$("trackName").value.length>0');await click('#actions .primary');await p.waitForFunction('tracks.length==assets.local.length+2');assert(await ev('lyrics.length===0'));await click('#play');
  await click('#edit');await click('#modes button:last-child');await p.fill('#text','第一行\n第二行');await click('#actions .primary');await p.waitForFunction('!$("modal").open && lyrics.length===2 && !!lyrics[0].approx');
  await p.evaluate(()=>{const transfer=new DataTransfer();transfer.items.add(new File([new Blob([Uint8Array.from(atob(assets.mp3.split(',')[1]),c=>c.charCodeAt(0))])],'test.mp3',{type:'audio/mpeg'}));transfer.items.add(new File(['[00:01.00]同步测试'],'test.lrc'));transfer.items.add(new File([Uint8Array.from(atob(assets.demoCover.split(',')[1]),c=>c.charCodeAt(0))],'cover.jpg',{type:'image/jpeg'}));window.dispatchEvent(new DragEvent('drop',{dataTransfer:transfer,cancelable:true}))});
  await p.waitForSelector('.attachment');await click('#actions .primary');await p.waitForFunction('tracks.length===assets.local.length+3 && lyrics.length===1 && lyrics[0].text==="同步测试"');
  assert(await ev('track.cover?.startsWith("data:image/webp")'));assert.deepEqual(errors,[]);console.log('PASS including 3-file drop, crop, change, removal, reload')
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})

