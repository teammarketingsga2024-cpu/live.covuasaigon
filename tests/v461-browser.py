"""Browser rendering with a local HTTP API bridge. CDN player is an explicitly labelled fixture, not live video."""
from pathlib import Path
import base64,json,os,re,subprocess,urllib.request,urllib.error
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright,expect
root=Path(__file__).resolve().parents[1]
proc=subprocess.Popen(['node','tests/v46-browser-fixture.mjs'],cwd=root,stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True)
boot=json.loads(proc.stdout.readline()); out=Path(os.environ.get('CVSG_QA_SHOT','/tmp'));out.mkdir(exist_ok=True)
def request(base,route,opts):
    body=opts.get('body');raw=body.encode() if isinstance(body,str) else None
    r=urllib.request.Request(base+route,data=raw,headers={'Origin':base,**(opts.get('headers') or {})},method=opts.get('method','GET'))
    try:res=urllib.request.urlopen(r,timeout=12)
    except urllib.error.HTTPError as err:res=err
    with res:return {'status':res.status,'body':res.read().decode('utf-8',errors='replace')}
def uri(file):return 'data:image/webp;base64,'+base64.b64encode((root/'public'/file).read_bytes()).decode()
try:
 with sync_playwright() as w:
  browser=w.chromium.launch(executable_path=os.environ.get('CVSG_QA_CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox','--disable-dev-shm-usage']);errors=[]
  def open_page(name,width,height,query='',local=False):
    base=boot['studio'] if local else boot['origin'];folder=root/('lan-pilot/public' if local else 'public');page=browser.new_page(viewport={'width':width,'height':height});page.on('pageerror',lambda e:errors.append(str(e)))
    page.expose_function('qaFetch',lambda route,opts:request(base,route,opts));html=(folder/(name+'.html')).read_text()
    html=re.sub(r'<link rel="stylesheet" href="/([^"?]+)(?:\?[^" ]*)?">',lambda m:'<style>'+((folder/m[1]) if (folder/m[1]).exists() else root/'public'/m[1]).read_text()+'</style>',html)
    html=re.sub(r'<script[^>]*src="[^"]+"[^>]*></script>','',html)
    for file in ['logo-chess.webp','logo-art.webp']:
      html=html.replace('src="/'+file+'"','src="'+uri(file)+'"')
    page.set_content(html)
    page.add_script_tag(content="""window.fetch=async(path,opts={})=>{const r=await window.qaFetch(path,{method:opts.method||'GET',body:opts.body??null,headers:opts.headers||{}});return new Response(r.body,{status:r.status,headers:{'Content-Type':'application/json'}})};Object.defineProperty(history,'replaceState',{value:()=>{}});""")
    if name in ['live','watch']:
      js=(folder/(name+'.js')).read_text().replace('location.href',json.dumps('https://saigon-live.test/'+name+query)).replace('location.hash',json.dumps(''))
      for file in ['logo-chess.webp','logo-art.webp']:js=js.replace("'/"+file+"'",json.dumps(uri(file)))
      js=js.replace('f.src=u.href;',"f.srcdoc='<body style=\"background:#102e4d;color:white;font:16px system-ui;display:grid;place-items:center;height:90vh\">QA · TRÌNH PHÁT MẪU, KHÔNG PHẢI LIVE</body>'; ")
      js=js.replace('iframe.src=url.href;',"iframe.srcdoc='<body style=\"background:#102e4d;color:white;font:16px system-ui;display:grid;place-items:center;height:90vh\">QA · TRÌNH PHÁT MẪU, KHÔNG PHẢI LIVE</body>'; ")
      page.add_script_tag(content=js,type='module')
    elif name=='webrtc':
      common=(root/'public/rtc-common.js').read_text().replace('export ','');js=re.sub(r'^import .*?;\n','',(folder/'webrtc.js').read_text(),flags=re.M);page.add_script_tag(content=common+'\n'+js,type='module');page.add_script_tag(content=(folder/'workspace.js').read_text(),type='module');js=re.sub(r'^import .*?;\n','',(folder/'broadcast.js').read_text(),flags=re.M);page.add_script_tag(content=common+'\n'+js,type='module')
    return page
  desktop=open_page('live',1440,1000);expect(desktop.locator('.live-card')).to_have_count(4);expect(desktop.locator('#event-count')).to_have_text('2');expect(desktop.locator('#camera-count')).to_have_text('4');expect(desktop.locator('#live-grid')).not_to_contain_text('CAM 02');expect(desktop.locator('#live-grid')).not_to_contain_text('Tên không công khai');assert desktop.locator('.live-card:visible').count()==4;desktop.screenshot(path=str(out/'Saigon-Live-V4.6.1-Tong-camera.png'),full_page=True)
  desktop.locator('.filter-details summary').click();desktop.locator('#live-activity').select_option('art');assert desktop.locator('.live-card:visible').count()==2;desktop.locator('#live-activity').select_option('');desktop.locator('#live-play-all').click();expect(desktop.locator('.live-frame iframe')).to_have_count(3);desktop.locator('#live-stop-all').click();expect(desktop.locator('.live-frame iframe')).to_have_count(0);desktop.locator('#live-event').select_option(boot['chessId']);assert desktop.locator('.live-card:visible').count()==2;desktop.locator('#live-event').select_option('');assert desktop.locator('.live-card:visible').count()==4
  phone=open_page('watch',390,844,'?q=thi+sinh+my+thuat+mau+A');expect(phone.locator('#boards .board')).to_have_count(1);expect(phone.locator('#boards')).to_contain_text('Thí sinh mỹ thuật mẫu A');phone.locator('#boards .board').click();expect(phone.locator('#board-title')).to_have_text('Thí sinh mỹ thuật mẫu A');expect(phone.locator('#board-note')).to_contain_text('Bàn vẽ 1');assert phone.evaluate('document.documentElement.scrollWidth<=innerWidth+1');phone.screenshot(path=str(out/'Saigon-Live-V4.6.1-Tim-thi-sinh.png'),full_page=True);expect(phone.locator('#frame-wrap iframe')).to_have_count(1);phone.locator('#stop').click();expect(phone.locator('#frame-wrap iframe')).to_have_count(0)
  phone_live=open_page('live',390,844);expect(phone_live.locator('.live-card')).to_have_count(4);assert phone_live.evaluate('document.documentElement.scrollWidth<=innerWidth+1');phone_live.screenshot(path=str(out/'Saigon-Live-V4.6.1-Mobile.png'),full_page=True)
  studio=open_page('webrtc',1440,900,local=True);expect(studio.locator('#empty')).to_be_visible();studio.locator('#add').click();expect(studio.locator('#qr-dialog')).to_be_visible();expect(studio.locator('.tile')).to_have_count(1);studio.locator('#close').click();studio.screenshot(path=str(out/'Saigon-Live-V4.6.1-Studio.png'),full_page=True);studio.evaluate("location.hash='broadcast'");expect(studio.locator('#broadcast')).to_be_visible();expect(studio.locator('#camera-panel')).not_to_be_visible();studio.screenshot(path=str(out/'Saigon-Live-V4.6.1-Phat-song.png'),full_page=True)
  expect(studio.locator('#website-health')).to_contain_text('đã có cấu hình');assert not errors,errors;print('PASS: browser desktop & mobile, mixed event camera grid, filtering, mock CDN playback/stop, cross-event art search Studio QR creation and tab switching; actual local HTTP API bridge, no physical camera or CDN tested.');browser.close()
finally:
 proc.terminate();proc.wait(timeout=5)
