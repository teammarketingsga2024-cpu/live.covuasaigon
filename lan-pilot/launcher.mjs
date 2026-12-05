import os from 'node:os';
import {spawnSync,spawn} from 'node:child_process';
import {createInterface} from 'node:readline/promises';
const rl=createInterface({input:process.stdin,output:process.stdout});
const priv=x=>/^10\.|^192\.168\.|^172\.(1[6-9]|2\d|3[01])\./.test(x);
const ips=Object.entries(os.networkInterfaces()).flatMap(([name,addrs])=>(addrs||[]).filter(a=>a.family==='IPv4'&&!a.internal&&priv(a.address)).map(a=>({name,ip:a.address}))).sort((a,b)=>Number(/wi-fi|wifi|wireless|wlan/i.test(b.name))-Number(/wi-fi|wifi|wireless|wlan/i.test(a.name)));
const f=process.env.FFMPEG_PATH||'ffmpeg';
if(+process.versions.node.split('.')[0]<22){console.error('Install Node.js 22 or newer.');process.exit(1)}
const check=spawnSync(f,['-hide_banner','-protocols'],{encoding:'utf8',timeout:10000,windowsHide:true});
if(check.status!==0||!/^\s*srt\s*$/m.test(check.stdout||'')){console.error('FFmpeg with SRT not found. See README.md.');process.exit(1)}
console.log('\nCVSG LIVE 3.0 - WIFI SETUP\nChoose the network adapter connected to your camera Wi-Fi.');
ips.forEach((a,i)=>console.log(`${i+1}. ${a.name} - ${a.ip}`));console.log('0. Test on this computer only (no phone connection)');
let selected;while(selected===undefined){const raw=(await rl.question('Select number: ')).trim();if(/^\d+$/.test(raw)){const n=Number(raw);if(n>=0&&n<=ips.length)selected=n===0?'127.0.0.1':ips[n-1].ip}if(selected===undefined)console.log('Invalid number. Try again.')}
const count=process.env.CVSG_CAMERA_COUNT||((await rl.question('Camera count 1-16 [4]: ')).trim()||'4');if(!/^([1-9]|1[0-6])$/.test(count)){console.error('Invalid camera count');process.exit(1)}rl.close();const port=8787;const result=spawn(process.execPath,['server.mjs'],{cwd:new URL('.',import.meta.url),env:{...process.env,CVSG_IP:selected,CVSG_PORT:String(port),CVSG_CAMERA_COUNT:count},stdio:'inherit',windowsHide:false});
result.once('error',e=>console.error('Cannot start:',e.message));result.once('close',code=>process.exitCode=code??1);process.on('SIGINT',()=>result.kill());
