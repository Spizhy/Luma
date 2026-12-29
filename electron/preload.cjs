const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('island',{
  media:()=>ipcRenderer.invoke('get-media'),
  mediaCommand:value=>ipcRenderer.send('media-command',value),
  get:()=>ipcRenderer.invoke('get-state'),
  hit:value=>ipcRenderer.send('hit',value),
  focus:()=>ipcRenderer.send('focus'),
  menu:()=>ipcRenderer.send('menu'),
  on:(channel,callback)=>{if(!['state','expand','collapse','media'].includes(channel))return ()=>{};const listener=(_event,data)=>callback(data);ipcRenderer.on(channel,listener);return ()=>ipcRenderer.removeListener(channel,listener);}
});

