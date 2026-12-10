// Server-owned viewing policy, stored in existing event JSON. Raw private link tokens are never persisted.
import crypto from 'node:crypto';
const hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const sameBoards=(a,b)=>Array.isArray(a)&&Array.isArray(b)&&JSON.stringify([...a].sort((x,y)=>x-y))===JSON.stringify([...b].sort((x,y)=>x-y));
export const digest=x=>crypto.createHash('sha256').update(x).digest('hex');
export function cleanViewer(d){
 const v=d?.viewer||{}, cams=d?.cameras||[], students=d?.students||[],studentMap=new Map(students.map(s=>[s.id,s.name]));
 const policies=(Array.isArray(v.cameras)?v.cameras:[]).slice(0,128).filter(p=>p&&['public','private'].includes(p.mode)&&cams.some(c=>c.id===p.id&&c.boards.length&&sameBoards(c.boards,p.boards))).map(({id,mode,boards})=>({id,mode,boards:[...boards]}));
 const names=(Array.isArray(v.names)?v.names:[]).slice(0,4096).filter(p=>p&&studentMap.get(p.id)===p.name&&typeof p.name==='string').map(({id,name})=>({id,name}));
 const links=(Array.isArray(v.links)?v.links:[]).slice(0,4096).filter(l=>l&&hex(l.hash)&&typeof l.id==='string'&&/^[a-f0-9-]{36}$/.test(l.id)&&Number.isSafeInteger(l.expiresAt)&&l.expiresAt>Date.now()&&studentMap.get(l.studentId)===l.name&&typeof l.name==='string').map(({id,hash,studentId,name,expiresAt})=>({id,hash,studentId,name,expiresAt}));
 return {cameras:policies,names,links};
}
export function privateGrant(d,raw){if(!hex(raw))return null;const h=digest(raw);return cleanViewer(d).links.find(l=>l.hash===h)||null;}
export function viewPolicy(d,cam,privateMode){const p=cleanViewer(d).cameras.find(p=>p.id===cam?.id);return !!p&&(privateMode||p.mode==='public');}
export function viewerProjection(e,grant=null){const d=e.data,v=cleanViewer(d),camList=d.cameras.filter(c=>v.cameras.some(p=>p.id===c.id&&(grant||p.mode==='public')));const rows=d.pairings.filter(p=>p.round===d.round&&p.confirmed&&(p.black||d.activity==='art')&&d.state==='active');
 const base={id:e.id,name:d.name,activity:d.activity??'chess',round:d.round,totalRounds:d.totalRounds,state:d.state};
 if(grant){const s=d.students.find(x=>x.id===grant.studentId);const p=rows.find(x=>x.white===s?.id||x.black===s?.id);const c=p&&camList.find(c=>c.boards.includes(p.board));return {...base,mode:'private',player:s?{name:s.name}:null,boards:c?[{board:p.board,camera:c.id,region:c.regions[p.board]||null,names:[]}]:[]};}
 return {...base,mode:'public',boards:rows.flatMap(p=>{const c=camList.find(c=>c.boards.includes(p.board));if(!c)return [];return [{board:p.board,camera:c.id,region:c.regions[p.board]||null,names:v.names.filter(n=>n.id===p.white||n.id===p.black).map(n=>n.name)}]})};
}
export function adminViewer(d){const v=cleanViewer(d);return {cameras:v.cameras,names:v.names,links:v.links.map(({id,studentId,name,expiresAt})=>({id,studentId,name,expiresAt}))};}
