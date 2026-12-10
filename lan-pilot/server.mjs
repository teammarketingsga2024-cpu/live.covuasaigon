import http from 'node:http';
import os from 'node:os';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {spawn,spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import QRCode from './vendor/QRCode/index.js';
import QRErrorCorrectLevel from './vendor/QRCode/QRErrorCorrectLevel.js';
import {RelayBank} from './relay.mjs';
import {startBridge} from './cloud-bridge.mjs';
import {larixConfig,receiverEvent,receiverMessages,publicReceiver,udpOwner} from './camera-connect.mjs';

// Internal engineering pilot, never a public service. No real child data.
const root=path.dirname(fileURLToPath(import.meta.url));
const isPrivate=ip=>/^127\./.test(ip)||/^10\./.test(ip)||/^192\.168\./.test(ip)||/^172\.(1[6-9]|2\d|3[01])\./.test(ip);
const ips=Object.entries(os.networkInterfaces()).flatMap(([name,addrs])=>(addrs||[]).filter(a=>a.family==='IPv4'&&!a.internal&&isPrivate(a.address)).map(a=>({name,address:a.address})));
const bind=process.env.CVSG_IP||'127.0.0.1';
if(bind!=='127.0.0.1'&&!ips.some(a=>a.address===bind)){console.error('CVSG_IP must be an assigned private IPv4 address. Available:',ips);process.exit(1)}
const slot=Number(process.env.CVSG_AGENT_SLOT||1),count=Number(process.env.CVSG_CAMERA_COUNT||4);
if(!Number.isInteger(slot)||slot<1||slot>8||!Number.isInteger(count)||count<1||count>16){console.error('Agent slot 1-8, camera count 1-16 required');process.exit(1)}
const offset=(slot-1)*16;
const port=Number(process.env.CVSG_PORT||8787),base=Number(process.env.CVSG_SRT_BASE||9000);
if(!Number.isInteger(port)||port<1024||port>65535||!Number.isInteger(base)||base<1024||base+offset+count>65535){console.error('Invalid port.');process.exit(1)}
const ffmpeg=process.env.FFMPEG_PATH||'ffmpeg';
const check=spawnSync(ffmpeg,['-hide_banner','-protocols'],{encoding:'utf8',windowsHide:true,timeout:10000});
if(check.error||check.status!==0||!/^\s*srt\s*$/m.test(check.stdout||'')){console.error('Install FFmpeg with libsrt support and add it to PATH (or set FFMPEG_PATH).');process.exit(1)}
const secret=()=>crypto.randomBytes(16).toString('hex');
const adminCode=/^[a-f0-9]{36}$/.test(process.env.CVSG_STUDIO_CODE||'')?process.env.CVSG_STUDIO_CODE:crypto.randomBytes(9).toString('hex'),viewerCode=crypto.randomBytes(9).toString('hex');
const sessions=new Map(),tickets=new Map(),pairChecks=new Map();let stopping=false,round=3;
const kids=[{id:1,name:'Kỳ thủ mẫu A',boards:[3,7,12,14,2,9,5]},{id:2,name:'Kỳ thủ mẫu B',boards:[6,2,5,10,13,1,8]},{id:3,name:'Kỳ thủ mẫu C',boards:[11,15,8,4,6,14,12]}];
const relay=new RelayBank(ffmpeg);
const dynamic=process.env.CVSG_STUDIO_DYNAMIC==='1';
const groupId=id=>Number.isInteger(id)&&id>offset&&id<=offset+16;
let stableKeys={};try{stableKeys=JSON.parse(process.env.CVSG_STUDIO_KEYS||'{}')}catch{}
function makeCamera(id){return {id,first:(id-1)*4+1,last:id*4,key:/^[a-f0-9]{32}$/.test(stableKeys[id]||'')?stableKeys[id]:secret(),child:null,retry:null,init:null,latest:null,codec:null,epoch:0,lastAt:0,clients:new Set(),bytes:0,failed:false,test:null,samples:[],fragments:0,attempts:0,inputAt:0,lastError:null,lastErrorAt:0,detail:'Chờ tín hiệu SRT'}}
let initialIds=Array.from({length:count},(_,i)=>offset+i+1);if(dynamic){try{initialIds=[...new Set(JSON.parse(process.env.CVSG_STUDIO_IDS||'[]').filter(groupId))]}catch{initialIds=[]}}
const cams=initialIds.map(makeCamera);let cloudOnline=false;
function retire(c){c.retired=true;for(const [k,v] of pairChecks)if(v.id===c.id)pairChecks.delete(k);clearTimeout(c.retry);const test=c.test;c.test=null;test?.kill();stopRecording(c);clearStream(c);const child=c.child;c.child=null;child?.kill();for(const [k,t] of tickets)if(t.id===c.id)tickets.delete(k);}
function reconcile(ids){if(!dynamic||!Array.isArray(ids))return;const wanted=new Set(ids.filter(groupId));for(const c of [...cams])if(!wanted.has(c.id)){retire(c);cams.splice(cams.indexOf(c),1)}for(const id of wanted)if(!lookup(id)){const c=makeCamera(id);cams.push(c);listen(c)}cams.sort((a,b)=>a.id-b.id)}
let stopBridge=()=>{};
const eventTag=/^[a-f0-9-]{36}$/i.test(process.env.CVSG_EVENT_ID||'')?process.env.CVSG_EVENT_ID:'local-demo';
const recordDir=path.join(root,'recordings',eventTag,'agent-'+slot);
function diskFree(){try{const d=fs.statfsSync(recordDir);return d.bavail*d.bsize}catch{return null}}
function closeRecording(c){if(c.recordFd!=null){try{fs.closeSync(c.recordFd)}catch{}c.recordFd=null}c.recordBytes=0}
function stopRecording(c){c.recording=false;closeRecording(c)}
function startRecording(c){if(c.recording)return;fs.mkdirSync(recordDir,{recursive:true});if((diskFree()??0)<1024*1024*1024)throw Error('Can toi thieu 1 GB trong');c.recording=true;c.recordBytes=0;c.recordError=''}
function recordFragment(c,fragment){if(!c.recording)return;try{if(c.recordFd==null||c.recordBytes+fragment.length>512*1024*1024){closeRecording(c);if((diskFree()??0)<1024*1024*1024)throw Error('Disk low');const name=`CAM${c.id}_${new Date().toISOString().replace(/[:.]/g,'-')}_${crypto.randomBytes(3).toString('hex')}.mp4`;c.recordFd=fs.openSync(path.join(recordDir,name),'wx',0o600);fs.writeFileSync(c.recordFd,c.init);c.recordBytes=c.init.length}fs.writeFileSync(c.recordFd,fragment);c.recordBytes+=fragment.length}catch{stopRecording(c);c.recordError='Ghi hinh da dung: loi o dia / het dung luong';}}
function recordingList(){try{return fs.readdirSync(recordDir).filter(x=>/^CAM\d{1,3}_[A-Za-z0-9_-]+\.mp4$/.test(x)).sort().reverse().slice(0,100).map(name=>({name,bytes:fs.statSync(path.join(recordDir,name)).size}))}catch{return []}}
const lookup=id=>cams.find(c=>c.id===Number(id));
const cameraFor=b=>cams.find(c=>b>=c.first&&b<=c.last);
const active=c=>!!(c.init&&c.latest&&Date.now()-c.lastAt<10000);
const allowed=id=>kids.some(k=>cameraFor(k.boards[round-1])?.id===id);
function closeClients(c){for(const r of c.clients)r.end();c.clients.clear()}
function clearStream(c){relay.reset(c.id);closeRecording(c);closeClients(c);c.init=null;c.latest=null;c.codec=null;c.lastAt=0;c.bytes=0;c.samples=[];c.fragments=0}
function extractCodec(moov){ // AVCDecoderConfigurationRecord: version, profile, compatibility, level.
  let i=moov.indexOf(Buffer.from('avcC'));if(i<0||i+8>moov.length||moov[i+4]!==1)return null;
  return 'avc1.'+moov.subarray(i+5,i+8).toString('hex');
}
function setReceiverError(c,code){c.lastError=code;c.lastErrorAt=Date.now();c.detail=receiverMessages[code]||'Lỗi bộ nhận video'}
function handleFragment(c,fragment){if(!c.init||!c.codec)return;c.lastError=null;c.lastErrorAt=0;c.latest=fragment;c.lastAt=Date.now();c.bytes+=fragment.length;c.fragments++;c.samples.push({at:c.lastAt,bytes:fragment.length});c.samples=c.samples.filter(x=>x.at>=c.lastAt-12000);c.detail='Đang nhận video';recordFragment(c,fragment);relay.push(c.id,c.init,fragment,c.epoch);for(const res of c.clients){if(res.destroyed){c.clients.delete(res);continue}if(res.writableLength>4*1024*1024){res.destroy();c.clients.delete(res);continue}res.write(fragment)}}
function listen(c){if(stopping||c.retired)return;c.resetting=false;clearStream(c);c.epoch++;c.attempts++;c.inputAt=0;c.detail=c.lastError?receiverMessages[c.lastError]:'Chờ tín hiệu SRT';
  const input=`srt://${bind}:${base+c.id}?mode=listener&latency=500000&passphrase=${c.key}&pbkeylen=16&enforced_encryption=1&listen_timeout=-1&timeout=15000000`;
  // Stream copy: no transcoding. The mobile encoder must send H.264 and regular keyframes.
  const args=['-hide_banner','-nostdin','-loglevel','info','-nostats','-fflags','+genpts+discardcorrupt','-probesize','2000000','-analyzeduration','3000000','-i',input,'-map','0:v:0','-an','-c:v','copy','-movflags','+frag_keyframe+empty_moov+default_base_moof','-f','mp4','pipe:1'];
  const child=spawn(ffmpeg,args,{windowsHide:true,stdio:['ignore','pipe','pipe']});c.child=child;
  let pending=Buffer.alloc(0),ftyp=null,moof=null,stderrPending='';
  child.stdout.on('data',chunk=>{if(c.child!==child)return;try{pending=Buffer.concat([pending,chunk]);if(pending.length>32*1024*1024)throw Error('MP4 too large');while(pending.length>=8){const size=pending.readUInt32BE(0);if(size<8||size>24*1024*1024)throw Error('Invalid MP4 size');if(pending.length<size)break;const box=Buffer.from(pending.subarray(0,size)),type=box.toString('ascii',4,8);pending=pending.subarray(size);if(type==='ftyp')ftyp=box;else if(type==='moov'){const codec=extractCodec(box);if(!ftyp||!codec){setReceiverError(c,'codec');throw Error('Requires H.264 / AVC, not HEVC')}c.inputAt||=Date.now();c.codec=codec;c.init=Buffer.concat([ftyp,box]);}else if(type==='moof')moof=box;else if(type==='mdat'&&moof){handleFragment(c,Buffer.concat([moof,box]));moof=null}}}catch(e){if(c.lastError!=='codec')setReceiverError(c,'format');child.kill();}});
  // Do not expose receiver URLs (which contain keys) in logs.
  child.stderr.on('data',chunk=>{if(c.child!==child)return;stderrPending=(stderrPending+chunk.toString()).slice(-16384);const lines=stderrPending.split(/[\r\n]+/);stderrPending=lines.pop()||'';for(const line of lines){const event=receiverEvent(line);if(event.input)c.inputAt||=Date.now();if(event.error)setReceiverError(c,event.error);}});
  child.once('error',()=>{setReceiverError(c,'spawn');c.failed=true});
  child.once('close',(code)=>{if(c.child!==child)return;c.child=null;const event=receiverEvent(stderrPending);if(event.error)setReceiverError(c,event.error);const hadVideo=!!c.lastAt;c.inputAt=0;clearStream(c);if(!stopping&&!c.retired&&!c.failed){if(!c.lastError)setReceiverError(c,hadVideo?'timeout':code?'exit':'timeout');c.retry=setTimeout(()=>listen(c),500)}});
}
const watchdog=setInterval(()=>{for(const c of cams)if(c.child&&c.lastAt&&Date.now()-c.lastAt>10000){setReceiverError(c,'stalled');c.child.kill()}for(const [k,s] of sessions)if(s.exp<Date.now())sessions.delete(k);for(const [k,t] of tickets)if(t.exp<Date.now())tickets.delete(k);for(const [k,t] of pairChecks)if(t.exp<Date.now())pairChecks.delete(k)},2000);watchdog.unref();
function json(res,status,body,headers={}){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store',...headers});res.end(JSON.stringify(body))}
function role(req){const key=(req.headers.cookie||'').split(';').map(s=>s.trim()).find(s=>s.startsWith('cvsg_lab='))?.slice(9);const s=sessions.get(key);return s&&s.exp>Date.now()?s.role:null}
function equal(a,b){const x=Buffer.from(String(a)),y=Buffer.from(b);return x.length===y.length&&crypto.timingSafeEqual(x,y)}
async function body(req){let n=0,chunks=[];for await(const chunk of req){n+=chunk.length;if(n>4096)throw Error('Too large');chunks.push(chunk)}return JSON.parse(Buffer.concat(chunks).toString('utf8')||'{}')}
const html=fs.readFileSync(path.join(root,'public','index.html'));
const config=c=>larixConfig(bind,base+c.id,c.id,c.key);
const liveUrl=c=>config(c).url;
const pad=n=>String(n).padStart(2,'0');
function qrSvg(value){const qr=new QRCode(-1,QRErrorCorrectLevel.M);qr.addData(value);qr.make();const n=qr.getModuleCount();let p='';for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(qr.isDark(y,x))p+=`M${x+4} ${y+4}h1v1h-1z`;return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n+8} ${n+8}" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="white"/><path d="${p}" fill="#102d49"/></svg>`}
function pairTicket(c,pairId=crypto.randomUUID()){if(c.test)throw Error('Dung video thu truoc khi ghep noi.');if(bind==='127.0.0.1')throw Error('Chon IP Wi-Fi de ghep noi dien thoai.');for(const [k,t] of tickets)if(t.id===c.id)tickets.delete(k);for(const [k,t] of pairChecks)if(t.id===c.id)pairChecks.delete(k);const ticket=secret(),exp=Date.now()+300000,url=`http://${bind}:${port}/pair/${ticket}`;tickets.set(ticket,{id:c.id,exp,pairId});c.pair={id:pairId,state:'issued',expiresAt:exp};return {url,qr:qrSvg(url),exp,pairId}}
function rate(c){const a=c.samples.filter(s=>s.at>=Date.now()-12000);if(a.length<2)return null;const elapsed=(a.at(-1).at-a[0].at)/1000;return elapsed>0?Math.round(a.slice(1).reduce((v,s)=>v+s.bytes,0)*8/elapsed/1000):null}
function stopTest(c){const p=c.test;if(!p)return;c.test=null;p.kill();
 // Drop every sample fragment and close the receiver before accepting a phone.
 clearTimeout(c.retry);c.retry=null;const old=c.child;c.child=null;clearStream(c);c.resetting=true;c.detail='Đã dừng video mẫu; đang mở lại cổng SRT';
 const reopen=()=>{if(!stopping&&!c.retired)c.retry=setTimeout(()=>listen(c),400)};if(old){old.once('close',reopen);old.kill()}else reopen();
}
function startTest(c){if(c.test||c.resetting||!c.child||active(c))return false;const child=spawn(ffmpeg,['-hide_banner','-nostdin','-loglevel','error','-re','-f','lavfi','-i',`testsrc2=size=640x360:rate=25`,'-an','-c:v','libx264','-threads','2','-preset','ultrafast','-tune','zerolatency','-profile:v','baseline','-pix_fmt','yuv420p','-b:v','2200k','-maxrate','2400k','-bufsize','4400k','-g','50','-sc_threshold','0','-f','mpegts',liveUrl(c)],{windowsHide:true,stdio:'ignore'});c.test=child;child.once('error',()=>{if(c.test===child)stopTest(c)});child.once('close',()=>{if(c.test===child)stopTest(c)});return true}
const pairHtml=fs.readFileSync(path.join(root,'public','pair.html'));
let failures=0,blockUntil=0;
const server=http.createServer(async(req,res)=>{res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('X-Frame-Options','DENY');res.setHeader('Cache-Control','no-store');
 try{const u=new URL(req.url,'http://localhost'),p=u.pathname,who=role(req);
  if(req.method==='GET'&&/^\/pair\/[a-f0-9]{32}$/.test(p)){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});return res.end(pairHtml)}
  if(req.method==='GET'&&p==='/monitor'){if(who!=='admin')return json(res,403,{error:'Dang nhap ky thuat o Studio truoc'});res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});return res.end(fs.readFileSync(path.join(root,'public','monitor.html')))}
  if(req.method==='GET'&&p==='/'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});return res.end(html)}
  if(req.method==='POST'){if(req.headers.origin&&req.headers.origin!==`http://${req.headers.host}`)return json(res,403,{error:'Origin không hợp lệ'});if(!/^application\/json\b/.test(req.headers['content-type']||''))return json(res,415,{error:'JSON required'});}
  if(req.method==='POST'&&p==='/api/login'){if(Date.now()<blockUntil)return json(res,429,{error:'Tạm khóa đăng nhập do nhập sai nhiều lần. Thử lại sau 30 giây.'});const {code}=await body(req);const r=equal(code,adminCode)?'admin':equal(code,viewerCode)?'viewer':null;if(!r){if(++failures>=10){blockUntil=Date.now()+30000;failures=0}return json(res,401,{error:'Mã không đúng'})}failures=0;const key=secret();sessions.set(key,{role:r,exp:Date.now()+12*3600000});return json(res,200,{role:r},{'Set-Cookie':`cvsg_lab=${key}; HttpOnly; SameSite=Strict; Path=/; Max-Age=43200`})}
  if(req.method==='POST'&&p==='/api/pair/redeem'){const {ticket}=await body(req);const t=tickets.get(ticket);if(!t||t.exp<Date.now()){tickets.delete(ticket);return json(res,410,{error:'Mã đã hết hạn hoặc đã dùng. Hãy yêu cầu mã mới.'})}tickets.delete(ticket);const c=lookup(t.id);if(!c||c.pair?.id!==t.pairId)return json(res,410,{error:'Mã đã hết hạn hoặc đã dùng.'});c.pair.state='redeemed';c.pair.redeemedAt=Date.now();const statusToken=secret();pairChecks.set(statusToken,{id:c.id,pairId:t.pairId,exp:Date.now()+10*60000});return json(res,200,{name:'CAM '+pad(c.id),first:c.first,last:c.last,ip:bind,srtPort:base+c.id,url:liveUrl(c),endpoint:config(c).endpoint,passphrase:c.key,grove:config(c).grove,statusToken})}
  if(req.method==='POST'&&p==='/api/pair/status'){const {token}=await body(req),t=pairChecks.get(token),c=t&&lookup(t.id);if(!t||t.exp<Date.now()||!c||c.pair?.id!==t.pairId)return json(res,410,{error:'Phiên kiểm tra đã hết hạn.'});return json(res,200,{received:!!(active(c)&&!c.test),input:!!c.inputAt&&!c.test,sample:!!c.test,error:c.lastError||null,message:c.lastError?receiverMessages[c.lastError]:null})}
  if(!who)return json(res,401,{error:'Cần mã truy cập phòng thử nghiệm'});
  if(req.method==='POST'&&p==='/api/logout'){const k=(req.headers.cookie||'').split(';').map(s=>s.trim()).find(s=>s.startsWith('cvsg_lab='))?.slice(9);sessions.delete(k);return json(res,200,{ok:true},{'Set-Cookie':'cvsg_lab=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0'})}
  if(req.method==='POST'&&p==='/api/studio/open'){if(!dynamic||who!=='admin')return json(res,403,{error:'Studio only'});const {id,key}=await body(req);if(!groupId(id))return json(res,400,{error:'Camera không thuộc cụm'});if(!lookup(id)){if(!process.env.CVSG_CLOUD_URL&&/^[a-f0-9]{32}$/.test(key||''))stableKeys[id]=key;const c=makeCamera(id);cams.push(c);cams.sort((a,b)=>a.id-b.id);listen(c)}return json(res,200,{ok:true})}
  if(req.method==='POST'&&p==='/api/studio/close'){if(!dynamic||who!=='admin'||process.env.CVSG_CLOUD_URL)return json(res,403,{error:'Studio nội bộ only'});const {id}=await body(req),c=lookup(id);if(!c||c.recording)return json(res,409,{error:'Camera không hợp lệ hoặc đang ghi'});retire(c);cams.splice(cams.indexOf(c),1);delete stableKeys[id];return json(res,200,{ok:true})}
  if(req.method==='POST'&&p==='/api/studio/rotate'){if(!dynamic||who!=='admin')return json(res,403,{error:'Studio only'});const {id,key}=await body(req),c=lookup(id);if(!c||!(/^[a-f0-9]{32}$/.test(key||'')))return json(res,400,{error:'Camera không hợp lệ'});if(c.recording||relay.status(id).publishing)return json(res,409,{error:'Dừng ghi hình/phát sóng trước khi đổi khóa'});stableKeys[id]=key;const old=c.child;retire(c);const fresh=makeCamera(id);fresh.epoch=c.epoch;cams.splice(cams.indexOf(c),1,fresh);const open=()=>setTimeout(()=>listen(fresh),500);if(old)old.once('close',open);else open();return json(res,200,{ok:true})}
  if(req.method==='POST'&&p==='/api/pair'){if(who!=='admin')return json(res,403,{error:'Chỉ kỹ thuật viên'});const {id}=await body(req),c=lookup(id);if(!c)return json(res,400,{error:'Camera không hợp lệ'});if(bind==='127.0.0.1')return json(res,400,{error:'Đang ở chế độ chỉ máy tính. Khởi động lại và chọn IP Wi-Fi.'});if(c.test)return json(res,409,{error:'Dừng video thử trước khi ghép nối'});return json(res,200,pairTicket(c))}
  if(req.method==='POST'&&p==='/api/diagnose'){if(who!=='admin')return json(res,403,{error:'Chỉ kỹ thuật viên'});const {id}=await body(req),c=lookup(id);if(!c)return json(res,404,{error:'Camera không tồn tại'});const pid=c.child?.pid,udp=await udpOwner(pid,base+c.id);return json(res,200,{id:c.id,ip:bind,httpPort:port,srtPort:base+c.id,udp:c.child?.pid===pid?udp:'unknown',receiver:publicReceiver(c),active:active(c),test:!!c.test,fragments:c.fragments,pairState:c.pair?.state||'none',redeemedAt:c.pair?.redeemedAt||null})}
  if(req.method==='POST'&&p==='/api/test'){if(who!=='admin')return json(res,403,{error:'Chỉ kỹ thuật viên'});const {id,run}=await body(req),c=lookup(id);if(!c||typeof run!=='boolean')return json(res,400,{error:'Nguồn không hợp lệ'});if(run&&!startTest(c))return json(res,409,{error:'Camera đang có tín hiệu hoặc đang thử'});if(!run)stopTest(c);return json(res,200,{ok:true})}
  if(req.method==='POST'&&p==='/api/record'){if(who!=='admin')return json(res,403,{error:'Chi ky thuat vien'});const {id,run}=await body(req),c=lookup(id);if(!c||typeof run!=='boolean')return json(res,400,{error:'Nguon khong hop le'});try{if(run)startRecording(c);else stopRecording(c);return json(res,200,{ok:true})}catch(e){return json(res,409,{error:e.message})}}
  if(req.method==='GET'&&p==='/api/state'){return json(res,200,{role:who,ip:bind,port,round,cloudOnline,...(who==='admin'?{recordings:recordingList(),diskFree:diskFree()}:{}),players:kids.map(k=>({id:k.id,name:k.name,board:k.boards[round-1],camera:cameraFor(k.boards[round-1])?.id??null})),cameras:cams.filter(c=>who==='admin'||allowed(c.id)).map(c=>({id:c.id,first:c.first,last:c.last,active:active(c),source:active(c)?(c.test?'test':'srt'):null,codec:active(c)?c.codec:null,epoch:c.epoch,pair:c.pair||null,detail:c.detail,bytes:c.bytes,kbps:active(c)?rate(c):null,ageMs:c.lastAt?Date.now()-c.lastAt:null,fragments:c.fragments,test:!!c.test,recording:!!c.recording,publishing:relay.status(c.id).publishing,recordError:c.recordError||'',...(who==='admin'?{url:liveUrl(c),srtPort:base+c.id,receiver:publicReceiver(c)}: {})}))})}
  if(req.method==='POST'&&p==='/api/round'){if(who!=='admin')return json(res,403,{error:'Chỉ kỹ thuật viên'});const {value}=await body(req);if(!Number.isInteger(value)||value<1||value>7)return json(res,400,{error:'Vòng không hợp lệ'});round=value;for(const c of cams)closeClients(c);return json(res,200,{round})}
  if(req.method==='POST'&&p==='/api/map'){if(who!=='admin')return json(res,403,{error:'Chỉ kỹ thuật viên'});const {id,first}=await body(req);const c=lookup(id),other=cams.find(a=>a.first===first);if(!c||!other)return json(res,400,{error:'Cụm bàn không hợp lệ'});const old=c.first;c.first=first;c.last=first+3;other.first=old;other.last=old+3;for(const a of cams)closeClients(a);return json(res,200,{ok:true})}
  const m=p.match(/^\/api\/video\/(\d{1,3})$/);if(req.method==='GET'&&m){const c=lookup(m[1]);if(!c)return json(res,404,{error:'Camera không tồn tại'});if(who!=='admin'&&!allowed(c.id))return json(res,403,{error:'Không được xem camera này'});if(!active(c))return json(res,503,{error:'Chưa có video'});if(c.clients.size>=12)return json(res,429,{error:'Đã đạt số phiên xem thử nghiệm'});res.writeHead(200,{'Content-Type':'video/mp4','Cache-Control':'no-store','X-Accel-Buffering':'no'});res.write(c.init);res.write(c.latest);c.clients.add(res);res.once('close',()=>c.clients.delete(res));return}
  return json(res,404,{error:'Không tìm thấy'});
 }catch(e){if(!res.headersSent)json(res,400,{error:'Yêu cầu không hợp lệ'});else res.destroy()}});
server.on('error',e=>{console.error('HTTP server error:',e.code);shutdown(1)});
server.listen(port,bind,()=>{console.log('\nCVSG LIVE V4.4 LAN PILOT - PRIVATE TEST ONLY\n');console.log('LAN URL: http://'+bind+':'+port);console.log('Operator code: '+adminCode+'\nViewer demo code: '+viewerCode+'\n');console.log('SRT UDP ports: '+(base+offset+1)+'-'+(base+offset+count));console.log('Available private adapters:',ips);if(bind==='127.0.0.1')console.log('Loopback test only. Set CVSG_IP to your Wi-Fi adapter IPv4 to use a phone.');console.log('Use synthetic/non-person test images only. Do not expose ports to the Internet.\n');cams.forEach(listen);try{fs.mkdirSync(recordDir,{recursive:true})}catch{}stopBridge=startBridge({ffmpeg,onSync:r=>reconcile(r.cameraIds),onConnection:v=>{cloudOnline=v},applyOutputs:o=>relay.apply(o),getStatus:()=>({version:'4.3',lanUrl:`http://${bind}:${port}`,cameras:cams.map(c=>({id:c.id,srtPort:base+c.id,pair:c.pair||null,...relay.status(c.id),active:active(c),source:active(c)?(c.test?'test':'srt'):null,epoch:c.epoch,kbps:active(c)?rate(c):null,ageMs:c.lastAt?Date.now()-c.lastAt:null,fragments:c.fragments,test:!!c.test,recording:!!c.recording,recordBytes:c.recordBytes||0,detail:c.recordError||c.detail})),recordings:recordingList(),diskFree:diskFree()}),getFrame:id=>{const c=lookup(id);return c&&active(c)?Buffer.concat([c.init,c.latest]):null},getMedia:id=>{const c=lookup(id);return c&&active(c)?{source:c.test?'test':'srt',epoch:c.epoch,fragment:c.fragments,codec:c.codec,init:c.init,media:c.latest}:null},execute:(action,id,commandId)=>{const c=lookup(id);if(!c)throw Error('Camera khong hop le');switch(action){case 'test_start':if(!startTest(c))throw Error('Camera dang co nguon');return {message:'Da khoi dong video thu'};case 'test_stop':stopTest(c);return {message:'Da dung video thu'};case 'pair':{const {url,exp}=pairTicket(c,commandId);return {url,exp,message:'QR san sang'};}case 'record_start':startRecording(c);return {message:'Bat ghi hinh cuc bo'};case 'record_stop':stopRecording(c);return {message:'Da dung ghi hinh'};default:throw Error('Lenh khong hop le')}}})});
function shutdown(code=0){if(stopping)return;stopping=true;stopBridge();relay.close();clearInterval(watchdog);for(const c of cams){clearTimeout(c.retry);stopTest(c);stopRecording(c);closeClients(c);c.child?.kill()}server.close(()=>process.exit(code));setTimeout(()=>process.exit(code),1500).unref()}
if(process.send){process.on('message',m=>{if(m==='shutdown')shutdown()});process.on('disconnect',()=>shutdown())}
process.on('SIGINT',()=>shutdown());process.on('SIGTERM',()=>shutdown());
