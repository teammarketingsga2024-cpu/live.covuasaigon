"""Browser DOM and real local demo API via Python HTTP bridge + fake Agent.
Browser network/cookie/CSP are not tested here (restricted browser environment).
Requires Python Playwright and Chromium. CVSG_QA_CHROMIUM overrides binary.
"""
import os, re, time, json, subprocess, urllib.request, urllib.error
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
root=Path(__file__).resolve().parents[1]
port=os.environ.get('CVSG_QA_PORT','18842');base='http://127.0.0.1:'+port
server=subprocess.Popen(['node','web/server.mjs','--demo'],cwd=root,env={**os.environ,'PORT':port},stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True,bufsize=1)
EID='11111111-1111-4111-8111-111111111111';ev='/api/events/'+EID;ag='/api/agent/'+EID
cookie=None;token=None

def req(path,body=None,auth=None):
    headers={'Origin':base}
    if body is not None:headers['Content-Type']='application/json'
    if auth=='agent':headers['Authorization']='Bearer '+token
    elif auth=='admin':headers['Cookie']=cookie
    with urllib.request.urlopen(urllib.request.Request(base+path,data=json.dumps(body).encode() if body is not None else None,headers=headers),timeout=10) as r:
        return json.load(r),r.headers.get('Set-Cookie')

def sync(pair=None,active=False,test=False):
    c={'id':1,'active':active,'test':test,'srtPort':9001,'ageMs':100 if active else None,'fragments':4 if active else 0}
    if pair:c['pair']=pair
    return req(ag+'/sync',{'status':{'version':'3.1','lanUrl':'http://192.168.1.166:8787','cameras':[c,{'id':2,'active':False,'srtPort':9002}]}},'agent')[0]['commands']

def cmd(camera,page):
    for _ in range(12):
        rows=sync()
        for x in rows:
            if x['camera']==camera and x['action']=='pair':return x
        page.wait_for_timeout(300)
    raise AssertionError('No pair command')

def ack(c,state='done',secs=300,letter='a'):
    exp=int(time.time()*1000)+secs*1000
    body={'id':c['id'],'state':state,'message':'QR san sang' if state=='done' else 'Thử nghiệm lỗi Agent'}
    if state=='done':body.update(url='http://192.168.1.166:8787/pair/'+letter*32,exp=exp)
    req(ag+'/ack',body,'agent');return exp

try:
    text=''
    while 'Demo password:' not in text:
        line=server.stdout.readline()
        if not line and server.poll() is not None:raise RuntimeError(text)
        text+=line
    password=re.search(r'Demo password: (\w+)',text).group(1)
    _,sc=req('/api/login',{'email':'admin@example.test','password':password});cookie=sc.split(';')[0]
    token=req(ev+'/agent',{'slot':1},'admin')[0]['token'];sync()
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=os.environ.get('CVSG_QA_CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox','--disable-dev-shm-usage','--no-proxy-server'])
        errors=[]
        def login(width,height,mobile=False):
            page=browser.new_page(viewport={'width':width,'height':height},is_mobile=mobile,has_touch=mobile)
            page.on('pageerror',lambda e:errors.append(str(e)))
            session={'cookie':None}
            def bridge(url,opts):
                # Keep the actual HTTP API and auth, but bypass browser network policy.
                method=opts.get('method','GET');body=opts.get('body');headers={'Origin':base}
                if session['cookie']:headers['Cookie']=session['cookie']
                if body is not None:headers['Content-Type']='application/json'
                request=urllib.request.Request(base+url,data=body.encode() if body is not None else None,headers=headers,method=method)
                try:r=urllib.request.urlopen(request,timeout=10)
                except urllib.error.HTTPError as e:r=e
                with r:
                    if r.headers.get('Set-Cookie'):session['cookie']=r.headers['Set-Cookie'].split(';')[0]
                    return {'status':r.status,'body':r.read().decode('utf-8'),'type':r.headers.get('Content-Type','application/json')}
            page.expose_function('qaFetch',bridge)
            css=(root/'public/style.css').read_text();app=(root/'public/app.js').read_text()
            page.set_content('<meta name="viewport" content="width=device-width,initial-scale=1"><style>'+css+'</style><main id="root"></main><div id="toast"></div><dialog id="modal"></dialog>')
            page.add_script_tag(content='''Object.defineProperty(history,'replaceState',{value:()=>{}});window.fetch=async(url,opts={})=>{const r=await window.qaFetch(url,{method:opts.method||'GET',body:opts.body??null});return new Response(r.body,{status:r.status,headers:{'Content-Type':r.type}})};const orig=Object.getOwnPropertyDescriptor(HTMLImageElement.prototype,'src');Object.defineProperty(HTMLImageElement.prototype,'src',{get:orig.get,set(v){if(typeof v==='string'&&v.startsWith('/api/')){this.dataset.qaSrc=v;window.qaFetch(v,{method:'GET',body:null}).then(r=>{if(r.status===200){orig.set.call(this,'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(r.body))}else this.dispatchEvent(new Event('error'))});}else orig.set.call(this,v)}});''')
            page.add_script_tag(content=app,type='module')
            page.locator('input[name=email]').fill('admin@example.test');page.locator('input[name=password]').fill(password)
            page.get_by_role('button',name='Đăng nhập').click();page.get_by_role('heading',name='Studio · giám sát từ xa').wait_for(timeout=10000)
            return page
        def pair(page,id=1):page.locator(f'[data-action="cmd:pair:{id}"]').click();expect(page.locator('#modal')).to_be_visible();expect(page.locator('#pair-message')).to_be_visible()
        def phase(page,name):expect(page.locator('#pair-message')).to_have_attribute('data-phase',name,timeout=15000)
        page=login(1440,1000);pair(page);phase(page,'pending');c=cmd(1,page);exp=ack(c);phase(page,'ready');expect(page.locator('#pair-qr')).to_be_visible();expect(page.locator('#pair-link')).to_have_attribute('href','http://192.168.1.166:8787/pair/'+'a'*32);page.wait_for_function('document.querySelector("#pair-qr").naturalWidth > 0');expect(page.locator('#pair-clock')).to_have_text(re.compile(r'\d\d:\d\d'))
        if os.environ.get('CVSG_QA_SHOT'):page.screenshot(path=os.environ['CVSG_QA_SHOT'])
        sync({'id':c['id'],'state':'redeemed','expiresAt':exp});phase(page,'used');expect(page.locator('#pair-qr')).not_to_be_visible();sync({'id':c['id'],'state':'redeemed','expiresAt':exp},True);expect(page.locator('#pair-signal')).to_have_attribute('data-active','true',timeout=15000)
        page.locator('#pair-retry').click();phase(page,'pending');c2=cmd(1,page);assert c2['id']!=c['id'];ack(c2,secs=5,letter='b');phase(page,'ready');phase(page,'expired');expect(page.locator('#pair-retry')).to_be_enabled();page.locator('#pair-retry').click();phase(page,'pending');c3=cmd(1,page);ack(c3,'failed');phase(page,'failed');expect(page.locator('#pair-message')).to_contain_text('Thử nghiệm lỗi Agent');page.get_by_role('button',name='Đóng',exact=True).click();expect(page.locator('#modal')).not_to_be_visible()
        sync();pair(page,2);c4=cmd(2,page);page.get_by_role('button',name='Đóng',exact=True).click();ack(c4,letter='c');page.wait_for_timeout(3000);expect(page.locator('#modal')).not_to_be_visible()
        # Camera 2 acknowledgement cannot affect camera 1 dialog.
        sync();pair(page,1);c5=cmd(1,page);ack(c5,letter='d');phase(page,'ready');expect(page.locator('#pair-link')).to_contain_text('d'*32);page.get_by_role('button',name='Đóng',exact=True).click()
        page.locator('[data-action="diagnose:1"]').click();expect(page.locator('#modal')).to_contain_text('9001');page.get_by_role('button',name='Đóng',exact=True).click();page.locator('[data-action="focus-camera:1"]').click();expect(page.locator('.monitor[data-size="1"] .camera')).to_have_count(1);page.locator('#cam-filter').is_disabled();page.locator('[data-action="focus-camera:1"]').first.click();page.locator('#cam-filter').select_option('unallocated');expect(page.locator('.camera')).to_have_count(2);page.locator('#cam-filter').select_option('all')
        sync();phone=login(390,844,True);pair(phone);c6=cmd(1,phone);ack(c6,letter='e');phase(phone,'ready');assert phone.evaluate('document.documentElement.scrollWidth <= innerWidth');assert phone.locator('#modal').evaluate('(e)=>e.scrollWidth<=e.clientWidth+1');
        if os.environ.get('CVSG_QA_MOBILE_SHOT'):phone.screenshot(path=os.environ['CVSG_QA_MOBILE_SHOT'])
        phone.get_by_role('button',name='Đóng',exact=True).click();assert not errors,errors
        print('PASS browser: immediate QR modal, exact command, countdown, redeemed + video status, expiry, retry, failed command, close while pending, camera isolation, diagnostics, filters, mobile layout; no JS errors')
        browser.close()
finally:
    server.terminate();server.wait(timeout=5)
