using System;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Text;
using System.Windows.Forms;
using System.Reflection;
using System.IO;
using System.Linq;
using System.Text;
using System.Web.Script.Serialization;
using System.Runtime.InteropServices;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
[assembly:AssemblyTitle("听澜")]
[assembly:AssemblyProduct("听澜音乐播放器")]
[assembly:AssemblyVersion("2.4.1.0")]
static class Program {
 public static bool Test;
 public static string Home;
 public static Stream Resource(string name){return Assembly.GetExecutingAssembly().GetManifestResourceStream(name);}
 public static byte[] Bytes(string name){using(var s=Resource(name))using(var m=new MemoryStream()){s.CopyTo(m);return m.ToArray();}}
 public static void Result(string msg){
  if(Test) File.AppendAllText(Path.Combine(Home,"test.txt"),msg+Environment.NewLine);
 }
 public static void Fail(Exception e){
  if(Test)Result("FAIL "+e);else MessageBox.Show("听澜未能启动。请检查 Microsoft Edge WebView2 运行环境及本地存储空间。\n\n"+e.Message,"听澜",MessageBoxButtons.OK,MessageBoxIcon.Error);
  Application.Exit();
 }
 [STAThread] static void Main(string[] args){
  Test=args.Contains("--selftest");
  Home=Test?Path.Combine(Environment.CurrentDirectory,"test-profile"):Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Tinglan");
  try{
   Directory.CreateDirectory(Home);
   AppDomain.CurrentDomain.AssemblyResolve+=delegate(object sender,ResolveEventArgs a){
    var n=new AssemblyName(a.Name).Name;
    if(n=="Microsoft.Web.WebView2.Core"||n=="Microsoft.Web.WebView2.WinForms")return Assembly.Load(Bytes(n+".dll"));
    return null;
   };
   foreach(var f in new[]{"WebView2Loader.dll","LICENSE.txt"}){
    var path=Path.Combine(Home,f);var data=Bytes(f);
    if(!File.Exists(path)||!File.ReadAllBytes(path).SequenceEqual(data))File.WriteAllBytes(path,data);
   }
   Application.EnableVisualStyles();Application.SetCompatibleTextRenderingDefault(false);
   Application.ThreadException+=(s,e)=>Fail(e.Exception);
   Run();
  }catch(Exception ex){Fail(ex);}
 }
 [System.Runtime.CompilerServices.MethodImpl(System.Runtime.CompilerServices.MethodImplOptions.NoInlining)]
 static void Run(){CoreWebView2Environment.SetLoaderDllFolderPath(Home);Application.Run(new MainWindow());}
}
public class Word {public string text{get;set;}public double start{get;set;}public double end{get;set;}}
public class Line : Word {public Word[] words{get;set;}public string zh{get;set;}}
public class MessageData {
 public string id{get;set;}
 public int skin{get;set;} public bool shuffle{get;set;} public int mode{get;set;}
 public string type{get;set;} public string title{get;set;} public string artist{get;set;}
 public bool visible{get;set;} public bool trans{get;set;} public bool running{get;set;}
 public double ms{get;set;} public double rate{get;set;}public double duration{get;set;} public Line[] lines{get;set;}
}
class MainWindow : Form {
 WebView2 browser=new WebView2();
 LyricsWindow overlay;
 JavaScriptSerializer json=new JavaScriptSerializer(){MaxJsonLength=16000000};
 const string Origin="https://tinglan.invalid/";
 bool full;Rectangle before;FormWindowState old;
 public MainWindow(){
  Text="听澜 · Tinglan";Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
  StartPosition=FormStartPosition.CenterScreen;var screen=Screen.PrimaryScreen.WorkingArea;
  // WebView2 lays out CSS pixels, while the DPI-aware window uses device pixels.
  float scale;
  using(var graphics=Graphics.FromHwnd(IntPtr.Zero))scale=graphics.DpiX/96f;
  MinimumSize=new Size(Math.Min(screen.Width,(int)(680*scale)),Math.Min(screen.Height,(int)(435*scale)));
  Size=new Size(Math.Min((int)(1300*scale),(int)(screen.Width*.9)),Math.Min((int)(850*scale),(int)(screen.Height*.93)));
  browser.Dock=DockStyle.Fill;browser.DefaultBackgroundColor=Color.FromArgb(231,244,255);
  Controls.Add(browser);overlay=new LyricsWindow(this);SetupTray();
  Resize+=delegate{
   if(WindowState==FormWindowState.Minimized&&!Program.Test)ToTray();
   else WindowStatus();
  };
  if(Program.Test){Opacity=0;ShowInTaskbar=false;}
  Shown+=Start;FormClosed+=delegate{tray.Visible=false;tray.Dispose();trayMenu.Dispose();overlay.Dispose();browser.Dispose();};
  KeyPreview=true;KeyDown+=(s,e)=>{if(e.KeyCode==Keys.Escape&&full)Fullscreen();};
 }
 public void Send(string msg){if(browser.CoreWebView2!=null)browser.CoreWebView2.PostWebMessageAsString(msg);}
 NotifyIcon tray;
 ContextMenuStrip trayMenu;
 ToolStripItem trayPlay, trayLyrics;
 bool quitting,notified,draggable,titleReady;
 void SetupTray(){
  trayMenu=new ContextMenuStrip();
  trayMenu.Items.Add("打开听澜",null,(s,e)=>Restore());
  trayMenu.Items.Add(new ToolStripSeparator());
  trayMenu.Items.Add("上一首",null,(s,e)=>Send("prev"));
  trayPlay=trayMenu.Items.Add("播放",null,(s,e)=>Send("play"));
  trayMenu.Items.Add("下一首",null,(s,e)=>Send("next"));
  trayLyrics=trayMenu.Items.Add("桌面歌词",null,(s,e)=>Send("cc"));
  trayMenu.Opening+=(s,e)=>trayLyrics.Text=overlay.Visible?"隐藏桌面歌词":"显示桌面歌词";
  trayMenu.Items.Add(new ToolStripSeparator());
  trayMenu.Items.Add("退出听澜",null,(s,e)=>Quit());
  tray=new NotifyIcon{Text="听澜 · Tinglan",Icon=Icon,ContextMenuStrip=trayMenu,Visible=!Program.Test};
  tray.MouseClick+=(s,e)=>{if(e.Button==MouseButtons.Left)Restore();};
  tray.BalloonTipClicked+=(s,e)=>Restore();
 }
 void Quit(){quitting=true;Close();}
 void ToTray(){
  if(quitting||!Visible)return;
  Hide();
  if(!notified&&!Program.Test){
   notified=true;
   tray.ShowBalloonTip(3000,"听澜正在后台运行","点击托盘图标恢复窗口，右键可控制播放或退出。",ToolTipIcon.Info);
  }
 }
 protected override void OnFormClosing(FormClosingEventArgs e){
  if(!Program.Test&&!quitting&&Visible&&titleReady&&e.CloseReason==CloseReason.UserClosing){
   // Alt+F4 and the taskbar close command use the same choice as the title bar.
   e.Cancel=true;Send("ask-close");return;
  }
  base.OnFormClosing(e);
 }
 public void Restore(){
  Show();if(WindowState==FormWindowState.Minimized)WindowState=FormWindowState.Normal;
  Activate();WindowStatus();
 }
 void WindowStatus(){
  if(browser!=null&&browser.CoreWebView2!=null)
   Send(full?"fullscreen":WindowState==FormWindowState.Maximized?"maximized":"normal");
 }
 void ToggleMax(){
  if(!full)WindowState=WindowState==FormWindowState.Maximized?FormWindowState.Normal:FormWindowState.Maximized;
 }
 [DllImport("user32.dll")] static extern bool ReleaseCapture();
 [DllImport("user32.dll")] static extern IntPtr SendMessage(IntPtr handle,int msg,IntPtr w,IntPtr l);
 [DllImport("user32.dll")] static extern bool IsZoomed(IntPtr handle);
 [DllImport("dwmapi.dll")] static extern int DwmSetWindowAttribute(IntPtr handle,int attribute,ref int value,int size);
 protected override void OnHandleCreated(EventArgs e){
  base.OnHandleCreated(e);
  // DWMWA_BORDER_COLOR = DWMWA_COLOR_NONE. Older Windows versions ignore it.
  int none=-2;DwmSetWindowAttribute(Handle,34,ref none,4);
 }
 // Preserve the system sizing frame and snap behavior. WebView2 draws the caption.
 [StructLayout(LayoutKind.Sequential)] struct Rect {public int Left,Top,Right,Bottom;}
 protected override void WndProc(ref Message m){
  const int WM_NCCALCSIZE=0x83,WM_NCHITTEST=0x84,WM_SYSCOMMAND=0x112,SC_MINIMIZE=0xF020;
  if(m.Msg==WM_SYSCOMMAND&&(m.WParam.ToInt64()&0xFFF0)==SC_MINIMIZE&&!Program.Test){
   ToTray();m.Result=IntPtr.Zero;return;
  }
  if(m.Msg==WM_NCCALCSIZE&&m.WParam!=IntPtr.Zero&&FormBorderStyle==FormBorderStyle.Sizable){
   var outer=(Rect)Marshal.PtrToStructure(m.LParam,typeof(Rect));
   base.WndProc(ref m);
   var client=(Rect)Marshal.PtrToStructure(m.LParam,typeof(Rect));
   // A restored window has invisible side borders, but no invisible top inset.
   client.Top=IsZoomed(Handle)?outer.Top+Math.Max(0,client.Left-outer.Left):outer.Top;
   Marshal.StructureToPtr(client,m.LParam,false);m.Result=IntPtr.Zero;return;
  }
  base.WndProc(ref m);
  if(m.Msg==WM_NCHITTEST&&!full){
   var p=PointToClient(new Point(unchecked((int)m.LParam.ToInt64())));
   if(ClientRectangle.Contains(p))m.Result=(IntPtr)1;
   else if(p.Y<0)m.Result=(IntPtr)(p.X<8?13:p.X>=ClientSize.Width-8?14:12);
  }
 }
 void Fullscreen(){
  if(!full){old=WindowState;before=old==FormWindowState.Normal?Bounds:RestoreBounds;WindowState=FormWindowState.Normal;FormBorderStyle=FormBorderStyle.None;Bounds=Screen.FromControl(this).Bounds;}
  else{FormBorderStyle=FormBorderStyle.Sizable;Bounds=before;WindowState=old;}full=!full;WindowStatus();
 }
 const string MusicHost="music.tinglan.invalid",ArtHost="album.tinglan.invalid";
 readonly string folderSetting=Path.Combine(Program.Home,"music-folder.txt");
 string musicRoot,defaultRoot,demoFolder,mappedFolder;
 MusicLibrary library;
 FileSystemWatcher musicWatch,artWatch;
 readonly Timer rescan=new Timer{Interval=650};
 readonly Timer retry=new Timer{Interval=15000};
 bool scanning,pending,watchFailed;
 int generation;
 void InitFolders(){
  var bin=new DirectoryInfo(Application.StartupPath);
  var home=bin.Name.Equals("dist",StringComparison.OrdinalIgnoreCase)&&bin.Parent!=null?bin.Parent.FullName:bin.FullName;
  defaultRoot=Path.Combine(home,"media","local");
  demoFolder=Path.Combine(home,"media","meguru-kisetsu");
  musicRoot=defaultRoot;
  try{
   if(!Program.Test&&File.Exists(folderSetting)){
    var saved=File.ReadAllText(folderSetting);
    if(Path.IsPathRooted(saved))musicRoot=Path.GetFullPath(saved);
   }
  }catch(Exception ex){Program.Result(ex.Message);}
  // Install mappings before the first WebView2 navigation whenever the folders exist.
  try{if(Directory.Exists(musicRoot))MapMusic(musicRoot);}
  catch(ArgumentException ex){Program.Result(ex.Message);}
  rescan.Tick+=delegate{rescan.Stop();ScanFolder();};
  retry.Tick+=delegate{ScanFolder();};
  if(Directory.Exists(demoFolder)){
   browser.CoreWebView2.SetVirtualHostNameToFolderMapping(ArtHost,demoFolder,CoreWebView2HostResourceAccessKind.DenyCors);
   artWatch=Watch(demoFolder,false);
  }
  FormClosed+=delegate{
   generation++;rescan.Dispose();retry.Dispose();
   if(musicWatch!=null)musicWatch.Dispose();
   if(artWatch!=null)artWatch.Dispose();
  };
 }
 void ScheduleScan(object sender,FileSystemEventArgs e){
  if(IsDisposed||Disposing)return;
  rescan.Stop();rescan.Start();
 }
 FileSystemWatcher Watch(string path,bool recursive){
  try{
   var w=new FileSystemWatcher(path){IncludeSubdirectories=recursive,SynchronizingObject=this,
    NotifyFilter=NotifyFilters.FileName|NotifyFilters.DirectoryName|NotifyFilters.LastWrite|NotifyFilters.Size};
   w.Created+=ScheduleScan;w.Deleted+=ScheduleScan;w.Changed+=ScheduleScan;w.Renamed+=ScheduleScan;
   w.Error+=delegate{watchFailed=true;ScheduleScan(null,null);};
   w.EnableRaisingEvents=true;return w;
  }catch(Exception ex){Program.Result(ex.Message);return null;}
 }
 void MapMusic(string path){
  if(mappedFolder==path)return;
  var core=browser.CoreWebView2;
  if(mappedFolder!=null)core.ClearVirtualHostNameToFolderMapping(MusicHost);
  mappedFolder=null;
  core.SetVirtualHostNameToFolderMapping(MusicHost,path,CoreWebView2HostResourceAccessKind.DenyCors);
  mappedFolder=path;
 }
 void ChooseFolder(){
  using(var dialog=new FolderBrowserDialog()){
   dialog.Description="选择本地音乐目录，听澜会自动读取这个目录及其子目录";
   dialog.SelectedPath=Directory.Exists(musicRoot)?musicRoot:"";
   if(dialog.ShowDialog(this)!=DialogResult.OK)return;
   string folder=Path.GetFullPath(dialog.SelectedPath);
   try{File.WriteAllText(folderSetting,folder);}
   catch(IOException){Send("folder-save-error");return;}
   catch(UnauthorizedAccessException){Send("folder-save-error");return;}
   if(musicWatch!=null){musicWatch.Dispose();musicWatch=null;}
   generation++;musicRoot=folder;library=null;
   ScanFolder();
  }
 }
 void Post(object message){
  if(!IsDisposed&&!Disposing)browser.CoreWebView2.PostWebMessageAsJson(json.Serialize(message));
 }
 async void ScanFolder(){
  if(scanning){pending=true;return;}
  scanning=true;
  string path=musicRoot;
  int token=generation;
  bool standard=String.Equals(defaultRoot,path,StringComparison.OrdinalIgnoreCase);
  try{
   if(watchFailed){if(musicWatch!=null)musicWatch.Dispose();musicWatch=null;watchFailed=false;}
   if(standard&&!Directory.Exists(path))Directory.CreateDirectory(path);
   if(musicWatch==null&&Directory.Exists(path))musicWatch=Watch(path,true);
   var index=await System.Threading.Tasks.Task.Run(()=>MusicLibrary.Scan(path,demoFolder,standard));
   if(IsDisposed||token!=generation)return;
   MapMusic(path);
   library=index;
   retry.Enabled=musicWatch==null||(artWatch==null&&Directory.Exists(demoFolder));
   Post(new {type="library",path,standard,songs=index.Songs,images=index.DemoImages,
             skipped=index.Skipped,watching=musicWatch!=null});
  }catch(Exception ex){
   if(IsDisposed||token!=generation)return;
   if(musicWatch!=null){musicWatch.Dispose();musicWatch=null;}
   Program.Result("Scan "+ex.Message);retry.Start();
   Post(new {type="library-error",path});
  }finally{
   scanning=false;
   if(pending&&!IsDisposed){pending=false;rescan.Stop();rescan.Start();}
  }
 }
 async void SongDetails(string id){
  DiskSong song;
  if(library==null||id==null||!library.ById.TryGetValue(id,out song))return;
  int token=generation;
  var details=await System.Threading.Tasks.Task.Run(()=>song.Details());
  if(!IsDisposed&&token==generation){
   try{Post(details);}catch(InvalidOperationException ex){Program.Result(ex.Message);Send("details-error");}
  }
 }
 async void Start(object sender,EventArgs args){
  try{
   // The first play request may come from the tray, outside the web document.
   var options=new CoreWebView2EnvironmentOptions("--autoplay-policy=no-user-gesture-required");
   var env=await CoreWebView2Environment.CreateAsync(null,Path.Combine(Program.Home,"WebData"),options);
   await browser.EnsureCoreWebView2Async(env);
   var core=browser.CoreWebView2;
   InitFolders();
   core.Settings.AreDefaultContextMenusEnabled=false;core.Settings.AreDevToolsEnabled=false;core.Settings.IsStatusBarEnabled=false;
   core.Settings.IsWebMessageEnabled=true;
   try{core.Settings.IsNonClientRegionSupportEnabled=true;draggable=true;}catch(NotImplementedException){}
   core.NewWindowRequested+=(s,e)=>e.Handled=true;
   core.NavigationStarting+=(s,e)=>{if(e.Uri!=Origin)e.Cancel=true;};
   core.AddWebResourceRequestedFilter(Origin+"*",CoreWebView2WebResourceContext.All);
   core.WebResourceRequested+=(s,e)=>{
    if(e.Request.Uri==Origin)e.Response=env.CreateWebResourceResponse(new MemoryStream(Program.Bytes("player.html")),200,"OK","Content-Type: text/html; charset=utf-8\r\nCache-Control: no-store\r\nContent-Security-Policy: default-src 'none'; img-src data: blob: https://music.tinglan.invalid https://album.tinglan.invalid; media-src data: blob: https://music.tinglan.invalid; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'");
    else e.Response=env.CreateWebResourceResponse(new MemoryStream(),404,"Not Found","");
   };
   core.DocumentTitleChanged+=delegate{Text=core.DocumentTitle;};
   core.WebMessageReceived+=(s,e)=>{
    if(e.Source!=Origin)return;
    var m=json.Deserialize<MessageData>(e.TryGetWebMessageAsString());
    switch(m.type){
     case "folder":BeginInvoke(new Action(ChooseFolder));break;
     case "scan":ScanFolder();break;
     case "details":SongDetails(m.id);break;
     case "resize-top":
      if(!full&&WindowState==FormWindowState.Normal&&MouseButtons==MouseButtons.Left){
       int x=PointToClient(Cursor.Position).X;
       ReleaseCapture();SendMessage(Handle,0xA1,(IntPtr)(x<12?13:x>=ClientSize.Width-12?14:12),(IntPtr)((Cursor.Position.X&65535)|(Cursor.Position.Y<<16)));
      }break;
     case "title-ready":titleReady=true;break;
     case "minimize":ToTray();break;
     case "exit":BeginInvoke(new Action(Quit));break;
     case "maximize":ToggleMax();break;
     case "drag":
      if(!full&&!draggable&&MouseButtons==MouseButtons.Left){
       ReleaseCapture();SendMessage(Handle,0xA1,(IntPtr)2,(IntPtr)((Cursor.Position.X&65535)|(Cursor.Position.Y<<16)));
      }break;
     case "transport":
      trayPlay.Text=m.running?"暂停":"播放";overlay.SetTransport(m);break;
     case "show":if(m.visible)overlay.Display();else overlay.Hide();break;
     case "score":overlay.Score=m;overlay.Render();break;
     case "skin":overlay.SetSkin(m.skin);break;
     case "size":overlay.ResizeText(m.skin>0?2:-2);break;
     case "clock":overlay.Sync(m);break;
     case "fullscreen":Fullscreen();break;
     case "escape":if(full)Fullscreen();break;
    }
   };
   core.NavigationCompleted+=delegate{WindowStatus();if(draggable)Send("draggable");Send("skin:"+overlay.Skin);Send("size:"+overlay.FontPixels);};
   if(Program.Test){core.IsMuted=true;core.NavigationCompleted+=TestRun;}
   core.Navigate(Origin);
  }catch(Exception ex){Program.Fail(ex);}
 }
 async void TestRun(object s,CoreWebView2NavigationCompletedEventArgs ev){
  try{
   var w=browser.CoreWebView2;
   for(int i=0;i<60;i++){if(await w.ExecuteScriptAsync("typeof lyrics!='undefined' && lyrics.length==34 && A.readyState>=1")=="true")break;await System.Threading.Tasks.Task.Delay(180);}
   Program.Result("Init "+await w.ExecuteScriptAsync("[location.href,document.title,A.duration,lyrics.length,!!host,!!db]"));
   Program.Result("Start "+await w.ExecuteScriptAsync("(()=>{ $('cc').click(); A.currentTime=13.95; $('play').click();return [floating,track.title]})()"));
   await System.Threading.Tasks.Task.Delay(450);
   int first=overlay.CurrentIndex();ToTray();
   await System.Threading.Tasks.Task.Delay(3000);
   int second=overlay.CurrentIndex();
   await w.ExecuteScriptAsync("A.pause(); A.currentTime=48.6");
   await System.Threading.Tasks.Task.Delay(420);
   for(int j=0;j<overlay.SkinCount;j++){
    overlay.SetSkin(j);
    using(var image=overlay.Preview(false))using(var hovered=overlay.Preview(true)){
     for(int button=0;button<6;button++){
      Rectangle hit=overlay.ButtonBounds(button);var center=new Point(hit.Left+hit.Width/2,hit.Top+hit.Height/2);
      if(overlay.ButtonAt(center)!=button||!overlay.ClientRectangle.Contains(hit))
       throw new Exception("Control bounds: "+button);
      int changed=0;
      for(int col=hit.Left;col<hit.Right;col++)for(int row=hit.Top;row<hit.Bottom;row++)
       if(image.GetPixel(col,row)!=hovered.GetPixel(col,row))changed++;
      if(changed<10)throw new Exception("Missing control "+button);
     }
     hovered.Save(Path.Combine(Program.Home,"Hover"+j+".png"),System.Drawing.Imaging.ImageFormat.Png);
     if((image.GetPixel(20,image.Height/3).A==0)!=(j==1))throw new Exception("Unexpected alpha for "+j);
     image.Save(Path.Combine(Program.Home,"Skin"+j+".png"),System.Drawing.Imaging.ImageFormat.Png);
    }
   }
   Program.Result("9 skins rendered; hover controls and hit targets checked");
   Program.Result("Hidden "+(!Visible)+" overlay visible="+overlay.Visible+" topmost="+overlay.TopMost+" line "+first+" -> "+second+" at "+overlay.Millis());
   bool ok=overlay.Visible&&overlay.TopMost&&!Visible&&first>=0&&second>first;
   Restore();
   await w.ExecuteScriptAsync("$('lyricStyles').click();document.querySelectorAll('.skinPick')[1].click();");
   await System.Threading.Tasks.Task.Delay(280);
   ok=ok&&overlay.Skin==1;
   await w.ExecuteScriptAsync("A.pause(); $('cc').click();$('themes').click();document.querySelectorAll('.swatch')[2].click();$('add').click();");
   await System.Threading.Tasks.Task.Delay(350);
   var state=await w.ExecuteScriptAsync("document.body.dataset.theme==='mint' && $('modal').open && !!$('pick') && !$('text') && !floating");
   Program.Result((ok&&!overlay.Visible&&state=="true")?"PASS":"FAIL theme/import="+state);
  }catch(Exception ex){Program.Result("FAIL "+ex);}finally{Close();}
 }
}
class LyricsWindow:Form{
 MainWindow main;System.Windows.Forms.Timer timer=new System.Windows.Forms.Timer();
 Stopwatch clock=Stopwatch.StartNew();double anchor,rate;int fontSize=34;
 public MessageData Score;
 bool moving,hover; Point initial,mouse;
 string settings=Path.Combine(Program.Home,"lyrics-position.txt");
 protected override bool ShowWithoutActivation{get{return true;}}
 public LyricsWindow(MainWindow mainForm){
  main=mainForm;FormBorderStyle=FormBorderStyle.None;ShowInTaskbar=false;TopMost=true;
  StartPosition=FormStartPosition.Manual;
  Text="听澜 · 桌面歌词";
  var bounds=Screen.PrimaryScreen.WorkingArea;
  Location=new Point(bounds.Left+(bounds.Width-Math.Min(760,bounds.Width-20))/2,bounds.Bottom-190);
  Skin=1;
  try{if(File.Exists(settings)){var a=File.ReadAllText(settings).Split(',').Select(int.Parse).ToArray();Location=new Point(a[0],a[1]);fontSize=Math.Max(20,Math.Min(56,a[2]));if(a.Length>=4&&a[3]>=0&&a[3]<names.Length)Skin=a[3];}}catch{}
  Adjust();timer.Interval=35;timer.Tick+=delegate{
   bool over=Bounds.Contains(Cursor.Position);
   if(over!=hover&&!moving){hover=over;Render();}
   else if(rate!=0)Render();
  };
  VisibleChanged+=delegate{timer.Enabled=Visible;};
  MouseEnter+=delegate{hover=true;Render();};MouseLeave+=delegate{if(!moving&&!Bounds.Contains(Cursor.Position)){hover=false;Render();}};
  MouseDown+=(s,e)=>{if(e.Button!=MouseButtons.Left)return;
   int button=ButtonAt(e.Location);
   if(hover&&button>=0){if(button==5)Dismiss();else main.Send(commands[button]);return;}
   initial=Location;mouse=Cursor.Position;Capture=true;moving=true;};
  MouseMove+=(s,e)=>{
   int button=ButtonAt(e.Location);
   if(!moving&&hot!=button){hot=button;Cursor=hot>=0?Cursors.Hand:Cursors.SizeAll;Render();}
   if(moving)Location=new Point(initial.X+Cursor.Position.X-mouse.X,initial.Y+Cursor.Position.Y-mouse.Y);};
  MouseUp+=delegate{if(moving){moving=false;Capture=false;Adjust();Save();}};
  FormClosing+=(s,e)=>{if(e.CloseReason==CloseReason.UserClosing){e.Cancel=true;Dismiss();}};
 }
 protected override void Dispose(bool disposing){if(disposing){timer.Dispose();}base.Dispose(disposing);}
 void Dismiss(){Save();Hide();main.Send("hidden");}
 void Save(){try{File.WriteAllText(settings,Left+","+Top+","+fontSize+","+Skin);}catch{}}
 public void ResizeText(int inc){fontSize=Math.Max(20,Math.Min(56,fontSize+inc));Adjust();Save();main.Send("size:"+fontSize);}
 void Adjust(){
  var b=Screen.FromPoint(new Point(Left+Width/2,Top+Height/2)).WorkingArea;
  Width=Math.Min(b.Width-12,Math.Max(540,fontSize*22));
  Height=(int)(fontSize*2.25)+42+Cell+10;
  Left=Math.Max(b.Left,Math.Min(Left,b.Right-Width));Top=Math.Max(b.Top,Math.Min(Top,b.Bottom-Height));
  Render();
 }
 public void Display(){Adjust();Show();TopMost=true;Render();}
 public void Sync(MessageData m){anchor=m.ms;rate=m.running?m.rate:0;clock.Restart();Render();}
 public double Millis(){return anchor+clock.Elapsed.TotalMilliseconds*rate;}
 public int CurrentIndex(){
  if(Score==null||Score.lines==null)return -1;
  var a=Score.lines;int lo=0,hi=a.Length;double t=Millis();
  while(lo<hi){int m=(lo+hi)/2;if(a[m].start<=t)lo=m+1;else hi=m;}return lo-1;
 }
 public int Skin {get;private set;}
 readonly string[] names={"深海金","透明描边","晴空蓝","杏花笺","薄荷绿","暮光紫","樱花粉","萤火绿","琥珀橙"};
 public int SkinCount{get{return names.Length;}}
 public int FontPixels {get{return fontSize;}}
 // Surface, original text, highlighted text, translation.
 static readonly int[,] colors={
  {0x132033,0xFFFFFF,0xFFD98D,0xCDDCF0},{0,0xFFFFFF,0xFFDC71,0xECF7FF},
  {0xECF6FF,0x193553,0x075FCC,0x375975},{0xFFF1DA,0x553129,0xB82F21,0x78513C},
  {0xE4FAEF,0x15443D,0x01785B,0x386257},{0x2A203F,0xFEF6FF,0xEBB5FF,0xDACEF6},
  {0xFFF1F6,0x54253D,0xAD2258,0x83465B},{0x102F2D,0xF3FFF9,0x8DEAC3,0xCCEBDF},
  {0x37202E,0xFFF5EE,0xFFC18E,0xF6D0BB}};
 Color Tone(int col){return Color.FromArgb(unchecked((int)0xFF000000)|colors[Skin,col]);}
 public void SetSkin(int v){
  if(v<0||v>=names.Length)return;Skin=v;

  Save();main.Send("skin:"+Skin);Render();
 }
 protected override CreateParams CreateParams {get{var v=base.CreateParams;v.ExStyle|=0x80000;return v;}}
 [StructLayout(LayoutKind.Sequential,Pack=1)] struct Blend {public byte Op,Flags,Opacity,Alpha;}
 [DllImport("user32.dll",SetLastError=true)] static extern bool UpdateLayeredWindow(IntPtr hwnd,IntPtr dc,ref Point pt,ref Size size,IntPtr src,ref Point origin,uint key,ref Blend blend,uint flags);
 [DllImport("gdi32.dll")] static extern IntPtr CreateCompatibleDC(IntPtr dc);
 [DllImport("gdi32.dll")] static extern IntPtr SelectObject(IntPtr dc,IntPtr obj);
 [DllImport("gdi32.dll")] static extern bool DeleteObject(IntPtr obj);
 [DllImport("gdi32.dll")] static extern bool DeleteDC(IntPtr dc);
 protected override void OnPaintBackground(PaintEventArgs e){}
 protected override void OnPaint(PaintEventArgs e){Render();}
 public Bitmap Preview(bool over){bool old=hover;try{hover=over;return Frame();}finally{hover=old;}}
 public Bitmap Frame(){
  var im=new Bitmap(Width,Height,System.Drawing.Imaging.PixelFormat.Format32bppPArgb);
  using(var g=Graphics.FromImage(im)){PaintLyrics(g);}
  return im;
 }
 public void Render(){
  if(!Visible||!IsHandleCreated||IsDisposed)return;
  using(var img=Frame()){
   IntPtr dc=CreateCompatibleDC(IntPtr.Zero),bmp=img.GetHbitmap(Color.FromArgb(0)),prior=SelectObject(dc,bmp);
   try{
    var pos=Location;var sz=Size;var src=new Point();var mix=new Blend{Opacity=255,Alpha=1};
    if(!UpdateLayeredWindow(Handle,IntPtr.Zero,ref pos,ref sz,dc,ref src,0,ref mix,2))throw new System.ComponentModel.Win32Exception(Marshal.GetLastWin32Error());
   }finally{SelectObject(dc,prior);DeleteObject(bmp);DeleteDC(dc);}
  }
 }
 void DrawText(Graphics g,string text,Font font,Brush brush,float x,float y,StringFormat fmt,bool outline){
  if(String.IsNullOrEmpty(text))return;
  if(Skin!=1){g.DrawString(text,font,brush,x,y,fmt);return;}
  using(var path=new GraphicsPath()){
   path.AddString(text,font.FontFamily,(int)font.Style,font.Size,new PointF(x,y),fmt);
   if(outline){
    using(var pen=new Pen(Color.FromArgb(245,12,24,42),Math.Max(3f,font.Size*.128f))){pen.LineJoin=LineJoin.Round;g.DrawPath(pen,path);}
   }
   g.FillPath(brush,path);
  }
 }
 bool playing,shuffle;
 int mode,hot=-1;
 readonly string[] commands={"shuffle","prev","play","next","loop"};
 public void SetTransport(MessageData m){
  playing=m.running;shuffle=m.shuffle;mode=m.mode;Render();
 }
 int Cell{get{return Math.Min(Width/7,Math.Max(34,Math.Min(58,fontSize+9)));}}
 int TextHeight{get{return Height-Cell-10;}}
 public Rectangle ButtonBounds(int index){
  int cell=Cell;
  if(index==5)return new Rectangle(Width-cell-4,4,cell,cell);
  return new Rectangle((Width-5*cell)/2+index*cell,TextHeight+1,cell,cell);
 }
 public int ButtonAt(Point p){
  for(int i=0;i<=5;i++)if(ButtonBounds(i).Contains(p))return i;
  return -1;
 }
 void DrawControls(Graphics g){
  int cell=Cell;
  Color surface=Skin==1?Color.FromArgb(19,32,51):Tone(0);
  var start=ButtonBounds(0);
  using(var bar=new Pen(Color.FromArgb(240,surface),cell+6)){
   bar.StartCap=bar.EndCap=LineCap.Round;
   g.DrawLine(bar,start.X+cell/2,start.Y+cell/2,start.X+4*cell+cell/2,start.Y+cell/2);
  }
  for(int i=0;i<=5;i++){
   var box=ButtonBounds(i);var state=g.Save();
   g.TranslateTransform(box.Left+cell*.5f,box.Top+cell*.5f);g.ScaleTransform(cell/40f,cell/40f);
   bool active=(i==0&&shuffle)||(i==4&&mode==1);
   Color ink=i==2?surface:active?Tone(2):Tone(1);
   if(i==2||i==5||hot==i){
    Color fill=i==2?Tone(2):i==5?Color.FromArgb(232,surface):Color.FromArgb(28,Tone(1));
    using(var circle=new SolidBrush(fill))g.FillEllipse(circle,-17,-17,34,34);
    if(hot==i)using(var ring=new Pen(Tone(2),1.4f))g.DrawEllipse(ring,-18,-18,36,36);
   }
   using(var pen=new Pen(ink,1.8f))using(var brush=new SolidBrush(ink)){
    pen.StartCap=pen.EndCap=LineCap.Round;pen.LineJoin=LineJoin.Round;
    switch(i){
     case 0:
      g.DrawBezier(pen,-9,-6,0,-6,-2,6,9,6);
      g.DrawBezier(pen,-9,6,-3,6,-4,4,-2,2);
      g.DrawBezier(pen,2,-3,4,-6,6,-6,9,-6);
      foreach(int y in new[]{-6,6})g.DrawLines(pen,new[]{new Point(6,y-3),new Point(9,y),new Point(6,y+3)});
      if(shuffle)g.FillEllipse(brush,-1.7f,12,3.4f,3.4f);
      break;
     case 1:case 3:
      if(i==1)g.ScaleTransform(-1,1);
      g.FillPolygon(brush,new[]{new Point(-7,-7),new Point(4,0),new Point(-7,7)});
      g.FillRectangle(brush,5,-7,3,14);break;
     case 2:
      if(playing){g.FillRectangle(brush,-6,-7,4,14);g.FillRectangle(brush,2,-7,4,14);}
      else g.FillPolygon(brush,new[]{new Point(-5,-8),new Point(8,0),new Point(-5,8)});
      break;
     case 4:
      for(int turn=0;turn<2;turn++){
       if(mode==2)g.DrawLine(pen,-8,-5,8,-5);
       else{g.DrawArc(pen,-9,-6,9,9,180,90);g.DrawLine(pen,-5,-6,8,-6);}
       int y=mode==2?-5:-6;
       g.DrawLines(pen,new[]{new Point(5,y-3),new Point(8,y),new Point(5,y+3)});
       if(mode!=2)g.RotateTransform(180);else g.ScaleTransform(1,-1);
      }
      if(mode==1){g.DrawLine(pen,-2,-1,0,-3);g.DrawLine(pen,0,-3,0,3);}
      break;
     case 5:g.DrawLine(pen,-5,-5,5,5);g.DrawLine(pen,-5,5,5,-5);break;
    }
   }
   g.Restore(state);
  }
 }
 void PaintLyrics(Graphics g){
  g.Clear(Color.Transparent);g.TextRenderingHint=TextRenderingHint.AntiAliasGridFit;g.SmoothingMode=SmoothingMode.AntiAlias;
  if(Skin!=1){
   using(var border=new GraphicsPath()){
    int r=30;int h=TextHeight;
    border.AddArc(0,0,r,r,180,90);border.AddArc(Width-r,0,r,r,270,90);border.AddArc(Width-r,h-r,r,r,0,90);border.AddArc(0,h-r,r,r,90,90);border.CloseFigure();
    using(var bg=new SolidBrush(Color.FromArgb(241,Tone(0))))g.FillPath(bg,border);
   }
  }
  if(hover)DrawControls(g);
  if(Score==null)return;
  int idx=CurrentIndex();var a=Score.lines;double now=Millis();var line=idx<0?null:a[idx];
  string text=Score.title,sub=Score.artist;bool active=false;
  if(a.Length>0){
   if(idx<0)sub="前奏  ·  "+a[0].text;
   else if(now>=line.end&&idx+1==a.Length)sub="尾奏  ·  "+Score.artist;
   else if(now>=line.end&&a[idx+1].start-line.end>4500)sub="间奏  ·  "+a[idx+1].text;
   else{text=line.text;sub=Score.trans?line.zh:"";active=true;}
  }
  
  using(var subtitle=new Font("Microsoft YaHei UI",Math.Max(15,fontSize*.54f),FontStyle.Regular,GraphicsUnit.Pixel))
  using(var font=new Font("Microsoft YaHei UI",fontSize,FontStyle.Bold,GraphicsUnit.Pixel))
  using(var fmt=new StringFormat(StringFormat.GenericTypographic))
  using(var ink=new SolidBrush(Tone(1)))
  using(var warm=new SolidBrush(Tone(2)))
  using(var soft=new SolidBrush(Tone(3))){
   fmt.FormatFlags|=StringFormatFlags.NoWrap|StringFormatFlags.MeasureTrailingSpaces;
   fmt.Alignment=StringAlignment.Center;fmt.LineAlignment=StringAlignment.Center;fmt.Trimming=StringTrimming.EllipsisCharacter;
   float y=String.IsNullOrEmpty(sub)?TextHeight*.50f:TextHeight*.36f;
   float w=g.MeasureString(text,font,100000,fmt).Width,scale=Math.Min(1f,(Width-2*Cell-16f)/Math.Max(1,w));
   var state=g.Save();g.TranslateTransform(Width*.5f,y);g.ScaleTransform(scale,scale);
   DrawText(g,text,font,ink,0,0,fmt,true);
   if(active&&line.words!=null&&line.words.Length>0){
    int count=0;float extent=0;
    foreach(var word in line.words){
     if(word.start>now)break;
     string t=word.text.Trim();int pos=text.IndexOf(t,count,StringComparison.Ordinal);if(pos<0)continue;
     count=pos+t.Length;
     float start=pos==0?0:g.MeasureString(text.Substring(0,pos),font,100000,fmt).Width;
     float end=g.MeasureString(text.Substring(0,count),font,100000,fmt).Width;
     extent=start+(end-start)*(float)Math.Min(1,(now-word.start)/Math.Max(1,word.end-word.start));
    }
    if(extent>0){g.SetClip(new RectangleF(-w/2-2,-90,extent+2,180));DrawText(g,text,font,warm,0,0,fmt,false);}
   }
   g.Restore(state);
   if(!String.IsNullOrEmpty(sub)){
    float length=g.MeasureString(sub,subtitle,100000,fmt).Width;
    float ratio=Math.Min(1f,(Width-34f)/Math.Max(1,length));g.TranslateTransform(Width*.5f,TextHeight*.72f);g.ScaleTransform(ratio,ratio);
    DrawText(g,sub,subtitle,soft,0,0,fmt,true);
   }
  }
 }
}
