using System;
using System.IO;
using System.Linq;
using System.Text;
using System.Collections.Generic;
using System.Security.Cryptography;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using System.Threading.Tasks;
using System.Threading;

partial class Kystik {
    // A copy must remain readable after Windows and its user keys are gone.
    internal static Dictionary<string,string> UserFolders(){
        var home=Environment.GetFolderPath(Environment.SpecialFolder.UserProfile);
        return new Dictionary<string,string>{
            {"Desktop",Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory)},
            {"Documents",Environment.GetFolderPath(Environment.SpecialFolder.MyDocuments)},
            {"Pictures",Environment.GetFolderPath(Environment.SpecialFolder.MyPictures)},
            {"Saved Games",Path.Combine(home,"Saved Games")},
            {"Music",Environment.GetFolderPath(Environment.SpecialFolder.MyMusic)},
            {"Videos",Environment.GetFolderPath(Environment.SpecialFolder.MyVideos)},
            {"Downloads",Path.Combine(home,"Downloads")}
        };
    }
    class CopyJob {
        internal readonly CancellationToken token;
        readonly Action<int,long> progress;
        internal int count,skipped;
        internal long bytes;
        readonly StreamWriter log;
        DateTime last=DateTime.MinValue;
        internal CopyJob(StreamWriter output,CancellationToken cancel,Action<int,long> report){
            log=output;token=cancel;progress=report;
        }
        void Skip(string relative){skipped++;log.WriteLine("SKIPPED  "+relative);}
        internal void Tree(string source,string target,string relative){
            token.ThrowIfCancellationRequested();
            try{
                if((File.GetAttributes(source)&(FileAttributes.ReparsePoint|FileAttributes.Offline))!=0){Skip(relative);return;}
                if(Directory.Exists(source)){
                    Directory.CreateDirectory(target);
                    if((File.GetAttributes(target)&FileAttributes.ReparsePoint)!=0){Skip(relative);return;}
                    foreach(var child in Directory.EnumerateFileSystemEntries(source)){
                        string name=Path.GetFileName(child);
                        Tree(child,Path.Combine(target,name),Path.Combine(relative,name));
                    }
                    return;
                }
                string digest;
                long length;
                using(var input=new FileStream(source,FileMode.Open,FileAccess.Read,FileShare.Read))
                using(var hash=SHA256.Create()){
                    length=input.Length;
                    var buffer=new byte[131072];
                    using(var output=new FileStream(target,FileMode.CreateNew,FileAccess.Write,FileShare.None)){
                        int n;
                        while((n=input.Read(buffer,0,buffer.Length))>0){
                            token.ThrowIfCancellationRequested();
                            output.Write(buffer,0,n);
                            hash.TransformBlock(buffer,0,n,null,0);
                            if((DateTime.UtcNow-last).TotalMilliseconds>400){progress(count,bytes+input.Position);last=DateTime.UtcNow;}
                        }
                        hash.TransformFinalBlock(buffer,0,0);
                    }
                    var expected=hash.Hash;
                    using(var verify=SHA256.Create())
                    using(var check=File.OpenRead(target)){
                        if(!expected.SequenceEqual(verify.ComputeHash(check)))throw new InvalidDataException();
                    }
                    digest=BitConverter.ToString(expected).Replace("-","");
                }
                File.SetLastWriteTimeUtc(target,File.GetLastWriteTimeUtc(source));
                count++;bytes+=length;
                log.WriteLine(digest+"  "+relative);
            }catch(UnauthorizedAccessException){Skip(relative);}
             catch(System.Security.SecurityException){Skip(relative);}
             catch(InvalidDataException){Skip(relative);}
             catch(IOException e){
                 if((e.HResult&65535)==112)throw;
                 Skip(relative);
             }
        }
    }
    static void WriteVerified(string dir,string name,string text){
        var file=Path.Combine(dir,name);
        using(var stream=new FileStream(file,FileMode.CreateNew,FileAccess.Write,FileShare.None))
        using(var writer=new StreamWriter(stream,new UTF8Encoding(false)))writer.Write(text);
        if(File.ReadAllText(file)!=text)throw new IOException();
    }
    internal sealed class BackupOptions {
        public string[] folders {get;set;}
        public string[] packages {get;set;}
        public string[] programs {get;set;}
        public bool installers {get;set;}
    }
    internal static object CreateRecovery(string parent,Dictionary<string,string> selected,CancellationToken cancel,Action<int,long> progress,BackupOptions options,string[] installers){
        string id="Kystik-PC-"+DateTime.Now.ToString("yyyyMMdd-HHmmss")+"-"+Guid.NewGuid().ToString("N").Substring(0,6);
        string destination=Path.Combine(parent,id);
        foreach(var folder in selected.Values){
            if(String.IsNullOrEmpty(folder)||Path.GetFullPath(destination).StartsWith(Path.GetFullPath(folder).TrimEnd('\\')+"\\",StringComparison.OrdinalIgnoreCase))
                throw new InvalidDataException();
        }
        for(var d=new DirectoryInfo(parent);d!=null;d=d.Parent)
            if((d.Attributes&FileAttributes.ReparsePoint)!=0)throw new InvalidDataException();
        if(Directory.Exists(destination))throw new IOException();
        var inventory=Inventory();
        cancel.ThrowIfCancellationRequested();
        var serializer=new JavaScriptSerializer{MaxJsonLength=8388608};
        var scan=serializer.Deserialize<Dictionary<string,object>>(serializer.Serialize(inventory));
        var packages=scan["packages"] as string;
        if(options!=null){
            var ids=new HashSet<string>(options.packages,StringComparer.OrdinalIgnoreCase);
            var titles=new HashSet<string>(options.programs,StringComparer.OrdinalIgnoreCase);
            scan["programs"]=((System.Collections.IEnumerable)scan["programs"]).Cast<Dictionary<string,object>>()
                .Where(x=>titles.Contains((string)x["title"])).ToArray();
            if(packages!=null){
                var export=serializer.Deserialize<Dictionary<string,object>>(packages);
                foreach(Dictionary<string,object> source in (System.Collections.IEnumerable)export["Sources"]){
                    source["Packages"]=((System.Collections.IEnumerable)source["Packages"]).Cast<Dictionary<string,object>>()
                        .Where(x=>ids.Contains((string)x["PackageIdentifier"])).ToArray();
                }
                scan["packages"]=packages=serializer.Serialize(export);
            }else if(ids.Count>0)throw new IOException();
        }
        scan["folders"]=selected.Keys.ToArray();
        Directory.CreateDirectory(destination);
        WriteVerified(destination,"Kystik-PC.json",serializer.Serialize(new {format="Kystik-PC/1",time=DateTimeOffset.UtcNow.ToUnixTimeMilliseconds(),scan=scan,installers=installers.Select(x=>Path.GetFileName(x)).ToArray()}));
        if(packages!=null)WriteVerified(destination,"winget.json",packages);
        var list=new StringBuilder();
        foreach(Dictionary<string,object> entry in (System.Collections.IEnumerable)scan["programs"])
            list.AppendLine(Convert.ToString(entry["title"])+"  "+Convert.ToString(entry["version"]));
        WriteVerified(destination,"Windows.txt",list.ToString());
        CopyJob job;
        using(var log=new StreamWriter(Path.Combine(destination,"files.partial"),false,Encoding.UTF8)){
            job=new CopyJob(log,cancel,progress);
            if(installers.Length>0){
                Directory.CreateDirectory(Path.Combine(destination,"Installers"));
                foreach(var file in installers){
                    string relative=Path.Combine("Installers",Path.GetFileName(file));
                    job.Tree(file,Path.Combine(destination,relative),relative);
                }
            }
            foreach(var pair in selected)job.Tree(pair.Value,Path.Combine(destination,"Files",pair.Key),pair.Key);
        }
        cancel.ThrowIfCancellationRequested();
        File.Move(Path.Combine(destination,"files.partial"),Path.Combine(destination,"SHA256.txt"));
        var result=new {path=destination,files=job.count,bytes=job.bytes,skipped=job.skipped,winget=packages!=null};
        WriteVerified(destination,"Result.json",serializer.Serialize(result));
        return result;
    }
    CancellationTokenSource recoveryCancel;
    async Task<object> BackupWindows(string request,string selection){
        var folders=UserFolders();
        var options=new JavaScriptSerializer().Deserialize<BackupOptions>(selection);
        var selected=options.folders.ToDictionary(x=>x,x=>folders[x]);
        var installers=new string[0];
        if(options.installers){
            using(var files=new OpenFileDialog{Multiselect=true,CheckFileExists=true,Filter="Installers|*.exe;*.msi;*.msix;*.zip;*.7z;*.msixbundle"}){
                if(files.ShowDialog(this)!=DialogResult.OK)return null;
                installers=files.FileNames;
            }
        }
        using(var picker=new FolderBrowserDialog{Description="Kystik PC — выберите папку на другом диске / Choose a folder on another drive",ShowNewFolderButton=true}){
            if(picker.ShowDialog(this)!=DialogResult.OK)return null;
            var parent=picker.SelectedPath;
            if(String.Equals(Path.GetPathRoot(parent),Path.GetPathRoot(Environment.SystemDirectory),StringComparison.OrdinalIgnoreCase))
                return new {systemDrive=true};
            using(var cancel=new CancellationTokenSource()){
                recoveryCancel=cancel;
                try{
                    var updates=new Progress<object>(p=>{if(!IsDisposed)Reply(p);});
                    return await Task.Run(()=>CreateRecovery(parent,selected,cancel.Token,(count,bytes)=>
                        ((IProgress<object>)updates).Report(new {copyProgress=request,count=count,bytes=bytes}),options,installers));
                }catch(OperationCanceledException){return new {cancelled=true};}
                finally{recoveryCancel=null;}
            }
        }
    }
}
