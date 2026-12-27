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
  return l.filter(t=>match(t,q))}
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
function load(t){cur=t;URL.revokeObjectURL(url);url=URL.createObjectURL(t.file);v.src=url;t.last=Date.now();t.plays=(t.plays||0)+1;save(t);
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
let raf=0,drawn=0,freq,color;
function draw(t=0){raf=0;const c=$('#viz');
  if(!an||v.paused||document.hidden||!c.clientWidth||!c.clientHeight||document.body.classList.contains('mini'))return;
  raf=requestAnimationFrame(draw);if(t-drawn<(window.eco?90:33))return;drawn=t;
  freq||=new Uint8Array(an.frequencyBinCount);an.getByteFrequencyData(freq);color||=getComputedStyle(document.documentElement).getPropertyValue('--c');
  if(c.width!==c.clientWidth||c.height!==c.clientHeight){c.width=c.clientWidth;c.height=c.clientHeight}
  const g=c.getContext('2d'),n=window.eco?24:48,w=c.width/n;g.clearRect(0,0,c.width,c.height);g.fillStyle=color;
  for(let i=0;i<n;i++){const h=freq[i*(48/n)]/255*c.height;g.fillRect(i*w,c.height-h,w*.6,h)}}
const kick=()=>{if(!raf)draw()};
// إيقاف الحركات المستمرة لما البرنامج مش قدامك أو في وضع Eco
function calm(){const off=window.eco||v.paused||document.hidden||!document.hasFocus();
  for(const a of document.getAnimations())if(a.effect?.getTiming().iterations===Infinity)off?a.pause():a.play()}
const later=()=>setTimeout(()=>{calm();kick()},100);
['focus','blur','resize','click'].forEach(e=>addEventListener(e,later));
['visibilitychange','fullscreenchange'].forEach(e=>document.addEventListener(e,later));
['play','pause','loadedmetadata'].forEach(e=>v.addEventListener(e,later));
function panel(html){const p=$('#panel');p.innerHTML=html+'<br><button id="x">إغلاق</button>';p.hidden=false;$('#x').onclick=()=>p.hidden=true}
const theme=t=>{color='';document.documentElement.dataset.theme=t;try{localStorage.theme=t}catch{}};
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
try{theme(localStorage.theme||'blue')}catch{}
P.CapacitorUpdater?.notifyAppReady();
const open=indexedDB.open('mido',1);open.onupgradeneeded=()=>open.result.createObjectStore('t',{keyPath:'id'});
open.onsuccess=async()=>{db=open.result;tracks=await store('readonly',s=>s.getAll());navigator.storage?.persist?.();render();setTimeout(check,3000)};
// قائمة الإعدادات الجديدة
function settings(){
  const p=$('#panel'), pal='<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 2a10 10 0 100 20c3 0 1-4 4-4h3c2 0 3-2 3-4C22 7 17 2 12 2z"/><g fill="#111"><circle cx="7" cy="12" r="1.7"/><circle cx="9" cy="7" r="1.7"/><circle cx="15" cy="7" r="1.7"/></g></svg>';
  const colors=[['red','أحمر','#ff1427'],['blue','أزرق','#0a84ff'],['gold','ذهبي','#f2b01e'],['purple','بنفسجي','#c31cff'],['cyan','سماوي','#12d8f5']];
  p.innerHTML=`<div class="set" dir="rtl">
  <h3 class="tab">♫ اللون</h3><button class="close" aria-label="إغلاق">✕</button>
  <div class="cards">${colors.map(([k,n,c],i)=>`<button data-t="${k}" style="--k:${c};--i:${i}">${pal}<span>${n}</span></button>`).join('')}</div>
  <h4><i>⚙</i> التحديث (الإصدار ${CFG.version})</h4>
  <button class="pill" id="up"><i>⟳</i> ابحث عن تحديث</button>
  <button class="pill close"><i>⇥</i> إغلاق</button>
  <b class="clef">𝄞</b><div class="eq">${[30,50,40,75,60,90,70].map((h,i)=>`<s style="height:${h}%;--i:${i}"></s>`).join('')}</div></div>`;
  p.hidden=false;
  const mark=()=>p.querySelectorAll('[data-t]').forEach(b=>b.classList.toggle('sel',b.dataset.t===document.documentElement.dataset.theme));
  p.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>{theme(b.dataset.t);mark()});
  p.querySelectorAll('.close').forEach(b=>b.onclick=()=>p.hidden=true);
  $('#up').onclick=()=>check(true);
  mark();
}
document.head.insertAdjacentHTML('beforeend',`<style>
#panel:has(.set){width:min(620px,95vw);padding:0;background:linear-gradient(160deg,#1b1b1f,#000 60%);box-shadow:0 0 35px var(--c),inset 0 0 30px color-mix(in srgb,var(--c) 35%,transparent);animation:pop .45s cubic-bezier(.2,1.4,.4,1)}
.set{position:relative;padding:0 18px 22px;overflow:hidden}
.set .tab{display:inline-block;padding:8px 55px;margin-bottom:22px;font-size:24px;border-radius:0 0 22px 22px;background:linear-gradient(#000,color-mix(in srgb,var(--c) 75%,#000));box-shadow:0 0 18px var(--c)}
#panel .set .close:not(.pill){position:absolute;top:10px;right:10px;width:38px;height:38px;margin:0;padding:0;border-radius:50%;color:var(--c)}
#panel .set .close:not(.pill):hover{rotate:90deg}
.set .cards{display:flex;flex-wrap:wrap;justify-content:center;gap:10px}
#panel .cards button{position:relative;width:92px;margin:0;padding:14px 4px;border:2px solid var(--k);border-radius:16px;color:var(--k);box-shadow:0 0 10px var(--k);animation:rise .5s calc(var(--i)*80ms) backwards}
.cards svg{width:40px;display:block;margin:0 auto 6px}.cards span{color:#fff;font-weight:700}
#panel .cards button:hover{transform:translateY(-6px) scale(1.06)}
#panel .cards .sel{animation:glow 1.2s infinite alternate}
.cards .sel::after{content:"✓";position:absolute;top:-9px;right:-9px;width:24px;height:24px;border-radius:50%;background:var(--k);color:#fff}
.set h4{margin:20px 0 12px;font-size:19px}.set h4 i{display:inline-block;color:var(--c);font-style:normal;animation:spin 4s linear infinite}
#panel .set .pill{position:relative;z-index:1;display:block;width:min(340px,90%);margin:10px auto;padding:13px;border-radius:30px;background:#111c;font-size:18px;font-weight:700}
#panel .set .pill:hover{box-shadow:0 0 20px var(--c);transform:scale(1.04)}
.pill i{display:inline-block;color:var(--c);font-style:normal;margin-inline-end:12px;transition:rotate .5s}#up:hover i{rotate:360deg}
.clef{position:absolute;left:18px;bottom:20px;font-size:90px;color:var(--c);animation:float 2s ease-in-out infinite alternate}
.eq{position:absolute;right:14px;bottom:10px;height:80px;display:flex;gap:3px;align-items:flex-end;opacity:.7}
.eq s{width:7px;background:var(--c);transform-origin:bottom;animation:eq .6s calc(var(--i)*-130ms) infinite alternate}
@media(max-width:500px){.clef,.eq{display:none}}
@keyframes pop{from{opacity:0;scale:.6}}
@keyframes rise{from{opacity:0;translate:0 30px}}
@keyframes glow{to{box-shadow:0 0 28px var(--k),inset 0 0 14px var(--k)}}
@keyframes float{to{translate:0 -10px}}
@keyframes eq{to{transform:scaleY(.3)}}
</style>`);
// القائمة الجانبية الجديدة
(()=>{
const ic={
Home:'<path d="M3 11l9-8 9 8v10h-6v-6H9v6H3z" fill="currentColor"/>',
'My Music':'<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
Favorites:'<path d="M12 20S3 15 3 8.5C3 4 9 3 12 7c3-4 9-3 9 1.500C21 15 12 20 12 20z"/>',
Recent:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l4 2"/>',
Playlist:'<path d="M8 6h13M8 12h13M8 18h13M3 6h1M3 12h1M3 18h1"/>',
Settings:'<circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="7"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>',
About:'<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7v.5"/>'};
document.querySelectorAll('nav button').forEach((b,i)=>{b.style.setProperty('--i',i);
  b.innerHTML=`<svg viewBox="0 0 24 24">${ic[b.dataset.n]}</svg><span>${b.dataset.n}</span>`});
$('.bars').outerHTML='<div class="logo"><i>♫</i><img src="hp.png" alt=""><i>♫</i></div>';
$('aside em').insertAdjacentHTML('beforebegin','<div class="neq">'+[2,3,5,7,9,6,10,14,9,6,8,5,3,4,2].map((h,i)=>`<s style="height:${h*3}px;--i:${i}"></s>`).join('')+'</div>');
document.head.insertAdjacentHTML('beforeend',`<style>
aside{border:2px solid var(--c);border-radius:24px;box-shadow:0 0 18px color-mix(in srgb,var(--c) 60%,transparent),inset 0 0 25px color-mix(in srgb,var(--c) 20%,transparent)}
.logo{display:flex;align-items:center;justify-content:center;color:var(--c)}
.logo img{width:75%;filter:hue-rotate(var(--hue));mask-image:radial-gradient(closest-side,#000 70%,transparent);animation:nbeat 1.2s ease-in-out infinite alternate}
.logo i{font-style:normal;font-size:20px;animation:nfloat 1.5s ease-in-out infinite alternate}
.brand b{background:linear-gradient(110deg,#999 30%,#fff 50%,#999 70%) 0 0/250% 100%;background-clip:text;-webkit-background-clip:text;color:transparent;animation:nshine 3s linear infinite}
.brand small{color:var(--c);letter-spacing:3px}
aside nav button{position:relative;overflow:hidden;display:flex;align-items:center;gap:14px;margin-bottom:8px;padding:11px 18px;border:1px solid #ffffff18;border-radius:30px;background:#111d;font-weight:600;animation:nin .5s calc(var(--i)*70ms) backwards}
nav svg{width:22px;height:22px;flex:none;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
aside nav button:hover{translate:5px 0;border-color:var(--c)}
aside nav button.on{border-color:var(--c);background:linear-gradient(90deg,var(--c),color-mix(in srgb,var(--c) 25%,#000));animation:nglow 1.1s ease-in-out infinite alternate}
nav .on::before{content:"";position:absolute;left:7px;top:22%;bottom:22%;width:4px;border-radius:4px;background:#fff;animation:nbar .7s infinite alternate}
nav .on::after{content:"";position:absolute;top:0;bottom:0;width:40px;background:linear-gradient(90deg,transparent,#fff6,transparent);transform:skewX(-20deg);animation:nsweep 1.8s infinite}
nav .on svg{animation:nicon .6s ease-in-out infinite alternate}
.neq{display:flex;justify-content:center;align-items:flex-end;gap:3px;height:45px;margin:8px 0;flex:none}
.neq s{width:7px;transform-origin:bottom;background:repeating-linear-gradient(to top,var(--c) 0 4px,transparent 4px 6px);animation:nbars .6s calc(var(--i)*-170ms) infinite alternate}
@media(min-width:801px){body{grid-template-columns:230px 1fr 290px}}
@media(max-width:800px){aside{border:0;box-shadow:none}.neq{display:none}aside nav button{width:auto;flex:none;margin:0 3px;padding:9px 18px}}
@media(max-height:700px){.logo,.neq{display:none}}
@keyframes nin{from{opacity:0;translate:-40px 0}}
@keyframes nglow{from{box-shadow:0 0 5px var(--c)}to{box-shadow:0 0 20px var(--c),inset 0 0 10px #fff6}}
@keyframes nsweep{from{left:-25%}to{left:125%}}
@keyframes nbar{to{top:35%;bottom:35%}}
@keyframes nicon{to{transform:scale(1.25)}}
@keyframes nbeat{to{scale:1.07}}
@keyframes nfloat{to{translate:0 -8px}}
@keyframes nshine{to{background-position:-250% 0}}
@keyframes nbars{to{transform:scaleY(.3)}}
</style>`);
})();
// النافذة المصغرة (ويندوز)
if(window.desk){
  $('#winbtns').insertAdjacentHTML('afterbegin','<button id="mini" title="نافذة مصغرة">⧉</button>');
  document.body.insertAdjacentHTML('beforeend','<button id="unmini" title="تكبير">⤢</button>');
  const setMini=on=>{$('#panel').hidden=true;document.body.classList.toggle('mini',on);desk.win(on?'mini':'full')};
  $('#mini').onclick=()=>setMini(true);$('#unmini').onclick=()=>setMini(false);
  document.head.insertAdjacentHTML('beforeend',`<style>
#unmini{display:none}
body.mini{display:flex;flex-direction:column;justify-content:center;padding:8px 14px;-webkit-app-region:drag;animation:minin .3s}
body.mini aside,body.mini #side,body.mini header,body.mini #stage,body.mini .vol{display:none}
body.mini main{gap:2px}body.mini h1{font-size:14px;max-width:240px}body.mini #sub{display:none}
body.mini button,body.mini input{-webkit-app-region:no-drag}
body.mini #play{width:40px;height:40px}
body.mini #unmini{display:block;position:fixed;top:6px;right:10px;font-size:18px}
@keyframes minin{from{opacity:0;scale:.9}}
</style>`);
}
// قائمة الأغاني الجديدة
(()=>{
const side=$('#side'),list=$('#list');
list.insertAdjacentHTML('beforebegin',`<div class="ph"><b>♫ Playlist</b><span><button id="pq" title="بحث">🔍︎</button></span></div>
<div class="tabs"><button data-v="Home">♫ All Songs</button><button data-v="Favorites">♡ Favorites</button><button data-v="Recent">◷ Recent</button></div>`);
list.insertAdjacentHTML('afterend','<div class="peq">'+Array.from({length:32},(_,i)=>`<s style="height:${25+(i*37)%75}%;--i:${i}"></s>`).join('')+'</div>');
$('#pq').onclick=()=>$('#q').focus();
side.querySelectorAll('[data-v]').forEach(b=>b.onclick=()=>{view=b.dataset.v;render()});
let chain=Promise.resolve();
function length(t,el){
  if(t.dur){el.textContent=fmt(t.dur);return}
  chain=chain.then(()=>new Promise(done=>{if(t.dur){el.textContent=fmt(t.dur);return done()}
  const a=new Audio(),u=URL.createObjectURL(t.file);a.preload='metadata';
  const end=()=>{a.removeAttribute('src');a.load();URL.revokeObjectURL(u);done()};
  a.onloadedmetadata=()=>{t.dur=a.duration;el.textContent=fmt(t.dur);save(t);end()};
  a.onerror=end;a.src=u}))}
function decorate(){
  side.querySelectorAll('[data-v]').forEach(b=>b.classList.toggle('on',b.dataset.v===view));
  const l=visible();
  list.querySelectorAll('li').forEach((li,i)=>{
    const t=l[i],s=li.querySelector('span'),acts=[...li.querySelectorAll('button')];
    li.style.setProperty('--i',Math.min(i,10));
    s.innerHTML='<strong></strong><small>MIDO Player</small>';s.firstChild.textContent=t.name;
    const th=document.createElement('div');th.className='th';th.style.setProperty('--r',(i*47)%360+'deg');th.textContent=t.video?'🎬':'';
    s.before(th);
    const d=document.createElement('time');d.textContent='--:--';length(t,d);
    const box=document.createElement('div');box.className='acts';box.append(...acts);
    const more=btn(t===cur?'▶':'⋮','Options',()=>li.classList.toggle('open'));more.className='more';
    li.append(d,more,box);
  });
}
new MutationObserver(decorate).observe(list,{childList:true});
document.head.insertAdjacentHTML('beforeend',`<style>
@property --a{syntax:"<angle>";inherits:false;initial-value:0deg}
#side{position:relative;border:0;border-radius:22px;box-shadow:0 0 22px color-mix(in srgb,var(--c) 55%,transparent)}
#side::before{content:"";position:absolute;inset:0;border-radius:inherit;padding:2px;pointer-events:none;
  background:conic-gradient(from var(--a),var(--c),transparent 25%,#fff 40%,var(--c) 50%,transparent 75%,#fff 90%,var(--c));
  -webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude;animation:edge 4s linear infinite}
#head{display:none}
.ph{display:flex;justify-content:space-between;align-items:center;font-size:20px;margin-bottom:10px}
.ph span{background:color-mix(in srgb,var(--c) 40%,#000);border-radius:20px;padding:4px 12px}
.tabs{display:flex;border:1px solid color-mix(in srgb,var(--c) 45%,#000);border-radius:24px;margin-bottom:10px;flex:none}
.tabs button{flex:1;padding:8px 2px;border-radius:24px;font-size:12px;white-space:nowrap}
.tabs .on{background:color-mix(in srgb,var(--c) 55%,#000);box-shadow:0 0 12px var(--c)}
#list{min-height:0;scrollbar-width:thin;scrollbar-color:var(--c) transparent}
#list li{position:relative;flex-wrap:wrap;gap:10px;padding:7px;border:1px solid transparent;border-bottom-color:#ffffff14;border-radius:12px;animation:row .4s calc(var(--i)*50ms) backwards}
#list li:hover{background:color-mix(in srgb,var(--c) 18%,transparent)}
#list li.on{border-color:var(--c);animation:lit 1.2s infinite alternate}
.th{width:52px;height:44px;flex:none;border-radius:9px;display:grid;place-items:center;background:url(hp.png) center/cover;filter:hue-rotate(var(--r))}
#list li span strong{display:block;font-weight:600;overflow:hidden;text-overflow:ellipsis}
#list li span small{color:var(--c)}
#list time{font-size:12px}
.more{width:28px;height:28px;border-radius:50%;flex:none}
li.on .more{background:var(--c)}
.acts{display:none;width:100%;justify-content:flex-end;gap:18px}.open .acts{display:flex}
li.on .th::after{content:"▂▆▄";color:#fff;letter-spacing:-1px}
.playing li.on .th::after{animation:jump .4s infinite alternate}
.peq{display:flex;gap:3px;align-items:flex-end;height:34px;flex:none;margin-top:8px}
.peq s{flex:1;background:var(--c);transform-origin:bottom;transform:scaleY(.25)}
.playing .peq s{animation:bar .5s calc(var(--i)*-190ms) infinite alternate}
@media(max-width:800px){.peq,.ph{display:none}.tabs{margin-bottom:6px}.tabs button{padding:5px 2px}}
@keyframes edge{to{--a:360deg}}
@keyframes row{from{opacity:0;translate:30px 0}}
@keyframes lit{from{box-shadow:0 0 4px var(--c)}to{box-shadow:0 0 16px var(--c),inset 0 0 12px color-mix(in srgb,var(--c) 60%,transparent)}}
@keyframes jump{to{scale:1 1.6}}
@keyframes bar{from{transform:scaleY(.2)}to{transform:scaleY(1)}}
</style>`);
if(db)render();
})();
// تصميم المشغل الأوسط
(()=>{
const st=$('#stage'),rep=$('#rep');
st.insertAdjacentHTML('beforeend','<div class="fx">'+['♪','♫','♪','♬','♫','♪'].map((n,i)=>`<i style="--i:${i};left:${8+i*16}%">${n}</i>`).join('')+'</div>');
$('#info').insertAdjacentHTML('afterbegin','<div class="cover"></div>');
rep.addEventListener('click',()=>rep.classList.toggle('one',repeat===2));
const fill=()=>{const s=$('#seek'),o=$('#vol');s.style.setProperty('--p',s.value/10+'%');o.style.setProperty('--p',o.value*100+'%')};
['timeupdate','emptied'].forEach(e=>v.addEventListener(e,fill));
['#seek','#vol'].forEach(q=>$(q).addEventListener('input',fill));fill();
const ic=d=>`url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2.2' stroke-linecap='round' stroke-linejoin='round'>${d}</svg>")`;
const icons={shuf:"<path d='M3 7h4l9 10h5M3 17h4l9-10h5M18 4l3 3-3 3M18 14l3 3-3 3'/>",
prev:"<path d='M6 5v14M19 5L9 12l10 7z' fill='black'/>",next:"<path d='M18 5v14M5 5l10 7-10 7z' fill='black'/>",
rep:"<path d='M17 3l3 3-3 3M4 11V9a3 3 0 013-3h13M7 21l-3-3 3-3M20 13v2a3 3 0 01-3 3H4'/>"};
document.head.insertAdjacentHTML('beforeend',`<style>
${Object.entries(icons).map(([k,d])=>`#${k}::before{-webkit-mask:${ic(d)} center/contain no-repeat;mask:${ic(d)} center/contain no-repeat}`).join('')}
#shuf,#prev,#next,#rep{position:relative;font-size:0!important;display:grid;place-items:center}
#shuf::before,#prev::before,#next::before,#rep::before{content:"";width:28px;height:28px;background:currentColor}
#rep.one::after{content:"1";position:absolute;top:-2px;right:0;font-size:12px;color:var(--c)}
main{border:1px solid color-mix(in srgb,var(--c) 45%,transparent);border-radius:20px;padding:10px;background:radial-gradient(circle at 50% 30%,color-mix(in srgb,var(--c) 18%,transparent),#000a 70%)}
#q{background:#07050bcc}#q:focus{outline:0;box-shadow:0 0 16px var(--c)}
#winbtns button{color:var(--c);font-weight:900;font-size:16px}
#art,.fx{z-index:1}#viz{z-index:2}
#stage::before{content:"";position:absolute;inset:0;background:radial-gradient(40% 35% at 25% 60%,color-mix(in srgb,var(--c) 55%,transparent),transparent),radial-gradient(35% 45% at 75% 40%,color-mix(in srgb,var(--c) 45%,transparent),transparent);filter:blur(18px);animation:smoke 5s ease-in-out infinite alternate}
#stage::after{content:"";position:absolute;inset:0;margin:auto;height:92%;max-width:96%;aspect-ratio:1;border-radius:50%;background:conic-gradient(transparent,var(--c) 30%,#fff 36%,var(--c) 42%,transparent 70%,var(--c) 92%,transparent);-webkit-mask:radial-gradient(closest-side,transparent 96%,#000 97%);mask:radial-gradient(closest-side,transparent 96%,#000 97%);filter:drop-shadow(0 0 8px var(--c));animation:spin 6s linear infinite}
#art{animation:hover 3s ease-in-out infinite alternate}
.playing #stage::after{animation-duration:2.5s}
.video #stage::before,.video #stage::after,.video .fx{display:none}
.fx{position:absolute;inset:0;pointer-events:none}
.fx i{position:absolute;bottom:0;font-style:normal;font-size:24px;color:var(--c);text-shadow:0 0 10px var(--c);opacity:0;animation:note 4s calc(var(--i)*.7s) linear infinite}
#info{justify-content:flex-start;text-align:start;padding:0 6px}#info>div:not(.cover){flex:1}
.cover{width:84px;height:66px;flex:none;border:1px solid var(--c);border-radius:12px;background:url(hp.png) center/cover;filter:hue-rotate(var(--hue));animation:glow2 1.5s infinite alternate}
#info h1{font-size:22px}#sub{color:var(--c);opacity:1}
#fav.on{animation:heart .8s infinite}
#seek,#vol{-webkit-appearance:none;height:6px;border-radius:6px;background:linear-gradient(90deg,var(--c) var(--p,0%),#ffffff26 var(--p,0%))}
#seek::-webkit-slider-thumb,#vol::-webkit-slider-thumb{-webkit-appearance:none;width:17px;height:17px;border-radius:50%;background:var(--c);box-shadow:0 0 12px 3px var(--c)}
#play{width:66px;height:66px;font-size:24px;animation:pulse 1.6s infinite}
#shuf,#rep{color:var(--c)}#shuf:not(.on),#rep:not(.on){opacity:.65}
body.mini .cover{display:none}body.mini main{border:0;background:none;padding:0}
@media(max-width:800px){main{padding:6px;gap:5px}.cover{width:56px;height:46px}#info h1{font-size:16px}#play{width:54px;height:54px}}
@keyframes smoke{to{scale:1.25;rotate:12deg;opacity:.55}}
@keyframes hover{to{translate:0 -10px}}
@keyframes note{15%{opacity:.9}to{opacity:0;translate:30px -260px;rotate:40deg}}
@keyframes glow2{to{box-shadow:0 0 18px var(--c)}}
@keyframes heart{30%{scale:1.3}}
@keyframes pulse{0%{box-shadow:0 0 0 0 var(--c),0 0 18px var(--c)}100%{box-shadow:0 0 0 14px transparent,0 0 18px var(--c)}}
</style>`);
})();
// إشعار التحديث
if(window.desk)desk.onUpdate((s,x)=>{
  if(s==='loading')new Notification('MIDO Music Player',{body:`🔔 فيه تحديث جديد ${x}، وبيتحمّل دلوقتي`,icon:'logo.png'});
  if(s==='ready')new Notification('MIDO Music Player',{body:`✅ الإصدار ${x} جاهز، افتح البرنامج ودوس ثبّت`,icon:'logo.png'});
});
// شكل الموبايل الجديد (أندرويد)
if(!window.desk)(()=>{
const bars=(n,c)=>`<div class="${c}">`+Array.from({length:n},(_,i)=>`<s style="height:${20+Math.round(80*Math.sin(Math.PI*(i+1)/(n+1))*(i%3?1:.6))}%;--i:${i}"></s>`).join('')+'</div>';
$('main').insertAdjacentHTML('afterbegin',`<div class="mh"><button id="mmenu" aria-label="القائمة">☰</button><div class="mlogo">${bars(21,'mb')}<b>MIDO</b><small>Music Player</small></div><span><button id="mab" aria-label="About">ⓘ</button><button id="mset" aria-label="Settings">⚙︎</button></span></div>`);
$('main').insertAdjacentHTML('beforeend',bars(30,'meq'));
$('#side').insertAdjacentHTML('afterbegin','<div class="lh"><button id="mback" aria-label="رجوع">‹</button><b>Playlist</b><button id="mfind" aria-label="بحث">🔍︎</button><button id="madd" aria-label="أضف ملفات">＋</button></div><input id="mq" type="search" placeholder="Search for songs..." hidden>');
$('#side').insertAdjacentHTML('beforeend','<div class="bar"><div class="bt"></div><div class="bn"><b></b><small>MIDO Player</small></div><button id="bp">⏮︎</button><button id="bb">▶︎</button><button id="bx">⏭︎</button></div>');
const show=l=>document.body.classList.toggle('listing',l);
const nb=n=>document.querySelector(`nav button[data-n="${n}"]`);
const mark=()=>{if(document.body.classList.contains('listing')&&view==='Home'){nb('Home').classList.remove('on');nb('Playlist').classList.add('on')}};
['Home','My Music','Favorites','Recent','Playlist'].forEach(n=>nb(n).addEventListener('click',()=>{show(n!=='Home');mark()}));
$('#mmenu').onclick=()=>{view='Home';show(true);render()};
$('#mback').onclick=()=>{view='Home';show(false);render()};
$('#mset').onclick=()=>settings();$('#mab').onclick=()=>nb('About').click();
$('#madd').onclick=()=>$('#files').click();
$('#mfind').onclick=()=>{const q=$('#mq');q.hidden=!q.hidden;if(q.hidden){q.value=$('#q').value='';render()}else q.focus()};
$('#mq').oninput=e=>{$('#q').value=e.target.value;render()};
$('#bp').onclick=()=>step(-1);$('#bb').onclick=toggle;$('#bx').onclick=()=>step(1);
$('.bt').onclick=$('.bn').onclick=()=>nb('Home').click();
const sync=()=>{$('.bn b').textContent=$('#title').textContent;$('#bb').textContent=$('#play').textContent};
['#title','#play'].forEach(q=>new MutationObserver(sync).observe($(q),{childList:true,characterData:true,subtree:true}));sync();
new MutationObserver(mark).observe($('#list'),{childList:true});
v.addEventListener('play',()=>{if(cur?.video)nb('Home').click()});
document.head.insertAdjacentHTML('beforeend',`<style>
.mh,.meq,.lh,#mq,.bar{display:none}
@media(max-width:800px){
html body{display:flex;flex-direction:column;gap:6px;padding-left:8px;padding-right:8px}
html body aside{order:9;flex:none;padding:4px;border-radius:22px}
html body aside nav button{border:0;background:none;box-shadow:none;font-size:10px;animation:none}
html body aside nav button[data-n=Settings],html body aside nav button[data-n=About],html body nav .on::after{display:none}
html body aside nav button.on{color:var(--c);background:radial-gradient(circle at 50% 100%,color-mix(in srgb,var(--c) 45%,transparent),transparent 75%)}
html body aside nav .on svg{animation:hop .7s ease-in-out infinite alternate;filter:drop-shadow(0 0 6px var(--c))}
html body main{flex:1;border:0;gap:6px;animation:inL .35s}
html body #side{display:none}
html body.listing main{display:none}
html body.listing #side{display:flex;flex:1;min-height:0;animation:inR .35s}
html body main>header,html body .vol,html body .cover,html body .ph{display:none}
.mh{display:flex;justify-content:space-between;align-items:flex-start;font-size:22px}
.mh>button{width:56px;text-align:start}.mh span{width:56px;display:flex;gap:6px;justify-content:flex-end}
.mlogo{text-align:center;font-style:italic;line-height:1.1}.mlogo b{display:block;font-size:38px;font-weight:900;background:linear-gradient(110deg,#bbb 30%,#fff 50%,#bbb 70%) 0 0/250% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;animation:shine2 3s linear infinite}
.mlogo small{color:var(--c);font-size:14px;letter-spacing:2px}
.mb,.meq{display:flex;align-items:flex-end;justify-content:center;gap:2px}.mb{height:26px}.mb s{width:4px}
.meq{height:36px;flex:none}.meq s{width:6px}
.mb s,.meq s{background:repeating-linear-gradient(to top,var(--c) 0 3px,transparent 3px 5px);transform-origin:bottom}
.playing .mb s,.playing .meq s{animation:dance .5s calc(var(--i)*-170ms) infinite alternate}
html body #info{position:relative;justify-content:center;text-align:center;padding:0 40px}
html body #info h1{animation:up .5s}html body #sub::before,html body #sub::after{content:"";display:inline-block;width:40px;height:1px;background:var(--c);vertical-align:middle;margin:0 10px}
html body #fav{position:absolute;right:4px}
html body .ctl{justify-content:space-around;gap:0}#rep{order:-1}#shuf{order:9}
html body #stage::after{height:60%;top:auto;transform:none;animation:spin 5s linear infinite;scale:1.25 .55}
.lh{display:flex;align-items:center;gap:6px;font-size:22px;margin-bottom:10px}.lh b{flex:1;text-align:center}.lh button{width:36px;font-size:22px}
#mq:not([hidden]){display:block;flex:none;margin-bottom:8px;padding:8px 14px;border-radius:20px;border:1px solid var(--c);background:#000;color:#fff}
.bar{display:flex;align-items:center;gap:12px;flex:none;margin-top:8px;padding:8px;border:1px solid var(--c);border-radius:18px;animation:up .4s,beam 1.4s infinite alternate}
.bt{width:48px;height:44px;border-radius:10px;background:url(hp.png) center/cover;filter:hue-rotate(var(--hue))}
.playing .bt{animation:hop .5s infinite alternate}
.bn{flex:1;min-width:0}.bn b{display:block;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;font-size:13px}.bn small{color:var(--c)}
#bb{width:42px;height:42px;border:2px solid var(--c);border-radius:50%;box-shadow:0 0 12px var(--c)}
}
@keyframes hop{to{transform:translateY(-4px) scale(1.1)}}
@keyframes inL{from{opacity:0;translate:-40px 0}}
@keyframes inR{from{opacity:0;translate:40px 0}}
@keyframes up{from{opacity:0;translate:0 14px}}
@keyframes dance{to{transform:scaleY(.25)}}
@keyframes beam{to{box-shadow:0 0 16px var(--c)}}
@keyframes shine2{to{background-position:-250% 0}}
</style>`);
})();
// تحديد الأغاني + قوائم التشغيل
(()=>{
const KEY='mido-pls';
let pls=[],openPl=null,selecting=false,target=null,ready=false,lastView=view;
const sel=new Set();
const persist=()=>{try{localStorage.setItem(KEY,JSON.stringify(pls))}catch{toast('تعذّر حفظ البلاي ليست')}};
const find=id=>pls.find(p=>p.id===id);
window.makeList=(name,ids)=>{pls.push({id:crypto.randomUUID(),name,ids});persist();render()};
window.lists=()=>pls;
// أول مرة: نقل الأغاني اللي كانت متعلّمة ✓ لبلاي ليست
function init(){
  if(ready||!tracks.length)return;ready=true;
  const ids=tracks.filter(t=>t.pl).map(t=>t.id);
  if(localStorage.getItem(KEY)===null&&ids.length){pls.push({id:crypto.randomUUID(),name:'My Playlist',ids});persist()}
}
try{pls=JSON.parse(localStorage.getItem(KEY))||[]}catch{}

$('#list').insertAdjacentHTML('beforebegin','<div id="plbox"></div><div id="selbar"></div>');
const box=$('#plbox'),bar=$('#selbar');

const baseVisible=visible;
visible=function(){
  if(view!=='Playlist')return baseVisible();
  const p=find(openPl);if(!p)return [];
  const q=$('#q').value.toLowerCase();
  return p.ids.map(id=>tracks.find(t=>t.id===id)).filter(t=>t&&match(t,q));
};

const exitSel=()=>{selecting=false;target=null;sel.clear()};
function addTo(p,ids){
  const fresh=ids.filter(id=>!p.ids.includes(id));p.ids.push(...fresh);persist();
  toast(fresh.length?`اتضاف ${fresh.length} إلى ${p.name}`:'موجودين بالفعل في القائمة');
}
function drop(p,ids){p.ids=p.ids.filter(id=>!ids.includes(id));persist()}

// نافذة كتابة الاسم
function askName(title,value,done){
  panel(`<h3>${title}</h3><input id="pln" dir="auto" maxlength="40" placeholder="اسم البلاي ليست"><br><button id="ok">حفظ</button>`);
  const i=$('#pln');i.value=value;i.focus();i.select();
  const ok=()=>{const n=i.value.trim();if(!n)return toast('اكتب اسم الأول');$('#panel').hidden=true;done(n)};
  $('#ok').onclick=ok;i.onkeydown=e=>{if(e.key==='Enter')ok()};
}
function create(done){askName('بلاي ليست جديدة','',name=>{const p={id:crypto.randomUUID(),name,ids:[]};pls.push(p);persist();done(p)})}
function confirmBox(msg,yes){
  panel('<h3></h3><button id="ok">أيوه</button>');$('#panel h3').textContent=msg;
  $('#ok').onclick=()=>{$('#panel').hidden=true;yes()};
}
// اختيار البلاي ليست اللي هتتضاف ليها الأغاني
function picker(ids){
  panel('<h3>ضيف إلى</h3><div id="pk"></div>');
  const done=p=>{addTo(p,ids);$('#panel').hidden=true;exitSel();render()};
  $('#pk').append(...pls.map(p=>btn(p.name,p.name,()=>done(p))),btn('＋ بلاي ليست جديدة','New playlist',()=>create(done)));
}
async function removeMany(ids){
  for(const t of tracks.filter(t=>ids.includes(t.id)))await remove(t);
  toast(`اتمسح ${ids.length}`);
}
const baseRemove=remove;
remove=async function(t){pls.forEach(p=>p.ids=p.ids.filter(id=>id!==t.id));persist();sel.delete(t.id);await baseRemove(t)};

function paintBox(){
  box.replaceChildren();box.className='';
  if(view!=='Playlist')return;
  const p=find(openPl);
  if(!p){
    box.className='all';
    box.append(btn('＋ بلاي ليست جديدة','New playlist',()=>create(n=>{openPl=n.id;render()})));
    box.firstChild.className='new';
    pls.forEach(p=>{
      const row=document.createElement('div');row.className='pl';
      const open=btn('☰ '+p.name+' ('+p.ids.length+')',p.name,()=>{openPl=p.id;render()});open.className='nm';
      row.append(open,
        btn('▶︎','تشغيل',()=>{const q=p.ids.map(id=>tracks.find(t=>t.id===id)).filter(Boolean);if(!q.length)return toast('القائمة فاضية');queue=q;load(q[0])}),
        btn('✎','تغيير الاسم',()=>askName('تغيير الاسم',p.name,n=>{p.name=n;persist();render()})),
        btn('🗑','مسح القائمة',()=>confirmBox(`تمسح "${p.name}"؟ الأغاني نفسها هتفضل موجودة`,()=>{pls=pls.filter(x=>x!==p);persist();render()})));
      box.append(row);
    });
    return;
  }
  const title=document.createElement('b');title.textContent=p.name;title.dir='auto';
  box.className='one';
  box.append(btn('‹ القوائم','رجوع',()=>{openPl=null;exitSel();render()}),title,
    btn('＋ أغاني','إضافة أغاني',()=>{view='Home';selecting=true;target=p.id;lastView=view;sel.clear();render()}));
}

function paintBar(){
  bar.replaceChildren();
  if(view==='Playlist'&&!find(openPl))return;
  const l=visible();
  if(!selecting){if(l.length)bar.append(btn('☑ تحديد','تحديد',()=>{selecting=true;render()}));return}
  const all=l.length&&l.every(t=>sel.has(t.id)),ids=[...sel];
  const need=fn=>()=>ids.length?fn():toast('حدّد أغنية الأول');
  bar.append(btn(all?'إلغاء تحديد الكل':'تحديد الكل','تحديد الكل',()=>{l.forEach(t=>all?sel.delete(t.id):sel.add(t.id));render()}));
  const n=document.createElement('span');n.textContent=sel.size+' محدد';bar.append(n);
  const dest=find(target);
  if(dest)bar.append(btn('✓ ضيف إلى '+dest.name,'إضافة',need(()=>{addTo(dest,ids);exitSel();view='Playlist';openPl=dest.id;render()})));
  else{
    bar.append(btn('＋ بلاي ليست','إضافة لقائمة',need(()=>picker(ids))));
    const p=view==='Playlist'&&find(openPl);
    if(p)bar.append(btn('− من القائمة','إزالة من القائمة',need(()=>{drop(p,ids);exitSel();render()})));
    bar.append(btn('♥ مفضلة','مفضلة',need(async()=>{for(const t of tracks.filter(t=>sel.has(t.id))){t.fav=true;await save(t)}exitSel();render();toast('اتضافوا للمفضلة')})),
      btn('🗑 مسح','مسح',need(()=>confirmBox(`تمسح ${ids.length} من البرنامج نهائيًا؟`,()=>{exitSel();removeMany(ids)}))));
  }
  bar.append(btn('✕ إلغاء','إلغاء',()=>{exitSel();render()}));
}

const baseRender=render;
render=function(){
  init();
  if(view!==lastView){lastView=view;sel.clear()}
  baseRender();
  const p=view==='Playlist'&&find(openPl);
  const l=visible();
  $('#list').classList.toggle('selecting',selecting);
  $('#list').hidden=view==='Playlist'&&!p;
  $('#list').querySelectorAll('li').forEach((li,i)=>{
    const t=l[i],add=li.querySelector('button');
    if(p){add.textContent='−';add.ariaLabel='إزالة من القائمة';add.onclick=e=>{e.stopPropagation();drop(p,[t.id]);render()}}
    else{add.textContent='+';add.ariaLabel='إضافة لقائمة';add.onclick=e=>{e.stopPropagation();picker([t.id])}}
    if(!selecting)return;
    li.classList.toggle('sel',sel.has(t.id));
    li.onclick=()=>{sel.has(t.id)?sel.delete(t.id):sel.add(t.id);li.classList.toggle('sel',sel.has(t.id));paintBar()};
  });
  paintBox();paintBar();
};
$('#q').oninput=()=>render();
document.querySelector('nav button[data-n="Playlist"]').addEventListener('click',()=>{openPl=null;exitSel();render()});
document.addEventListener('keydown',e=>{
  if(!selecting||e.target.tagName==='INPUT')return;
  if((e.ctrlKey||e.metaKey)&&e.code==='KeyA'){e.preventDefault();visible().forEach(t=>sel.add(t.id));render()}
  if(e.code==='Escape'){exitSel();render()}
});

// سحب الأغاني وإفلاتها على البرنامج
const media=f=>/^(audio|video)\//.test(f.type)||/\.(mp3|wav|ogg|oga|m4a|aac|flac|opus|wma|mp4|m4v|webm|mkv|mov)$/i.test(f.name);
const hasFiles=e=>[...e.dataTransfer.types].includes('Files');
let depth=0;
const hint=on=>document.body.classList.toggle('dropping',on);
document.body.insertAdjacentHTML('beforeend','<div id="dz">⬇ سيب الأغاني هنا</div>');
addEventListener('dragenter',e=>{if(hasFiles(e)){e.preventDefault();depth++;hint(true)}});
addEventListener('dragover',e=>{if(hasFiles(e)){e.preventDefault();e.dataTransfer.dropEffect='copy'}});
addEventListener('dragleave',e=>{if(hasFiles(e)&&--depth<=0){depth=0;hint(false)}});
addEventListener('drop',async e=>{
  if(!hasFiles(e))return;e.preventDefault();depth=0;hint(false);
  const files=[...e.dataTransfer.files].filter(media);
  if(!files.length)return toast('اسحب ملفات صوت أو فيديو');
  if(!db)return;
  const p=view==='Playlist'&&find(openPl),added=[];
  for(const f of files){
    const t={id:crypto.randomUUID(),name:f.name.replace(/\.[^.]+$/,''),video:f.type.startsWith('video')||/\.(mp4|m4v|webm|mkv|mov)$/i.test(f.name),file:f};
    tracks.push(t);added.push(t.id);await save(t);
  }
  if(p){p.ids.push(...added);persist()}
  render();toast(`اتضاف ${added.length}`+(p?' إلى '+p.name:''));
});

document.head.insertAdjacentHTML('beforeend',`<style>
#dz{display:none;position:fixed;inset:12px;z-index:30;place-items:center;pointer-events:none;font-size:28px;font-weight:700;border:3px dashed var(--c);border-radius:20px;background:#000c}
body.dropping #dz{display:grid}
#selbar,#plbox.one{display:flex;flex-wrap:wrap;align-items:center;gap:6px;flex:none;margin-bottom:8px;direction:rtl}
#selbar:empty,#plbox:empty{display:none}
#selbar button,#plbox button{border:1px solid color-mix(in srgb,var(--c) 55%,#000);border-radius:16px;padding:5px 10px;font-size:12px}
#selbar span{font-size:12px;color:var(--c)}
#plbox.one b{flex:1;text-align:center;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
#plbox.all{flex:1;min-height:0;overflow:auto;direction:rtl}
#plbox .new{display:block;width:100%;padding:10px;margin-bottom:8px;background:color-mix(in srgb,var(--c) 30%,#000)}
#plbox .pl{display:flex;gap:4px;margin-bottom:6px}
#plbox .nm{flex:1;min-width:0;text-align:right;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
#list.selecting li::before{content:"";width:20px;height:20px;flex:none;border:2px solid var(--c);border-radius:6px;display:grid;place-items:center}
#list.selecting li.sel::before{content:"✓";background:var(--c)}
#list.selecting li.sel{background:color-mix(in srgb,var(--c) 25%,transparent)}
#list.selecting .more,#list.selecting .acts,#list.selecting .th{display:none}
#pln{width:100%;background:#000;color:#fff;border:1px solid var(--c);border-radius:20px;padding:10px 14px;margin:12px 0}
</style>`);
if(db)render();
})();
// أدوات MIDO: كلمات، صوت، مؤقت، نسخ احتياطي، اختصارات
(()=>{
const get=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}},put=(k,x)=>localStorage.setItem(k,JSON.stringify(x));
const el=(tag,props)=>Object.assign(document.createElement(tag),props);
const open_=title=>{panel(`<h3>${title}</h3><div id="pb"></div>`);return $('#pb')};
$('.ctl').insertAdjacentHTML('afterend','<div id="xt"><button id="xl">🎤 كلمات</button><button id="xe">🎚 الصوت</button><button id="xs">⏱ نوم</button><button id="xm">⋯ المزيد</button></div>');
$('#stage').insertAdjacentHTML('beforeend','<div id="lyr" hidden></div>');

// الكلمات
const lyr=$('#lyr');let lines=[],shown,active;
const parse=s=>s.split(/\r?\n/).flatMap(r=>{const tags=[...r.matchAll(/\[(\d+):(\d+(?:\.\d+)?)\]/g)],x=r.replace(/\[[^\]]*\]/g,'').trim();
  return tags.length?tags.map(m=>({t:+m[1]*60+ +m[2],x})):x?[{t:null,x}]:[]}).sort((a,b)=>a.t-b.t);
const file=el('input',{type:'file',accept:'.lrc,.txt',hidden:true});document.body.append(file);
file.onchange=async()=>{const f=file.files[0],t=cur;file.value='';if(!f||!t)return;const b=await f.arrayBuffer();
  try{t.lrc=new TextDecoder('utf-8',{fatal:true}).decode(b)}catch{t.lrc=new TextDecoder('windows-1256').decode(b)}
  await save(t);paint()};
function paint(){shown=cur;active=null;lines=parse(cur?.lrc||'');
  lyr.replaceChildren(el('button',{textContent:'＋ ملف كلمات LRC',onclick:()=>cur?file.click():toast('شغّل أغنية الأول')}),
    ...lines.map(l=>l.node=el('p',{textContent:l.x||'♪',dir:'auto',onclick:()=>{if(l.t!==null)seekTo(l.t)}})));sync()}
function sync(){if(lyr.hidden)return;if(shown!==cur)return paint();
  const l=lines.filter(l=>l.t!==null&&l.t<=v.currentTime).pop();if(l===active)return;
  active?.node.classList.remove('now');active=l;if(l){l.node.classList.add('now');lyr.scrollTop=l.node.offsetTop-lyr.clientHeight/2}}
const lyrics=()=>{lyr.hidden=!lyr.hidden;if(!lyr.hidden)paint()};
v.addEventListener('timeupdate',sync);v.addEventListener('loadedmetadata',sync);$('#xl').onclick=lyrics;

// الإيكولايزر
const F=[60,230,910,3600,14000],N=['Bass','230','910','3.6k','Treble'];
const P={Flat:[0,0,0,0,0],'Bass Boost':[7,4,0,0,0],Rock:[5,2,-2,2,4],Pop:[-1,2,4,2,-1],Classical:[3,2,0,2,3]};
let eq=get('mido-eq',P.Flat),mine=get('mido-presets',{}),nodes;
const apply=()=>{nodes?.forEach((n,i)=>n.gain.value=eq[i]);put('mido-eq',eq)};
v.addEventListener('play',()=>{if(!ac||nodes)return;
  nodes=F.map((f,i)=>{const n=ac.createBiquadFilter();n.type=i===0?'lowshelf':i===4?'highshelf':'peaking';n.frequency.value=f;return n});
  an.disconnect();nodes.reduce((a,n)=>(a.connect(n),n),an).connect(ac.destination);apply()});
function sound(){const b=open_('إعدادات الصوت');
  for(const name of Object.keys({...P,...mine}))b.append(el('button',{textContent:name,onclick:()=>{eq=[...(mine[name]||P[name])];apply();sound()}}));
  F.forEach((f,i)=>{const row=el('label',{textContent:N[i],dir:'ltr'});
    row.append(el('input',{type:'range',min:-12,max:12,step:1,value:eq[i],oninput:e=>{eq=[...eq];eq[i]=+e.target.value;apply()}}));b.append(row)});
  const name=el('input',{placeholder:'اسم الإعداد',className:'tx',dir:'auto'});
  b.append(name,el('button',{textContent:'حفظ إعدادي',onclick:()=>{const n=name.value.trim();if(!n||P[n])return toast('اكتب اسم جديد');mine[n]=[...eq];put('mido-presets',mine);sound()}}))}
$('#xe').onclick=sound;

// مؤقت النوم
let end=0;
const set=m=>{end=m?Date.now()+m*60000:0;tick();$('#panel').hidden=true;toast(m?`الموسيقى هتقف بعد ${m} دقيقة`:'اتلغى المؤقت')};
function tick(){if(end&&Date.now()>=end){end=0;v.pause()}$('#xs').textContent=end?'⏱ '+fmt((end-Date.now())/1000):'⏱ نوم'}
setInterval(tick,1000);
$('#xs').onclick=()=>{const b=open_('مؤقت النوم');[15,30,45,60].forEach(m=>b.append(el('button',{textContent:m+' دقيقة',onclick:()=>set(m)})));
  const n=el('input',{type:'number',min:1,placeholder:'وقت مخصص بالدقايق',className:'tx'});
  b.append(n,el('button',{textContent:'ابدأ',onclick:()=>+n.value>0&&set(+n.value)}),el('button',{textContent:'إلغاء المؤقت',onclick:()=>set(0)}))};

// النسخ الاحتياطي (بالأسماء، من غير ملفات الصوت)
function exportData(){const name=id=>tracks.find(t=>t.id===id)?.name;
  const data={app:'mido',v:1,playlists:get('mido-pls',[]).map(p=>({name:p.name,songs:p.ids.map(name).filter(Boolean)})),
    favorites:tracks.filter(t=>t.fav).map(t=>t.name),recent:Object.fromEntries(tracks.filter(t=>t.last).map(t=>[t.name,t.last])),presets:mine};
  const u=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));el('a',{href:u,download:'mido-backup.json'}).click();setTimeout(()=>URL.revokeObjectURL(u),5000)}
const imp=el('input',{type:'file',accept:'.json',hidden:true});document.body.append(imp);
imp.onchange=async()=>{const f=imp.files[0];imp.value='';if(!f)return;let d;
  const strs=a=>Array.isArray(a)&&a.every(x=>typeof x==='string');
  try{d=JSON.parse(await f.text());if(d.app!=='mido'||d.v!==1||!strs(d.favorites)||!d.playlists.every(p=>typeof p.name==='string'&&strs(p.songs)))throw 0}catch{return toast('ملف النسخة غير صالح')}
  const b=open_('هتتضاف البيانات على الحالية من غير مسح');
  b.append(el('button',{textContent:'موافق، استورد',onclick:async()=>{
    const pls=get('mido-pls',[]),ids=names=>tracks.filter(t=>names.includes(t.name)).map(t=>t.id);
    for(const p of d.playlists){let q=pls.find(x=>x.name===p.name);if(!q)pls.push(q={id:crypto.randomUUID(),name:p.name,ids:[]});q.ids=[...new Set([...q.ids,...ids(p.songs)])]}
    put('mido-pls',pls);put('mido-presets',{...d.presets,...mine});
    for(const t of tracks){const last=Math.max(t.last||0,+d.recent?.[t.name]||0);if(d.favorites.includes(t.name))t.fav=true;if(last)t.last=last;await save(t)}
    location.reload()}}))};

// الاختصارات
const acts={play:['تشغيل / إيقاف','Space',toggle],next:['التالية','C+ArrowRight',()=>step(1)],prev:['السابقة','C+ArrowLeft',()=>step(-1)],
  search:['البحث','C+KeyF',()=>($('#q').offsetParent?$('#q'):$('#mfind'))?.[$('#q').offsetParent?'focus':'click']()],
  min:['تصغير','C+KeyM',()=>window.desk?.win('min')],lyrics:['الكلمات','C+KeyL',lyrics],sound:['الصوت','C+KeyS',sound]};
let keys=get('mido-keys',{}),waiting;
const combo=e=>(e.ctrlKey||e.metaKey?'C+':'')+(e.altKey?'A+':'')+(e.shiftKey?'S+':'')+e.code;
const key=a=>keys[a]||acts[a][1];
document.onkeydown=e=>{
  if(waiting){e.preventDefault();if(/^(Control|Shift|Alt|Meta)/.test(e.code))return;const c=combo(e);
    if(c!=='Escape'){if(Object.keys(acts).some(a=>a!==waiting&&key(a)===c))toast('الاختصار مستخدم');else{keys[waiting]=c;put('mido-keys',keys)}}
    waiting=null;return more()}
  if(e.target.matches('textarea,input:not([type=range])'))return;
  const c=combo(e),a=Object.keys(acts).find(a=>key(a)===c);
  if(a){e.preventDefault();if(!e.repeat)acts[a][2]()}else if(c==='ArrowRight')seekTo(v.currentTime+5);else if(c==='ArrowLeft')seekTo(v.currentTime-5)};
function more(){const b=open_('المزيد');
  if(!native)b.append(el('button',{textContent:'⬆ تصدير نسخة',onclick:exportData}));
  b.append(el('button',{textContent:'⬇ استيراد نسخة',onclick:()=>imp.click()}),el('h4',{textContent:'الاختصارات (دوس للتغيير)'}));
  for(const a in acts)b.append(el('button',{textContent:acts[a][0]+': '+key(a).replace('C+','Ctrl+').replace('A+','Alt+').replace('S+','Shift+').replace('Key',''),onclick:e=>{waiting=a;e.target.textContent='دوس الاختصار الجديد…'}}))}
$('#xm').onclick=more;

document.head.insertAdjacentHTML('beforeend',`<style>
#xt{display:flex;justify-content:center;flex-wrap:wrap;gap:8px}
#xt button{border:1px solid var(--c);border-radius:18px;padding:5px 12px}
body.mini #xt{display:none}
#lyr{position:absolute;inset:0;z-index:3;overflow:auto;padding:16px;text-align:center;background:#000d;border:1px solid var(--c);border-radius:16px}
#lyr button{border:1px solid var(--c);border-radius:18px;padding:6px 12px}
#lyr p{padding:6px;font-size:18px;cursor:pointer}#lyr p.now{opacity:1;color:var(--c);font-size:23px;font-weight:700}
#pb label{display:flex;align-items:center;gap:8px;margin:6px 0}#pb label input{flex:1}
#pb .tx{width:100%;margin:8px 0;padding:8px 12px;border-radius:20px;border:1px solid var(--c);background:#000;color:#fff}
</style>`);
})();

// ===== المميزات الاحترافية =====
function match(t,q){const k=window.kind||'all';if(k!=='all'&&(k==='video')!==!!t.video)return false;
  const h=[t.name,t.artist,t.album,t.genre].join(' ').toLowerCase();return q.split(/\s+/).every(w=>h.includes(w))}
(()=>{
const S=Object.assign({eco:false,smart:false,xf:0,eq:[0,0,0,0,0],presets:{},keys:{}},JSON.parse(localStorage.getItem('mido-x')||'{}'));
window.eco=S.eco;
const keep=()=>localStorage.setItem('mido-x',JSON.stringify(S));
const hide=()=>$('#panel').hidden=true;
const add=(text,fn,to='#px')=>{const b=btn(text,text,fn);$(to).append(b);return b};
const open=title=>{panel(`<h3>${title}</h3><div id="px" dir="rtl"></div>`)};
// بيانات الفنان والألبوم من ID3 أو من اسم الملف
async function tags(t){
  if(t.tagged)return;t.tagged=1;
  try{const h=new Uint8Array(await t.file.slice(0,10).arrayBuffer());
    if(h[0]===73&&h[1]===68&&h[2]===51){const sz=a=>a.reduce((n,x)=>n*128+x,0),b=new Uint8Array(await t.file.slice(10,10+Math.min(sz(h.slice(6,10)),262144)).arrayBuffer());
      for(let i=0;i+10<b.length&&b[i];){const id=String.fromCharCode(...b.slice(i,i+4)),n=h[3]===4?sz(b.slice(i+4,i+8)):b.slice(i+4,i+8).reduce((n,x)=>n*256+x,0);if(!n)break;
        const key={TPE1:'artist',TALB:'album',TCON:'genre'}[id];
        if(key)t[key]=new TextDecoder(['windows-1256','utf-16','utf-16be','utf-8'][b[i+10]]||'utf-8').decode(b.slice(i+11,i+10+n)).replace(/\0/g,'');
        i+=10+n}}}catch{}
  if(!t.artist&&t.name.includes(' - '))t.artist=t.name.split(' - ')[0];
  await save(t)}
const scan=async()=>{for(const t of [...tracks])await tags(t)};
setTimeout(scan,1500);$('#files').addEventListener('change',()=>setTimeout(scan,800));addEventListener('drop',()=>setTimeout(scan,800));
$('#q').insertAdjacentHTML('afterend','<select id="kind" style="background:#000;color:#fff;border:1px solid var(--c);border-radius:20px;padding:6px"><option value="all">الكل</option><option value="audio">صوت</option><option value="video">فيديو</option></select>');
$('#kind').onchange=e=>{window.kind=e.target.value;render()};
// القائمة الذكية: نفس الفنان/الألبوم/النوع + الأكثر استماعًا - المسموع حديثًا
const score=t=>(cur?.artist&&t.artist===cur.artist?5:0)+(cur?.album&&t.album===cur.album?3:0)+(cur?.genre&&t.genre===cur.genre?2:0)+Math.min(t.plays||0,10)/3-(Date.now()-(t.last||0)<18e5?6:0);
const suggest=()=>tracks.filter(t=>t!==cur&&!t.video).sort((a,b)=>score(b)-score(a));
const upcoming=()=>{if(S.smart&&!shuffle)return suggest()[0];const i=queue.indexOf(cur);if(shuffle)return queue[Math.floor(Math.random()*queue.length)];return queue[i+1]||(repeat?queue[0]:null)};
const baseStep=step;
step=d=>{const n=d>0&&S.smart&&!shuffle&&suggest()[0];if(!n)return baseStep(d);if(!queue.includes(n))queue.splice(queue.indexOf(cur)+1,0,n);load(n)};
v.onended=()=>{if(repeat===2)return start();if(!S.smart&&!repeat&&!shuffle&&queue.indexOf(cur)===queue.length-1)return;step(1)};
// الإيكولايزر
let eq,ghost,gurl,timer,fade;
function wire(){if(eq||!ac)return;eq=[60,250,1000,4000,12000].map((f,i)=>{const n=ac.createBiquadFilter();n.type=i===0?'lowshelf':i===4?'highshelf':'peaking';n.frequency.value=f;n.gain.value=S.eq[i];return n});
  an.disconnect();[an,...eq,...(window.fx?.()||[]),ac.destination].reduce((a,b)=>(a.connect(b),b));
  ghost=new Audio();ac.createMediaElementSource(ghost).connect(eq[0])}
v.addEventListener('play',wire);
const setEq=a=>{S.eq=[...a];keep();eq?.forEach((n,i)=>n.gain.value=a[i])};
const base={'عادي':[0,0,0,0,0],'Bass Boost':[8,5,0,0,0],Rock:[5,2,-2,3,5],Pop:[-1,2,4,2,-1],Classical:[4,2,0,2,3]};
function sound(){open('تحسين الصوت');
  for(const [n,a] of Object.entries({...base,...S.presets}))add(n,()=>{setEq(a);sound()});
  ['Bass','250Hz','1kHz','4kHz','Treble'].forEach((n,i)=>{const l=document.createElement('label');l.textContent=n;l.dir='ltr';l.style.display='block';
    const r=document.createElement('input');Object.assign(r,{type:'range',min:-12,max:12,value:S.eq[i]});r.oninput=()=>{const a=[...S.eq];a[i]=+r.value;setEq(a)};l.append(r);$('#px').append(l)});
  const name=document.createElement('input');name.placeholder='اسم الإعداد';$('#px').append(name);
  add('حفظ إعدادي',()=>{if(name.value.trim()){S.presets[name.value.trim()]=[...S.eq];keep();sound()}})}
// Crossfade
const vol=()=>+$('#vol').value;
function stopFade(){clearInterval(fade);fade=0;ghost?.pause();ghost?.removeAttribute('src');URL.revokeObjectURL(gurl);v.volume=vol()}
v.addEventListener('timeupdate',()=>{
  if(!S.xf||fade||!ghost||v.paused||repeat===2||cur?.video||!(v.duration>S.xf*2)||v.duration-v.currentTime>S.xf)return;
  const n=upcoming();if(!n||n.video||n===cur)return;
  URL.revokeObjectURL(gurl);gurl=URL.createObjectURL(cur.file);ghost.src=gurl;ghost.currentTime=v.currentTime;ghost.volume=vol();ghost.play().catch(()=>{});
  const t0=Date.now(),len=S.xf*1000;fade=setInterval(()=>{const p=Math.min(1,(Date.now()-t0)/len);v.volume=vol()*p;ghost.volume=vol()*(1-p);if(p===1)stopFade()},50);
  v.volume=0;if(!queue.includes(n))queue.push(n);load(n)});
v.addEventListener('pause',()=>{if(fade&&v.readyState>2&&!v.ended)stopFade()});
['#next','#prev'].forEach(q=>$(q).addEventListener('click',stopFade));$('#list').addEventListener('click',stopFade);
// مؤقت النوم
let until=0;
function setSleep(m){clearInterval(timer);until=m?Date.now()+m*6e4:0;if(m)timer=setInterval(()=>{const s=(until-Date.now())/1000;if(s<=0){stopFade();v.pause();setSleep(0)}else if($('#left'))$('#left').textContent='متبقي '+fmt(s)},500)}
function sleep(){open('مؤقت النوم');$('#px').innerHTML=`<p id="left">${until?'متبقي '+fmt((until-Date.now())/1000):'متوقف'}</p>`;
  [15,30,45,60].forEach(m=>add(m+' دقيقة',()=>{setSleep(m);sleep()}));
  const i=document.createElement('input');Object.assign(i,{type:'number',min:1,placeholder:'دقائق'});$('#px').append(i);
  add('ابدأ',()=>{if(i.value>0){setSleep(+i.value);sleep()}});add('إلغاء المؤقت',()=>{setSleep(0);sleep()})}
// الكلمات LRC
const parse=s=>s.split(/\r?\n/).flatMap(l=>{const m=[...l.matchAll(/\[(\d+):(\d+(?:\.\d+)?)\]/g)],text=l.replace(/\[[^\]]*\]/g,'').trim();return m.length?m.map(x=>({at:x[1]*60+ +x[2],text})):/^\[/.test(l)?[]:text?[{at:null,text}]:[]}).sort((a,b)=>a.at-b.at);
const norm=s=>(s||'').toLowerCase().replace(/\.(mp3|m4a|wav|flac)$/,'').replace(/[\(\[][^\)\]]*[\)\]]|official|video|audio|lyrics|كلمات/g,' ').replace(/[أإآ]/g,'ا').replace(/[_\-–|.]+/g,' ').replace(/\s+/g,' ').trim();
const guess=t=>{const p=t.name.replace(/^\d+[\s._-]+/,'').split(' - ');return{artist:t.artist||(p.length>1?p[0]:''),title:p.length>1?p.slice(1).join(' '):p[0]}};
const state=new Map();
async function ask(q){const r=await fetch('https://lrclib.net/api/search?'+new URLSearchParams(q),{signal:AbortSignal.timeout(10000)});if(!r.ok)throw 0;return r.json()}
async function search(t,force,custom){
  if(state.get(t.id)==='busy'||(!force&&(t.lrc||t.nolrc>Date.now()-6048e5)))return;
  state.set(t.id,'busy');show(t);
  try{const g=custom||guess(t),title=norm(g.title),artist=norm(g.artist),dur=t===cur&&v.duration||t.dur||0;
    // لازم العنوان يطابق، ومعاه الفنان أو مدة الأغنية
    const ok=r=>(r.syncedLyrics||r.plainLyrics)&&norm(r.trackName)===title&&(artist?norm(r.artistName).includes(artist)||artist.includes(norm(r.artistName)):dur&&Math.abs(r.duration-dur)<4);
    let l=(await ask(artist?{track_name:title,artist_name:artist}:{q:title})).filter(ok);
    if(!l.length&&artist)l=(await ask({q:artist+' '+title})).filter(ok);
    const off=r=>dur?Math.abs(r.duration-dur):0;
    l.sort((a,b)=>!!b.syncedLyrics-!!a.syncedLyrics||off(a)-off(b));
    const hit=l[0];
    if(hit){t.lrc=(off(hit)<6&&hit.syncedLyrics)||hit.plainLyrics||hit.syncedLyrics.replace(/\[[^\]]*\]/g,'');t.nolrc=0;state.delete(t.id)}
    else{t.nolrc=Date.now();state.set(t.id,'none')}
    if(tracks.includes(t))await save(t)}
  catch{state.set(t.id,'error')}
  show(t)}
function show(t){if(t!==cur)return;strip();if($('#lrc')&&!$('#panel').hidden)lyrics()}
function lyrics(){if(!cur)return toast('شغّل أغنية الأول');const t=cur,st=state.get(t.id);open('كلمات الأغنية');
  const box=document.createElement('div');box.id='lrc';box.style.cssText='max-height:40vh;overflow:auto';$('#px').append(box);
  if(!t.lrc)box.textContent=st==='busy'?'جاري البحث…':st==='error'?'تعذّر الاتصال، اتأكد من النت وحاول تاني':'مالقيتش كلمات للأغنية دي';
  parse(t.lrc||'').forEach(l=>{const p=document.createElement('p');p.textContent=l.text||'♪';p.dir='auto';p.style.padding='6px';if(l.at!==null){p.dataset.at=l.at;p.style.cursor='pointer';p.onclick=()=>seekTo(l.at)}box.append(p)});
  const g=guess(t),field=(value,placeholder)=>{const i=Object.assign(document.createElement('input'),{value,placeholder,dir:'auto'});$('#px').append(i);return i};
  const name=field(g.title,'اسم الأغنية'),art=field(g.artist,'الفنان');
  add('🔄 بحث من جديد',()=>search(t,true,{title:name.value,artist:art.value}));
  add('✎ تعديل',()=>{open('تعديل الكلمات');const a=document.createElement('textarea');Object.assign(a,{value:t.lrc||'',dir:'auto',rows:12});a.style.width='100%';$('#px').append(a);
    add('حفظ',async()=>{t.lrc=a.value.trim();t.nolrc=t.lrc?0:Date.now();state.delete(t.id);await save(t);strip();if(t===cur)lyrics()})});
  add('البحث التلقائي: '+(S.auto!==false?'شغال':'متوقف'),()=>{S.auto=S.auto===false;keep();lyrics()});
  add('الشريط: '+(S.strip!==false?'ظاهر':'مخفي'),()=>{S.strip=S.strip===false;keep();strip();lyrics()});
  const pick=Object.assign(document.createElement('input'),{type:'file',accept:'.lrc,.txt'});
  pick.onchange=async()=>{const b=await pick.files[0].arrayBuffer();try{t.lrc=new TextDecoder('utf-8',{fatal:true}).decode(b)}catch{t.lrc=new TextDecoder('windows-1256').decode(b)}state.delete(t.id);await save(t);strip();lyrics()};
  $('#px').append(pick)}
// شريط الكلمات فوق الصورة
$('#stage').insertAdjacentHTML('beforeend','<div id="lov" dir="auto" style="position:absolute;bottom:0;left:0;right:0;z-index:3;max-height:40%;overflow:auto;white-space:pre-line;text-align:center;font-size:18px;font-weight:700;padding:8px;background:#000b;border-top:1px solid var(--c);border-radius:12px" hidden></div>');
let shown=[];
function strip(){const o=$('#lov');shown=parse(cur?.lrc||'');o.hidden=S.strip===false||!shown.length;o.scrollTop=0;
  o.textContent=shown[0]?.at===null?shown.map(l=>l.text).join('\n'):'♪'}
v.addEventListener('timeupdate',()=>{if(!shown.length||shown[0].at===null)return;let i=-1;while(shown[i+1]&&shown[i+1].at<=v.currentTime)i++;
  const text=(shown[i]?.text||'♪')+'\n'+(shown[i+1]?.text||'');if($('#lov').textContent!==text)$('#lov').textContent=text});
v.addEventListener('loadedmetadata',async()=>{const t=cur;if(!t)return;strip();if(t.video||S.auto===false)return;await tags(t);search(t)});
let line;
v.addEventListener('timeupdate',()=>{const a=[...document.querySelectorAll('#lrc [data-at]')],n=a.filter(p=>+p.dataset.at<=v.currentTime).pop();a.forEach(p=>{p.style.color=p===n?'var(--c)':'';p.style.fontSize=p===n?'20px':''});if(n&&n!==line){line=n;n.scrollIntoView({block:'center',behavior:'smooth'})}});
v.addEventListener('loadstart',()=>{if($('#lrc')&&!$('#panel').hidden)lyrics()});
// النسخ الاحتياطي (من غير ملفات الأغاني نفسها)
function backup(){const names=Object.fromEntries(tracks.map(t=>[t.id,t.name]));
  return JSON.stringify({app:'mido',v:1,settings:S,playlists:JSON.parse(localStorage.getItem('mido-pls')||'[]').map(p=>({name:p.name,songs:p.ids.map(i=>names[i]).filter(Boolean)})),
    songs:tracks.map(t=>({name:t.name,fav:!!t.fav,last:t.last||0,plays:t.plays||0,lrc:t.lrc}))})}
async function restore(text){let d;try{d=JSON.parse(text);if(d.app!=='mido'||!Array.isArray(d.songs)||!d.playlists.every(p=>typeof p.name==='string'&&Array.isArray(p.songs)))throw 0}catch{return toast('ملف النسخة غير صالح')}
  open('تدمج النسخة مع بياناتك الحالية؟');
  add('أيوه ادمج',async()=>{const id=n=>tracks.find(t=>t.name===n)?.id;
    for(const s of d.songs){const t=tracks.find(t=>t.name===s.name);if(!t)continue;t.fav=t.fav||s.fav;t.last=Math.max(t.last||0,s.last||0);t.plays=Math.max(t.plays||0,s.plays||0);t.lrc=t.lrc||s.lrc;await save(t)}
    const pl=JSON.parse(localStorage.getItem('mido-pls')||'[]');
    for(const p of d.playlists){let x=pl.find(y=>y.name===p.name);if(!x)pl.push(x={id:crypto.randomUUID(),name:p.name,ids:[]});x.ids=[...new Set([...x.ids,...p.songs.map(id).filter(Boolean)])]}
    localStorage.setItem('mido-pls',JSON.stringify(pl));S.presets={...d.settings?.presets,...S.presets};keep();location.reload()})}
function backups(){open('النسخ الاحتياطي');
  add('تصدير',()=>{if(native){const a=document.createElement('textarea');a.value=backup();$('#px').append(a);a.select();return toast('انسخ النص واحفظه')}
    const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([backup()]));a.download='mido-backup.json';a.click()});
  const i=Object.assign(document.createElement('input'),{type:'file',accept:'.json,.txt'});i.onchange=async()=>restore(await i.files[0].text());$('#px').append(i)}
// الاختصارات
const acts={play:['تشغيل/إيقاف','Space',toggle],next:['التالية','Ctrl+ArrowRight',()=>{stopFade();step(1)}],prev:['السابقة','Ctrl+ArrowLeft',()=>{stopFade();step(-1)}],
  find:['البحث','Ctrl+KeyF',()=>$('#q').focus()],min:['تصغير','Ctrl+KeyM',()=>window.desk&&desk.win('min')],lrc:['الكلمات','Ctrl+KeyL',lyrics],eq:['الصوت','Ctrl+KeyS',sound]};
const combo=e=>(e.ctrlKey||e.metaKey?'Ctrl+':'')+(e.altKey?'Alt+':'')+(e.shiftKey?'Shift+':'')+e.code;
let learning;
document.onkeydown=e=>{
  if(learning){e.preventDefault();if(/^(Control|Shift|Alt|Meta)/.test(e.code))return;const c=combo(e);if(Object.entries(acts).some(([k,a])=>k!==learning&&(S.keys[k]||a[1])===c))return toast('الاختصار مستخدم');S.keys[learning]=c;learning=null;keep();return keys()}
  if(e.target.matches('textarea,select,input:not([type=range])'))return;
  const c=combo(e),hit=Object.entries(acts).find(([k,a])=>(S.keys[k]||a[1])===c);
  if(hit){e.preventDefault();hit[1][2]()}else if(c==='ArrowRight')seekTo(v.currentTime+5);else if(c==='ArrowLeft')seekTo(v.currentTime-5)};
function keys(){open('الاختصارات (دوس وبعدين اضغط الجديد)');for(const [k,a] of Object.entries(acts))add(a[0]+': '+(S.keys[k]||a[1]),()=>{learning=k;toast('اضغط الاختصار')})}
// قائمة المميزات
function menu(){learning=null;open('✨ المميزات');
  add('🧠 القائمة الذكية: '+(S.smart?'شغالة':'متوقفة'),()=>{S.smart=!S.smart;keep();menu()});
  if(S.smart)suggest().slice(0,3).forEach(t=>add('▶︎ '+t.name,()=>{queue=[t,...suggest().filter(x=>x!==t)];load(t);hide()}));
  add('🔋 MIDO Eco Mode: '+(S.eco?'شغال':'متوقف'),()=>{window.eco=S.eco=!S.eco;keep();calm();menu()});
  add('🎤 الكلمات',lyrics);add('🎚 تحسين الصوت',sound);
  add('🔀 Crossfade: '+(S.xf?S.xf+' ثواني':'متوقف'),()=>{S.xf={0:3,3:6,6:10,10:0}[S.xf]??0;keep();menu()});
  add('😴 مؤقت النوم',sleep);add('💾 نسخ احتياطي',backups);add('⌨ الاختصارات',keys);window.extra?.(add)}
$('#fav').insertAdjacentHTML('beforebegin','<button id="more" aria-label="المميزات" style="font-size:26px">✨</button>');$('#more').onclick=menu;
})();

// ===== المساعد والإحصائيات والأتمتة =====
(()=>{
const load_=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))||d}catch{return d}};
const log=load_('mido-log',{}),A=load_('mido-auto',{}),F=load_('mido-fx',{bal:0,norm:false,color:''});
const put=(k,o)=>localStorage.setItem(k,JSON.stringify(o));
const open=title=>{panel(`<h3>${title}</h3><div id="ax" dir="rtl"></div>`)};
const say=text=>{const p=document.createElement('p');p.textContent=text;p.dir='auto';$('#ax').append(p)};
const add=(text,fn)=>$('#ax').append(btn(text,text,fn));
const input=(type,value,fn,label)=>{const l=document.createElement('label'),i=document.createElement('input');l.style.display='block';l.textContent=label+' ';i.type=type;i.value=value;i.onchange=()=>fn(i.value);l.append(i);$('#ax').append(l);return i};
const day=(d=new Date())=>d.toLocaleDateString('en-CA');
// الإحصائيات
let last=0,pending=0;
v.addEventListener('timeupdate',()=>{const d=v.currentTime-last;last=v.currentTime;if(!cur||v.paused||d<=0||d>2)return;const x=log[day()]||={};x[cur.id]=(x[cur.id]||0)+d;if((pending+=d)>10){pending=0;put('mido-log',log)}});
v.addEventListener('pause',()=>put('mido-log',log));
function top(prefix,key){const sum={};for(const [d,x] of Object.entries(log))if(d.startsWith(prefix))for(const [id,s] of Object.entries(x)){const t=tracks.find(t=>t.id===id),k=t&&t[key];if(k)sum[k]=(sum[k]||0)+s}return Object.entries(sum).sort((a,b)=>b[1]-a[1]).slice(0,3)}
const total=prefix=>Math.round(Object.entries(log).filter(([d])=>d.startsWith(prefix)).reduce((n,[,x])=>n+Object.values(x).reduce((a,b)=>a+b,0),0)/60);
function stats(){open('الإحصائيات');for(const [n,p] of [['النهارده',day()],['الشهر',day().slice(0,7)],['السنة',day().slice(0,4)]]){say(`${n}: ${total(p)} دقيقة`);
  for(const [label,key] of [['أغاني','name'],['فنانين','artist'],['أنواع','genre']]){const r=top(p,key);if(r.length)say(label+': '+r.map(x=>x[0]).join('، '))}}
  add('تصدير',()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(log)]));a.download='mido-history.json';a.click()});
  add('مسح السجل',()=>{open('تمسح سجل الاستماع؟');add('أيوه امسح',async()=>{for(const k in log)delete log[k];put('mido-log',log);for(const t of tracks){t.last=0;t.plays=0;await save(t)}render();stats()})})}
// المساعد (أوامر محددة، من غير نموذج)
const n=s=>s.toLowerCase().replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي').trim();
const play=l=>{if(!l.length)return 'مالقيتش أغاني مناسبة';queue=l;load(l[0]);return 'بشغّل '+l[0].name};
const vol=d=>{const s=$('#vol');s.value=Math.max(0,Math.min(1,+s.value+d));s.dispatchEvent(new Event('input'));return 'الصوت '+Math.round(s.value*100)+'%'};
function run(raw){const q=n(raw).replace(/[\u064B-\u0652.,!?؟،]/g,'').trim(),has=r=>r.test(q);
  if(has(/^(وقف|ايقاف|اوقف|استني|pause|stop)/))return v.pause(),'وقفت';
  if(has(/^(كمل|استانف|resume)|^(شغل|play)$/))return toggle(),'تمام';
  if(has(/التالي|اللي بعد|غيرها|next/))return step(1),'التالية';
  if(has(/السابق|اللي قبل|previous/))return step(-1),'السابقة';
  if(has(/(علي|ارفع).*صوت|volume up/))return vol(.1);
  if(has(/(وطي|اخفض|قلل).*صوت|volume down/))return vol(-.1);
  if(has(/توفير|eco/))return window.eco=true,calm(),'شغلت وضع التوفير';
  if(has(/اكتر فنان|top artist/))return top('','artist')[0]?.[0]||'لسه مفيش بيانات كفاية';
  if(has(/اكتر اغني|top song/))return top('','name')[0]?.[0]||'لسه مفيش بيانات كفاية';
  if(has(/اخر اغني|last song/))return play(tracks.filter(t=>t.last&&t!==cur).sort((a,b)=>b.last-a.last));
  if(has(/قايمه|قائمه|playlist/)&&has(/مفضل|favou?rite/)){const l=tracks.filter(t=>t.fav);if(!l.length)return 'مفيش مفضلة';makeList('المفضلة',l.map(t=>t.id));return 'عملت قائمة المفضلة'}
  if(has(/قايمه|قائمه|playlist/)&&has(/ساعه|دقيق|hour|minute/)){const goal=(+q.match(/\d+/)?.[0]||1)*(has(/دقيق|minute/)?60:3600);let sum=0;const ids=[];
    for(const t of [...tracks].sort(()=>Math.random()-.5))if(t.dur&&sum<goal){ids.push(t.id);sum+=t.dur}
    if(!ids.length)return 'مفيش أغاني معروف مدتها';makeList(`قائمة ${Math.round(sum/60)} دقيقة`,ids);return `عملت قائمة ${Math.round(sum/60)} دقيقة`}
  const m=q.match(/^(?:شغل|play|دور علي|ابحث عن)\s+(?:لي\s+)?(?:اغاني\s+|اغنيه\s+|قايمه\s+|playlist\s+)?(.+)/);
  if(m){const list=lists().find(p=>n(p.name)===m[1]);return play(list?list.ids.map(i=>tracks.find(t=>t.id===i)).filter(Boolean):tracks.filter(t=>n([t.name,t.artist,t.album,t.genre].join(' ')).includes(m[1])))}
  return 'مافهمتش. جرّب: شغل + اسم، وقف، التالي، علي الصوت، اعمل قائمة مدتها ساعة'}
const chat=[];
function ai(){open('MIDO Assistant');chat.slice(-6).forEach(say);const i=input('text','',()=>{},'اكتب أمرك');i.dir='auto';i.onkeydown=e=>{if(e.key!=='Enter'||!i.value.trim())return;handle(i.value)};i.focus();extras()}
// نموذج محلي (Ollama) + أوامر صوتية (Whisper)
const M=load_('mido-ai',{model:''}),OL='http://localhost:11434/api/';
const post=(path,body)=>fetch(OL+path,{method:'POST',body:JSON.stringify(body),signal:AbortSignal.timeout(90000)}).then(r=>{if(!r.ok)throw 0;return r.json()});
let note='';
async function handle(text){let out=run(text);
  if(out.startsWith('مافهمتش')&&M.model){note='النموذج بيفكر…';ai();
    try{const r=await post('chat',{model:M.model,stream:false,format:'json',messages:[{role:'system',content:'حوّل طلب المستخدم لأمر واحد من دول بالظبط ورد JSON بالشكل {"command":"..."}: "وقف"، "كمل"، "التالي"، "السابق"، "علي الصوت"، "وطي الصوت"، "شغل <اسم أغنية أو فنان أو نوع>"، "آخر أغنية"، "أكتر فنان"، "أكتر أغنية"، "اعمل قائمة المفضلة"، "اعمل قائمة مدتها <رقم> دقيقة"، "توفير الطاقة". لو الطلب مش منهم رد {"command":""}.'},{role:'user',content:(chat.length?'الكلام اللي فات: '+chat.slice(-4).join(' | ')+'\n':'')+'الطلب: '+text}]});
      const c=JSON.parse(r.message.content).command;if(typeof c==='string'&&c)out=run(c)}
    catch{out='تعذّر الاتصال بالنموذج، اتأكد إن Ollama شغال'}}
  note='';chat.push(text,'← '+out);if($('#ax')&&!$('#panel').hidden)ai();else toast(out)}
function extras(){if(note)say(note);
  add(rec?'⏹ خلصت كلام':'🎙 اتكلم',listen);
  add('النموذج: '+(M.model||'متوقف'),async()=>{if(M.model){post('generate',{model:M.model,keep_alive:0}).catch(()=>{});M.model='';put('mido-ai',M);return ai()}
    try{const models=(await(await fetch(OL+'tags')).json()).models.map(m=>m.name);if(!models.length)throw 0;open('اختار النموذج');models.forEach(name=>add(name,()=>{M.model=name;put('mido-ai',M);ai()}))}
    catch{toast('ثبّت Ollama ونزّل نموذج الأول')}})}
let worker,rec,stopT;
function voice(){if(worker)return worker;
  const src=`import {pipeline} from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.6';let p;
onmessage=async e=>{try{p||=pipeline('automatic-speech-recognition','Xenova/whisper-base',{dtype:'q8'});const r=await(await p)(e.data,{language:'arabic',task:'transcribe'});postMessage({text:r.text})}catch(x){p=null;postMessage({error:1})}}`;
  worker=new Worker(URL.createObjectURL(new Blob([src],{type:'text/javascript'})),{type:'module'});
  const fail=()=>{note='';toast('تعذّر تشغيل نموذج الصوت (أول مرة محتاجة نت)');worker?.terminate();worker=null};
  worker.onerror=fail;worker.onmessage=e=>{if(e.data.error)return fail();note='';const t=e.data.text.trim();t?handle(t):toast('ماسمعتش حاجة')};return worker}
async function listen(){if(rec)return rec.stop();
  let stream;try{stream=await navigator.mediaDevices.getUserMedia({audio:true})}catch{return toast('مش قادر أفتح الميكروفون')}
  const was=!v.paused,parts=[];v.pause();rec=new MediaRecorder(stream);rec.ondataavailable=e=>parts.push(e.data);
  rec.onstop=async()=>{clearTimeout(stopT);rec=null;stream.getTracks().forEach(t=>t.stop());if(was)v.play();
    try{const c=new AudioContext({sampleRate:16000}),a=(await c.decodeAudioData(await new Blob(parts).arrayBuffer())).getChannelData(0).slice();c.close();note='بحوّل الصوت لكلام…';if($('#ax'))ai();voice().postMessage(a,[a.buffer])}catch{toast('تعذّر قراءة التسجيل')}};
  rec.start();stopT=setTimeout(()=>rec?.stop(),6000);ai()}
// الصوت: توازن وضغط مستوى
let pan,comp;
const apply=()=>{if(!pan)return;pan.pan.value=F.bal;comp.threshold.value=F.norm?-24:0;comp.ratio.value=F.norm?4:1;comp.knee.value=F.norm?30:0};
window.fx=()=>{comp=ac.createDynamicsCompressor();pan=ac.createStereoPanner();apply();return[comp,pan]};
const paint=()=>F.color?document.documentElement.style.setProperty('--c',F.color):document.documentElement.style.removeProperty('--c');
paint();
function studio(){open('الصوت والشكل');const r=input('range',0,x=>{F.bal=+x;put('mido-fx',F);apply()},'التوازن (يسار/يمين)');Object.assign(r,{min:-1,max:1,step:.1,value:F.bal});
  add('موازنة مستوى الصوت: '+(F.norm?'شغالة':'متوقفة'),()=>{F.norm=!F.norm;put('mido-fx',F);apply();studio()});
  input('color',F.color||'#0a84ff',x=>{F.color=x;put('mido-fx',F);paint()},'لون الإضاءة');
  add('اللون الافتراضي',()=>{F.color='';put('mido-fx',F);theme('blue');paint()})}
// الأتمتة
let fired='';
const tick=()=>{const t=new Date().toTimeString().slice(0,5),key=day()+t;if(fired!==key){if(t===A.start){fired=key;if(v.paused)toggle()}if(t===A.stop){fired=key;v.pause()}}};
setInterval(tick,20000);
navigator.getBattery?.().then(b=>{const f=()=>{if(A.eco&&!b.charging){window.eco=true;calm()}};b.onchargingchange=f;f()});
setTimeout(()=>{const p=lists().find(p=>p.name===A.list);if(p)play(p.ids.map(i=>tracks.find(t=>t.id===i)).filter(Boolean))},2500);
function auto(){open('الأتمتة (والبرنامج مفتوح)');const set=k=>x=>{A[k]=x;put('mido-auto',A)};
  input('time',A.start||'',set('start'),'شغّل الساعة');input('time',A.stop||'',set('stop'),'وقّف الساعة');
  input('text',A.list||'',set('list'),'بلاي ليست عند الفتح (اسمها)');
  add('Eco على البطارية: '+(A.eco?'شغال':'متوقف'),()=>{set('eco')(!A.eco);auto()})}
// مراقب الموارد (أرقام حقيقية من Electron)
let mon;
function monitor(){open('Resource Monitor');const box=document.createElement('p');box.id='mon';box.dir='ltr';box.style.whiteSpace='pre';$('#ax').append(box);clearInterval(mon);
  const read=async()=>{if(!$('#mon')||$('#panel').hidden)return clearInterval(mon);
    if(!window.desk?.stats){box.textContent='متاح في نسخة ويندوز المتثبتة بس';return}
    const r=await desk.stats();box.textContent=r.map(([k,m,c])=>`${k}: ${Math.round(m/1024)} MB, CPU ${c.toFixed(1)}%`).join('\n')+`\nRAM total: ${Math.round(r.reduce((a,x)=>a+x[1],0)/1024)} MB\nAudio: ${ac?.state||'idle'}`};
  read();mon=setInterval(read,2000)}
window.extra=more=>{more('🤖 المساعد',ai);more('📊 الإحصائيات',stats);more('🎛 الصوت والشكل',studio);more('⚡ الأتمتة',auto);more('🖥 الموارد',monitor)};
})();
