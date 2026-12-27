using System;
using System.IO;
using System.Collections.Generic;
using System.Linq;
using System.Web.Script.Serialization;
using System.Diagnostics;
using System.Drawing;
using System.Windows.Forms;
using System.Runtime.InteropServices;
using Microsoft.Web.WebView2.WinForms;
using Microsoft.Web.WebView2.Core;

// Verify the bundled Microsoft binaries before creating WebView2. Keep the
// handles read-only until exit, including while the native loader starts.
static class Startup {
    static FileStream Check(string name, string expected) {
        var f=File.Open(Path.Combine(AppDomain.CurrentDomain.BaseDirectory,name),FileMode.Open,FileAccess.Read,FileShare.Read);
        try {
            using(var sha=System.Security.Cryptography.SHA256.Create()){
                string actual=BitConverter.ToString(sha.ComputeHash(f)).Replace("-","");
                if(actual!=expected)throw new InvalidDataException(name);
            }
            return f;
        }catch{f.Dispose();throw;}
    }

    [STAThread] static void Main(){
        Application.EnableVisualStyles();
        var files=new List<FileStream>();
        try {
            try {
                files.Add(Check("Microsoft.Web.WebView2.Core.dll","E0D7CE1A7CD11F5BA3CA15986EEF8FEE405B40B72AA69D0FA98030BAA910B9E7"));
                files.Add(Check("Microsoft.Web.WebView2.WinForms.dll","8427511721A4CB7ADA8D0E4466A46EF34106A20F9DFDF51F3FF0B12D969EC494"));
                files.Add(Check("WebView2Loader.dll","AAB9CEDC175F7C4173A864E4D8B5708CCDE7A2BD5FD07EA7365E85944E6AAFF3"));
            } catch(Exception) {
                MessageBox.Show("Не удалось проверить компоненты Kystik. Переустановите приложение из исходного комплекта.","Kystik",MessageBoxButtons.OK,MessageBoxIcon.Error);
                return;
            }
            Kystik.Start();
        }finally{foreach(var file in files)file.Dispose();}
    }
}

partial class Kystik : Form {
    [DllImport("user32.dll")] static extern uint GetClipboardSequenceNumber();
    readonly Timer clearSecretTimer = new Timer();
    uint secretSequence;
    void ClearSecretClipboard(){
        clearSecretTimer.Stop();
        if(secretSequence!=0 && GetClipboardSequenceNumber()==secretSequence){
            try { Clipboard.Clear(); } catch(ExternalException) { }
        }
        secretSequence=0;
    }
    void CopySecret(string command){
        int separator=command.IndexOf(':',12);
        int seconds;
        if(separator<0 || !int.TryParse(command.Substring(12,separator-12),out seconds) ||
           seconds<10 || seconds>120 || separator+1>=command.Length)return;
        try {
            Clipboard.SetText(command.Substring(separator+1));
            secretSequence=GetClipboardSequenceNumber();
            clearSecretTimer.Stop();
            clearSecretTimer.Interval=seconds*1000;
            clearSecretTimer.Start();
            web.CoreWebView2.PostWebMessageAsString("Скопировано");
        } catch(ExternalException) { web.CoreWebView2.PostWebMessageAsString("Буфер обмена недоступен"); }
    }
    readonly NotifyIcon tray = new NotifyIcon();
    readonly ToolStripMenuItem capacity = new ToolStripMenuItem("Kystik");
    void RestoreWindow(){
        Show();
        if(WindowState == FormWindowState.Minimized) WindowState = FormWindowState.Normal;
        Activate();
    }
    void SetupTray(){
        var menu = new ContextMenuStrip {Renderer=trayStyle,ShowImageMargin=false,
            Padding=new Padding(5),Font=new Font("Segoe UI",10f),BackColor=BackColor};
        capacity.Enabled = false;
        menu.Items.Add(capacity);
        menu.Items.Add("Открыть", null, (s,e) => RestoreWindow());
        menu.Items.Add("Заблокировать", null, (s,e) => PostTrayLock());
        menu.Items.Add("Скрыть в трей", null, (s,e) => Hide());
        menu.Items.Add("Выйти", null, (s,e) => Close());
        foreach(ToolStripItem item in menu.Items)item.Padding=new Padding(10,8,14,8);
        tray.Icon = Icon;
        tray.Text = "Kystik";
        tray.ContextMenuStrip = menu;
        tray.DoubleClick += (s,e) => RestoreWindow();
        tray.Visible = true;
        FormClosed += (s,e) => {tray.Visible=false;tray.Dispose();menu.Dispose();};
    }
    void PostTrayLock(){
        if(web.CoreWebView2!=null && web.CoreWebView2.Source==Home)
            web.CoreWebView2.PostWebMessageAsJson("{\"tray\":\"lock\"}");
    }
    void UpdateCapacity(string command){
        string[] parts=command.Split(':');
        long bytes;
        string label="Kystik · Заблокировано";
        if(parts.Length==3 && long.TryParse(parts[2],out bytes) && bytes>=0)
            label=parts[1]=="cloud" ? String.Format("Облако · {0:0.##} / 1000 МБ",bytes/1000000.0)
                : String.Format("На ПК · {0:0.##} МБ",bytes/1000000.0);
        tray.Text=label;
        capacity.Text=label;
    }
    const string Origin = "https://kystik.local/";
    const string Home = Origin + "index.html";
    readonly WebView2 web = new WebView2();
    [DllImport("user32.dll")] static extern bool GetWindowDisplayAffinity(IntPtr h,out uint affinity);
    [DllImport("user32.dll")] static extern bool SetWindowDisplayAffinity(IntPtr h, uint affinity);
    [DllImport("user32.dll")] static extern bool ReleaseCapture();
    [DllImport("user32.dll")] static extern bool PostMessage(IntPtr h, int message, IntPtr wParam, IntPtr lParam);
    [DllImport("dwmapi.dll")] static extern int DwmSetWindowAttribute(IntPtr h,int id,ref int value,int size);

    [System.Runtime.CompilerServices.MethodImpl(System.Runtime.CompilerServices.MethodImplOptions.NoInlining)]
    internal static void Start(){
        Application.Run(new Kystik());
    }
    Kystik(){
        Text="Kystik";
        BackColor=Color.FromArgb(7,9,14);
        FormBorderStyle=FormBorderStyle.None;
        StartPosition=FormStartPosition.CenterScreen;
        var screen=Screen.PrimaryScreen.WorkingArea;
        Size=new Size(Math.Min(1300,screen.Width-32),Math.Min(820,screen.Height-32));
        MaximizedBounds=screen;
        Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        SetupTray();
        clearSecretTimer.Tick+=(s,e)=>ClearSecretClipboard();
        FormClosed+=(s,e)=>{ClearSecretClipboard();clearSecretTimer.Dispose();};
        web.Dock=DockStyle.Fill;
        web.DefaultBackgroundColor=BackColor;
        Controls.Add(web);
        Shown+=Initialize;
    }
    async void Initialize(object sender,EventArgs args){
        try {
            int rounded=2;
            DwmSetWindowAttribute(Handle,33,ref rounded,4);
            bool portable=File.Exists(Path.Combine(Application.StartupPath,"portable.flag"));
            var folder=portable ? Path.Combine(Application.StartupPath,"Profile") :
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Kystik","WebView");
            var env=await CoreWebView2Environment.CreateAsync(null,folder);
            await web.EnsureCoreWebView2Async(env);
            var core=web.CoreWebView2;
            // Only the UI embedded at build time can reach the native bridge.
            byte[] page;
            using(var src=typeof(Kystik).Assembly.GetManifestResourceStream("Kystik.index.html"))
            using(var buffer=new MemoryStream()){
                if(src==null)throw new InvalidDataException("Переустановите Kystik. Интерфейс не найден.");
                src.CopyTo(buffer);
                page=buffer.ToArray();
            }
            string device=null,backup=null;
            try{
                if(!portable){
                    using(var key=Microsoft.Win32.Registry.CurrentUser.CreateSubKey(@"Software\Kystik")){
                        Guid id;
                        if(!Guid.TryParse(key.GetValue("DeviceId") as string,out id)){
                            id=Guid.NewGuid();
                            key.SetValue("DeviceId",id.ToString("D"));
                        }
                        device=id.ToString("D");
                    }
                    if(string.Equals(Application.StartupPath,Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Programs","Kystik"),StringComparison.OrdinalIgnoreCase)){
                        using(var classes=Microsoft.Win32.Registry.CurrentUser.CreateSubKey(@"Software\Classes")){
                            using(var ext=classes.CreateSubKey(".kystik"))
                                if(String.IsNullOrEmpty(ext.GetValue("") as string))ext.SetValue("","Kystik.Backup");
                            using(var prog=classes.CreateSubKey(@"Kystik.Backup\shell\open\command"))
                                prog.SetValue("","\""+Application.ExecutablePath+"\" \"%1\"");
                        }
                    }
                }
            }catch(UnauthorizedAccessException){}catch(System.Security.SecurityException){}
            var launchArgs=Environment.GetCommandLineArgs();
            if(launchArgs.Length==2&&launchArgs[1].EndsWith(".kystik",StringComparison.OrdinalIgnoreCase)
                &&System.Text.RegularExpressions.Regex.IsMatch(launchArgs[1],@"^[A-Za-z]:\\[^:]+$")
                && File.Exists(launchArgs[1])&&new DriveInfo(Path.GetPathRoot(launchArgs[1])).DriveType!=DriveType.Network)
                backup=launchArgs[1];
            await core.AddScriptToExecuteOnDocumentCreatedAsync("if(location.href==="+json.Serialize(Home)+"){window.kystikDevice="+json.Serialize(device)+";window.kystikBackup="+json.Serialize(backup==null?null:Path.GetFileName(backup))+";}");
            core.AddWebResourceRequestedFilter(Origin+"*",CoreWebView2WebResourceContext.All);
            core.WebResourceRequested+=(s,e)=>{
                if(e.Request.Uri==Home && e.Request.Method=="GET" && e.ResourceContext==CoreWebView2WebResourceContext.Document){
                    e.Response=env.CreateWebResourceResponse(new MemoryStream(page,false),200,"OK",
                        "Content-Type: text/html; charset=utf-8\r\nCache-Control: no-store\r\nX-Content-Type-Options: nosniff\r\nContent-Security-Policy: frame-ancestors 'none'");
                }else if(backup!=null&&e.Request.Uri=="https://kystik.local/restore"&&e.Request.Method=="GET"&&core.Source==Home&&e.ResourceContext!=CoreWebView2WebResourceContext.Document){
                    try{
                        var src=new FileStream(backup,FileMode.Open,FileAccess.Read,FileShare.Read);
                        e.Response=env.CreateWebResourceResponse(src,200,"OK","Content-Type: application/octet-stream\r\nCache-Control: no-store");
                    }catch(IOException){e.Response=env.CreateWebResourceResponse(null,404,"Missing","");}
                    catch(UnauthorizedAccessException){e.Response=env.CreateWebResourceResponse(null,403,"Denied","");}
                }else{
                    e.Response=env.CreateWebResourceResponse(null,404,"Not Found","Cache-Control: no-store");
                }
            };
            core.Settings.AreHostObjectsAllowed=false;
            core.Settings.AreDevToolsEnabled=false;
            core.Settings.AreDefaultContextMenusEnabled=false;
            core.Settings.IsPasswordAutosaveEnabled=false;
            core.Settings.IsGeneralAutofillEnabled=false;
            core.Settings.AreBrowserAcceleratorKeysEnabled=false;
            core.Settings.AreDefaultScriptDialogsEnabled=true;
            core.NavigationStarting+=(s,e)=>{e.Cancel=e.Uri!=Home;};
            core.FrameNavigationStarting+=(s,e)=>{e.Cancel=true;};
            core.NewWindowRequested+=(s,e)=>{e.Handled=true;if(e.IsUserInitiated && core.Source==Home)OpenLink(e.Uri);};
            core.PermissionRequested+=(s,e)=>{
                // Keep the system's normal permission prompt for a file the user chooses.
                if(core.Source==Home && e.PermissionKind==CoreWebView2PermissionKind.FileReadWrite)return;
                e.State=CoreWebView2PermissionState.Deny;
            };
            core.DownloadStarting+=SaveDownload;
            core.WebMessageReceived+=Message;
            core.Navigate(Home);
        } catch(Exception ex){MessageBox.Show(ex.Message,"Kystik");Close();}
    }
    string pendingAddress, pendingToken;
    void OpenLink(string address){
        Uri url;
        if(!Uri.TryCreate(address,UriKind.Absolute,out url)||url.Scheme!="https")return;
        if(address.Length>8192||url.UserInfo.Length!=0)return;
        pendingAddress=url.AbsoluteUri;
        pendingToken=Guid.NewGuid().ToString("N");
        Reply(new {external=pendingAddress,token=pendingToken});
    }
    // Only the embedded top-level page can use this bridge. Tie quick unlock to
    // the Windows user and a purpose-specific DPAPI entropy value.
    void DeviceSeal(string command) {
        var parts=command.Split(new[]{':'},4);
        Guid request;
        if(parts.Length!=4||!Guid.TryParse(parts[1],out request)||parts[3].Length>65536)return;
        var entropy=System.Text.Encoding.UTF8.GetBytes("Kystik/QuickUnlock/1");
        string result=null;
        try{
            var scope=System.Security.Cryptography.DataProtectionScope.CurrentUser;
            if(parts[2]=="seal"){
                var bytes=System.Text.Encoding.UTF8.GetBytes(parts[3]);
                try{result=Convert.ToBase64String(System.Security.Cryptography.ProtectedData.Protect(bytes,entropy,scope));}
                finally{Array.Clear(bytes,0,bytes.Length);}
            }else if(parts[2]=="open"){
                var bytes=System.Security.Cryptography.ProtectedData.Unprotect(Convert.FromBase64String(parts[3]),entropy,scope);
                try{result=System.Text.Encoding.UTF8.GetString(bytes);}
                finally{Array.Clear(bytes,0,bytes.Length);}
            }
        }catch(FormatException){}catch(System.Security.Cryptography.CryptographicException){}
        Reply(new {deviceRequest=request.ToString(),result=result});
    }
    void Message(object sender,CoreWebView2WebMessageReceivedEventArgs e){
        if(e.Source!=Home || web.CoreWebView2.Source!=Home)return;
        var core=web.CoreWebView2;
        string command;
        try{command=e.TryGetWebMessageAsString();}catch(ArgumentException){return;}
        if(command!=null && command.StartsWith("pc:")){PcRequest(command);return;}
        if(command!=null && command.StartsWith("quick:")){DeviceSeal(command);return;}
        if(command!=null && command.StartsWith("secret-copy:")){CopySecret(command);return;}
        if(command!=null && command.StartsWith("capacity:")){UpdateCapacity(command);return;}
        if(command!=null && System.Text.RegularExpressions.Regex.IsMatch(command,@"^accent:#[a-fA-F0-9]{6}$")){
            trayStyle.Accent=ColorTranslator.FromHtml(command.Substring(7));
            return;
        }
        if(String.IsNullOrEmpty(command)||command.Length>64)return;
        if(command.StartsWith("update-install:")){CheckUpdates(command.Substring(15));return;}
        if(pendingAddress!=null&&command=="external:"+pendingToken){
            string address=pendingAddress;
            pendingAddress=pendingToken=null;
            try{Process.Start(new ProcessStartInfo(address){UseShellExecute=true});}
            catch{core.PostWebMessageAsString("Не удалось открыть ссылку");}
            return;
        }
        switch(command){
            case "device-alert":
                if(tray!=null && tray.Visible)tray.ShowBalloonTip(9000,"Kystik","Вход с нового устройства. Проверьте сеансы в профиле.",ToolTipIcon.Info);
                break;
            case "update-check": CheckUpdates(null);break;
            case "min": WindowState=FormWindowState.Minimized;break;
            case "max": WindowState=WindowState==FormWindowState.Maximized?FormWindowState.Normal:FormWindowState.Maximized;break;
            case "close": Close();break;
            case "drag": if(WindowState==FormWindowState.Normal){ReleaseCapture();PostMessage(Handle,0xA1,new IntPtr(2),IntPtr.Zero);}break;
            case "protect":
                uint value;
                var ok=SetWindowDisplayAffinity(Handle,17)&&GetWindowDisplayAffinity(Handle,out value)&&value==17;
                Reply(new {captureGuard=ok});
                if(!ok)core.PostWebMessageAsString("Защита окна недоступна");
                break;
            case "unprotect": SetWindowDisplayAffinity(Handle,0);break;
            case "scripts": ShowScripts(null); break;
            case "clearScripts": scripts.Clear(); break;
            case "choose": BeginInvoke(new Action(ChooseScript)); break;
            default: BeginInvoke(new Action(()=>ScriptCommand(command)));break;
        }
    }
    readonly Dictionary<string,string> scripts=new Dictionary<string,string>();
    readonly JavaScriptSerializer json=new JavaScriptSerializer();
    void Reply(object payload){
        if(!web.IsDisposed && web.CoreWebView2!=null && web.CoreWebView2.Source==Home)
            web.CoreWebView2.PostWebMessageAsJson(json.Serialize(payload));
    }
    void SaveDownload(object sender, CoreWebView2DownloadStartingEventArgs e){
        e.Handled=true;
        var deferral=e.GetDeferral();
        BeginInvoke(new Action(()=>{
            try {
                using(var dialog=new SaveFileDialog()){
                    dialog.Title="Kystik";
                    dialog.FileName=Path.GetFileName(e.ResultFilePath);
                    dialog.OverwritePrompt=true;
                    if(dialog.ShowDialog(this)!=DialogResult.OK){
                        e.Cancel=true;
                        Reply(new {saved="cancel"});
                        return;
                    }
                    e.ResultFilePath=dialog.FileName;
                    var download=e.DownloadOperation;
                    download.StateChanged+=(s,args)=>{
                        if(download.State==CoreWebView2DownloadState.Completed)Reply(new {saved="done"});
                        if(download.State==CoreWebView2DownloadState.Interrupted)Reply(new {saved="failed"});
                    };
                }
            }catch(Exception){e.Cancel=true;Reply(new {saved="failed"});}
            finally{deferral.Complete();}
        }));
    }
    void ShowScripts(string selected){
        var rows=scripts.Select(s=>new {id=s.Key,name=Path.GetFileName(s.Value),path=s.Value,ext=Path.GetExtension(s.Value).TrimStart('.').ToUpperInvariant()}).ToArray();
        Reply(new {scripts=rows,selected=selected});
    }
    void ChooseScript(){
        using(var picker=new OpenFileDialog{Filter="Windows|*.bat;*.cmd;*.ps1",CheckFileExists=true,RestoreDirectory=true}){
            if(picker.ShowDialog(this)!=DialogResult.OK)return;
            var file=Path.GetFullPath(picker.FileName);
            var ext=Path.GetExtension(file).ToLowerInvariant();
            if(ext!=".ps1"&&ext!=".bat"&&ext!=".cmd")return;
            if(file.StartsWith(@"\\")||file.IndexOfAny(new char[]{'%','!','"','\r','\n'})>=0){
                MessageBox.Show(this,"Выберите локальный файл без специальных символов в пути.");return;
            }
            var key=scripts.FirstOrDefault(k=>String.Equals(k.Value,file,StringComparison.OrdinalIgnoreCase)).Key??Guid.NewGuid().ToString("N");
            scripts[key]=file;
            ShowScripts(key);
        }
    }
    void ScriptCommand(string command){
        if(web.IsDisposed || web.CoreWebView2.Source!=Home)return;
        var parts=command.Split(':');
        string file;
        if(parts.Length!=2||!scripts.TryGetValue(parts[1],out file))return;
        if(parts[0]=="forget"){scripts.Remove(parts[1]);ShowScripts(null);return;}
        try{
            if(!File.Exists(file))throw new FileNotFoundException("Файл недоступен",file);
            if(parts[0]=="edit"){
                Process.Start(new ProcessStartInfo(Path.Combine(Environment.SystemDirectory,"notepad.exe"),"\""+file+"\""){UseShellExecute=false});
                return;
            }
            bool admin=parts[0]=="admin";
            if(!admin&&parts[0]!="run")return;
            string prompt=admin?"Запустить от имени администратора?":"Запустить от вашего имени?";
            if(MessageBox.Show(this,prompt+"\n\n"+file,"Kystik",MessageBoxButtons.YesNo,MessageBoxIcon.Question,MessageBoxDefaultButton.Button2)!=DialogResult.Yes)return;
            bool ps=Path.GetExtension(file).Equals(".ps1",StringComparison.OrdinalIgnoreCase);
            var exe=Path.Combine(Environment.SystemDirectory,ps?@"WindowsPowerShell\v1.0\powershell.exe":"cmd.exe");
            var args=ps?"-NoProfile -File \""+file+"\"":"/d /v:off /s /c \"\""+file+"\"\"";
            var start=new ProcessStartInfo(exe,args){UseShellExecute=admin,WorkingDirectory=Path.GetDirectoryName(file)};
            if(admin)start.Verb="runas";
            Process.Start(start);
        }catch(Exception ex){MessageBox.Show(this,ex.Message,"Kystik");}
    }
}