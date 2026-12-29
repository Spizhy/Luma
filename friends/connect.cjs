const fs=require('node:fs');
const path=require('node:path');
const net=require('node:net');
const os=require('node:os');
const {execFileSync}=require('node:child_process');
const {dialog,app}=require('electron');
const provider=require('../package.json').name.split('-')[0];
const claude=provider==='claude';
const config=claude?path.join(process.env.CLAUDE_CONFIG_DIR||path.join(os.homedir(),'.claude'),'settings.json'):path.join(os.homedir(),'.gemini','config','hooks.json');
const command='powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -Command " & ([IO.Path]::Combine([Environment]::GetFolderPath(26), \'IslandHooks\', \''+provider+'.ps1\')) '+provider+'"';
const events=claude?['UserPromptSubmit','PreToolUse','PostToolUse','Stop','StopFailure','PermissionRequest']:['PreInvocation','PreToolUse','PostToolUse','Stop'];
function configure(enable){
 try{
  const original=fs.existsSync(config)?fs.readFileSync(config,'utf8'):'{}';
  const data=JSON.parse(original.replace(/^\uFEFF/,''));
  if(!data||typeof data!=='object'||Array.isArray(data))throw Error('Неверный формат JSON');
  const handler={type:'command',command,timeout:5};
  if(claude){
   data.hooks??={};
   for(const name of events){
    const groups=data.hooks[name]||[];
    const others=groups.filter(group=>!(group.hooks?.length===1&&group.hooks[0].command===command));
    if(enable)others.push({hooks:[handler]});
    if(others.length)data.hooks[name]=others;
    else delete data.hooks[name];
   }
  }else{
   const name='antigravity-island-desktop';
   if(data[name]&&data[name].Stop?.[0]?.command!==command)throw Error('Имя обработчика уже занято');
   if(enable)data[name]=Object.fromEntries(events.map(event=>[event,event.endsWith('ToolUse')?[{matcher:'*',hooks:[handler]}]:[handler]]));
   else delete data[name];
  }
  const folder=path.join(app.getPath('appData'),'IslandHooks');
  fs.mkdirSync(folder,{recursive:true});
  if(enable)fs.copyFileSync(path.join(__dirname,'bridge.ps1'),path.join(folder,provider+'.ps1'));
  fs.mkdirSync(path.dirname(config),{recursive:true});
  if(fs.existsSync(config))fs.copyFileSync(config,config+'.island-'+Date.now()+'.bak');
  fs.writeFileSync(config+'.island.tmp',JSON.stringify(data,null,2));
  fs.renameSync(config+'.island.tmp',config);
  dialog.showMessageBox({message:(enable?'Подключено. ':'Отключено. ')+'Перезапустите агент.',detail:config});
 }catch(error){dialog.showErrorBox('Настройка подключения',error.message);}
}
function start(receive){
 const sid=execFileSync('whoami.exe',['/user','/fo','csv','/nh'],{encoding:'utf8',windowsHide:true}).match(/S-1-[0-9-]+/)[0];
 const server=net.createServer(socket=>{
  let raw='';
  socket.setTimeout(3000,()=>socket.destroy());
  socket.on('error',()=>{});
  socket.setEncoding('utf8');
  socket.on('data',part=>{raw+=part;if(raw.length>256000)socket.destroy();});
  socket.on('end',()=>{try{receive(JSON.parse(raw));}catch{}});
 });
 server.on('error',error=>dialog.showErrorBox('Island',error.message));
 server.listen(String.raw`\\.\pipe\island-${provider}-${sid}`);
 app.once('before-quit',()=>server.close());
}
module.exports={configure,start};
