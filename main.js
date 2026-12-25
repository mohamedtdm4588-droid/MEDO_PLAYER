const {app,BrowserWindow,ipcMain}=require('electron');
const {autoUpdater}=require('electron-updater');
const path=require('path');
let w;
const send=(s,v)=>w&&!w.isDestroyed()&&w.webContents.send('upd',s,v);
app.whenReady().then(()=>{
  w=new BrowserWindow({width:1280,height:780,minWidth:420,minHeight:600,frame:false,backgroundColor:'#000',icon:path.join(__dirname,'www/logo.png'),
    webPreferences:{preload:path.join(__dirname,'preload.js'),backgroundThrottling:false}});
  w.loadFile('www/index.html');
  autoUpdater.on('update-available',i=>send('loading',i.version));
  autoUpdater.on('download-progress',p=>send('progress',Math.round(p.percent)));
  autoUpdater.on('update-downloaded',i=>send('ready',i.version));
  autoUpdater.on('update-not-available',()=>send('none'));
  autoUpdater.on('error',()=>send('error'));
});
ipcMain.on('win',(e,a)=>a==='min'?w.minimize():a==='max'?(w.isMaximized()?w.unmaximize():w.maximize()):w.close());
ipcMain.on('check',()=>autoUpdater.checkForUpdates().catch(()=>send('error')));
ipcMain.on('install',()=>autoUpdater.quitAndInstall());
app.on('window-all-closed',()=>app.quit());
