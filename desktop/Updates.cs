using System;
using System.IO;
using System.Diagnostics;
using System.Drawing;
using System.Windows.Forms;
using System.Threading.Tasks;
using System.Security.Cryptography;
using System.Reflection;
[assembly: AssemblyVersion("2.6.0.0")]

sealed class TrayRenderer : ToolStripProfessionalRenderer {
    public Color Accent = Color.FromArgb(152,200,255);
    public TrayRenderer(){ RoundedEdges=false; }
    protected override void OnRenderToolStripBackground(ToolStripRenderEventArgs e){
        e.Graphics.Clear(Color.FromArgb(14,19,29));
    }
    protected override void OnRenderToolStripBorder(ToolStripRenderEventArgs e){
        using(var line=new Pen(Color.FromArgb(55,66,85)))
            e.Graphics.DrawRectangle(line,0,0,e.ToolStrip.Width-1,e.ToolStrip.Height-1);
    }
    protected override void OnRenderMenuItemBackground(ToolStripItemRenderEventArgs e){
        if(!e.Item.Selected || !e.Item.Enabled)return;
        using(var fill=new SolidBrush(Color.FromArgb(48,Accent)))
            e.Graphics.FillRectangle(fill,3,1,e.Item.Width-6,e.Item.Height-2);
        using(var brush=new SolidBrush(Accent))e.Graphics.FillRectangle(brush,3,3,2,e.Item.Height-6);
    }
    protected override void OnRenderItemText(ToolStripItemTextRenderEventArgs e){
        TextRenderer.DrawText(e.Graphics,e.Text,e.TextFont,e.TextRectangle,
            e.Item.Enabled ? Color.WhiteSmoke : Accent,TextFormatFlags.VerticalCenter|TextFormatFlags.Left);
    }
}

static class Updates {
    const string Repo="qwership-it/Kystik";
    static string FindClient(){
        string local=Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
        string program=Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles);
        foreach(var path in new[]{Path.Combine(program,"GitHub CLI","gh.exe"),Path.Combine(local,"Kystik","GitHub","gh.exe")})
            if(File.Exists(path))return path;
        throw new FileNotFoundException();
    }
    static string GitHub(string command,string folder) {
        var info=new ProcessStartInfo(FindClient(),command){
            UseShellExecute=false,CreateNoWindow=true,WorkingDirectory=folder,
            RedirectStandardOutput=true,RedirectStandardError=true,StandardOutputEncoding=System.Text.Encoding.UTF8
        };
        info.EnvironmentVariables["GH_PROMPT_DISABLED"]="1";
        info.EnvironmentVariables["GH_HOST"]="github.com";
        info.EnvironmentVariables["GH_NO_UPDATE_NOTIFIER"]="1";
        using(var process=Process.Start(info)){
            var output=process.StandardOutput.ReadToEndAsync();
            process.BeginErrorReadLine();
            if(!process.WaitForExit(60000)){process.Kill();throw new TimeoutException();}
            if(process.ExitCode!=0)throw new IOException();
            return output.Result.Trim();
        }
    }
    internal static bool Verify(string exe,string signature,Version expected){
        using(var stream=typeof(Updates).Assembly.GetManifestResourceStream("Kystik.update-public.xml"))
        using(var reader=new StreamReader(stream))
        using(var rsa=new RSACryptoServiceProvider()){
            rsa.PersistKeyInCsp=false;
            rsa.FromXmlString(reader.ReadToEnd());
            if(!rsa.VerifyData(File.ReadAllBytes(exe),"SHA256",File.ReadAllBytes(signature)))return false;
        }
        var actual=AssemblyName.GetAssemblyName(exe).Version;
        return actual.Major==expected.Major && actual.Minor==expected.Minor &&
            actual.Build==expected.Build && actual.Revision==0;
    }
    public static string Check(string approvedTag, out string notes){
        notes="";
        var folder=Path.Combine(Path.GetTempPath(),"Kystik-"+Guid.NewGuid().ToString("N"));
        Directory.CreateDirectory(folder);
        try {
            string tag;
            try{tag=Kystik.PublicVersion(Repo,out notes);}
            catch(System.Net.WebException ex){
                var response=ex.Response as System.Net.HttpWebResponse;
                if(response!=null && (int)response.StatusCode==404)return "private";
                throw;
            }
            Version latest;
            if(!tag.StartsWith("v") || !Version.TryParse(tag.Substring(1),out latest)
                || latest.Build<0 || latest.Revision>=0 || tag!="v"+latest)throw new InvalidDataException();
            var current=typeof(Updates).Assembly.GetName().Version;
            var localVersion=new Version(current.Major,current.Minor,current.Build);
            if(latest<localVersion)return "ahead";
            if(latest==localVersion)return "current";
            if(approvedTag!=tag){
                return tag;
            }
            GitHub("release download "+tag+" --repo "+Repo+" -p Kystik-update.exe -p Kystik-update.exe.sig",folder);
            var app=Application.ExecutablePath;
            string staged=app+".new-"+Guid.NewGuid().ToString("N");
            try {
                File.Copy(Path.Combine(folder,"Kystik-update.exe"),staged);
                if(!Verify(staged,Path.Combine(folder,"Kystik-update.exe.sig"),latest))throw new InvalidDataException();
                string previous=app+".previous";
                if(File.Exists(previous))File.Delete(previous);
                File.Replace(staged,app,previous);
            } finally { if(File.Exists(staged))File.Delete(staged); }
            return "installed";
        } finally {
            foreach(var name in new[]{"Kystik-update.exe","Kystik-update.exe.sig"})File.Delete(Path.Combine(folder,name));
            Directory.Delete(folder);
        }
    }
}

partial class Kystik {
    readonly TrayRenderer trayStyle=new TrayRenderer();
    bool checking;
    bool installed;
    string offeredTag;
    async void CheckUpdates(string approvedTag){
        if(approvedTag!=null && approvedTag!=offeredTag)return;
        if(checking || installed)return;
        checking=true;
        try {
            string notes="";
            string result=await Task.Run(()=>Updates.Check(approvedTag,out notes));
            installed=result=="installed";
            offeredTag=result.StartsWith("v")?result:null;
            if(!IsDisposed)Reply(new {update=result,notes=notes});
        } catch(FileNotFoundException){
            if(!IsDisposed)Reply(new {update="client"});
        } catch(Exception){
            if(!IsDisposed)Reply(new {update="unavailable"});
        } finally {checking=false;}
    }
}
