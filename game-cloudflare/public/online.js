const $=id=>document.getElementById(id);
const NET_KEYS=['KeyW','KeyA','KeyS','KeyD','KeyJ','KeyK','KeyL','KeyU','KeyI','KeyO'];
let roomOpen=false, soloP1=null, soloP2=null, onlineSeat=0, session=null, stream=null, roomState=null, seq=0, netKeys={}, lastUI='', busy=false, latestFrame=-1;
const statuses=(msg)=>$('net-status').textContent=msg;
const localReady=()=>!!roomState?.players[onlineSeat]?.ready;
const names=id=>CHARS[id]?.name||'等待玩家';
for(const id of CHAR_IDS){const opt=new Option(CHARS[id].name,id);$('online-char').add(opt);}
function setKey(k,on){
 if(!NET_KEYS.includes(k))return;
 if(gameMode==='online'){
  if(!!netKeys[k]===on)return;
  if(on)netKeys[k]=true;else delete netKeys[k];sendInput();
 }else{
  if(on&&!keys[k]&&p1&&(k==='KeyA'||k==='KeyD')){const n=performance.now();if(n-(lastTap[k]||-10000)<240)p1.running=true;lastTap[k]=n;}
  keys[k]=on;if(!on&&p1&&!keys.KeyA&&!keys.KeyD)p1.running=false;
 }
}
function clearKeys(){for(const k of NET_KEYS)setKey(k,false);}
function sendInput(){if(session&&gameMode==='online'&&stream?.readyState===WebSocket.OPEN)stream.send(JSON.stringify({type:'input',keys:{...netKeys},seq:++seq}));}
setInterval(()=>{if(gameMode==='online')sendInput();},250);
async function api(action,data={},withSession=true){const r=await fetch('/api/'+action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...data,...(withSession&&session?{code:session.code,token:session.token}:{})})});const j=await r.json();if(!r.ok)throw Error(j.error||'連線失敗');return j;}
function showRoom(){clearKeys();soloP1=p1Id;soloP2=p2Id;goTitle();roomOpen=true;$('online-char').value=p1Id;statuses('建立新房間，或輸入朋友的 6 位代碼。');}
async function connect(action){
 if(busy||session)return;
 busy=true;try{initAudio();const char=$('online-char').value,code=$('room-code').value.trim();if(action==='join'&&!/^\d{6}$/.test(code))throw Error('請輸入 6 位房間代碼');
 session=await api(action,{char,code},false);onlineSeat=session.seat;roomState=session.room;seq=0;latestFrame=-1;roomOpen=true;
 openSocket();
 updateRoom();
 }catch(e){statuses(e.message);}finally{busy=false;}
}
let retryTimer=null,retryCount=0;
function openSocket(){
 if(!session)return;clearTimeout(retryTimer);
 const url=new URL('/api/stream',location.href);url.protocol=location.protocol==='https:'?'wss:':'ws:';url.searchParams.set('code',session.code);url.searchParams.set('token',session.token);
 const socket=new WebSocket(url.href);stream=socket;
 socket.onopen=()=>{if(stream!==socket)return;retryCount=0;};
 socket.onmessage=e=>{
  if(stream!==socket)return;let msg;try{msg=JSON.parse(e.data);}catch{return;}
  if(msg.type==='room'){
   roomState=msg.data;
   if(roomState.phase==='lobby'&&gameMode==='online'){clearKeys();goTitle();roomOpen=true;}
   statuses(roomState.players.every(p=>p?.connected)?'兩位玩家已連線，請各自準備。':'等待另一位玩家連線…');updateRoom();
  }
  if(msg.type==='start')startOnline(msg.data);
  if(msg.type==='state'&&gameMode==='online')applyState(msg.data);
  if(msg.type==='closed'){leaveOnline(false);statuses('房間已結束。');}
 };
 socket.onclose=()=>{
  if(stream!==socket||!session)return;
  statuses('連線中斷，正在重連…');if(gameMode==='online')$('mobile-hint').textContent='連線中斷，正在重連…';
  if(++retryCount>5){leaveOnline(false);statuses('房間已結束，請重新建立或加入。');return;}
  retryTimer=setTimeout(openSocket,1200);
 };
}
function updateRoom(){
 if(!session)return;
 $('room-display').textContent='房間 '+session.code;
 $('players').textContent=roomState.players.map((p,i)=>'P'+(i+1)+(i===onlineSeat?'（你）':'')+'：'+(p?names(p.char)+' · '+(p.connected?(p.ready?'已準備':'已連線'):'等待連線'):'等待玩家')).join('\n');
 $('ready-room').textContent=localReady()?'取消準備':'準備開打';$('online-char').disabled=roomState.phase==='fight';
}
function startOnline(s){clearKeys();gameMode='online';screen='fight';stageBgKey='harbour';showChrome(false);latestFrame=-1;netKeys={};p1Id=s.p1.id;p2Id=s.p2.id;applyState(s);sendInput();}
function applyState(s){
 if(s.frame<latestFrame)return;latestFrame=s.frame;
 p1=Object.assign(new Fighter(s.p1.id,false,240,1,false),s.p1);
 p2=Object.assign(new Fighter(s.p2.id,false,760,-1,false),s.p2);
 projectiles=s.projectiles;particles=s.particles;floatingTexts=s.floatingTexts;cutIn=s.cutIn;shakeTime=s.shakeTime;shakeMag=s.shakeMag;
 for(const k of s.sounds||[])sfx[k]?.();
}
function leaveOnline(notify=true){clearKeys();const old=session;session=null;clearTimeout(retryTimer);retryCount=0;stream?.close();stream=null;roomState=null;netKeys={};goTitle();roomOpen=true;if(soloP1){p1Id=soloP1;p2Id=soloP2;syncCharButtons();updateSkillHints();} $('online-char').disabled=false;if(notify&&old)api('leave',{code:old.code,token:old.token},false).catch(()=>{});statuses('已離開房間。');}
async function ready(){if(!session)return;try{await api('ready',{char:$('online-char').value,ready:!localReady()});}catch(e){statuses(e.message);}}
function setup(mode){clearKeys();roomOpen=false;gameMode=mode;screen=mode==='duel'?'duelSetup':'campaignSetup';showChrome(true,mode!=='duel');updateSkillHints();}
function press(code){window.dispatchEvent(new KeyboardEvent('keydown',{code,bubbles:true}));window.dispatchEvent(new KeyboardEvent('keyup',{code,bubbles:true}));}
$('solo').onclick=()=>{initAudio();setup('duel');};$('campaign').onclick=()=>{initAudio();setup('campaign');};$('online').onclick=()=>{initAudio();showRoom();};
$('start-game').onclick=()=>{initAudio();if(screen==='duelSetup')startDuelFight();else if(screen==='campaignSetup')startCampaign();};
$('again').onclick=()=>{if(gameMode==='online'){ready();return;}if(screen==='clear')goTitle();else if(gameMode==='duel')resetGame();else press('Enter');};
$('back').onclick=()=>{clearKeys();if(session){leaveOnline();roomOpen=false;}else{goTitle();roomOpen=false;}};
$('create-room').onclick=()=>connect('create');$('join-room').onclick=()=>connect('join');$('leave-room').onclick=()=>leaveOnline();$('close-room').onclick=()=>{if(session)leaveOnline();roomOpen=false;};
$('ready-room').onclick=ready;
$('online-char').onchange=()=>{if(session)api('select',{char:$('online-char').value}).catch(e=>statuses(e.message));};
$('copy-room').onclick=async()=>{if(!session)return;const u=new URL(location.href);u.searchParams.set('room',session.code);try{await navigator.clipboard.writeText(u.href);statuses('已複製邀請連結。');}catch{statuses('邀請連結：'+u.href);}};
for(const b of document.querySelectorAll('[data-key]')){
 const k=b.dataset.key;
 b.addEventListener('pointerdown',e=>{e.preventDefault();initAudio();b.setPointerCapture(e.pointerId);b.classList.add('pressed');setKey(k,true);});
 for(const type of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(type,e=>{b.classList.remove('pressed');setKey(k,false);});
}
window.addEventListener('blur',clearKeys);document.addEventListener('visibilitychange',()=>{if(document.hidden)clearKeys();});
window.addEventListener('pagehide',()=>{if(session)navigator.sendBeacon('/api/leave',JSON.stringify({code:session.code,token:session.token}));});
function syncUI(){
 const fighting=screen==='fight', ended=fighting&&p1&&p2&&(p1.state==='ko'||p2.state==='ko');
 const onlineMode=gameMode==='online';
 const signature=[screen,gameMode,roomOpen,!!session,ended,roomState?.phase,roomState?.players.map(p=>p?.connected).join(','),localReady()].join('|');
 if(signature===lastUI)return;lastUI=signature;
 $('lobby-buttons').hidden=roomOpen||!['title','mode'].includes(screen);
 $('room-panel').hidden=!roomOpen||fighting;
 $('room-info').hidden=!session;
 $('create-room').disabled=$('join-room').disabled=!!session;
 $('game-actions').hidden=(!fighting&&!['duelSetup','campaignSetup','clear'].includes(screen));
 $('start-game').hidden=!['duelSetup','campaignSetup'].includes(screen);
 $('again').hidden=!(ended||screen==='clear');
 $('again').textContent=onlineMode?(localReady()?'取消準備':'再戰（雙方確認）'):gameMode==='campaign'?'繼續／重試':'再戰';
 $('touch-pad').hidden=!fighting||!!ended;
 if(onlineMode&&fighting){
  const fighter=onlineSeat===0?p1:p2;
  $('mobile-hint').textContent='你係 P'+(onlineSeat+1)+' · '+fighter.name+' ｜ '+(roomState?.players.every(p=>p?.connected)?'好友即時對戰':'等待重連');
 } else $('mobile-hint').textContent='手機建議橫向遊玩 · 電腦使用 WASD / JKL / UIO';
 if(session)updateRoom();
}
const invite=new URLSearchParams(location.search).get('room');
if(invite&&/^\d{6}$/.test(invite)){showRoom();$('room-code').value=invite;statuses('已填入邀請代碼，選擇角色後加入。');}
