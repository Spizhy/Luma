const {app,BrowserWindow,ipcMain}=require('electron');
const fs=require('node:fs');
const path=require('node:path');
const file=path.join(app.getPath('userData'),'settings.json');
const names={codex:'Codex',claude:'Claude Code',antigravity:'Antigravity'};
let prefs={};
try{prefs=JSON.parse(fs.readFileSync(file,'utf8'));}catch{}
const selected=Object.hasOwn(names,prefs.provider)?prefs.provider:null;
let wizard;
function open(){
  if(wizard){wizard.focus();return;}
  wizard=new BrowserWindow({width:960,height:720,minWidth:600,minHeight:560,titleBarStyle:'hidden',titleBarOverlay:{color:'#080808',symbolColor:'#eeeeee',height:42},backgroundColor:'#080808',title:'Luma',autoHideMenuBar:true,webPreferences:{preload:path.join(__dirname,'welcome-preload.cjs'),sandbox:true,contextIsolation:true}});
  wizard.setMenu(null);
  wizard.on('closed',()=>{wizard=null;if(!selected)app.quit();});
  wizard.loadFile(path.join(__dirname,'welcome.html'));
}
ipcMain.handle('welcome-read',()=>{
  try{return JSON.parse(fs.readFileSync(file,'utf8'));}catch{return {};}
});
ipcMain.handle('welcome-save',async(event,options)=>{
  if(event.sender!==wizard?.webContents||!Object.hasOwn(names,options.provider))return false;
  const next=options.provider;
  if(next!=='codex'&&!require('./connect.cjs')(next).configure(true))return false;
  if(selected&&selected!==next&&selected!=='codex'&&!require('./connect.cjs')(selected).configure(false))return false;
  if(!Object.hasOwn(require('./position.cjs').positions,options.position))return false;
  if(fs.existsSync(file))prefs=JSON.parse(fs.readFileSync(file,'utf8'));
  const settings={...prefs,provider:next,position:options.position,hover:!!options.hover,sound:!!options.sound,autostart:!!options.autostart};
  fs.mkdirSync(path.dirname(file),{recursive:true});
  fs.writeFileSync(file+'.new',JSON.stringify(settings,null,2));
  fs.renameSync(file+'.new',file);
  if(app.isPackaged)app.setLoginItemSettings({openAtLogin:settings.autostart,path:process.execPath});
  app.relaunch();
  app.quit();
  return true;
});
module.exports={open,selected,brand:names[selected]};


