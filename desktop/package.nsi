Unicode true
RequestExecutionLevel user
Name "Kystik"
Icon "Kystik.ico"
SetCompressor /SOLID lzma
!ifdef PORTABLE
  OutFile "..\..\Kystik-Portable.exe"
  SilentInstall silent
!else
  OutFile "..\..\Kystik-Setup.exe"
  InstallDir "$LOCALAPPDATA\Programs\Kystik"
  !include "MUI2.nsh"
  !define MUI_ICON "Kystik.ico"
  !define MUI_FINISHPAGE_RUN "$INSTDIR\Kystik.exe"
  !insertmacro MUI_PAGE_WELCOME
  !insertmacro MUI_PAGE_INSTFILES
  !insertmacro MUI_PAGE_FINISH
  !insertmacro MUI_UNPAGE_CONFIRM
  !insertmacro MUI_UNPAGE_INSTFILES
  !insertmacro MUI_LANGUAGE "Russian"
!endif

Section "Kystik"
  !ifdef PORTABLE
    StrCpy $INSTDIR "$EXEDIR\Kystik.portable"
  !endif
  SetOutPath "$INSTDIR"
  File "..\Kystik.exe"
  File "..\WebView2Loader.dll"
  File "..\Microsoft.Web.WebView2.Core.dll"
  File "..\Microsoft.Web.WebView2.WinForms.dll"
  File "WebView2-LICENSE.txt"
  File "WebView2-NOTICE.txt"
  File "..\src\Manrope-LICENSE.txt"
  File "..\src\Oswald-LICENSE.txt"
  !ifdef PORTABLE
    FileOpen $0 "$INSTDIR\portable.flag" w
    FileClose $0
    Exec '"$INSTDIR\Kystik.exe"'
  !else
    WriteUninstaller "$INSTDIR\Uninstall.exe"
    CreateShortcut "$SMPROGRAMS\Kystik.lnk" "$INSTDIR\Kystik.exe"
    CreateShortcut "$DESKTOP\Kystik.lnk" "$INSTDIR\Kystik.exe"
    WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\Kystik" "DisplayName" "Kystik"
    WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\Kystik" "UninstallString" '"$INSTDIR\Uninstall.exe"'
    WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\Kystik" "DisplayIcon" "$INSTDIR\Kystik.exe"
  !endif
SectionEnd

!ifndef PORTABLE
Section "Uninstall"
  Delete "$SMPROGRAMS\Kystik.lnk"
  Delete "$DESKTOP\Kystik.lnk"
  Delete "$INSTDIR\web\index.html"
  RMDir "$INSTDIR\web"
  Delete "$INSTDIR\WebView2Loader.dll"
  Delete "$INSTDIR\Microsoft.Web.WebView2.Core.dll"
  Delete "$INSTDIR\Microsoft.Web.WebView2.WinForms.dll"
  Delete "$INSTDIR\WebView2-LICENSE.txt"
  Delete "$INSTDIR\WebView2-NOTICE.txt"
  Delete "$INSTDIR\Manrope-LICENSE.txt"
  Delete "$INSTDIR\Oswald-LICENSE.txt"
  Delete "$INSTDIR\Kystik.exe"
  Delete "$INSTDIR\Uninstall.exe"
  DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\Kystik"
  RMDir "$INSTDIR"
SectionEnd
!endif
