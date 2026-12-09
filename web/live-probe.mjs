// Short, private, RAM-only video diagnostic. Never used for parent playback.
import crypto from 'node:crypto';
import {fail} from './model.mjs';
const TTL=120000, IDLE=18000, FRESH=12000, MAX_INIT=65536, MAX_FRAGMENT=1500000;
const validBoxes=(b,types)=>{let p=0,found=[];while(p+8<=b.length){const n=b.readUInt32BE(p);if(n<8||p+n>b.length)return false;found.push(b.toString('ascii',p+4,p+8));p+=n}return p===b.length&&found.join(',')===types};
const decode=(v,max)=>{if(typeof v!=='string'||v.length>Math.ceil(max/3)*4||! /^[A-Za-z0-9+/]+={0,2}$/.test(v))fail(400,'Đoạn MP4 không hợp lệ');const b=Buffer.from(v,'base64');if(!b.length||b.length>max)fail(413,'Đoạn video quá lớn; thử 720p, 1.5 Mbps, GOP 1–2 giây');return b};
export class LiveProbe {
 constructor(now=Date.now){this.now=now;this.s=null}
 clear(){this.s=null}
 current(){const s=this.s,n=this.now();if(s&&(n>=s.expiresAt||n-s.viewerAt>IDLE)){this.clear();return null}return s}
 revoke(eventId,generation){const s=this.current();if(s?.eventId===eventId&&(!generation||s.generation===generation))this.clear()}
 start({eventId,owner,camera,generation,source}){if(this.current())fail(409,'Đang có phiên kiểm thử live. Đóng phiên trước hoặc chờ hết hạn.');const now=this.now();this.s={id:crypto.randomUUID(),eventId,owner,camera,generation,source,expiresAt:now+TTL,viewerAt:now,packet:null,sequence:0};return this.meta(this.s)}
 meta(s){return {id:s.id,camera:s.camera,source:s.source,expiresAt:s.expiresAt,serverNow:this.now()}}
 get(eventId,id,owner){const s=this.current();if(!s||s.id!==id||s.eventId!==eventId||s.owner!==owner)fail(404,'Phiên kiểm thử đã đóng hoặc hết hạn');return s}
 lease(eventId,generation){const s=this.current();return s?.eventId===eventId&&s.generation===generation?{...this.meta(s),leaseMs:Math.min(12000,s.expiresAt-this.now(),IDLE-(this.now()-s.viewerAt))}:null}
 upload(eventId,generation,b){const s=this.current();if(!s||s.id!==b.id||s.eventId!==eventId||s.generation!==generation||s.camera!==b.camera)fail(409,'Phiên kiểm thử không còn hiệu lực');if(s.source!==b.source)fail(409,'Nguồn không khớp chế độ kiểm thử');if(!Number.isSafeInteger(b.epoch)||b.epoch<0||!Number.isSafeInteger(b.fragment)||b.fragment<1||!/^avc1\.[a-f0-9]{6}$/i.test(b.codec))fail(400,'Metadata video không hợp lệ');const last=s.packet;if(last&&last.epoch===b.epoch&&last.fragment>=b.fragment)return {ok:true,duplicate:true};const init=decode(b.init,MAX_INIT),media=decode(b.media,MAX_FRAGMENT);if(!validBoxes(init,'ftyp,moov')||!validBoxes(media,'moof,mdat'))fail(400,'Cần fMP4 H.264');const p={init,media,epoch:b.epoch,fragment:b.fragment,codec:b.codec,at:this.now(),sequence:++s.sequence};s.packet=p;return {ok:true}}
 packet(s,after){s.viewerAt=this.now();const p=s.packet;return p&&p.sequence>after&&this.now()-p.at<FRESH?p:null}
}
