using System;
using System.IO;
using System.Linq;
using System.Text;
using System.Diagnostics;

// Build the ordinary desktop player using only the Windows .NET Framework toolchain.
// User folders are read by the player at run time and never linked into this executable.
internal static class BuilderCore {
    const string Demo = "media/meguru-kisetsu/";
    static readonly string[] Scripts = {"icons.js","lyrics.js","player.js","folders.js","studio.js"};
    static string Read(string file) {
        return File.ReadAllText(file,Encoding.UTF8).Replace("\r\n","\n");
    }
    static string Json(string name) {
        return Read(Demo+name+".json").Trim().Replace("<","\\u003c");
    }
    static string Data(string name,string mime) {
        return "\"data:"+mime+";base64,"+Convert.ToBase64String(File.ReadAllBytes(Demo+name))+"\"";
    }
    internal static string Page() {
        var bundle="{\"demoCover\":"+Data("harbor.jpg","image/jpeg")+
            ",\"demo\":"+Json("track")+",\"mp3\":"+Data("めぐる季節.mp3","audio/mpeg")+
            ",\"wave\":"+Json("wave")+",\"lyrics\":"+Json("lyrics")+",\"local\":[]}";
        return Read("index.html")
            .Replace("__CSS__",Read("style.css")+"\n"+Read("themes.css"))
            .Replace("__JS__",String.Join("\n",Scripts.Select(Read)))
            .Replace("__DATA__",bundle);
    }
    internal static string Arguments(string stage) {
        return "/nologo /codepage:65001 /target:winexe /platform:x64 /optimize+ "+
            "/win32manifest:desktop.manifest /win32icon:Tinglan.ico "+
            "/out:\""+Path.Combine(stage,"Tinglan.exe")+"\" "+
            "/resource:\""+Path.Combine(stage,"player.html")+"\",player.html "+
            "/r:System.dll /r:System.Core.dll /r:System.Drawing.dll /r:System.Windows.Forms.dll /r:System.Web.Extensions.dll "+
            "/r:lib/Microsoft.Web.WebView2.Core.dll /r:lib/Microsoft.Web.WebView2.WinForms.dll "+
            "/resource:lib/Microsoft.Web.WebView2.Core.dll,Microsoft.Web.WebView2.Core.dll "+
            "/resource:lib/Microsoft.Web.WebView2.WinForms.dll,Microsoft.Web.WebView2.WinForms.dll "+
            "/resource:lib/WebView2Loader.dll,WebView2Loader.dll /resource:lib/LICENSE.txt,LICENSE.txt "+
            "Desktop.cs MusicLibrary.cs";
    }
    internal static void Build(string compiler) {
        if(!File.Exists(compiler))throw new FileNotFoundException("请安装 64 位 .NET Framework 4.8。",compiler);
        var stage=Path.Combine("dist","build-"+Guid.NewGuid().ToString("N"));
        var output=Path.Combine(stage,"Tinglan.exe");
        var target=Path.Combine("dist","Tinglan.exe");
        Directory.CreateDirectory(stage);
        try {
            File.WriteAllText(Path.Combine(stage,"player.html"),Page(),new UTF8Encoding(false));
            var start=new ProcessStartInfo(compiler,Arguments(stage)){
                UseShellExecute=false,CreateNoWindow=true,RedirectStandardOutput=true,RedirectStandardError=true
            };
            using(var process=Process.Start(start)){
                var err=process.StandardError.ReadToEndAsync();
                string report=process.StandardOutput.ReadToEnd();
                process.WaitForExit();
                if(process.ExitCode!=0||!File.Exists(output))
                    throw new InvalidOperationException("编译失败，请确认源码已完整解压。\n"+report+err.Result);
            }
            // Build separately so a failed compile never damages a working installation.
            try{
                if(File.Exists(target))File.Replace(output,target,null);
                else File.Move(output,target);
            }catch(IOException ex){
                throw new IOException("无法更新 Tinglan.exe。请从系统托盘退出听澜，并确认输出目录可写。",ex);
            }
        }finally{
            try{Directory.Delete(stage,true);}catch(IOException){}catch(UnauthorizedAccessException){}
        }
    }
}
