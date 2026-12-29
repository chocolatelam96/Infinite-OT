import {createMatch} from './engine.mjs';
const chars=['cat','panda','alpaca','lobster','lion','chameleon'];
const keys=['KeyW','KeyA','KeyS','KeyD','KeyJ','KeyK','KeyL','KeyU','KeyI','KeyO'];
const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
const err=(error,status=400)=>json({error},status);
const randomToken=()=>Array.from(crypto.getRandomValues(new Uint8Array(24)),x=>x.toString(16).padStart(2,'0')).join('');
const newCode=()=>String(100000+crypto.getRandomValues(new Uint32Array(1))[0]%900000);
async function read(request){const raw=await request.text();if(raw.length>2048)throw Error('資料過大');return JSON.parse(raw||'{}');}
function player(char){return {char,token:randomToken(),ready:false,socket:null,lastSeen:Date.now(),seq:-1,lastInput:0};}
function validOrigin(request){const o=request.headers.get('Origin');return !o||o===new URL(request.url).origin;}
export default {
 async fetch(request,env){
  const u=new URL(request.url),action=u.pathname.slice(5);
  if(u.pathname==='/health')return json({ok:true});
  if(!u.pathname.startsWith('/api/'))return env.ASSETS.fetch(request);
  if(!validOrigin(request))return err('來源不符',403);
  try{
   if(action==='stream'){
    if(request.headers.get('Upgrade')?.toLowerCase()!=='websocket')return err('需要 WebSocket',426);
    const code=u.searchParams.get('code');if(!/^\d{6}$/.test(code||''))return err('房間不存在',404);
    return env.ROOMS.get(env.ROOMS.idFromName(code)).fetch(request);
   }
   if(request.method!=='POST')return err('方法錯誤',405);
   const b=await read(request);
   if(action==='create'){
    if(!chars.includes(b.char))return err('角色無效');
    for(let i=0;i<5;i++){
     const code=newCode(),stub=env.ROOMS.get(env.ROOMS.idFromName(code));
     const r=await stub.fetch(new Request(u.origin+'/api/create',{method:'POST',body:JSON.stringify({char:b.char,code})}));
     if(r.status!==409)return r;
    }
    return err('房間繁忙，請重試',503);
   }
   if(!/^\d{6}$/.test(String(b.code||'')))return err('房間不存在',404);
   if(!['join','ready','select','leave'].includes(action))return err('操作不存在',404);
   return env.ROOMS.get(env.ROOMS.idFromName(String(b.code))).fetch(new Request(request.url,{method:'POST',body:JSON.stringify(b)}));
  }catch{return err('請求無效');}
 }
};
// Each six-digit code has one isolated authoritative game engine.
export class GameRoom {
 constructor(ctx,env){this.ctx=ctx;this.env=env;this.room=null;this.timer=null;this.housekeeping=null;this.tick=0;}
 info(){const r=this.room;return {code:r.code,phase:r.phase,players:r.players.map(p=>p?{char:p.char,ready:p.ready,connected:!!p.socket}:null)};}
 send(socket,type,data){try{if(socket?.readyState===1)socket.send(JSON.stringify({type,data}));}catch{}}
 broadcast(type,data){if(!this.room)return;for(const p of this.room.players)this.send(p?.socket,type,data);}
 roomEvent(){if(this.room)this.broadcast('room',this.info());}
 auth(token){if(!/^[a-f0-9]{48}$/.test(token||''))return -1;return this.room?.players.findIndex(p=>p?.token===token)??-1;}
 cleanup(){clearInterval(this.timer);this.timer=null;clearInterval(this.housekeeping);this.housekeeping=null;const r=this.room;this.room=null;if(r)for(const p of r.players){this.send(p?.socket,'closed',{message:'房間已結束'});try{p?.socket?.close(1000,'room closed');}catch{}}}
 touch(){if(this.room)this.room.lastActivity=Date.now();}
 watch(){if(this.housekeeping)return;this.housekeeping=setInterval(()=>this.expire(),5000);}
 expire(){const r=this.room;if(!r)return;const now=Date.now(),[a,b]=r.players;
  if((!a.socket&&now-a.lastSeen>30000)||(r.phase!=='fight'&&now-r.lastActivity>20*60000)){this.cleanup();return;}
  if(b&&!b.socket&&now-b.lastSeen>30000){r.players[1]=null;this.stopMatch();a.ready=false;this.roomEvent();}
 }
 stopMatch(){if(!this.room)return;clearInterval(this.timer);this.timer=null;this.room.phase='lobby';this.room.match=null;this.room.players.forEach(p=>{if(p)p.ready=false;});this.touch();}
 start(){const r=this.room;if(!r?.players.every(p=>p?.ready&&p.socket))return;
  clearInterval(this.timer);r.match=createMatch(...r.players.map(p=>p.char));r.phase='fight';r.players.forEach(p=>{p.ready=false;p.lastInput=Date.now();});
  this.tick=0;this.roomEvent();this.broadcast('start',r.match.snapshot());this.timer=setInterval(()=>this.step(),1000/60);this.touch();
 }
 step(){const r=this.room;if(!r||r.phase!=='fight'||!r.match){clearInterval(this.timer);this.timer=null;return;}
  const now=Date.now();for(let i=0;i<2;i++){const p=r.players[i];if(!p?.socket||now-p.lastInput>1200)r.match.input(i,{});}
  if(!r.players.every(p=>p?.socket))return;
  r.match.step();if(++this.tick%2!==0)return;
  const s=r.match.snapshot();if(s.p1.state==='ko'||s.p2.state==='ko'){r.phase='ended';clearInterval(this.timer);this.timer=null;this.touch();this.roomEvent();}
  this.broadcast('state',s);
 }
 input(seat,b){const r=this.room,p=r?.players[seat];if(!p||r.phase!=='fight'||!r.match||!Number.isSafeInteger(b.seq)||b.seq<=p.seq)return;
  p.seq=b.seq;const safe={};for(const k of keys)if(b.keys?.[k]===true)safe[k]=true;r.match.input(seat,safe);p.lastInput=Date.now();p.lastSeen=Date.now();
 }
 attach(seat,server){const p=this.room.players[seat],old=p.socket;p.socket=server;server.accept();if(old)try{old.close(1000,'replaced');}catch{}
  p.lastSeen=Date.now();p.ready=false;this.touch();
  const disconnected=()=>{if(this.room?.players[seat]!==p||p.socket!==server)return;p.socket=null;p.ready=false;p.lastSeen=Date.now();this.room.match?.input(seat,{});this.roomEvent();};
  server.addEventListener('message',e=>{try{if(typeof e.data!=='string'||e.data.length>2048||p.socket!==server)return;const b=JSON.parse(e.data);if(b.type==='input')this.input(seat,b);}catch{}});
  server.addEventListener('close',disconnected);server.addEventListener('error',disconnected);
  this.roomEvent();if(this.room.match)this.send(server,'start',this.room.match.snapshot());
 }
 async fetch(request){
  const u=new URL(request.url),action=u.pathname.slice(5);
  try{
   if(action==='stream'){
    const seat=this.auth(u.searchParams.get('token'));if(seat<0)return err('房間已結束',404);
    const pair=new WebSocketPair();this.attach(seat,pair[1]);return new Response(null,{status:101,webSocket:pair[0]});
   }
   const b=await read(request);
   if(action==='create'){
    if(this.room)return err('房號已使用',409);
    if(!chars.includes(b.char))return err('角色無效');
    this.room={code:b.code,players:[player(b.char),null],phase:'lobby',match:null,lastActivity:Date.now()};this.watch();
    return json({code:b.code,seat:0,token:this.room.players[0].token,room:this.info()});
   }
   if(!this.room)return err('房間不存在',404);
   const r=this.room;
   if(action==='join'){
    if(!chars.includes(b.char))return err('角色無效');
    if(r.players[1]||r.phase!=='lobby')return err('房間已滿',409);
    r.players[1]=player(b.char);this.touch();this.roomEvent();return json({code:r.code,seat:1,token:r.players[1].token,room:this.info()});
   }
   const seat=this.auth(b.token);if(seat<0)return err('房間身份無效',403);
   const p=r.players[seat];p.lastSeen=Date.now();this.touch();
   if(action==='ready'||action==='select'){
    if(!['lobby','ended'].includes(r.phase))return err('對戰進行中',409);
    if(!chars.includes(b.char))return err('角色無效');
    p.char=b.char;p.ready=action==='ready'&&b.ready===true;this.roomEvent();if(action==='ready')this.start();return json({ok:true});
   }
   if(action==='leave'){
    if(seat===0)this.cleanup();
    else{r.players[1]=null;this.send(p.socket,'closed',{message:'已離開'});try{p.socket?.close(1000,'left');}catch{}this.stopMatch();r.players[0].ready=false;this.roomEvent();}
    return json({ok:true});
   }
   return err('操作不存在',404);
  }catch{return err('請求無效');}
 }
}
