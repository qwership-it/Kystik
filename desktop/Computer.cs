using System;
using System.IO;
using System.Diagnostics;
using System.Linq;
using System.Text;
using System.Collections.Generic;
using System.Threading.Tasks;
using System.Windows.Forms;
using System.Web.Script.Serialization;
using Microsoft.Win32;

partial class Kystik {
    internal static string PublicVersion(string repository,out string notes){
        var request=(System.Net.HttpWebRequest)System.Net.WebRequest.Create("https://api.github.com/repos/"+repository+"/releases/latest");
        request.UserAgent="Kystik/2.5";
        request.Timeout=12000;request.ReadWriteTimeout=12000;
        using(var response=request.GetResponse())
        using(var reader=new StreamReader(response.GetResponseStream())){
            var data=new JavaScriptSerializer().Deserialize<Dictionary<string,object>>(reader.ReadToEnd());
            notes=data["body"] as string ?? "";
            return (string)data["tag_name"];
        }
    }
    static string Winget {get{return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Microsoft","WindowsApps","winget.exe");}}
    static int RunPackageManager(string args,int timeout){
        using(var child=Process.Start(new ProcessStartInfo(Winget,args){
            CreateNoWindow=true,UseShellExecute=false,RedirectStandardOutput=true,RedirectStandardError=true
        })){
            child.BeginOutputReadLine();child.BeginErrorReadLine();
            if(!child.WaitForExit(timeout))throw new TimeoutException();
            return child.ExitCode;
        }
    }
    static object Inventory(){
        var programs=new SortedDictionary<string,string>(StringComparer.OrdinalIgnoreCase);
        foreach(var hive in new[]{Registry.CurrentUser,Registry.LocalMachine}){
            foreach(var path in new[]{@"SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall",@"SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall"}){
                using(var root=hive.OpenSubKey(path)){
                    if(root==null)continue;
                    foreach(var name in root.GetSubKeyNames())try{
                        using(var key=root.OpenSubKey(name)){
                            if(key==null || Convert.ToString(key.GetValue("SystemComponent"))=="1")continue;
                            var title=Convert.ToString(key.GetValue("DisplayName")).Trim('\0',' ');
                            if(!String.IsNullOrWhiteSpace(title))programs[title]=Convert.ToString(key.GetValue("DisplayVersion"));
                        }
                    }catch(UnauthorizedAccessException){}catch(System.Security.SecurityException){}
                }
            }
        }
        var local=Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
        foreach(var item in new[]{new[]{"Discord",@"DiscordPhoenix\app\Discord.exe"},new[]{"Sunbird",@"Sunbird\sunbird.exe"}}){
            var exe=Path.Combine(local,item[1]);
            if(!programs.ContainsKey(item[0])&&File.Exists(exe))
                programs[item[0]]=FileVersionInfo.GetVersionInfo(exe).FileVersion??"";
        }
        var folders=new List<string>();
        foreach(var path in new[]{Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory),Environment.GetFolderPath(Environment.SpecialFolder.MyDocuments),Environment.GetFolderPath(Environment.SpecialFolder.MyPictures),Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.UserProfile),"Saved Games")}){
            if(!String.IsNullOrEmpty(path)&&Directory.Exists(path)&&Directory.EnumerateFileSystemEntries(path).Any())folders.Add(Path.GetFileName(path));
        }
        string packages=null;
        if(File.Exists(Winget)){
            var output=Path.Combine(Path.GetTempPath(),Guid.NewGuid().ToString("N")+".json");
            try{
                if(RunPackageManager("export --source winget --include-versions --disable-interactivity --output \""+output+"\"",90000)==0 && File.Exists(output))packages=File.ReadAllText(output);
            }catch(System.ComponentModel.Win32Exception){}catch(TimeoutException){}
            finally{if(File.Exists(output))File.Delete(output);}
        }
        return new {programs=programs.Select(x=>new {title=x.Key,version=x.Value}).ToArray(),folders=folders,packages=packages,wingetInstalled=File.Exists(Winget)};
    }
    static object CheckInstaller(string path){
        // Fixed script only. The selected filename is data, never interpolated as code.
        const string script="[Console]::OutputEncoding=[Text.Encoding]::UTF8; $ErrorActionPreference='Stop'; $p=$env:KYSTIK_INPUT_FILE; $s=Get-AuthenticodeSignature -LiteralPath $p; $h=Get-FileHash -LiteralPath $p -Algorithm SHA256; [pscustomobject]@{hash=$h.Hash;signer=$s.SignerCertificate.Subject;status=$s.Status.ToString()} | ConvertTo-Json -Compress";
        var start=new ProcessStartInfo(Path.Combine(Environment.SystemDirectory,@"WindowsPowerShell\v1.0\powershell.exe"),"-NoProfile -NonInteractive -Command \""+script+"\""){
            UseShellExecute=false,CreateNoWindow=true,RedirectStandardOutput=true,RedirectStandardError=true,StandardOutputEncoding=Encoding.UTF8
        };
        start.EnvironmentVariables["KYSTIK_INPUT_FILE"]=path;
        start.EnvironmentVariables["PSModulePath"]=Path.Combine(Environment.SystemDirectory,@"WindowsPowerShell\v1.0\Modules");
        using(var file=new FileStream(path,FileMode.Open,FileAccess.Read,FileShare.Read))
        using(var proc=Process.Start(start)){
            var result=proc.StandardOutput.ReadToEndAsync();
            var problem=proc.StandardError.ReadToEndAsync();
            proc.WaitForExit();
            if(proc.ExitCode!=0 || problem.Result.Length!=0)throw new IOException();
            return new {title=Path.GetFileName(path),details=new JavaScriptSerializer().DeserializeObject(result.Result)};
        }
    }
    bool pcWorking;
    async void PcRequest(string message){
        var fields=message.Split(new[]{':'},4);
        Guid request;
        if(fields.Length<3||!Guid.TryParse(fields[1],out request))return;
        if(fields[2]=="stopcopy"){if(recoveryCancel!=null)recoveryCancel.Cancel();return;}
        if(pcWorking){Reply(new {pcRequest=fields[1],error=true});return;}
        pcWorking=true;
        try{
            object result;
            if(fields[2]=="scan")result=await Task.Run(()=>Inventory());
            else if(fields[2]=="backup"&&fields.Length==4)result=await BackupWindows(fields[1],fields[3]);
            else if(fields[2]=="inspect"){
                using(var dialog=new OpenFileDialog{CheckFileExists=true,Filter="Installer|*.exe;*.msi;*.msix;*.dll|All files|*.*"}){
                    if(dialog.ShowDialog(this)!=DialogResult.OK){Reply(new {pcRequest=fields[1],cancelled=true});return;}
                    var selected=dialog.FileName;
                    result=await Task.Run(()=>CheckInstaller(selected));
                }
            }else if(fields[2]=="install"&&fields.Length==4&&System.Text.RegularExpressions.Regex.IsMatch(fields[3],@"\A[A-Za-z0-9][A-Za-z0-9_.+-]{1,149}\z")){
                var id=fields[3];
                var code=await Task.Run(()=>RunPackageManager("install --id "+id+" --exact --source winget --no-upgrade --accept-source-agreements --accept-package-agreements --disable-interactivity",1200000));
                result=new {success=code==0};
            }else throw new InvalidDataException();
            if(!IsDisposed)Reply(new {pcRequest=fields[1],result=result});
        }catch(Exception){if(!IsDisposed)Reply(new {pcRequest=fields[1],error=true});}
        finally{pcWorking=false;}
    }
}
