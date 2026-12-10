// Optional local Windows-only network helper. No automatic firewall changes.
import {spawnSync} from 'node:child_process';
import {createInterface} from 'node:readline/promises';
import {pathToFileURL} from 'node:url';
import net from 'node:net';
const privateIp=ip=>net.isIPv4(ip)&&/^10\.|^192\.168\.|^172\.(1[6-9]|2\d|3[01])\./.test(ip);
export function ruleScript({ip,slot}){
 if(!privateIp(ip)||!Number.isInteger(slot)||slot<1||slot>8)throw Error('Invalid private IP / slot.');
 const from=9001+(slot-1)*16,to=from+15;
 return `$ErrorActionPreference='Stop'
$ip='${ip}'
$address=Get-NetIPAddress -AddressFamily IPv4 -IPAddress $ip -ErrorAction Stop | Select-Object -First 1
$profile=Get-NetConnectionProfile -InterfaceIndex $address.InterfaceIndex -ErrorAction Stop
if($profile.NetworkCategory -ne 'Private'){throw 'Wi-Fi is not Private. Only use a trusted technical network.'}
$alias=$address.InterfaceAlias
$rules=@(@{Name='CVSG-Studio-HTTP-${slot}-${ip}';Protocol='TCP';Port='8787'},@{Name='CVSG-Studio-SRT-${slot}-${ip}';Protocol='UDP';Port='${from}-${to}'})
foreach($r in $rules){
 if(Get-NetFirewallRule -Name $r.Name -ErrorAction SilentlyContinue){Remove-NetFirewallRule -Name $r.Name -ErrorAction Stop}
 New-NetFirewallRule -Name $r.Name -DisplayName $r.Name -Direction Inbound -Action Allow -Enabled True -Profile Private -InterfaceAlias $alias -LocalAddress $ip -RemoteAddress LocalSubnet -Protocol $r.Protocol -LocalPort $r.Port -ErrorAction Stop | Out-Null
}
Write-Host 'CVSG Private LAN rules added. Firewall remains enabled.'
`;
}
const encode=s=>Buffer.from(s,'utf16le').toString('base64');
function ps(script){return spawnSync('powershell.exe',['-NoLogo','-NoProfile','-NonInteractive','-EncodedCommand',encode(script)],{encoding:'utf8',timeout:30000,windowsHide:true,maxBuffer:1024*1024})}
async function main(){
 if(process.platform!=='win32')throw Error('This helper is for Windows only.');
 const r=await fetch('http://127.0.0.1:8790/api/state',{signal:AbortSignal.timeout(5000)});if(!r.ok)throw Error('Start CVSG Studio first.');const s=await r.json();if(s.phase!=='running'||!privateIp(s.ip)||s.lanPort!==8787)throw Error('Start Studio on a private Wi-Fi/LAN interface first.');const slot=s.profile?.slot,script=ruleScript({ip:s.ip,slot});
 const info=ps(`$ErrorActionPreference='Stop';$a=Get-NetIPAddress -AddressFamily IPv4 -IPAddress '${s.ip}' | Select-Object -First 1;$p=Get-NetConnectionProfile -InterfaceIndex $a.InterfaceIndex;Write-Output ('Adapter: '+$a.InterfaceAlias);Write-Output ('Network category: '+$p.NetworkCategory);Write-Output ('IPv4: '+$a.IPAddress);`);if(info.status!==0)throw Error('Could not read network profile. No settings changed.');console.log(info.stdout.trim());console.log('Studio: http://'+s.ip+':8787');console.log('SRT UDP ports: '+(9001+(slot-1)*16)+'-'+(9016+(slot-1)*16));
 if(!/Network category:\s*Private\s*(?:\r?\n|$)/.test(info.stdout)){console.log('No changes. Choose Private only if this is your trusted technical Wi-Fi (Windows Settings > Network & internet > Wi-Fi > network properties).');return}
 console.log('Optional: allow only the above TCP/UDP ports, on this interface and IP, Private profile, LocalSubnet. No public rules. No router changes. No firewall disable.');const rl=createInterface({input:process.stdin,output:process.stdout});const answer=await rl.question('Apply CVSG firewall rules? Type Y to approve: ');rl.close();if(answer.trim().toUpperCase()!=='Y'){console.log('No changes made.');return}
 const child=ps(`$ErrorActionPreference='Stop'; $p=Start-Process -FilePath 'powershell.exe' -ArgumentList @('-NoLogo','-NoProfile','-NonInteractive','-EncodedCommand','${encode(script)}') -Verb RunAs -Wait -PassThru;exit $p.ExitCode`);if(child.status!==0)throw Error('Firewall rule operation did not complete. Check administrator approval and network profile.');console.log('CVSG Private LAN rules applied. Restart Larix streaming and check Studio.');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main().catch(e=>{console.error(e.message);process.exitCode=1});
