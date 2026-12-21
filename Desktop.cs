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
[assembly:AssemblyVersion("2.1.0.0")]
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
 public int skin{get;set;}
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
  Controls.Add(browser);overlay=new LyricsWindow(this);
  if(Program.Test){Opacity=0;ShowInTaskbar=false;}
  Shown+=Start;FormClosed+=delegate{overlay.Dispose();browser.Dispose();};
  KeyPreview=true;KeyDown+=(s,e)=>{if(e.KeyCode==Keys.Escape&&full)Fullscreen();};
 }
 public void Send(string msg){if(browser.CoreWebView2!=null)browser.CoreWebView2.PostWebMessageAsString(msg);}
 public void Restore(){if(WindowState==FormWindowState.Minimized)WindowState=FormWindowState.Normal;Show();Activate();}
 void Fullscreen(){
  if(!full){old=WindowState;before=old==FormWindowState.Normal?Bounds:RestoreBounds;WindowState=FormWindowState.Normal;FormBorderStyle=FormBorderStyle.None;Bounds=Screen.FromControl(this).Bounds;}
  else{FormBorderStyle=FormBorderStyle.Sizable;Bounds=before;WindowState=old;}full=!full;
 }
 async void Start(object sender,EventArgs args){
  try{
   var env=await CoreWebView2Environment.CreateAsync(null,Path.Combine(Program.Home,"WebData"));
   await browser.EnsureCoreWebView2Async(env);
   var core=browser.CoreWebView2;
   var music=Path.GetFullPath(Path.Combine(Application.StartupPath,"..","media","local"));
   if(Directory.Exists(music))core.SetVirtualHostNameToFolderMapping("music.tinglan.invalid",music,CoreWebView2HostResourceAccessKind.DenyCors);
   core.Settings.AreDefaultContextMenusEnabled=false;core.Settings.AreDevToolsEnabled=false;core.Settings.IsStatusBarEnabled=false;
   core.Settings.IsWebMessageEnabled=true;
   core.NewWindowRequested+=(s,e)=>e.Handled=true;
   core.NavigationStarting+=(s,e)=>{if(e.Uri!=Origin)e.Cancel=true;};
   core.AddWebResourceRequestedFilter(Origin+"*",CoreWebView2WebResourceContext.All);
   core.WebResourceRequested+=(s,e)=>{
    if(e.Request.Uri==Origin)e.Response=env.CreateWebResourceResponse(new MemoryStream(Program.Bytes("player.html")),200,"OK","Content-Type: text/html; charset=utf-8\r\nCache-Control: no-store\r\nContent-Security-Policy: default-src 'none'; img-src data: blob: https://music.tinglan.invalid; media-src data: blob: https://music.tinglan.invalid; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'");
    else e.Response=env.CreateWebResourceResponse(new MemoryStream(),404,"Not Found","");
   };
   core.DocumentTitleChanged+=delegate{Text=core.DocumentTitle;};
   core.WebMessageReceived+=(s,e)=>{
    if(e.Source!=Origin)return;
    var m=json.Deserialize<MessageData>(e.TryGetWebMessageAsString());
    switch(m.type){
     case "show":if(m.visible)overlay.Display();else overlay.Hide();break;
     case "score":overlay.Score=m;overlay.Render();break;
     case "skin":overlay.SetSkin(m.skin);break;
     case "size":overlay.ResizeText(m.skin>0?2:-2);break;
     case "clock":overlay.Sync(m);break;
     case "fullscreen":Fullscreen();break;
     case "escape":if(full)Fullscreen();break;
    }
   };
   core.NavigationCompleted+=delegate{Send("skin:"+overlay.Skin);Send("size:"+overlay.FontPixels);};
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
   int first=overlay.CurrentIndex();WindowState=FormWindowState.Minimized;
   await System.Threading.Tasks.Task.Delay(3000);
   int second=overlay.CurrentIndex();
   await w.ExecuteScriptAsync("A.pause(); A.currentTime=48.6");
   await System.Threading.Tasks.Task.Delay(420);
   for(int j=0;j<6;j++){
    overlay.SetSkin(j);
    using(var image=overlay.Preview(false))using(var hovered=overlay.Preview(true)){
     int changed=0;
     for(int col=0;col<image.Width;col++)for(int row=0;row<image.Height;row++){
      if(image.GetPixel(col,row)==hovered.GetPixel(col,row))continue;
      if(col<image.Width-36||row>=36)throw new Exception("Hover changed outside close button skin="+j+" at "+col+","+row);
      changed++;
     }
     if(changed<24)throw new Exception("Missing close icon");
     hovered.Save(Path.Combine(Program.Home,"Hover"+j+".png"),System.Drawing.Imaging.ImageFormat.Png);
     if((image.GetPixel(20,image.Height/2).A==0)!=(j==1))throw new Exception("Unexpected alpha for "+j);
     image.Save(Path.Combine(Program.Home,"Skin"+j+".png"),System.Drawing.Imaging.ImageFormat.Png);
    }
   }
   Program.Result("6 skins rendered; transparent alpha 0; hover delta confined to top right 36x36");
   Program.Result("Minimized "+WindowState+" overlay visible="+overlay.Visible+" topmost="+overlay.TopMost+" line "+first+" -> "+second+" at "+overlay.Millis());
   bool ok=overlay.Visible&&overlay.TopMost&&WindowState==FormWindowState.Minimized&&first>=0&&second>first;
   WindowState=FormWindowState.Normal;
   await w.ExecuteScriptAsync("$('themes').click();$('lyricStyles').click();document.querySelectorAll('.skinPick')[1].click();");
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
   if(hover&&e.X>=Width-36&&e.Y<=36){Dismiss();return;}
   initial=Location;mouse=Cursor.Position;Capture=true;moving=true;};
  MouseMove+=(s,e)=>{if(moving)Location=new Point(initial.X+Cursor.Position.X-mouse.X,initial.Y+Cursor.Position.Y-mouse.Y);};
  MouseUp+=delegate{if(moving){moving=false;Capture=false;Adjust();Save();}};
  FormClosing+=(s,e)=>{if(e.CloseReason==CloseReason.UserClosing){e.Cancel=true;Dismiss();}};
 }
 protected override void Dispose(bool disposing){if(disposing){timer.Dispose();}base.Dispose(disposing);}
 void Dismiss(){Save();Hide();main.Send("hidden");}
 void Save(){try{File.WriteAllText(settings,Left+","+Top+","+fontSize+","+Skin);}catch{}}
 public void ResizeText(int inc){fontSize=Math.Max(20,Math.Min(56,fontSize+inc));Adjust();Save();main.Send("size:"+fontSize);}
 void Adjust(){
  var b=Screen.FromPoint(new Point(Left+Width/2,Top+Height/2)).WorkingArea;
  Size=new Size(Math.Min(b.Width-12,Math.Max(540,fontSize*22)),(int)(fontSize*2.25)+42);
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
 readonly string[] names={"深海金","透明描边","晴空蓝","杏花笺","薄荷绿","暮光紫"};
 public int FontPixels {get{return fontSize;}}
 // Surface, original text, highlighted text, translation.
 static readonly int[,] colors={
  {0x132033,0xFFFFFF,0xFFD98D,0xCDDCF0},{0,0xFFFFFF,0xFFDC71,0xECF7FF},
  {0xECF6FF,0x193553,0x075FCC,0x375975},{0xFFF1DA,0x553129,0xB82F21,0x78513C},
  {0xE4FAEF,0x15443D,0x01785B,0x386257},{0x2A203F,0xFEF6FF,0xEBB5FF,0xDACEF6}};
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
 void PaintLyrics(Graphics g){
  g.Clear(Color.Transparent);g.TextRenderingHint=TextRenderingHint.AntiAliasGridFit;g.SmoothingMode=SmoothingMode.AntiAlias;
  if(Skin!=1){
   using(var border=new GraphicsPath()){
    int r=30;int h=Height;
    border.AddArc(0,0,r,r,180,90);border.AddArc(Width-r,0,r,r,270,90);border.AddArc(Width-r,h-r,r,r,0,90);border.AddArc(0,h-r,r,r,90,90);border.CloseFigure();
    using(var bg=new SolidBrush(Color.FromArgb(241,Tone(0))))g.FillPath(bg,border);
   }
  }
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
   if(hover){
    float cx=Width-19,cy=19;
    if(Skin==1)using(var hit=new SolidBrush(Color.FromArgb(1,0,0,0)))g.FillRectangle(hit,Width-33,4,28,30);
    using(var x=new GraphicsPath()){
     x.AddLine(cx-5,cy-5,cx+5,cy+5);x.StartFigure();x.AddLine(cx+5,cy-5,cx-5,cy+5);
     if(Skin==1)using(var edge=new Pen(Color.FromArgb(240,14,25,48),4.2f)){edge.StartCap=edge.EndCap=LineCap.Round;g.DrawPath(edge,x);}
     using(var pen=new Pen(Tone(1),1.8f)){pen.StartCap=pen.EndCap=LineCap.Round;g.DrawPath(pen,x);}
    }
   }
   float y=String.IsNullOrEmpty(sub)?Height*.50f:Height*.36f;
   float w=g.MeasureString(text,font,100000,fmt).Width,scale=Math.Min(1f,(Width-86f)/Math.Max(1,w));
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
    float ratio=Math.Min(1f,(Width-34f)/Math.Max(1,length));g.TranslateTransform(Width*.5f,Height*.72f);g.ScaleTransform(ratio,ratio);
    DrawText(g,sub,subtitle,soft,0,0,fmt,true);
   }
  }
 }
}
