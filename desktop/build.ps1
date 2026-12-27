param([string]$OutputPath='Kystik.exe')
$ErrorActionPreference='Stop'
Push-Location (Split-Path -Parent $PSScriptRoot)
try {
    & "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /codepage:65001 /nologo /target:winexe /platform:x64 "/out:$OutputPath" /resource:web\index.html,Kystik.index.html /resource:desktop\update-public.xml,Kystik.update-public.xml /r:System.Web.Extensions.dll /r:System.Security.dll /win32icon:desktop\Kystik.ico /r:Microsoft.Web.WebView2.Core.dll /r:Microsoft.Web.WebView2.WinForms.dll /r:System.Drawing.dll /r:System.Windows.Forms.dll desktop\Kystik.cs desktop\Updates.cs desktop\Computer.cs desktop\Recovery.cs
    if ($LASTEXITCODE -ne 0) { throw 'Build failed' }
} finally {
    Pop-Location
}
