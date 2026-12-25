const $=s=>document.querySelector(s), v=$('#v'), C=window.Capacitor, native=C?.isNativePlatform?.(), P=C?.Plugins||{};
let tracks=[],queue=[],cur=null,view='Home',shuffle=false,repeat=0,url,db,ac,an;
const store=(mode,fn)=>new Promise((ok,no)=>{const t=db.transaction('t',mode),r=fn(t.objectStore('t'));t.oncomplete=()=>ok(r.result);t.onerror=t.onabort=()=>no(t.error)});
const save=t=>store('readwrite',s=>s.put(t)).catch(()=>toast('مساحة التخزين لا تكفي لحفظ الملف'));
function toast(m){const t=$('#toast');t.textContent=m;t.className='show';clearTimeout(t.h);t.h=setTimeout(()=>t.className='',2500)}
const fmt=s=>isFinite(s)?[s/60,s%60].map(n=>String(Math.floor(n)).padStart(2,'0')).join(':'):'00:00';
const views={Home:'⌂','My Music':'♫',Favorites:'♡',Recent:'◷',Playlist:'☰',Settings:'⚙',About:'ⓘ'};
for(const [n,i] of Object.entries(views)){const b=document.createElement('button');b.textContent=i+'  '+n;b.onclick=()=>n==='Settings'?settings():n==='About'?panel(`<img src="logo.png"><h3>MIDO Music Player</h3><p>الإصدار ${CFG.version}</p>`):(view=n,render());b.dataset.n=n;$('#nav').append(b)}
function visible(){const q=$('#q').value.toLowerCase();let l=tracks;
  if(view==='Favorites')l=l.filter(t=>t.fav);
  if(view==='Recent')l=l.filter(t=>t.last).sort((a,b)=>b.last-a.last);
  if(view==='Playlist')l=l.filter(t=>t.pl);
  return l.filter(t=>t.name.toLowerCase().includes(q))}
function btn(text,label,fn){const b=document.createElement('button');b.textContent=text;b.ariaLabel=label;b.onclick=e=>{e.stopPropagation();fn()};return b}
function render(){
  document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('on',b.dataset.n===view));
  $('#head').textContent='♫ '+view;$('#list').replaceChildren(...visible().map(t=>{
    const li=document.createElement('li'),s=document.createElement('span');s.textContent=(t.video?'🎬 ':'🎵 ')+t.name;
    li.className=t===cur?'on':'';li.onclick=()=>{queue=visible();load(t)};
    li.append(s,btn(t.pl?'✓':'+','Playlist',()=>{t.pl=!t.pl;save(t);render()}),btn('✕','Delete',()=>remove(t)));return li}));
  $('#fav').classList.toggle('on',!!cur?.fav)}
async function remove(t){await store('readwrite',s=>s.delete(t.id));tracks=tracks.filter(x=>x!==t);queue=queue.filter(x=>x!==t);
  if(t===cur){v.pause();v.removeAttribute('src');cur=null;$('#title').textContent='MIDO Music Player';$('#sub').textContent=''}render()}
$('#files').onchange=async e=>{for(const f of e.target.files){
  const t={id:crypto.randomUUID(),name:f.name.replace(/\.[^.]+$/,''),video:f.type.startsWith('video'),file:f};tracks.push(t);await save(t)}
  e.target.value='';render();toast('تمت الإضافة')};
function load(t){cur=t;URL.revokeObjectURL(url);url=URL.createObjectURL(t.file);v.src=url;t.last=Date.now();save(t);
  $('#title').textContent=t.name;$('#sub').textContent='MIDO Player';document.body.classList.toggle('video',t.video);start();meta();render()}
function start(){
  if(!ac){ac=new AudioContext();an=ac.createAnalyser();an.fftSize=128;ac.createMediaElementSource(v).connect(an);an.connect(ac.destination);draw()}
  ac.resume();v.play().catch(()=>toast('صيغة الملف غير مدعومة'))}
const toggle=()=>{if(!cur){queue=visible();return queue[0]?load(queue[0]):$('#files').click()}v.paused?start():v.pause()};
function step(d){if(!queue.length)queue=visible();if(!queue.length)return;let i=queue.indexOf(cur)+d;
  if(shuffle&&queue.length>1)do i=Math.floor(Math.random()*queue.length);while(queue[i]===cur);
  load(queue[(i+queue.length)%queue.length])}
const seekTo=s=>{if(isFinite(v.duration))v.currentTime=Math.max(0,Math.min(s,v.duration))};
const actions={play:start,pause:()=>v.pause(),stop:()=>v.pause(),previoustrack:()=>step(-1),nexttrack:()=>step(1),seekbackward:()=>seekTo(v.currentTime-10),seekforward:()=>seekTo(v.currentTime+10),seekto:d=>seekTo(d.seekTime)};
// Bluetooth headset and media keys: native plugin on Android, browser API on Windows
const ms=native?P.MediaSession:navigator.mediaSession;
for(const [a,f] of Object.entries(actions))try{native?ms.setActionHandler({action:a},f):ms.setActionHandler(a,f)}catch{}
function meta(){const m={title:cur.name,artist:'MIDO Player',album:'MIDO'};if(native)ms?.setMetadata(m);else ms.metadata=new MediaMetadata(m)}
function state(){const on=!v.paused,s=on?'playing':'paused';document.body.classList.toggle('playing',on);$('#play').textContent=on?'❚❚':'▶︎';
  if(native)ms?.setPlaybackState({playbackState:s});else ms.playbackState=s;position()}
function position(){if(isFinite(v.duration))ms?.setPositionState?.({duration:v.duration,position:v.currentTime,playbackRate:v.playbackRate})?.catch?.(()=>{})}
v.onplay=v.onpause=state;v.onseeked=position;v.onloadedmetadata=()=>{$('#dur').textContent=fmt(v.duration);position()};
v.ontimeupdate=()=>{$('#cur').textContent=fmt(v.currentTime);$('#seek').value=v.currentTime/v.duration*1000||0};
v.onended=()=>{if(repeat===2)return start();if(!repeat&&!shuffle&&queue.indexOf(cur)===queue.length-1)return;step(1)};
v.onclick=toggle;$('#play').onclick=toggle;$('#prev').onclick=()=>step(-1);$('#next').onclick=()=>step(1);
$('#shuf').onclick=e=>e.target.classList.toggle('on',shuffle=!shuffle);
$('#rep').onclick=e=>{repeat=(repeat+1)%3;e.target.classList.toggle('on',repeat>0);e.target.textContent=repeat===2?'⟲1':'⟲';toast(['التكرار متوقف','تكرار الكل','تكرار واحدة'][repeat])};
$('#seek').oninput=e=>seekTo(e.target.value/1000*v.duration);
$('#vol').oninput=e=>v.volume=e.target.value;v.volume=.8;
$('#fav').onclick=()=>{if(cur){cur.fav=!cur.fav;save(cur);render()}};
$('#full').onclick=()=>document.fullscreenElement?document.exitFullscreen():$('#stage').requestFullscreen();
$('#q').oninput=render;
document.onkeydown=e=>{if(e.target.tagName==='INPUT')return;if(e.code==='Space'){e.preventDefault();toggle()}if(e.code==='ArrowRight')seekTo(v.currentTime+5);if(e.code==='ArrowLeft')seekTo(v.currentTime-5)};
function draw(){requestAnimationFrame(draw);const c=$('#viz'),g=c.getContext('2d'),d=new Uint8Array(an.frequencyBinCount);an.getByteFrequencyData(d);
  if(c.width!==c.clientWidth||c.height!==c.clientHeight){c.width=c.clientWidth;c.height=c.clientHeight}
  g.clearRect(0,0,c.width,c.height);g.fillStyle=g.shadowColor=getComputedStyle(document.documentElement).getPropertyValue('--c');g.shadowBlur=10;
  const n=48,w=c.width/n;for(let i=0;i<n;i++){const h=d[i]/255*c.height;g.fillRect(i*w,c.height-h,w*.6,h)}}
function panel(html){const p=$('#panel');p.innerHTML=html+'<br><button id="x">إغلاق</button>';p.hidden=false;$('#x').onclick=()=>p.hidden=true}
const theme=t=>{document.documentElement.dataset.theme=t;try{localStorage.theme=t}catch{}};
function settings(){panel('<h3>اللون</h3>'+['red:أحمر','blue:أزرق','gold:ذهبي','purple:بنفسجي','cyan:سماوي'].map(x=>{const [k,n]=x.split(':');return`<button data-t="${k}">${n}</button>`}).join('')+`<h3>التحديث (الإصدار ${CFG.version})</h3><button id="up">ابحث عن تحديث</button>`);
  document.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>theme(b.dataset.t));$('#up').onclick=()=>check(true)}
// Updates: electron-updater on Windows, web bundle swap on Android
if(window.desk){document.querySelectorAll('[data-w]').forEach(b=>b.onclick=()=>desk.win(b.dataset.w));
  desk.onUpdate((s,x)=>{if(s==='ready'){panel(`<h3>الإصدار ${x} جاهز</h3><button id="go">ثبّت وأعد التشغيل</button>`);$('#go').onclick=desk.install}
    else toast({loading:'جاري تنزيل التحديث…',progress:`التحميل ${x}%`,none:'عندك أحدث إصدار',error:'تعذّر البحث عن تحديث'}[s])})}
else $('#winbtns').className='off',$('#winbtns').hidden=true;
async function check(manual){
  if(window.desk)return desk.check();
  if(!native||!CFG.repo){if(manual)toast('التحديث يعمل في النسخة المثبتة');return}
  try{const r=await fetch(`https://api.github.com/repos/${CFG.repo}/releases/latest`);if(!r.ok)throw 0;
    const j=await r.json(),ver=j.tag_name.slice(1),a=j.assets.find(a=>a.name==='web.zip');
    if(!a||ver.localeCompare(CFG.version,undefined,{numeric:true})<=0){if(manual)toast('عندك أحدث إصدار');return}
    panel(`<h3>يوجد إصدار جديد ${ver}</h3><button id="go">حدّث الآن</button>`);
    $('#go').onclick=async()=>{toast('جاري التحديث…');try{const b=await P.CapacitorUpdater.download({url:a.browser_download_url,version:ver});await P.CapacitorUpdater.set({id:b.id})}catch{toast('فشل التحديث، حاول مرة أخرى')}};
  }catch{if(manual)toast('تعذّر البحث عن تحديث')}}
try{theme(localStorage.theme||'red')}catch{}
P.CapacitorUpdater?.notifyAppReady();
const open=indexedDB.open('mido',1);open.onupgradeneeded=()=>open.result.createObjectStore('t',{keyPath:'id'});
open.onsuccess=async()=>{db=open.result;tracks=await store('readonly',s=>s.getAll());navigator.storage?.persist?.();render();setTimeout(check,3000)};
