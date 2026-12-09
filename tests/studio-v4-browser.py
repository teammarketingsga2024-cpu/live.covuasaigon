"""Real Chromium UI and H.264 decode with local HTTP fixture, no Windows/phone/Render.
Run: python tests/studio-v4-browser.py. Optional CVSG_QA_SHOT directory.
"""
from pathlib import Path
import os, json, base64, subprocess, re, tempfile
from playwright.sync_api import sync_playwright, expect
root=Path(__file__).resolve().parents[1]
with tempfile.TemporaryDirectory() as tmp:
    video=Path(tmp)/'test.mp4'
    # Synthetic board, not actual camera footage. Render frames with changing timer.
    from PIL import Image, ImageDraw, ImageFont
    from io import BytesIO
    board=Image.new('RGB',(640,360),'#324744');d=ImageDraw.Draw(board)
    for y in range(8):
        for x in range(8):
            left=185+x*34;top=36+y*34;d.rectangle((left,top,left+33,top+33),fill='#e5d4b6' if (x+y)%2==0 else '#896c4e')
    for x in range(8):
        for y in [0,1,6,7]:
            left=185+x*34;top=36+y*34;d.ellipse((left+9,top+9,left+25,top+25),fill='#282b2e' if y<2 else '#fff9e9',outline='#161c20')
    d.rectangle((0,0,640,25),fill='#142933');d.text((12,6),'SYNTHETIC SRT FIXTURE / NO REAL CAMERA',fill='white');d.text((12,326),'CVSG QA - test material',fill='#d8e7e0')
    ff=subprocess.Popen(['ffmpeg','-v','error','-f','rawvideo','-pixel_format','rgb24','-video_size','640x360','-framerate','25','-i','pipe:0','-an','-c:v','libx264','-threads','2','-profile:v','baseline','-pix_fmt','yuv420p','-g','25','-sc_threshold','0','-movflags','+frag_keyframe+empty_moov+default_base_moof','-f','mp4',str(video)],stdin=subprocess.PIPE)
    for n in range(150):
        frame=board.copy();dr=ImageDraw.Draw(frame);dr.rectangle((465,40,628,72),fill='#17252e');dr.text((477,50),f'FRAME {n:04d}',fill='white');dr.ellipse((220+n%160,170,232+n%160,182),fill='#33d7bc');ff.stdin.write(frame.tobytes())
    ff.stdin.close();assert ff.wait()==0
    data=video.read_bytes();i=data.index(b'avcC');codec='avc1.'+data[i+5:i+8].hex()
    qr=subprocess.check_output(['node','--input-type=module','-e',"import Q from './lan-pilot/vendor/QRCode/index.js'; import L from './lan-pilot/vendor/QRCode/QRErrorCorrectLevel.js'; const q=new Q(-1,L.M);q.addData('http://192.168.1.166:8787/pair/'+'a'.repeat(32));q.make();let d='',n=q.getModuleCount();for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(q.isDark(y,x))d+=`M${x+4} ${y+4}h1v1h-1z`;console.log(`<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 ${n+8} ${n+8}\"><rect width=\"100%\" height=\"100%\" fill=\"white\"/><path d=\"${d}\"/></svg>`);"],cwd=root,text=True).strip()
    mock='''const clip=Uint8Array.from(atob(CLIP),x=>x.charCodeAt(0)),codec=CODEC,qr=QR;const p={serverUrl:'https://cvsg-live.onrender.com',eventId:'11111111-1111-4111-8111-111111111111',name:'CVSG · Sự kiện thử nghiệm',slot:1,adapter:'Wi-Fi',lastIp:'192.168.1.166',reserved:[]};let ready=false,profile=null,cams=[],pairCount=0;const adapters=[{name:'Wi-Fi',ip:'192.168.1.166'}];window.qaRedeem=()=>{let c=cams[0];c.pair.state='redeemed';c.active=true;c.source='srt';c.codec=codec;c.epoch=1;c.kbps=2100;c.fragments=4;};window.fetch=async(url,opt={})=>{let v={},status=200,path=String(url);const b=opt.body?JSON.parse(opt.body):{};if(path==='/api/state')v={profile,phase:ready?'running':'stopped',version:'4.0.0',message:'Studio đã sẵn sàng',adapters,cloudOnline:ready,cloudState:ready?'setup':null,ip:'192.168.1.166',cameras:cams,nextId:cams.length+1};else if(path==='/api/setup'){profile=structuredClone(p);v={ok:true}}else if(path==='/api/start'){ready=true;v={ok:true}}else if(path==='/api/add'||path==='/api/pair'){let id=b.id||cams.length+1,c=cams.find(x=>x.id===id);if(!c){c={id,name:'Camera '+String(id).padStart(2,'0'),boards:[id],reserved:true,active:false,source:null,epoch:0,test:false,recording:false,detail:'Chờ tín hiệu SRT'};cams.push(c);profile.reserved.push(id)}const pairId='test-'+(++pairCount),exp=Date.now()+300000;c.pair={id:pairId,state:'issued',expiresAt:exp};v={id,pairId,exp,qr,url:'http://192.168.1.166:8787/pair/'+'a'.repeat(32)}}else if(path==='/api/video/1'){let timer;return new Response(new ReadableStream({start(c){c.enqueue(clip);opt.signal?.addEventListener('abort',()=>{try{c.close()}catch{}})},cancel(){clearTimeout(timer)}}),{headers:{'Content-Type':'video/mp4'}})}else if(path==='/api/stop'){ready=false;cams=[];v={ok:true}}else{v={error:'Unknown'};status=404}return new Response(JSON.stringify(v),{status,headers:{'Content-Type':'application/json'}})};'''.replace('CLIP',json.dumps(base64.b64encode(data).decode())).replace('CODEC',json.dumps(codec)).replace('QR;',json.dumps(qr)+';')
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=os.environ.get('CVSG_QA_CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox','--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required'])
        errs=[]
        for width,height in [(1440,960),(390,844)]:
            page=browser.new_page(viewport={'width':width,'height':height});page.on('pageerror',lambda e:errs.append(str(e)))
            html=(root/'lan-pilot/public/studio.html').read_text().replace('<link rel="stylesheet" href="/studio.css">','<style>'+(root/'lan-pilot/public/studio.css').read_text()+'</style>').replace('<script src="/studio.js"></script>','')
            page.set_content(html);page.add_script_tag(content=mock);page.add_script_tag(content=(root/'lan-pilot/public/studio.js').read_text())
            expect(page.locator('#modal-title')).to_have_text('Cài đặt Studio');page.locator('#config').fill('{"test":"fixture"}');page.locator('#save-setup').click();expect(page.locator('#header-status')).to_contain_text('Studio Online',timeout=10000)
            page.locator('#add-top').click();expect(page.locator('#qr')).to_be_visible();expect(page.locator('#pair-clock')).to_have_text(re.compile(r'\d\d:\d\d'));page.wait_for_function('document.querySelector("#qr").naturalWidth>0');
            if width==1440 and os.environ.get('CVSG_QA_SHOT'):page.screenshot(path=str(Path(os.environ['CVSG_QA_SHOT'])/'CVSG-Live-V4.0-QR.png'))
            page.evaluate('qaRedeem()');expect(page.locator('#modal')).not_to_be_visible(timeout=12000);page.wait_for_function('document.querySelector(".tile video")?.currentTime>0.2 && document.querySelector(".tile video")?.readyState>=2',timeout=15000);expect(page.locator('.tile .status')).to_have_text('SRT · LIVE LAN');expect(page.locator('.tile .overlay')).not_to_be_visible();
            if os.environ.get('CVSG_QA_SHOT'):page.screenshot(path=str(Path(os.environ['CVSG_QA_SHOT'])/('CVSG-Live-V4.0-Studio.png' if width==1440 else 'CVSG-Live-V4.0-Mobile.png')))
            page.locator('#add-top').click();expect(page.locator('#modal-title')).to_have_text('Ghép nối CAM 02');page.locator('#close-modal').click();expect(page.locator('.tile')).to_have_count(2);page.close()
        assert not errs,errs;browser.close();print('PASS Chromium desktop/mobile setup, Add CAM -> QR -> SRT -> video playing, second CAM (HTTP fixture + real H.264 decode)')
