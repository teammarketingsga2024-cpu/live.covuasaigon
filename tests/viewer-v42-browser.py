"""Browser UI with actual demo API behind Playwright fetch bridge; Cloudflare iframe mocked.
No real accounts, camera footage, cloud access or credentials. Optional CVSG_QA_SHOT directory.
"""
from pathlib import Path
import json, os, subprocess, urllib.request, urllib.error, re
from playwright.sync_api import sync_playwright, expect
root=Path(__file__).resolve().parents[1]; EID='11111111-1111-4111-8111-111111111111'; ev='/api/events/'+EID
source="""import {createApp} from './web/server.mjs';import {MemoryStore,DEMO_EVENT} from './web/store.mjs';const store=new MemoryStore(),e=store.data.events[0];e.data.state='active';e.data.pairings.find(p=>p.board===5).confirmed=true;for(const c of e.data.cameras.filter(c=>[2,3].includes(c.id))){c.inputId=String(c.id).repeat(32);c.publish=true}await store.post('agents',{event_id:DEMO_EVENT,slot:1,last_seen:new Date().toISOString(),status:{cameras:[2,3].map(id=>({id,source:'srt',active:true,publishing:true}))}});const app=createApp({store,demo:true,stream:{configured:true,async play(){return {url:'https://customer-test.cloudflarestream.com/test.token.signature/iframe',expiresAt:Date.now()+300000}}}});app.listen(0,'127.0.0.1',()=>console.log(JSON.stringify({port:app.address().port,password:store.password})));"""
server=subprocess.Popen(['node','--input-type=module','-e',source],cwd=root,stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True)
try:
    boot=json.loads(server.stdout.readline());base='http://127.0.0.1:'+str(boot['port']);host='https://cvsg-qa.invalid';cookie=None
    def req(path,body=None,method=None,headers=None):
        h={'Origin':base,**(headers or {})}
        if body is not None:h['Content-Type']='application/json'
        r=urllib.request.Request(base+path,data=json.dumps(body).encode() if body is not None else None,headers=h,method=method or ('POST' if body is not None else 'GET'))
        try:res=urllib.request.urlopen(r,timeout=15)
        except urllib.error.HTTPError as err:res=err
        with res:return res.status,res.read(),dict(res.headers)
    status,_,h=req('/api/login',{'email':'admin@example.test','password':boot['password']});assert status==200;cookie=h['Set-Cookie'].split(';')[0]
    for body in [{'action':'camera','camera':3,'mode':'public','consent':True},{'action':'camera','camera':2,'mode':'private','consent':True},{'action':'name','studentId':'P001','enabled':True,'consent':True}]:assert req(ev+'/viewer',body,headers={'Cookie':cookie})[0]==200
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=os.environ.get('CVSG_QA_CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox','--disable-dev-shm-usage']);errors=[]
        def page_for(width,height,admin=False):
            page=browser.new_page(viewport={'width':width,'height':height});page.on('pageerror',lambda err:errors.append(str(err)))
            def bridge(path,opts):
                headers={};a=opts.get('headers',{}).get('Authorization')
                if a:headers['Authorization']=a
                if admin:headers['Cookie']=cookie
                raw=opts.get('body');status,data,h=req(path,json.loads(raw) if raw else None,opts.get('method','GET'),headers)
                return {'status':status,'body':data.decode('utf-8')}
            page.expose_function('qaFetch',bridge)
            def navigate(url):
                from urllib.parse import urlparse
                u=urlparse(url);name='view-access' if u.path=='/view-access' else 'watch';html=(root/'public'/ (name+'.html')).read_text().replace('<link rel="stylesheet" href="/watch.css?v=4.5.0">','<style>'+(root/'public/watch.css').read_text()+'</style>').replace('<script src="/'+name+'.js?v=4.5.0"></script>','').replace('<script src="/'+name+'.js"></script>','');page.set_content(html)
                page.add_script_tag(content="window.fetch=async(path,opts={})=>{const r=await window.qaFetch(path,{method:opts.method||'GET',body:opts.body??null,headers:opts.headers||{}});return new Response(r.body,{status:r.status,headers:{'Content-Type':'application/json'}})};Object.defineProperty(history,'replaceState',{value:()=>{}});")
                js=(root/'public'/(name+'.js')).read_text().replace('location.href',json.dumps(url)).replace('location.hash',json.dumps('#'+u.fragment if u.fragment else '')).replace('location.origin',json.dumps(host)).replace("iframe.src=url.href;","iframe.srcdoc='<body style=\"background:#162b3c;color:white;font-family:sans-serif;display:grid;place-items:center;height:90vh\">MOCK PLAYER · NO LIVE STREAM</body>'; ")
                page.add_script_tag(content=js,type='module')
            return page,navigate
        admin,admin_nav=page_for(1360,900,True);admin_nav(host+'/view-access?event='+EID);expect(admin.locator('#cameras tr')).to_have_count(4);admin.locator('#student').select_option('P003');admin.locator('#link-consent').check();admin.locator('#issue').click();expect(admin.locator('#issued')).to_be_visible();link=admin.locator('#issued-url').input_value();assert '#access=' in link;assert 'access=' not in link.split('#')[0];expect(admin.locator('#links')).to_contain_text('Kỳ thủ mẫu C');
        if os.environ.get('CVSG_QA_SHOT'):admin.locator('#issued-url').evaluate("el=>el.value='https://cvsg-qa.invalid/watch?event=…#access=…'");admin.screenshot(path=str(Path(os.environ['CVSG_QA_SHOT'])/'CVSG-Live-V4.2-Chia-se.png'),full_page=True)
        public,public_nav=page_for(1360,900);public_nav(host+'/watch?event='+EID);expect(public.locator('#title')).to_contain_text('Giải cờ vua');expect(public.locator('#boards .board')).to_have_count(1);expect(public.locator('#boards')).to_contain_text('Kỳ thủ mẫu A');expect(public.locator('#boards')).not_to_contain_text('Kỳ thủ mẫu B');expect(public.locator('#boards')).not_to_contain_text('Bàn 5');public.locator('#search').fill('mau A');expect(public.locator('#boards .board')).to_have_count(1);public.locator('#search').fill('mau B');expect(public.locator('#boards .board')).to_have_count(0);public.locator('#search').fill('');public.locator('#play').click();expect(public.locator('iframe')).to_be_visible();
        if os.environ.get('CVSG_QA_SHOT'):public.screenshot(path=str(Path(os.environ['CVSG_QA_SHOT'])/'CVSG-Live-V4.2-Nguoi-xem.png'),full_page=True)
        phone,phone_nav=page_for(390,844);phone_nav(link);expect(phone.locator('#board-title')).to_have_text('Kỳ thủ mẫu C');expect(phone.locator('#board-note')).to_contain_text('Bàn 5');expect(phone.locator('#chooser')).not_to_be_visible();assert phone.evaluate('document.documentElement.scrollWidth<=innerWidth+1');phone.locator('#play').click();expect(phone.locator('iframe')).to_be_visible();
        if os.environ.get('CVSG_QA_SHOT'):phone.screenshot(path=str(Path(os.environ['CVSG_QA_SHOT'])/'CVSG-Live-V4.2-Mobile.png'),full_page=True)
        admin.on('dialog',lambda d:d.accept());admin.locator('#links button').click();expect(admin.locator('#links')).to_contain_text('Chưa có link');phone.close();phone,phone_nav=page_for(390,844);phone_nav(link);expect(phone.locator('#notice')).to_contain_text('Link riêng không hợp lệ');expect(phone.locator('iframe')).to_have_count(0);assert not errors,errors;browser.close();print('PASS browser public viewer without login, consent name filtering, mobile private link, admin issue/revoke, denied after revoke (actual demo API / mock Cloudflare iframe)')
finally:
    server.terminate();server.wait(timeout=5)
