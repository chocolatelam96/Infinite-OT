import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import worker,{GameRoom} from './worker.mjs';
const origin='https://test.workers.dev';
const post=(action,data)=>new Request(origin+'/api/'+action,{method:'POST',headers:{Origin:origin},body:JSON.stringify(data)});
class Socket {
 constructor(){this.readyState=0;this.events=[];this.handlers={};}
 accept(){this.readyState=1;}
 send(data){this.events.push(JSON.parse(data));}
 addEventListener(type,fn){(this.handlers[type]??=[]).push(fn);}
 receive(data){for(const fn of this.handlers.message||[])fn({data:JSON.stringify(data)});}
 close(){this.readyState=3;for(const fn of this.handlers.close||[])fn();}
}
test('Cloudflare router and room engine: 2 clients, ready, movement, damage, authentication, leave',async()=>{
 const objects=new Map(),env={ROOMS:{idFromName:n=>n,get:n=>{if(!objects.has(n))objects.set(n,new GameRoom({},{}));return objects.get(n);}}};
 const api=async(action,data)=>{const r=await worker.fetch(post(action,data),env);return {status:r.status,...await r.json()};};
 try{
 const a=await api('create',{char:'cat'});assert.equal(a.status,200);assert.match(a.code,/^\d{6}$/);
 const r=objects.get(a.code),sa=new Socket();r.attach(0,sa);
 const b=await api('join',{code:a.code,char:'lobster'});assert.equal(b.status,200);
 const sb=new Socket();r.attach(1,sb);assert.equal((await api('join',{code:a.code,char:'lion'})).status,409);
 assert.equal((await api('ready',{code:a.code,token:'0'.repeat(48),char:'cat',ready:true})).status,403);
 await api('ready',{...a,char:'cat',ready:true});await api('ready',{...b,char:'lobster',ready:true});
 assert.ok(sa.events.some(e=>e.type==='start'));assert.ok(sb.events.some(e=>e.type==='start'));
 clearInterval(r.timer);r.timer=null;
 sa.receive({type:'input',seq:1,keys:{KeyD:true}});
 for(let i=0;i<40;i++)r.step();
 sa.receive({type:'input',seq:2,keys:{}});
 let x=sa.events.filter(e=>e.type==='state').at(-1).data, y=sb.events.filter(e=>e.type==='state').at(-1).data;
 assert.ok(x.p1.x>400);assert.deepEqual(x,y);
 sa.receive({type:'input',seq:3,keys:{KeyU:true}});
 for(let i=0;i<60;i++)r.step();
 x=sa.events.filter(e=>e.type==='state').at(-1).data;y=sb.events.filter(e=>e.type==='state').at(-1).data;
 assert.ok(x.p2.hp<750);assert.deepEqual(x,y);
 console.log('same frame',x.frame,'P2 HP',x.p2.hp);
 await api('leave',b);assert.equal(r.room.phase,'lobby');assert.equal(r.room.players[1],null);
 await api('leave',a);assert.equal(r.room,null);
 }finally{for(const o of objects.values())o.cleanup();}
});
test('original game and frontend assets / JS syntax',()=>{
 const html=readFileSync(new URL('./public/index.html',import.meta.url),'utf8');
 for(const m of html.matchAll(/<script>([\s\S]*?)<\/script>/g))new Function(m[1]);
 new Function(readFileSync(new URL('./public/online.js',import.meta.url),'utf8'));
 assert.equal((html.match(/data:image\//g)||[]).length,90);
});
