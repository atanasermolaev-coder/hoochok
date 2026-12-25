#define MyAppName "Kruchok"
#ifndef MyAppVersion
#define MyAppVersion "1.4.0"
#endif
[Setup]
AppId={{04DF1E61-62CC-45E2-A5C1-A214C4441E94}
AppName={#MyAppName}
AppVersion={#MyAppVersion}
DefaultDirName={localappdata}\Programs\Kruchok
DefaultGroupName=Kruchok
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
SourceDir=..\..
OutputDir=release
OutputBaseFilename=Kruchok-Windows-Setup-{#MyAppVersion}
Compression=lzma2
SolidCompression=yes
WizardStyle=modern
UninstallDisplayName=Kruchok
[Files]
Source: "README.md"; DestDir: "{app}"; Flags: ignoreversion
Source: "START_HERE_RU.txt"; DestDir: "{app}"; Flags: ignoreversion
Source: "VERSION"; DestDir: "{app}"; Flags: ignoreversion
Source: "start_windows.cmd"; DestDir: "{app}"; Flags: ignoreversion
Source: "pyproject.toml"; DestDir: "{app}"; Flags: ignoreversion
Source: "requirements.txt"; DestDir: "{app}"; Flags: ignoreversion
Source: "requirements-lock.txt"; DestDir: "{app}"; Flags: ignoreversion
Source: "models\*"; DestDir: "{app}\models"; Flags: recursesubdirs ignoreversion
Source: "src\*"; DestDir: "{app}\src"; Flags: recursesubdirs ignoreversion; Excludes: "__pycache__,*.pyc,*.egg-info"
Source: "scripts\*"; DestDir: "{app}\scripts"; Flags: recursesubdirs ignoreversion; Excludes: "__pycache__,*.pyc"
Source: "demo\*"; DestDir: "{app}\demo"; Flags: recursesubdirs ignoreversion
Source: "web\dist\*"; DestDir: "{app}\web\dist"; Flags: recursesubdirs ignoreversion
Source: "extension\dist\*"; DestDir: "{app}\extension\dist"; Flags: recursesubdirs ignoreversion
Source: "extension\dist-firefox\*"; DestDir: "{app}\extension\dist-firefox"; Flags: recursesubdirs ignoreversion
Source: "docs\*"; DestDir: "{app}\docs"; Flags: recursesubdirs ignoreversion
[Icons]
Name: "{group}\Start Kruchok"; Filename: "{app}\start_windows.cmd"; WorkingDir: "{app}"
Name: "{group}\Readme"; Filename: "{app}\START_HERE_RU.txt"
Name: "{group}\Extensions"; Filename: "{app}\extension"
[Run]
Filename: "{app}\START_HERE_RU.txt"; Description: "Open setup instructions (Python 3.12 and Tesseract required)"; Flags: shellexec postinstall skipifsilent
