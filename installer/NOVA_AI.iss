#define MyAppName "NOVA AI"
#define MyAppVersion "0.1.0"
#define MyAppPublisher "NOVA"
#define MyAppExeName "NOVA AI.exe"

[Setup]
AppId={{9A8D8B30-72A1-4C6C-A8B8-2D8D3D6B0127}
AppName={#MyAppName}
AppVersion={#MyAppVersion}
AppPublisher={#MyAppPublisher}
DefaultDirName={localappdata}\Programs\NOVA AI
DefaultGroupName=NOVA AI
OutputDir=output
OutputBaseFilename=NOVA_AI_Setup
Compression=lzma2
SolidCompression=yes
WizardStyle=modern
PrivilegesRequired=lowest
ArchitecturesInstallIn64BitMode=x64
UninstallDisplayIcon={app}\{#MyAppExeName}

[Tasks]
Name: "desktopicon"; Description: "Créer un raccourci sur le Bureau"; GroupDescription: "Raccourcis :"; Flags: unchecked

[Files]
Source: "..\dist\NOVA AI\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs
Source: "payload\OllamaSetup.exe"; DestDir: "{app}\runtime"; Flags: ignoreversion
Source: "install_model.ps1"; DestDir: "{app}\runtime"; Flags: ignoreversion

[Icons]
Name: "{group}\NOVA AI"; Filename: "{app}\{#MyAppExeName}"
Name: "{autodesktop}\NOVA AI"; Filename: "{app}\{#MyAppExeName}"; Tasks: desktopicon

[Run]
Filename: "{app}\runtime\OllamaSetup.exe"; Parameters: "/VERYSILENT /NORESTART /SUPPRESSMSGBOXES"; StatusMsg: "Installation du moteur IA local…"; Flags: waituntilterminated
Filename: "powershell.exe"; Parameters: "-NoProfile -ExecutionPolicy Bypass -File ""{app}\runtime\install_model.ps1"""; StatusMsg: "Téléchargement du modèle IA (première installation)…"; Flags: waituntilterminated
Filename: "{app}\{#MyAppExeName}"; Description: "Lancer NOVA AI"; Flags: postinstall nowait skipifsilent
