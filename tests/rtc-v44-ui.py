"""Offline Chromium UI fixture: mocked API responses, real rendering of a synthetic JPEG.
Does NOT validate browser networking, camera permission or WebRTC ICE.
"""
from pathlib import Path
import json, re, os
from playwright.sync_api import sync_playwright, expect
root=Path(__file__).resolve().parents[1]
common=(root/'public/rtc-common.js').read_text().replace('export ','')
js=(root/'lan-pilot/public/webrtc.js').read_text().split('\n',1)[1]
html=(root/'lan-pilot/public/webrtc.html').read_text().replace('<link rel="stylesheet" href="/webrtc.css">','<style>'+(root/'lan-pilot/public/webrtc.css').read_text()+'</style>').replace('<script type="module" src="/webrtc.js"></script>','').replace('<script type="module" src="/broadcast.js"></script>','').replace('<script type="module" src="/workspace.js"></script>','')
frame=json.loads((root/'tests/rtc-frame-fixture.json').read_text())
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.environ.get('CVSG_QA_CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox','--disable-dev-shm-usage'])
    page=b.new_page(viewport={'width':1440,'height':900});errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.set_content(html)
    page.add_script_tag(content='''window.qaFrame=false; const fixture={id:'fixture-only',name:'Camera 01',url:'https://example.test/camera#demo',qr:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 50 50"><rect width="50" height="50" fill="white"/><rect x="10" y="10" width="30" height="30" fill="black"/></svg>',claimUntil:Date.now()+300000,claimed:false,iceServers:[]};window.fetch=async (u,o)=>{const b=JSON.parse(o.body),d=b.op==='list'?{rooms:[]}:b.op==='create'?fixture:b.op==='park'?{...fixture,dormant:true,claimed:false,url:null,qr:null}:b.op==='poll'?(window.qaFrame?{claimed:true,frameId:'f1',frame:FRAME}:{claimed:false}):{ok:true};return new Response(JSON.stringify(d),{headers:{'Content-Type':'application/json'}})};'''.replace('FRAME',json.dumps(frame)))
    page.add_script_tag(content=common+'\n'+js)
    expect(page.locator('#stats')).to_contain_text('0 / 16');page.locator('#add').click();expect(page.locator('#qr-dialog')).to_be_visible();expect(page.locator('.tile')).to_have_count(1)
    page.evaluate('window.qaFrame=true');expect(page.locator('.tile .chip')).to_have_text('HTTPS · ẢNH DỰ PHÒNG');expect(page.locator('#qr-dialog')).not_to_be_visible();assert page.locator('.tile img').evaluate('(i)=>i.complete&&i.naturalWidth===160');expect(page.locator('#stats')).to_contain_text('1 ảnh HTTPS');expect(page.locator('.tile .chip')).not_to_contain_text('LIVE')
    page.evaluate('window.qaFrame=false');expect(page.locator('.tile .chip')).to_contain_text('Chờ QR');expect(page.locator('.tile img')).not_to_be_visible();page.on('dialog',lambda d:d.accept());page.locator('#end').click();expect(page.locator('.tile .chip')).to_have_text('Camera đã lưu');page.locator('[data-cmd=remove]').click();expect(page.locator('#stats')).to_contain_text('0 / 16');assert not errors,errors
    # Mobile layout, no camera access attempted in this managed Chromium.
    phone=b.new_page(viewport={'width':390,'height':844});mobile=(root/'public/camera.html').read_text().replace('<link rel="stylesheet" href="/camera.css">','<style>'+(root/'public/camera.css').read_text()+'</style>').replace('<script type="module" src="/camera.js"></script>','');phone.set_content(mobile);assert phone.evaluate('document.documentElement.scrollWidth<=innerWidth+1');expect(phone.locator('#transport')).to_have_value('rtc');expect(phone.locator('#transport option')).to_have_count(2)
    b.close();print('PASS: offline Studio QR / HTTPS JPEG rendering / removal; mobile layout. Mock API, no live media.')
