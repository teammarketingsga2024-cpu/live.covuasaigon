import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createApp} from '../web/server.mjs';
import {MemoryStore,DEMO_EVENT} from '../web/store.mjs';
const ticket='http://192.168.1.166:8787/pair/'+'a'.repeat(32);
const status=(cams)=>({version:'3.1',lanUrl:'http://192.168.1.166:8787',cameras:cams.map(c=>({active:false,...c,srtPort:9000+c.id}))});

test('V3.1 exact QR command, dedupe, two cameras, role isolation, consumed/expired/replaced keys',async()=>{
 const store=new MemoryStore(),server=createApp({store,demo:true});await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const base='http://127.0.0.1:'+server.address().port,ev='/api/events/'+DEMO_EVENT,ag='/api/agent/'+DEMO_EVENT;
 const req=async(p,method='GET',body,auth,expected=200)=>{const r=await fetch(base+p,{method,headers:{Origin:base,...(body!==undefined?{'Content-Type':'application/json'}:{}),...(auth?.startsWith('cvsg_session=')?{Cookie:auth}:auth?{Authorization:'Bearer '+auth}:{})},...(body!==undefined?{body:JSON.stringify(body)}:{})});assert.equal(r.status,expected,p+' '+r.status);const v=r.headers.get('content-type')?.includes('json')?await r.json():await r.text();return typeof v==='string'?v:{...v,cookie:r.headers.get('set-cookie')?.split(';')[0]}};
 try{
 const login=async email=>(await req('/api/login','POST',{email,password:store.password})).cookie,admin=await login('admin@example.test'),parent=await login('parent@example.test'),operator=await login('operator@example.test');
 assert.equal((await req('/api/health')).version,'4.2.0');
 const create=async(id,expected=201,auth=admin)=>req(ev+'/commands','POST',{action:'pair',camera:id},auth,expected);
 await create(1,409);const token=(await req(ev+'/agent','POST',{slot:1},admin)).token;
 const sync=(cams)=>req(ag+'/sync','POST',{status:status(cams)},token),cams=[{id:1},{id:2},{id:3,test:true}];await sync(cams);
 await create(3,409);await create(4,409);await create(1,403,parent);
 const a=(await create(1)).command,b=(await create(2)).command;assert.notEqual(a.id,b.id);assert.equal((await create(1)).command.id,a.id);
 const get=(id,auth=admin,expected=200)=>req(ev+'/commands/'+id,'GET',undefined,auth,expected),qr=(id,auth=admin,expected=200)=>req(ev+'/qr/'+id,'GET',undefined,auth,expected);
 assert.equal((await get(a.id)).command.state,'queued');assert.equal((await get(b.id,operator)).command.camera,2);await get(a.id,parent,403);await qr(a.id,parent,403);await qr(a.id,admin,404);
 const claimed=await sync(cams);assert.equal(claimed.commands.length,2);assert.equal((await get(a.id)).command.state,'claimed');assert.equal((await create(1)).command.id,a.id);
 const exp=Date.now()+299000,ack=(id,body)=>req(ag+'/ack','POST',{id,state:'done',...body},token);
 await ack(a.id,{url:ticket,exp});await ack(b.id,{url:'https://example.com/invalid',exp});assert.equal((await get(b.id)).command.state,'failed');
 const av=await get(a.id);assert.equal(av.command.result.url,ticket);assert.equal(av.cameraStatus.srtPort,9001);assert.equal(av.agent.online,true);assert(Number.isFinite(av.serverNow));assert.match(await qr(a.id),/<svg/);await qr(b.id,admin,404);
 await sync([{id:1,pair:{id:a.id,state:'redeemed',expiresAt:exp}},{id:2}]);assert.equal((await get(a.id)).cameraStatus.pair.state,'redeemed');await qr(a.id,admin,410);
 const newer=(await create(1)).command;await sync([{id:1},{id:2}]);const exp2=Date.now()+300000;await ack(newer.id,{url:ticket.replace(/a{32}$/,'b'.repeat(32)),exp:exp2});await sync([{id:1,pair:{id:newer.id,state:'issued',expiresAt:exp2}},{id:2}]);await qr(a.id,admin,410);assert.match(await qr(newer.id),/<svg/);
 await store.patch('commands',{id:newer.id},{result:{url:ticket,exp:Date.now()-1}});const ex=await get(newer.id);assert.equal(ex.command.result.url,undefined);assert.equal(ex.command.result.message,'QR hết hạn');await qr(newer.id,admin,404);
 const pending=(await create(2)).command;await store.patch('commands',{id:pending.id},{expires_at:new Date(Date.now()-1000).toISOString()});assert.equal((await get(pending.id)).command.state,'expired');
 await store.patch('agents',{event_id:DEMO_EVENT,slot:1},{last_seen:new Date(Date.now()-30000).toISOString()});assert.equal((await get(a.id)).agent.online,false);await create(1,409);await req(ev+'/agent','POST',{slot:1},admin);await get(a.id,admin,409);await qr(a.id,admin,404);
 }finally{await new Promise(r=>server.close(r))}
});
