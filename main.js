const {app,BrowserWindow,ipcMain}=require('electron');
const {autoUpdater}=require('electron-updater');
const path=require('path');
let w;
const send=(s,v)=>w&&!w.isDestroyed()&&w.webContents.send('upd',s,v);
app.setAppUserModelId('com.mido.player');
app.whenReady().then(()=>{
  w=new BrowserWindow({width:1280,height:780,minWidth:420,minHeight:600,frame:false,backgroundColor:'#000',icon:path.join(__dirname,'www/logo.png'),
    webPreferences:{preload:path.join(__dirname,'preload.js'),backgroundThrottling:true}});
  w.loadFile('www/index.html');
  autoUpdater.on('update-available',i=>send('loading',i.version));
  autoUpdater.on('download-progress',p=>send('progress',Math.round(p.percent)));
  autoUpdater.on('update-downloaded',i=>send('ready',i.version));
  autoUpdater.on('update-not-available',()=>send('none'));
  autoUpdater.on('error',()=>send('error'));
});
let old;
ipcMain.on('win',(e,a)=>{
  if(a==='min')return w.minimize();
  if(a==='max')return w.isMaximized()?w.unmaximize():w.maximize();
  if(a==='mini'){
    if(w.isMaximized())w.unmaximize();
    old=w.getBounds();
    const s=require('electron').screen.getDisplayMatching(old).workArea;
    w.setMinimumSize(360,170);
    w.setBounds({width:360,height:170,x:s.x+s.width-376,y:s.y+s.height-186});
    return w.setAlwaysOnTop(true);
  }
  if(a==='full'){w.setAlwaysOnTop(false);w.setBounds(old);return w.setMinimumSize(420,600);}
  w.close();
});ipcMain.on('check',()=>autoUpdater.checkForUpdates().catch(()=>send('error')));
ipcMain.handle('stats',()=>app.getAppMetrics().map(p=>[p.type,p.memory.workingSetSize,p.cpu.percentCPUUsage]));
ipcMain.on('install',()=>autoUpdater.quitAndInstall());
app.on('window-all-closed',()=>app.quit());
