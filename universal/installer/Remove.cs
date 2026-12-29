using System;
using System.Diagnostics;
using System.IO;
using System.Reflection;
using System.Windows.Forms;
using Microsoft.Win32;
class Remove {
 [STAThread] static void Main(string[] args){
  try{
   string dir=(string)Registry.GetValue("HKEY_CURRENT_USER\\"+Product.Key,"InstallLocation",null);
   if(string.IsNullOrEmpty(dir)||!Path.IsPathRooted(dir)||Path.GetFileName(dir)!="Luma")return;
   var exe=Path.Combine(dir,"Luma.exe");
   if(args.Length==0){
    if(!String.Equals(Application.StartupPath,dir,StringComparison.OrdinalIgnoreCase))return;
    if(MessageBox.Show("Удалить Luma? Настройки сохранятся.","Luma",MessageBoxButtons.YesNo)!=DialogResult.Yes)return;
    var copy=Path.Combine(Path.GetTempPath(),"Luma-"+Guid.NewGuid().ToString("N")+".exe");
    File.Copy(Application.ExecutablePath,copy);
    Process.Start(copy,"remove "+Process.GetCurrentProcess().Id);
    return;
   }
   if(args.Length!=2||args[0]!="remove")return;
   try{Process.GetProcessById(int.Parse(args[1])).WaitForExit(5000);}catch(ArgumentException){}
   if(File.Exists(exe))using(File.Open(exe,FileMode.Open,FileAccess.ReadWrite,FileShare.None)){}
   foreach(var link in Product.Links())Shortcut.Update(link,exe,true);
   using(var reader=new StreamReader(Assembly.GetExecutingAssembly().GetManifestResourceStream("files"))){
    string name;
    while((name=reader.ReadLine())!=null){
     if(name.Length==0)continue;
     var path=Path.Combine(dir,name);
     var folder=Path.GetDirectoryName(path);
     while(folder!=dir){
      if(Directory.Exists(folder)&&(File.GetAttributes(folder)&FileAttributes.ReparsePoint)!=0)throw new IOException("Unexpected link");
      folder=Path.GetDirectoryName(folder);
     }
     if(File.Exists(path))File.Delete(path);
     while(Path.GetDirectoryName(path)!=dir){
      path=Path.GetDirectoryName(path);
      try{Directory.Delete(path,false);}catch(IOException){break;}
     }
    }
   }
   File.Delete(Path.Combine(dir,"Uninstall.exe"));
   try{Directory.Delete(dir,false);}catch(IOException){}
   using(var run=Registry.CurrentUser.OpenSubKey(@"Software\Microsoft\Windows\CurrentVersion\Run",true)){
    if(run!=null)foreach(var name in run.GetValueNames())
     if(String.Equals(Convert.ToString(run.GetValue(name)).Trim('"'),exe,StringComparison.OrdinalIgnoreCase))run.DeleteValue(name);
   }
   Registry.CurrentUser.DeleteSubKey(Product.Key);
  }catch(Exception e){MessageBox.Show("Закройте Luma и повторите удаление.\n"+e.Message,"Luma");}
 }
}

