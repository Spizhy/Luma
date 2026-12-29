param([string]$Out='D:\Luma-Setup',[string]$Source='D:\Luma-1.4.4\win-unpacked',[switch]$Reuse,[switch]$Smoke)
$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
$fx="$env:windir\Microsoft.NET\Framework64\v4.0.30319"
New-Item -ItemType Directory -Force "$Out\temp" | Out-Null
$env:TMP=$env:TEMP="$Out\temp"
Add-Type -AssemblyName System.IO.Compression.FileSystem
$zip="$Out\app.zip"
if(!$Reuse){
 if(Test-Path $zip){Remove-Item -LiteralPath $zip}
 [IO.Compression.ZipFile]::CreateFromDirectory($Source,$zip)
}
$archive=[IO.Compression.ZipFile]::OpenRead($zip)
try{$archive.Entries | ForEach-Object {$_.FullName.Replace('/','\')} | Set-Content "$Out\files.txt" -Encoding UTF8}finally{$archive.Dispose()}
$options=@('/nologo','/target:winexe','/platform:x64','/optimize+','/win32icon:..\..\assets\icon.ico','/r:System.Windows.Forms.dll','/r:Microsoft.CSharp.dll')
$name='Luma Setup 1.4.4'
if($Smoke){$options+='/define:SMOKE';$name='Test'}
& "$fx\csc.exe" @options "/out:$Out\Uninstall.exe" "/resource:$Out\files.txt,files" Product.cs Remove.cs
if($LASTEXITCODE){throw 'Uninstaller failed'}
& "$fx\csc.exe" @options "/out:$Out\$name.exe" "/resource:$Out\Uninstall.exe,remove" "/resource:$zip,app" /resource:Setup.xaml,ui /r:System.IO.Compression.dll /r:System.Xaml.dll "/r:$fx\WPF\WindowsBase.dll" "/r:$fx\WPF\PresentationCore.dll" "/r:$fx\WPF\PresentationFramework.dll" Product.cs Setup.cs
if($LASTEXITCODE){throw 'Setup failed'}

