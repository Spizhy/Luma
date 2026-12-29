using System.Runtime.InteropServices;
using System;
using System.Linq;
using System.IO;
using System.Reflection;
[assembly:AssemblyTitle("Luma")]
[assembly:AssemblyVersion("1.4.4.0")]
class Product {
#if SMOKE
 public const string Key=@"Software\Microsoft\Windows\CurrentVersion\Uninstall\LumaSmokeTest";
 public static string[] Links(){return new[]{@"D:\Luma-Setup\test.lnk"};}
#else
 public const string Key=@"Software\Microsoft\Windows\CurrentVersion\Uninstall\LumaDesktop";
 public static string[] Links(){
  return new[]{Environment.SpecialFolder.DesktopDirectory,Environment.SpecialFolder.Programs}
   .Select(f=>Path.Combine(Environment.GetFolderPath(f),"Luma.lnk")).ToArray();
 }
#endif
 public const string Version="1.4.4";
}
[ComImport,Guid("000214F9-0000-0000-C000-000000000046"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IShellLink{
 void GetPath([Out,MarshalAs(UnmanagedType.LPWStr)]System.Text.StringBuilder path,int count,IntPtr data,uint flags);
 void GetIDList(out IntPtr p);
 void SetIDList(IntPtr p);
 void GetDescription(IntPtr p,int n);
 void SetDescription([MarshalAs(UnmanagedType.LPWStr)]string s);
 void GetWorkingDirectory(IntPtr p,int n);
 void SetWorkingDirectory([MarshalAs(UnmanagedType.LPWStr)]string s);
 void GetArguments(IntPtr p,int n);
 void SetArguments([MarshalAs(UnmanagedType.LPWStr)]string s);
 void GetHotkey(out short s);
 void SetHotkey(short s);
 void GetShowCmd(out int n);
 void SetShowCmd(int n);
 void GetIconLocation(IntPtr p,int n,out int i);
 void SetIconLocation([MarshalAs(UnmanagedType.LPWStr)]string s,int i);
 void SetRelativePath([MarshalAs(UnmanagedType.LPWStr)]string s,int n);
 void Resolve(IntPtr h,int n);
 void SetPath([MarshalAs(UnmanagedType.LPWStr)]string s);
}
class Shortcut{
 public static void Update(string file,string exe,bool remove){
  if(File.Exists(file)!=remove)return;
  var link=(IShellLink)Activator.CreateInstance(Type.GetTypeFromCLSID(new Guid("00021401-0000-0000-C000-000000000046")));
  var persist=(System.Runtime.InteropServices.ComTypes.IPersistFile)link;
  if(remove){
   persist.Load(file,0);
   var path=new System.Text.StringBuilder(1024);
   link.GetPath(path,1024,IntPtr.Zero,4);
   if(string.Equals(path.ToString(),exe,StringComparison.OrdinalIgnoreCase))File.Delete(file);
  }else{
   link.SetPath(exe);
   link.SetWorkingDirectory(Path.GetDirectoryName(exe));
   persist.Save(file,true);
  }
 }
}
