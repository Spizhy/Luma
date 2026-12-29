const {app,BrowserWindow,Tray,Menu,nativeImage,ipcMain,screen,Notification}=require('electron');
const fs=require('node:fs');const path=require('node:path');const os=require('node:os');
const {State}=require('./state.cjs');const {Watcher}=require('./watcher.cjs');
const {positions,bounds}=require('./position.cjs');
const state=new State();let win,tray,watcher,health=null,pushTimer,settleTimer,settings,reconcileTimer,mediaBridge,media=null;
const defaults={monitor:null,position:'top',size:1,sound:false,hover:false,hideIdle:false,autostart:false};
if(!app.requestSingleInstanceLock())app.quit();else app.whenReady().then(start).catch(e=>{console.error(e);app.quit();});
function save(){try{fs.writeFileSync(path.join(app.getPath('userData'),'settings.json'),JSON.stringify(settings,null,2));}catch(e){health='Не удалось сохранить настройки: '+e.message;}position();menu();publish();}
function position(){if(!win)return;const d=screen.getAllDisplays().find(d=>d.id===settings.monitor)||screen.getPrimaryDisplay();win.setBounds(bounds(d.workArea,settings.size,settings.position));}
function snapshot(){return {...state.snapshot(),health,settings};}
function publish(){clearTimeout(pushTimer);pushTimer=setTimeout(()=>{
  if(win&&!win.isDestroyed())win.webContents.send('state',snapshot());
  clearTimeout(settleTimer);const now=Date.now();
  const deadlines=[...state.sessions.values()].map(s=>s.status==='done'?s.at+6501:s.status==='working'?s.at+1800001:0).filter(t=>t>now);
  if(deadlines.length)settleTimer=setTimeout(publish,Math.min(2147483647,Math.min(...deadlines)-now+20));
},70);}
function menu(){tray?.setContextMenu(Menu.buildFromTemplate([
  {label:'Открыть Codex Island',click:()=>{win.showInactive();win.webContents.send('expand');}},
  {type:'separator'},
  {label:'Автозапуск с Windows',type:'checkbox',checked:settings.autostart,enabled:app.isPackaged,click:i=>{settings.autostart=i.checked;app.setLoginItemSettings({openAtLogin:i.checked,path:process.execPath});save();}},
  {label:'Монитор',submenu:screen.getAllDisplays().map((d,i)=>({label:`${i+1}. ${d.label || 'Дисплей'} · ${d.size.width}×${d.size.height}`,type:'radio',checked:(settings.monitor??screen.getPrimaryDisplay().id)===d.id,click:()=>{settings.monitor=d.id;save();}}))},
  {label:'Позиция',submenu:Object.entries(positions).map(([p,label])=>({label,type:'radio',checked:settings.position===p,click:()=>{settings.position=p;save();}}))},
  {label:'Размер',submenu:[0.85,1,1.15].map(s=>({label:Math.round(s*100)+'%',type:'radio',checked:settings.size===s,click:()=>{settings.size=s;save();}}))},
  ...[['sound','Системный звук уведомлений'],['hover','Раскрывать по наведению'],['hideIdle','Скрывать в простое']].map(([key,label])=>({label,type:'checkbox',checked:settings[key],click:i=>{settings[key]=i.checked;save();}})),
  {type:'separator'},{label:'Выход',click:()=>app.quit()}
]));}
async function start(){
  app.setAppUserModelId('local.codex.island');
  let stored={};try{stored=JSON.parse(fs.readFileSync(path.join(app.getPath('userData'),'settings.json'),'utf8'));}catch{}
  settings={...defaults};for(const k of ['sound','hover','hideIdle','autostart'])if(typeof stored[k]==='boolean')settings[k]=stored[k];
  if([0.85,1,1.15].includes(stored.size))settings.size=stored.size;if(Object.hasOwn(positions,stored.position))settings.position=stored.position;if(Number.isInteger(stored.monitor))settings.monitor=stored.monitor;
  if(app.isPackaged)settings.autostart=app.getLoginItemSettings().openAtLogin;
  win=new BrowserWindow({width:490,height:600,frame:false,transparent:true,backgroundColor:'#00000000',alwaysOnTop:true,skipTaskbar:true,resizable:false,maximizable:false,minimizable:false,hasShadow:false,show:false,webPreferences:{preload:path.join(__dirname,'preload.cjs'),contextIsolation:true,nodeIntegration:false,sandbox:true}});
  win.setAlwaysOnTop(true,'screen-saver');win.setIgnoreMouseEvents(true,{forward:true});win.setMenu(null);position();
  win.webContents.setWindowOpenHandler(()=>({action:'deny'}));win.webContents.on('will-navigate',e=>e.preventDefault());
  win.on('blur',()=>win.webContents.send('collapse'));
  const icon=nativeImage.createFromPath(path.join(__dirname,'../assets/icon.png'));tray=new Tray(icon);tray.setToolTip('Codex Island · активность Codex');menu();tray.on('click',()=>{win.showInactive();win.webContents.send('expand');});
  ipcMain.handle('get-media',()=>media);
  ipcMain.on('media-command',(_event,value)=>mediaBridge?.command(value));
  if(process.platform==='win32'){
    const script=path.join(app.isPackaged?process.resourcesPath:__dirname,'media.ps1');
    mediaBridge=require('./media.cjs').startMedia(script,value=>{
      media=value;
      if(win&&!win.isDestroyed())win.webContents.send('media',value);
    });
  }
  ipcMain.handle('get-state',()=>snapshot());
  ipcMain.on('hit',(_e,hit)=>{if(typeof hit==='boolean')win.setIgnoreMouseEvents(!hit,{forward:true});});
  ipcMain.on('focus',()=>win.focus());
  ipcMain.on('menu',()=>tray.popUpContextMenu());
  await win.loadFile(path.join(__dirname,'../dist/index.html'));win.showInactive();
  if(process.platform==='win32'){
    const nativeHandle=win.getNativeWindowHandle().readBigUInt64LE().toString();
    // WS_EX_TOOLWINDOW removes Alt+Tab while retaining focus/keyboard support.
    const script=app.isPackaged?path.join(process.resourcesPath,'tool-window.ps1'):path.join(__dirname,'tool-window.ps1');
    require('node:child_process').execFile('powershell.exe',['-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-File',script,'-WindowHandle',nativeHandle],{windowsHide:true},error=>{if(error){health='Не удалось скрыть окно из Alt+Tab';publish();}});
  }
  const root=process.env.CODEX_ISLAND_SESSIONS || path.join(os.homedir(),'.codex','sessions');
  watcher=new Watcher(root,(file,e,historical)=>{
    const notice=state.apply(file,e,historical);publish();
    if(notice && Date.now()-e.at<60000 && Notification.isSupported()){
      new Notification({title:notice.status==='done'?'Codex закончил: '+notice.project:notice.status==='approval'?'Codex ждёт подтверждения':'Ошибка Codex',body:notice.label,silent:!settings.sound,icon}).show();
    }
  },message=>{if(health!==message){health=message;publish();}});
  await watcher.start();
  // Native file notifications can coalesce. Recheck only journals with an open turn.
  reconcileTimer=setInterval(()=>{
    const now=Date.now();
    for(const [file,session] of state.sessions){
      if(session.status==='working' && now-session.at<30*60e3)watcher.queue(file,false);
    }
  },2000);
  for(const event of ['display-added','display-removed','display-metrics-changed'])screen.on(event,()=>{position();menu();});
}
app.on('second-instance',()=>win?.showInactive());
app.on('window-all-closed',e=>{});
app.on('before-quit',()=>{clearTimeout(pushTimer);clearTimeout(settleTimer);clearInterval(reconcileTimer);watcher?.close();mediaBridge?.close();tray?.destroy();});


