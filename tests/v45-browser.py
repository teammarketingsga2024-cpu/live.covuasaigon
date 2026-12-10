"""V4.5 UI and actual browser MediaRecorder -> loopback Node disk. Synthetic board only.
Browser route bridge forwards real local API, not external network. Mock CDN player.
"""
from pathlib import Path
import json, os, subprocess, urllib.request, urllib.error, shutil, time
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright, expect
root=Path(__file__).resolve().parents[1]
proc=subprocess.Popen(['node','tests/v45-browser-fixture.mjs'],cwd=root,stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True)
boot=json.loads(proc.stdout.readline()); origin=boot['origin']; studio=boot['studio']; out=Path(os.environ.get('CVSG_QA_SHOT','/tmp'));out.mkdir(exist_ok=True)
def req(base,route,body=None,raw=None,method=None,headers=None):
    h={'Origin':base,**(headers or {})}; data=raw
    if body is not None: h['Content-Type']='application/json';data=json.dumps(body).encode()
    r=urllib.request.Request(base+route,data=data,headers=h,method=method or ('POST' if data is not None else 'GET'))
    try:res=urllib.request.urlopen(r,timeout=10)
    except urllib.error.HTTPError as e:res=e
    with res:return res.status,res.read(),dict(res.headers)
def call(base,path,body):
    status,d,_=req(base,path,body);assert status==200,(status,d);return json.loads(d)
try:
    room=call(studio,'/api/rtc-local',{'op':'create'});id,token=urlsplit(room['url']).fragment.split('.');call(origin,'/api/rtc',{'op':'claim','id':id,'token':token});call(studio,'/api/rtc-local',{'op':'poll','id':id})
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=os.environ.get('CVSG_QA_CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox','--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required']); errors=[]
        def setup_page(width,height,base,host,skip_rtc=False):
            pg=browser.new_page(viewport={'width':width,'height':height});pg.on('pageerror',lambda err:errors.append(str(err)))
            def bridge(route,opts):
                import base64
                headers=opts.get('headers') or {}; body=opts.get('body');raw=base64.b64decode(body) if opts.get('binary') else body.encode() if isinstance(body,str) else None
                status,data,h=req(base,route,raw=raw,method=opts.get('method','GET'),headers=headers)
                return {'status':status,'body':data.decode('utf-8',errors='replace')}
            pg.expose_function('qaFetch',bridge)
            def navigate(url):
                u=urlsplit(url);name=u.path.lstrip('/');folder=root/('lan-pilot/public' if name=='webrtc' else 'public');html=(folder/(name+'.html')).read_text();import re
                html=re.sub(r'<link rel="stylesheet" href="/([^"?]+)(?:\?[^" ]*)?">',lambda m:'<style>'+(folder/m[1]).read_text()+'</style>',html);html=re.sub(r'<script[^>]*src="[^"]+"[^>]*></script>','',html);pg.set_content(html)
                pg.add_script_tag(content="""window.fetch=async(path,opts={})=>{let body=opts.body??null,binary=false;if(body instanceof Blob){let b=new Uint8Array(await body.arrayBuffer()),s='';for(let i=0;i<b.length;i+=32768)s+=String.fromCharCode(...b.subarray(i,i+32768));body=btoa(s);binary=true}const r=await window.qaFetch(path,{method:opts.method||'GET',body,binary,headers:opts.headers||{}});return new Response(r.body,{status:r.status,headers:{'Content-Type':'application/json'}})};Object.defineProperty(history,'replaceState',{value:()=>{}});""")
                if name=='webrtc':
                    common=(root/'public/rtc-common.js').read_text().replace('export ','');js=re.sub(r'^import .*?;\n','',(folder/'broadcast.js').read_text(),flags=re.M);pg.add_script_tag(content=common+'\n'+js,type='module');pg.add_script_tag(content=(folder/'workspace.js').read_text().replace('location.hash',"window.location.hash"),type='module')
                else:
                    js=(folder/(name+'.js')).read_text().replace('location.href',json.dumps(url)).replace('location.hash',json.dumps('#'+u.fragment if u.fragment else '')).replace('location.origin',json.dumps('https://'+host));js=js.replace('f.src=u.href;',"f.srcdoc='<body style=\"background:#162b3c;color:white;font-family:sans-serif;display:grid;place-items:center;height:90vh\">MOCK CDN PLAYER · NO LIVE STREAM</body>'; ")
                    pg.add_script_tag(content=js,type='module')
            return pg,navigate
        live,nav=setup_page(1360,900,origin,'cvsg-public.test');nav('https://cvsg-public.test/live');expect(live.locator('.live-card')).to_have_count(2);expect(live.locator('#live-grid')).not_to_contain_text('CAM 02');expect(live.locator('#live-count')).to_contain_text('2 camera công khai');live.screenshot(path=str(out/'CVSG-Live-V4.5-Tong-camera.png'),full_page=True);live.locator('#live-play-all').click();expect(live.locator('.live-frame iframe')).to_have_count(2);live.locator('#live-stop-all').click();expect(live.locator('.live-frame iframe')).to_have_count(0)
        phone,nav=setup_page(390,844,origin,'cvsg-public.test');nav('https://cvsg-public.test/watch?event='+boot['event']);expect(phone.locator('#boards')).to_contain_text('Kỳ thủ mẫu A');phone.locator('#search').fill('ky thu mau A');expect(phone.locator('#boards .board')).to_have_count(1);phone.locator('#boards .board').click();expect(phone.locator('#board-title')).to_have_text('Kỳ thủ mẫu A');assert phone.evaluate('document.documentElement.scrollWidth<=innerWidth+1');phone.screenshot(path=str(out/'CVSG-Live-V4.5-Tim-thi-sinh.png'),full_page=True)
        pg,nav=setup_page(1440,1000,studio,'cvsg-local.test',True);nav('https://cvsg-local.test/webrtc');pg.evaluate('''(id)=>{const grid=document.querySelector('#grid');document.querySelector('#empty').hidden=true;const article=document.createElement('article');article.className='tile';article.dataset.room=id;article.dataset.mapping='null';article.innerHTML='<div class="tile-head"><b>Bàn cờ mẫu QA</b><span class="chip live">WEBRTC · LIVE (QA)</span></div><div class="stage"><video autoplay muted playsinline></video></div><div class="detail">Nguồn tổng hợp phục vụ kiểm thử, không phải camera thật.</div>';grid.append(article);const c=document.createElement('canvas');c.width=640;c.height=360;const ctx=c.getContext('2d');let n=0;function draw(){ctx.fillStyle='#3d4b58';ctx.fillRect(0,0,640,360);for(let y=0;y<8;y++)for(let x=0;x<8;x++){ctx.fillStyle=(x+y)%2?'#89694d':'#e6d8b6';ctx.fillRect(160+x*40,20+y*40,40,40)}ctx.fillStyle='#161c22';ctx.beginPath();ctx.arc(180+(n%8)*40,40+80,14,0,Math.PI*2);ctx.fill();ctx.fillStyle='white';ctx.font='18px sans-serif';ctx.fillText('SYNTHETIC QA',12,26);n++}draw();setInterval(draw,120);const v=article.querySelector('video');v.srcObject=c.captureStream(15);v.play().catch(()=>{});window.qaCanvas=c;}''',id)
        expect(pg.locator('#metric-live')).to_have_text('1');pg.evaluate("document.querySelector('#stats').textContent='1 / 16 camera · 1 đang có hình (QA)'");pg.screenshot(path=str(out/'CVSG-Live-V4.5-Studio.png'),full_page=True);pg.evaluate("location.hash='broadcast'");expect(pg.locator('#broadcast')).to_be_visible();expect(pg.locator('#camera-panel')).not_to_be_visible();pg.locator('#source-camera').select_option(id);pg.locator('#consent').check();pg.locator('#program-title').fill('Giải đấu mẫu · QA');pg.locator('#program-banner').fill('SYNTHETIC TEST · Không phát công khai');pg.locator('#broadcast').scroll_into_view_if_needed();pg.screenshot(path=str(out/'CVSG-Live-V4.5-Phat-song.png'),full_page=True)
        # Browser may be restricted in hosted environment; if capture fails report honestly.
        pg.locator('#record-start').click();expect(pg.locator('#runs')).to_contain_text('Ghi hình',timeout=10000);pg.wait_for_timeout(5000);expect(pg.locator('#runs')).to_contain_text('Đang ghi',timeout=12000);pg.locator('#runs button').click();expect(pg.locator('#broadcast-status')).to_contain_text('File:',timeout=10000)
        files=list(Path(boot['recordDir']).glob('*.webm'))+list(Path(boot['recordDir']).glob('*.mp4'));assert len(files)==1,files
        result=subprocess.run(['ffprobe','-v','error','-show_entries','stream=codec_name,width,height','-of','json',str(files[0])],capture_output=True,text=True);assert result.returncode==0,result.stderr;assert json.loads(result.stdout)['streams'][0]['height']==720
        pg.locator('details:has(#record-refresh) summary').click();pg.locator('#record-refresh').click();expect(pg.locator('#record-list button')).to_have_text('Xem lại');pg.locator('#record-list button').click();expect(pg.locator('#record-player')).to_be_visible();assert not errors,errors
        print('PASS: actual browser mosaic UI (mock CDN), public search mobile, synthetic canvas -> MediaRecorder -> real loopback disk file; ffprobe validated 720p; replay list. No real camera or public stream.')
        browser.close()
finally:
    proc.terminate();proc.wait(timeout=5);shutil.rmtree(boot['recordDir'],ignore_errors=True)
