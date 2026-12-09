"""Chromium DOM + actual H.264 fMP4 decode, fixture HTTP responses (not Render).
Generate fixture with CVSG_PROBE_FIXTURE=<dir> node tests/live-probe-media.mjs first.
"""
import os, json, base64, subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
root=Path(__file__).resolve().parents[1]
fixtures=Path(os.environ['CVSG_PROBE_FIXTURE'])
meta=json.loads((fixtures/'meta.json').read_text())
parts=[base64.b64encode((fixtures/f'part{i}.mp4').read_bytes()).decode() for i in range(2)]
event=json.loads(subprocess.check_output(['node','--input-type=module','-e',"import {demoEvent} from './web/model.mjs';console.log(JSON.stringify(demoEvent()))"],cwd=root,text=True))
mock='''
const id='11111111-1111-4111-8111-111111111111',e={id,version:1,data:EVENT},cam={id:1,active:true,source:'srt',test:false,epoch:1,kbps:1500,ageMs:200,fragments:8,srtPort:9001},agent={slot:1,online:true,status:{version:'3.2',lanUrl:'http://192.168.1.166:8787',cameras:[cam]}};
const meta=META,parts=PARTS;window.probeClosed=0;let sent=0;Object.defineProperty(history,'replaceState',{value:()=>{}});
window.fetch=async(url,opts={})=>{const p=String(url).split('?')[0];let v={},status=200;
if(p==='/api/config')v={demo:true,version:'3.2.0'};else if(p==='/api/me')v={user:{role:'admin',display_name:'QA'}};else if(p==='/api/events')v={events:[{id,name:e.data.name,date:e.data.date}]};else if(p.endsWith('/agent'))v={online:true,status:{cameras:[cam]},agents:[agent]};else if(p.endsWith('/commands'))v={commands:[]};else if(p==='/api/events/'+id)v={event:e};else if(p.endsWith('/live-test')){if(opts.method!=='POST')throw Error('method');v={session:{id:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',camera:1,source:'srt',serverNow:Date.now(),expiresAt:Date.now()+120000}};status=201;}else if(p.includes('/live-test/')){if(opts.method==='DELETE'){window.probeClosed++;v={ok:true};}else if(sent<parts.length){let i=sent++,buf=Uint8Array.from(atob(parts[i]),x=>x.charCodeAt(0));return new Response(buf,{status:200,headers:{'Content-Type':'video/mp4','X-CVSG-Sequence':String(i+1),'X-CVSG-Epoch':'1','X-CVSG-Fragment':String(meta.fragment+i),'X-CVSG-Codec':meta.codec,'X-CVSG-Init-Length':String(meta.init)}})}else{status=202;v={state:'waiting'}}}else{status=404;v={error:'not found'}}return new Response(JSON.stringify(v),{status,headers:{'Content-Type':'application/json'}})};
'''.replace('EVENT',json.dumps(event,ensure_ascii=False)).replace('META',json.dumps(meta)).replace('PARTS',json.dumps(parts))
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CVSG_QA_CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox','--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required'])
    page=browser.new_page(viewport={'width':1440,'height':1000});errs=[];page.on('pageerror',lambda e:errs.append(str(e)))
    page.set_content('<meta name="viewport" content="width=device-width,initial-scale=1"><style>'+(root/'public/style.css').read_text()+'</style><main id="root"></main><div id="toast"></div><dialog id="modal"></dialog>')
    page.add_script_tag(content=mock);page.add_script_tag(content=(root/'public/app.js').read_text(),type='module')
    page.locator('[data-action="live-test:1"]').click();expect(page.locator('#probe-start')).to_be_visible();page.locator('#probe-start').click()
    page.wait_for_function('document.querySelector("#probe-video")?.currentTime > 0.2 && document.querySelector("#probe-video")?.readyState >= 2',timeout=12000)
    expect(page.locator('#probe-message')).to_contain_text('Đang phát VIDEO SRT',timeout=8000)
    if os.environ.get('CVSG_QA_SHOT'):page.screenshot(path=os.environ['CVSG_QA_SHOT'])
    page.locator('#modal').get_by_role('button',name='Đóng',exact=True).click();page.wait_for_function('window.probeClosed===1');assert not errs,errs
    print('PASS Chromium live test modal, decoded H.264 playback advancing, close sends DELETE (fixture HTTP)');browser.close()
