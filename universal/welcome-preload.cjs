const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('welcome',{read:()=>ipcRenderer.invoke('welcome-read'),save:options=>ipcRenderer.invoke('welcome-save',options)});
