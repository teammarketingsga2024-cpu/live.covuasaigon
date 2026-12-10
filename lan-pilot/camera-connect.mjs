import fs from 'node:fs/promises';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
const exec=promisify(execFile);
// Larix Grove specification: https://softvelum.com/larix/grove/
// Explicit video-only AVC configuration. Never delete other Larix connections.
export function larixConfig(ip,port,id,key){
 const endpoint=`srt://${ip}:${port}`;
 const name=`CVSG CAM ${String(id).padStart(2,'0')}`;
 const settings={'conn[][url]':endpoint+'/','conn[][name]':name,'conn[][overwrite]':'on','conn[][active]':'on','conn[][mode]':'v','conn[][srtmode]':'c','conn[][srtlatency]':'500','conn[][srtpass]':key,'conn[][srtpbkl]':'16','enc[vid][format]':'avc','enc[vid][res]':'1280x720','enc[vid][fps]':'25','enc[vid][bitrate]':'1800','enc[vid][keyframe]':'2','enc[aud][audioOnly]':'off','enc[adv][timeout][reconn]':'5','enc[adv][check_network]':'off'};
 return {name,endpoint,grove:'larix://set/v1/?'+Object.entries(settings).map(([k,v])=>`${k}=${encodeURIComponent(v)}`).join('&'),url:endpoint+'?mode=caller&latency=500000&passphrase='+encodeURIComponent(key)+'&pbkeylen=16&enforced_encryption=1'};
}
// Allowlist diagnostic messages. Raw FFmpeg output can contain connection secrets.
export const receiverMessages={bind:'Không mở được cổng UDP SRT. Kiểm tra Agent trùng hoặc cổng bị chiếm.',auth:'SRT từ chối xác thực. Ghép lại QR và kiểm tra kết nối đang bật trong Larix.',codec:'Nguồn không phải H.264/AVC. Nhận lại cấu hình Larix hoặc chọn H.264.',format:'Đã có dữ liệu nhưng chưa đọc được video. Kiểm tra định dạng và keyframe trong Larix.',timeout:'Nguồn ngừng gửi dữ liệu; đang chờ kết nối lại.',spawn:'Không khởi động được FFmpeg. Kiểm tra cài đặt và PATH.',stalled:'Không nhận thêm khung hình; đang kết nối lại.',exit:'FFmpeg đã dừng; đang mở lại bộ nhận.'};
export function receiverEvent(line){
 if(/address already in use|unable to bind|failed to bind|bind.*failed|\bEADDRINUSE\b/i.test(line))return {error:'bind'};
 if(/incorrect password|bad secret|bad passphrase|wrong passphrase|passphrase mismatch|reject.*(secret|encrypt)|unsecure connection|encryption.*(failed|mismatch)|\bBADSECRET\b|\bUNSECURE\b/i.test(line))return {error:'auth'};
 if(/Video:\s*(hevc|h265|av1|vp8|vp9)\b/i.test(line))return {input:true,error:'codec'};
 if(/Video:\s*h264\b/i.test(line))return {input:true};
 if(/Input #\d+,/i.test(line))return {input:true};
 if(/invalid data found|could not find codec parameters|does not contain any stream|matches no streams|error parsing|no video stream/i.test(line))return {error:'format'};
 if(/connection timed out|operation timed out|connection was broken|connection reset/i.test(line))return {error:'timeout'};
 return {};
}
export function publicReceiver(c){return {phase:c.lastAt?'video':c.inputAt?'input':c.child?.pid?'waiting':c.failed?'failed':'restarting',attempts:c.attempts||0,inputAt:c.inputAt||null,lastError:c.lastError||null,errorMessage:receiverMessages[c.lastError]||null,lastErrorAt:c.lastErrorAt||null,pid:c.child?.pid||null};}
// Read-only ownership check; unavailable != closed. No bind probe that could steal a port.
export async function udpOwner(pid,port){
 if(!Number.isInteger(pid)||pid<1||!Number.isInteger(port)||port<1||port>65535)return 'unknown';
 try{
  if(process.platform==='win32'){
   const script=`$ErrorActionPreference='Stop'; $rows=@(Get-NetUDPEndpoint -LocalPort ${port} -ErrorAction SilentlyContinue); if($rows | Where-Object {$_.OwningProcess -eq ${pid}}){'owned'}elseif($rows.Count -gt 0){'other'}else{'unknown'}`;
   const {stdout}=await exec('powershell.exe',['-NoLogo','-NoProfile','-NonInteractive','-Command',script],{timeout:3500,windowsHide:true,maxBuffer:4096});const s=stdout.trim();return ['owned','other'].includes(s)?s:'unknown';
  }
  if(process.platform==='linux'){
   const fd=await fs.readdir(`/proc/${pid}/fd`);const links=await Promise.all(fd.map(x=>fs.readlink(`/proc/${pid}/fd/${x}`).catch(()=>'')));const own=new Set(links.map(x=>x.match(/^socket:\[(\d+)\]$/)?.[1]).filter(Boolean));
   const rows=(await fs.readFile(`/proc/${pid}/net/udp`,'utf8')).trim().split('\n').slice(1).map(x=>x.trim().split(/\s+/)).filter(x=>parseInt(x[1]?.split(':')[1],16)===port);return rows.some(x=>own.has(x[9]))?'owned':rows.length?'other':'unknown';
  }
 }catch{}
 return 'unknown';
}
