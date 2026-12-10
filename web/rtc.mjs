import crypto from 'node:crypto';
import {fail} from './model.mjs';
const secret=()=>crypto.randomBytes(24).toString('hex');
const digest=x=>crypto.createHash('sha256').update(x).digest();
const valid=x=>typeof x==='string'&&/^[a-f0-9]{48}$/.test(x);
const equal=(x,h)=>valid(x)&&Buffer.isBuffer(h)&&crypto.timingSafeEqual(digest(x),h);
function jpegSize(bytes){let p=2;while(p+3<bytes.length){if(bytes[p++]!==255)return false;while(bytes[p]===255)p++;const marker=bytes[p++];if(marker===0xda||marker===0xd9)return false;if(p+2>bytes.length)return false;const n=bytes.readUInt16BE(p);if(n<2||p+n>bytes.length)return false;if([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf].includes(marker)){if(n<8)return false;const h=bytes.readUInt16BE(p+3),w=bytes.readUInt16BE(p+5);return w>0&&h>0&&w<=480&&h<=480}p+=n}return false}
const shape=(d,type)=>{if(!d||d.type!==type||typeof d.sdp!=='string'||d.sdp.length>36000||!/^v=0\r?\n/.test(d.sdp)||!/^m=video /m.test(d.sdp)||/^m=(audio|application) /m.test(d.sdp))fail(400,'SDP video không hợp lệ');return {type,sdp:d.sdp}};
// Temporary capabilities. No event/student data. Direct WebRTC carries no media here;
// the explicit HTTPS fallback keeps at most one short-lived JPEG in RAM. Never log SDP/tokens/images.
export function createRtcBroker({now=Date.now,maxRooms=128,iceServers=[{urls:'stun:stun.cloudflare.com:3478'}]}={}){
 const rooms=new Map(),creation=[];const pendingMs=5*60000,lifeMs=12*3600000,idleMs=120000;
 const clean=()=>{const t=now();for(const [id,r] of rooms){if(t>=r.expiresAt||(!r.phoneHash&&t>=r.claimUntil)||t-r.ownerAt>idleMs)rooms.delete(id);else if(r.frameId&&t-r.frameAt>=10000){r.frame=null;r.frameId=null;r.frameAt=0}};while(creation.length&&t-creation[0]>=60000)creation.shift()};
 const throttle=(r,role)=>{const t=now(),k=role+'Rate',a=r[k]||[];while(a.length&&t-a[0]>=10000)a.shift();if(a.length>=30)fail(429,'Gửi quá nhanh. Thử lại.');a.push(t);r[k]=a};
 function dispatch(b){clean();const t=now();if(!b||typeof b!=='object')fail(400,'Yêu cầu không hợp lệ');
  if(b.op==='create'){
   if(rooms.size>=maxRooms||creation.length>=32)fail(429,'Máy chủ ghép nối đang bận. Thử lại sau.');creation.push(t);
   const id=secret(),owner=secret(),claim=secret(),r={ownerHash:digest(owner),claimHash:digest(claim),claimUntil:t+pendingMs,expiresAt:t+lifeMs,ownerAt:t,phoneAt:0,phoneHash:null,offer:null,answer:null,offerId:null,frame:null,frameAt:0,frameId:null,httpsSince:null};rooms.set(id,r);return {id,owner,claim,claimUntil:r.claimUntil,expiresAt:r.expiresAt,iceServers};
  }
  if(!valid(b.id))fail(404,'Phiên camera không tồn tại hoặc hết hạn. Quét QR mới.');const r=rooms.get(b.id);if(!r)fail(410,'Phiên camera hết hạn. Quét QR mới.');
  if(b.op==='claim'){
   if(r.phoneHash||t>=r.claimUntil||!equal(b.token,r.claimHash))fail(403,'QR không hợp lệ hoặc đã được dùng. Tạo QR mới.');const phone=secret();r.phoneHash=digest(phone);r.claimHash=null;r.phoneAt=t;return {phone,expiresAt:r.expiresAt,iceServers};
  }
  const role=equal(b.token,r.ownerHash)?'owner':equal(b.token,r.phoneHash)?'phone':null;if(!role)fail(403,'Không có quyền truy cập camera.');throttle(r,role);
  if(role==='owner')r.ownerAt=t;else r.phoneAt=t;
  if(b.op==='close'&&role==='owner'){rooms.delete(b.id);return {ok:true}}
  if(b.op==='poll')return role==='owner'?{claimed:!!r.phoneHash,phoneOnline:!!r.phoneHash&&t-r.phoneAt<30000,offerId:r.offerId,offer:r.offer,frameId:t-r.frameAt<10000?r.frameId:null,frame:t-r.frameAt<10000&&r.frameId!==b.frameId?r.frame:null,expiresAt:r.expiresAt}:{offerId:r.offerId,answer:r.answer,ownerOnline:t-r.ownerAt<30000,expiresAt:r.expiresAt,iceServers};
  if(b.op==='frame'&&role==='phone'){
   if(typeof b.jpeg!=='string'||b.jpeg.length>36000||!(/^[A-Za-z0-9+/]+={0,2}$/.test(b.jpeg)))fail(400,'Ảnh dự phòng không hợp lệ');const bytes=Buffer.from(b.jpeg,'base64');if(bytes.length<4||bytes[0]!==255||bytes[1]!==216||bytes.at(-2)!==255||bytes.at(-1)!==217||!jpegSize(bytes))fail(400,'Chỉ chấp nhận JPEG tối đa 480 px');
   if(r.frameId&&t-r.frameAt<1000)fail(429,'Ảnh dự phòng tối đa 1 khung/giây');if(r.httpsSince!==null&&t-r.httpsSince>=600000)fail(409,'Đã hết 10 phút thử HTTPS. Ghép QR mới hoặc dùng WebRTC.');if(!r.frameId&&[...rooms.values()].filter(x=>x!==r&&x.frameId&&t-x.frameAt<10000).length>=4)fail(429,'Chỉ hỗ trợ tối đa 4 camera dự phòng HTTPS cùng lúc');
   r.httpsSince??=t;r.offer=null;r.answer=null;r.offerId=null;r.frame=b.jpeg;r.frameId=secret();r.frameAt=t;return {ok:true};
  }
  if(b.op==='offer'&&role==='phone'){r.offer=shape(b.description,'offer');r.frame=null;r.frameId=null;r.frameAt=0;r.offerId=secret();r.answer=null;return {offerId:r.offerId}}
  if(b.op==='answer'&&role==='owner'){if(!r.offerId||b.offerId!==r.offerId)fail(409,'Điện thoại đã đổi phiên kết nối.');r.answer=shape(b.description,'answer');return {ok:true}}
  if(b.op==='reset'&&role==='phone'){r.offer=null;r.offerId=null;r.answer=null;r.frame=null;r.frameId=null;r.frameAt=0;return {ok:true}}
  if(b.op==='restart'&&role==='owner'){r.offer=null;r.offerId=null;r.answer=null;r.frame=null;r.frameId=null;r.frameAt=0;return {ok:true}}
  fail(403,'Thao tác không được phép.');
 }
 return {dispatch,prune:clean,clear:()=>{rooms.clear();creation.length=0}};
}
