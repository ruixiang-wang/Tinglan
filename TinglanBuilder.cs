using System;
using System.IO;
using System.Drawing;
using System.Diagnostics;
using System.Windows.Forms;
using System.Threading.Tasks;

internal sealed class TinglanBuilder : Form {
    readonly Label headline = new Label{AutoSize=true,ForeColor=Color.FromArgb(22,59,96)};
    readonly Label note = new Label{AutoEllipsis=true,ForeColor=Color.FromArgb(68,92,113)};
    readonly ProgressBar progress = new ProgressBar();
    readonly Button action = new Button{FlatStyle=FlatStyle.Flat,ForeColor=Color.White,BackColor=Color.FromArgb(21,100,174)};
    readonly Button folder = new Button{FlatStyle=FlatStyle.Flat,ForeColor=Color.FromArgb(21,91,153)};
    bool busy,done;
    const string Target="dist\\Tinglan.exe";
    static bool Project(string path){
        return File.Exists(Path.Combine(path,"Desktop.cs"))&&File.Exists(Path.Combine(path,"index.html"))
            &&File.Exists(Path.Combine(path,"Tinglan.ico"));
    }
    [STAThread] static void Main(){
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        var home=Application.StartupPath;
        if(!Project(home)&&Path.GetFileName(home).Equals("dist",StringComparison.OrdinalIgnoreCase))
            home=Path.GetFullPath(Path.Combine(home,".."));
        if(!Project(home)){
            using(var picker=new FolderBrowserDialog{Description="请选择已解压的听澜源码目录，里面应有 Desktop.cs 和 index.html。",ShowNewFolderButton=false}){
                if(picker.ShowDialog()!=DialogResult.OK)return;
                home=picker.SelectedPath;
            }
        }
        if(!Project(home)){MessageBox.Show("请选择完整的 Tinglan 源码目录。","听澜生成器");return;}
        Environment.CurrentDirectory=home;
        Application.Run(new TinglanBuilder());
    }
    TinglanBuilder(){
        Text="听澜 · Windows 应用生成器";
        Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        BackColor=Color.FromArgb(244,249,255);
        StartPosition=FormStartPosition.CenterScreen;
        FormBorderStyle=FormBorderStyle.FixedDialog;
        MaximizeBox=false;
        AutoScaleDimensions=new SizeF(96,96); AutoScaleMode=AutoScaleMode.Dpi;
        Font=new Font("Microsoft YaHei UI",10);
        ClientSize=new Size(496,236);
        headline.Font=new Font(Font.FontFamily,15,FontStyle.Bold);
        headline.Location=new Point(24,22);
        note.SetBounds(26,67,444,55);
        progress.SetBounds(28,131,440,8);
        folder.SetBounds(182,170,135,40);
        action.SetBounds(329,170,139,40);
        action.FlatAppearance.BorderSize=0;
        folder.Text="打开输出目录";folder.Enabled=false;
        folder.Click+=delegate{OpenPath("dist");};
        action.Click+=delegate{if(done){if(OpenPath(Target))Close();}else Generate();};
        Controls.AddRange(new Control[]{headline,note,progress,folder,action});
        Shown+=delegate{Generate();};
        FormClosing+=(s,e)=>{if(busy&&e.CloseReason==CloseReason.UserClosing)e.Cancel=true;};
    }
    bool OpenPath(string path){
        try{
            Process.Start(new ProcessStartInfo(Path.GetFullPath(path)){UseShellExecute=true});
            return true;
        }catch(Exception ex){MessageBox.Show(this,ex.Message,Text);return false;}
    }
    async void Generate(){
        if(busy)return;
        busy=true;action.Enabled=false;folder.Enabled=false;
        headline.Text="正在生成听澜";
        note.Text="正在打包播放器界面并编译 Windows 64 位应用。\n个人音乐目录将保持不变。";
        action.Text="生成中…";progress.Style=ProgressBarStyle.Marquee;
        try{
            string compiler=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Windows),
                @"Microsoft.NET\Framework64\v4.0.30319\csc.exe");
            await Task.Run(()=>BuilderCore.Build(compiler));
            done=true;headline.Text="听澜已生成";action.Text="启动听澜";
            note.Text="已生成 "+Target+"。\n日常添加歌曲只需放入音乐目录，无需重新生成。";
        }catch(Exception ex){
            headline.Text="生成未完成";action.Text="重试";
            note.Text="请从系统托盘退出旧版，并确认源码目录完整、可写。";
            MessageBox.Show(this,ex.Message,Text,MessageBoxButtons.OK,MessageBoxIcon.Warning);
        }finally{
            progress.Style=ProgressBarStyle.Continuous;progress.Value=done?100:0;
            busy=false;action.Enabled=true;folder.Enabled=Directory.Exists("dist");AcceptButton=action;
        }
    }
}
