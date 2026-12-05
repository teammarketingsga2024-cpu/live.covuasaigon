// Each output copies H.264, never decodes it. A bounded FIFO enforces local holdback.
// Stop on timeout, overflow or bad source; no fallback to undelayed video.
import {spawn} from 'node:child_process';
import {performance} from 'node:perf_hooks';
export class RelayBank {
 constructor(ffmpeg,{launch=spawn,now=()=>performance.now(),cap=256*1024*1024,perCamera=64*1024*1024}={}){this.ffmpeg=ffmpeg;this.launch=launch;this.now=now;this.cap=cap;this.perCamera=perCamera;this.outputs=new Map();this.bytes=0;this.lease=0;this.timer=setInterval(()=>this.tick(),100);this.timer.unref();}
 apply(list){this.lease=this.now()+45000;const ids=new Set();for(const o of list||[]){if(!Number.isInteger(o.id)||!/^rtmps:\/\/live\.cloudflare\.com:443\/live\/[A-Za-z0-9_-]{16,200}$/.test(o.url)||!Number.isInteger(o.delay)||o.delay<0||o.delay>600)continue;ids.add(o.id);const old=this.outputs.get(o.id);if(old&&old.url===o.url&&old.delay===o.delay)continue;if(old)this.remove(o.id);this.outputs.set(o.id,{id:o.id,url:o.url,delay:o.delay,queue:[],bytes:0,child:null,init:null,epoch:null,state:'waiting',retryAt:0,lastWrite:0});}for(const id of this.outputs.keys())if(!ids.has(id))this.remove(id);}
 drop(o,state='waiting',retry=0){const p=o.child;o.child=null;if(p){p.stdin?.destroy();p.kill()}this.bytes-=o.bytes;o.bytes=0;o.queue=[];o.init=null;o.epoch=null;o.lastWrite=0;o.state=state;o.retryAt=this.now()+retry;}
 remove(id){const o=this.outputs.get(id);if(o){this.drop(o);this.outputs.delete(id)}}
 reset(id){const o=this.outputs.get(id);if(o)this.drop(o)}
 status(id){const o=this.outputs.get(id);return {outputState:o?.state||'idle',publishing:!!(o?.child&&o.state==='sending'&&this.now()-o.lastWrite<10000)};}
 push(id,init,fragment,epoch){const o=this.outputs.get(id);if(!o||this.now()>=this.lease||this.now()<o.retryAt)return;if(o.epoch!==epoch){this.drop(o);o.epoch=epoch;o.init=init;}if(!o.init)return;
  if(o.bytes+fragment.length>this.perCamera||this.bytes+fragment.length>this.cap||o.queue.length>=1200){this.drop(o,'error',5000);return;}
  o.queue.push({due:this.now()+o.delay*1000,fragment});o.bytes+=fragment.length;this.bytes+=fragment.length;if(!o.child)o.state='buffering';
 }
 open(o){let p;try{p=this.launch(this.ffmpeg,['-hide_banner','-nostdin','-loglevel','error','-fflags','+genpts','-i','pipe:0','-f','lavfi','-i','anullsrc=r=48000:cl=stereo','-map','0:v:0','-map','1:a:0','-c:v','copy','-c:a','aac','-b:a','64k','-shortest','-f','flv',o.url],{windowsHide:true,stdio:['pipe','ignore','ignore']});}catch{this.drop(o,'error',5000);return false;}o.child=p;o.state='sending';const bad=()=>{if(o.child===p)this.drop(o,'error',5000)};p.on('error',bad);p.on('close',bad);p.stdin.on('error',bad);try{p.stdin.write(o.init)}catch{bad();return false}return true;}
 tick(){const now=this.now();if(now>=this.lease){for(const id of this.outputs.keys())this.remove(id);return;}for(const o of this.outputs.values()){if(o.child&&o.child.stdin.writableLength>8*1024*1024){this.drop(o,'error',5000);continue}if(o.child&&o.lastWrite&&now-o.lastWrite>15000&&!o.queue.length){this.drop(o,'waiting');continue}while(o.queue.length&&o.queue[0].due<=now){if(o.child&&o.child.stdin.writableNeedDrain){if(now-o.queue[0].due>8000)this.drop(o,'error',5000);break;}if(!o.child&&!this.open(o))break;const item=o.queue.shift();if(!item)break;o.bytes-=item.fragment.length;this.bytes-=item.fragment.length;try{o.child.stdin.write(item.fragment);o.lastWrite=now;}catch{this.drop(o,'error',5000);break;}}}}
 close(){clearInterval(this.timer);for(const id of this.outputs.keys())this.remove(id)}
}
