using System;
using System.IO;
using System.IO.Compression;
using System.Diagnostics;
using System.Reflection;
using System.Linq;
using System.Globalization;
using System.Threading.Tasks;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Media;
using System.Windows.Media.Animation;
using System.Windows.Markup;
using Microsoft.Win32;
using Forms=System.Windows.Forms;
using Shape=System.Windows.Shapes.Shape;

class Wave:FrameworkElement {
 readonly FormattedText[] glyphs=new FormattedText[40];
 readonly Stopwatch clock=Stopwatch.StartNew();
 double px=-200,py=-200,last;
 public Wave(){
  for(int i=0;i<40;i++){
   double a=i/39.0;
   var brush=new SolidColorBrush(Color.FromArgb((byte)(18+222*a),255,255,255)); brush.Freeze();
   glyphs[i]=new FormattedText("..:;=+*#@"[(int)(a*8)].ToString(),CultureInfo.InvariantCulture,FlowDirection.LeftToRight,new Typeface("Consolas"),11,brush);
  }
  CompositionTarget.Rendering+=delegate{
   if(Window.GetWindow(this)==null || Window.GetWindow(this).WindowState==WindowState.Minimized)return;
   double now=clock.Elapsed.TotalSeconds;
   if(now-last<.025)return; var p=System.Windows.Input.Mouse.GetPosition(this);
   double k=1-Math.Exp((last-now)*6); last=now;
   px+=(p.X-px)*k; py+=(p.Y-py)*k;
   InvalidateVisual();
  };
 }
 protected override void OnRender(DrawingContext dc){
  double t=last*.38;
  for(int x=0;x<ActualWidth;x+=10){
   double u=x/ActualWidth;
   for(int r=0;r<17;r++){
    double v=r/16.0;
    double y=ActualHeight*(.48+.18*Math.Sin(7*u+t+v*2.7)+.1*Math.Cos(12*u-t*.6-v*3)+(v-.5)*.64);
    double dx=x-px,dy=y-py,f=Math.Exp(-(dx*dx+dy*dy)/8500);
    double g=Math.Sin(v*Math.PI);
    int i=(int)Math.Min(39,32*g*g*(.55+.45*Math.Cos(10*u+v*5+t))+24*f);
    dc.DrawText(glyphs[i],new Point(x+dx*f*.45,y+dy*f*.45));
   }
  }
 }
}
class Setup {
 static Window w;
 static string dir;
 static long size;
 static bool busy,done;
 static T Get<T>(string name) where T:class{return w.FindName(name) as T;}
 static TextBlock Text(string name){return Get<TextBlock>(name);}
 static Button Btn(string name){return Get<Button>(name);}
 static Stream Resource(string name){return Assembly.GetExecutingAssembly().GetManifestResourceStream(name);}
 static long Free(){return new DriveInfo(Path.GetPathRoot(dir)).AvailableFreeSpace;}
 static string Mb(long bytes){return Math.Ceiling(bytes/1048576d)+" МБ";}
 static void Refresh(){
  Text("Location").Text=dir; Btn("Folder").ToolTip=dir;
  try{
   var free=Free();
   Text("Space").Text="Требуется "+Mb(size)+"    ·    Свободно "+Mb(free);
   if(free<size)Text("Space").Text="Мало места. Выберите другой диск · "+Mb(size);
   Btn("Install").IsEnabled=free>=size;
  }catch(IOException){Text("Space").Text="Диск недоступен";Btn("Install").IsEnabled=false;}
  Btn("Install").Opacity=Btn("Install").IsEnabled?1:.5;
 }
 static void Choose(){
  using(var picker=new Forms.FolderBrowserDialog()){
   picker.Description="Выберите папку для установки Luma";
   picker.SelectedPath=Path.GetDirectoryName(dir);
   if(picker.ShowDialog()!=Forms.DialogResult.OK)return;
   dir=Path.Combine(picker.SelectedPath,"Luma");
   Refresh();
  }
 }
 static void Extract(string target,IProgress<int> progress){
  if(Free()<size)throw new IOException("Недостаточно места на диске.");
  if(Directory.Exists(target)&&Directory.EnumerateFileSystemEntries(target).Any())
   throw new IOException("Папка Luma уже занята. Выберите другую папку или удалите прежнюю версию.");
  string stage=target+".install-"+Guid.NewGuid().ToString("N");
  Directory.CreateDirectory(stage);
  try{
   long total=0; int previous=-1;
   using(var zip=new ZipArchive(Resource("app"))){
    byte[] buffer=new byte[131072];
    foreach(var entry in zip.Entries){
     string file=Path.GetFullPath(Path.Combine(stage,entry.FullName));
     if(!file.StartsWith(stage+Path.DirectorySeparatorChar,StringComparison.OrdinalIgnoreCase))throw new InvalidDataException();
     Directory.CreateDirectory(Path.GetDirectoryName(file));
     if(entry.Name.Length==0)continue;
     using(var input=entry.Open())
     using(var output=File.Open(file,FileMode.CreateNew,FileAccess.Write)){
      int n;
      while((n=input.Read(buffer,0,buffer.Length))>0){
       output.Write(buffer,0,n); total+=n;
       int percent=(int)(total*100/size);
       if(percent!=previous){progress.Report(percent); previous=percent;}
      }
     }
    }
   }
   using(var input=Resource("remove"))
   using(var output=File.Create(Path.Combine(stage,"Uninstall.exe")))input.CopyTo(output);
   if(Directory.Exists(target))Directory.Delete(target,false);
   Directory.Move(stage,target);
  }finally{if(Directory.Exists(stage))Directory.Delete(stage,true);}
 }
 static void Register(){
  string exe=Path.Combine(dir,"Luma.exe");
  using(var key=Registry.CurrentUser.CreateSubKey(Product.Key)){
   key.SetValue("DisplayName","Luma");key.SetValue("DisplayVersion",Product.Version);
   key.SetValue("DisplayIcon",exe);key.SetValue("InstallLocation",dir);
   key.SetValue("EstimatedSize",(int)(size/1024));
   key.SetValue("UninstallString","\""+Path.Combine(dir,"Uninstall.exe")+"\"");
  }
  foreach(var link in Product.Links())Shortcut.Update(link,exe,false);
 }
 static void Animate(Animatable obj,DependencyProperty prop,double value,int ms){
  obj.BeginAnimation(prop,new DoubleAnimation(value,TimeSpan.FromMilliseconds(ms)){EasingFunction=new QuadraticEase{EasingMode=EasingMode.EaseOut}});
 }
 static async void Install(){
  if(busy)return;
  if(done){Launch();return;}
  bool moved=false;
  try{
   using(var key=Registry.CurrentUser.OpenSubKey(Product.Key)){
    if(key!=null && File.Exists(Path.Combine((string)key.GetValue("InstallLocation",""),"Luma.exe")))
     throw new IOException("Luma уже установлена. Сначала удалите её через параметры Windows.");
   }
   busy=true;
   Btn("Folder").IsEnabled=Btn("Close").IsEnabled=Btn("Install").IsEnabled=false;
   Text("TitleText").Text="Устанавливаем Luma";
   Text("Info").Text="Распаковываем файлы";
   Text("Change").Text="";
   Text("Space").Text="0%";
   Text("Action").Opacity=0;
   var scale=(ScaleTransform)Btn("Install").RenderTransform;
   Animate(scale,ScaleTransform.ScaleYProperty,.16,220);
   await Task.Delay(230);
   Btn("Install").Visibility=Visibility.Hidden;
   Get<Border>("Track").Visibility=Visibility.Visible;
   var progress=new Progress<int>(p=>{
    if(!busy||done)return;
    Text("Space").Text=p+"%";
    Get<Border>("Fill").BeginAnimation(FrameworkElement.WidthProperty,new DoubleAnimation(2.16*p,TimeSpan.FromMilliseconds(95)));
   });
   await Task.Run(()=>Extract(dir,progress));
   moved=true;
   await Task.Run((Action)Register);
   done=true;
   Text("Space").Text="100%";
   Get<Border>("Fill").BeginAnimation(FrameworkElement.WidthProperty,new DoubleAnimation(216,TimeSpan.FromMilliseconds(120)));
   Text("TitleText").Text="Luma установлена";
   Text("Info").Text="Открываем настройки";
   Get<Shape>("Star").Visibility=Visibility.Hidden;
   Get<Shape>("Tick").BeginAnimation(Shape.StrokeDashOffsetProperty,new DoubleAnimation(12,0,TimeSpan.FromMilliseconds(520)));
   await Task.Delay(1100);
   busy=false;
   Launch();
  }catch(Exception e){
   busy=false;
   if(moved)done=true;
   Reset();
   MessageBox.Show(w,e.Message,"Luma",MessageBoxButton.OK,MessageBoxImage.Warning);
  }
 }
 static void Reset(){
  Btn("Folder").IsEnabled=!done;
  Btn("Close").IsEnabled=Btn("Install").IsEnabled=true;
  Btn("Install").Visibility=Visibility.Visible;
  Btn("Install").RenderTransform=new ScaleTransform(1,1,0,24);
  Text("Action").Opacity=1;
  Get<Border>("Track").Visibility=Visibility.Hidden;
  Get<Border>("Fill").BeginAnimation(FrameworkElement.WidthProperty,null);
  Text("Change").Text=done?"":"Изменить";
  Text("TitleText").Text=done?"Файлы Luma установлены":"Установка Luma";
  Text("Info").Text=done?"Запустите приложение вручную":"Проверьте папку установки";
  Text("Action").Text=done?"Открыть Luma":"Установить Luma    →";
  if(!done)Refresh();
 }
 static void Launch(){
  try{
#if !SMOKE
   var start=new ProcessStartInfo(Path.Combine(dir,"Luma.exe")){WorkingDirectory=dir,UseShellExecute=false};
   start.EnvironmentVariables.Remove("ELECTRON_RUN_AS_NODE");
   Process.Start(start);
#endif
   w.BeginAnimation(UIElement.OpacityProperty,new DoubleAnimation(1,0,TimeSpan.FromMilliseconds(350)){FillBehavior=FillBehavior.HoldEnd});
   CloseAfterFade();
  }catch(Exception e){Reset();MessageBox.Show(w,e.Message,"Luma");}
 }
 static async void CloseAfterFade(){await Task.Delay(360);w.Close();}
 [STAThread] static void Main(){
  var app=new Application();
  using(var stream=Resource("ui"))w=(Window)XamlReader.Load(stream);
  using(var zip=new ZipArchive(Resource("app")))size=zip.Entries.Sum(e=>e.Length)+1048576;
  dir=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Programs","Luma");
  if(Free()<size){
   foreach(var drive in DriveInfo.GetDrives()){
    try{
     if(drive.DriveType!=DriveType.Fixed||!drive.IsReady||drive.AvailableFreeSpace<size)continue;
     dir=Path.Combine(drive.RootDirectory.FullName,"Apps","Luma");
     break;
    }catch(IOException){}catch(UnauthorizedAccessException){}
   }
  }
  Text("Version").Text=Product.Version;
  Get<Grid>("Art").Children.Add(new Wave());
  Get<Grid>("Bar").MouseLeftButtonDown+=(s,e)=>{if(e.LeftButton==System.Windows.Input.MouseButtonState.Pressed)w.DragMove();};
  Btn("Min").Click+=delegate{w.WindowState=WindowState.Minimized;};
  Btn("Close").Click+=delegate{w.Close();};
  w.Closing+=(s,e)=>e.Cancel=busy;
  Btn("Folder").Click+=delegate{Choose();};
  Btn("Install").Click+=delegate{Install();};
  Refresh();
  w.BeginAnimation(UIElement.OpacityProperty,new DoubleAnimation(0,1,TimeSpan.FromMilliseconds(420)));
#if SMOKE

  w.Loaded+=async delegate{
   await Task.Delay(750);
   var bmp=new System.Windows.Media.Imaging.RenderTargetBitmap(760,532,96,96,PixelFormats.Pbgra32);
   bmp.Render((Visual)w.Content);
   var enc=new System.Windows.Media.Imaging.PngBitmapEncoder();
   enc.Frames.Add(System.Windows.Media.Imaging.BitmapFrame.Create(bmp));
   using(var output=File.Create(@"D:\Luma-Setup\preview.png"))enc.Save(output);
   dir=@"D:\Luma-Setup\trial\Luma"; Refresh(); Install();
  };
#endif
  app.Run(w);
 }
}



