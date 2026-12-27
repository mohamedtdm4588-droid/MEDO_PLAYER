const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('desk',{
  win:a=>ipcRenderer.send('win',a),check:()=>ipcRenderer.send('check'),install:()=>ipcRenderer.send('install'),
  stats:()=>ipcRenderer.invoke('stats'),
  onUpdate:f=>ipcRenderer.on('upd',(e,s,v)=>f(s,v))});
