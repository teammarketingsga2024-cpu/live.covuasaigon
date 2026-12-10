import {readdirSync,statSync,readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import vm from 'node:vm';
const roots=['web','public','lan-pilot'];
function walk(p){for(const n of readdirSync(p)){const f=p+'/'+n;if(statSync(f).isDirectory()){if(!['vendor','tests','recordings'].includes(n))walk(f)}else if(/\.(mjs|js)$/.test(f)){const r=spawnSync(process.execPath,['--check',f],{stdio:'inherit'});if(r.status!==0)process.exit(1)}else if(/\.html$/.test(f)){for(const m of readFileSync(f,'utf8').matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)){if(m[1].trim())new vm.Script(m[1],{filename:f})}}}}
roots.forEach(walk);console.log('CVSG Live V4.6.1 source syntax OK');
