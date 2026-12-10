"""Actual WebRTC media in independent Chromium contexts; fake moving cameras, no Windows/iOS.
Run: python tests/rtc-v44-browser.py (requires Playwright and Chromium).
"""
import json, os, subprocess, time
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
root=Path(__file__).resolve().parents[1]
proc=subprocess.Popen(['node','tests/rtc-v44-fixture.mjs'],cwd=root,stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True)
try:
    cfg=json.loads(proc.stdout.readline());base=cfg['studio'];origin=cfg['origin']
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=os.environ.get('CVSG_QA_CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox','--disable-dev-shm-usage','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--autoplay-policy=no-user-gesture-required'])
        desktop=browser.new_context(viewport={'width':1440,'height':900},permissions=['clipboard-read','clipboard-write']); page=desktop.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        page.goto(base+'/webrtc');expect(page.locator('h1')).to_have_text('Studio WebRTC');expect(page.locator('#stats')).to_contain_text('0 / 16')
        phones=[]
        def open_phone():
            page.locator('#add').click();expect(page.locator('#qr-dialog')).to_be_visible(timeout=35000);page.locator('#copy').click();url=page.evaluate('navigator.clipboard.readText()');assert url.startswith(origin+'/camera#');ctx=browser.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,permissions=['camera']);phone=ctx.new_page();phone.on('pageerror',lambda e:errors.append(str(e)));phone.goto(url);expect(phone.locator('#start')).to_be_enabled(timeout=15000);phone.locator('#start').click();expect(phone.locator('#badge')).to_have_text('LIVE',timeout=45000);return ctx,phone,url
        a,ph1,url1=open_phone();phones.append(a);expect(page.locator('.tile').nth(0).locator('.chip')).to_have_text('WEBRTC · LIVE',timeout=45000);expect(page.locator('#qr-dialog')).not_to_be_visible();print('PASS: real WebRTC camera 1, moving frames, one-time QR',flush=True)
        v=page.locator('.tile').nth(0).locator('video');assert v.evaluate('(v)=>v.videoWidth')>0;before=v.evaluate('(v)=>v.currentTime');time.sleep(1.2);assert v.evaluate('(v)=>v.currentTime')>before
        b,ph2,url2=open_phone();phones.append(b);expect(page.locator('#stats')).to_contain_text('2 đang có hình',timeout=45000);print('PASS: two simultaneous WebRTC camera peers',flush=True)
        shots=os.environ.get('CVSG_QA_SHOT');
        if shots: page.screenshot(path=str(Path(shots)/'CVSG-Live-V4.4-Studio.png'));ph1.screenshot(path=str(Path(shots)/'CVSG-Live-V4.4-Dien-thoai.png'))
        ph1.locator('#stop').click();expect(page.locator('.tile').nth(0).locator('.chip')).to_contain_text('Chờ camera',timeout=20000);expect(page.locator('.tile').nth(1).locator('.chip')).to_have_text('WEBRTC · LIVE');ph1.locator('#start').click();expect(page.locator('#stats')).to_contain_text('2 đang có hình',timeout=45000);print('PASS: stop / restart independent phone',flush=True)
        page.reload();expect(page.locator('#stats')).to_contain_text('2 đang có hình',timeout=65000);print('PASS: receiver page reload reconnects both peers',flush=True)
        # Revoke QR/phone and replace one camera, leaving the other live.
        page.on('dialog',lambda d:d.accept());page.locator('.tile').nth(0).locator('[data-cmd=repair]').click();expect(page.locator('#qr-dialog')).to_be_visible(timeout=35000);page.locator('#copy').click();url=page.evaluate('navigator.clipboard.readText()');assert url!=url1;expect(ph1.locator('#badge')).to_have_text('Lỗi',timeout=20000);assert ph1.locator('video').evaluate('(v)=>v.srcObject===null');ph1.goto(url);expect(ph1.locator('#start')).to_be_enabled(timeout=15000);ph1.locator('#start').click();expect(page.locator('#stats')).to_contain_text('2 đang có hình',timeout=45000);print('PASS: re-pair revokes previous session and new QR works',flush=True)
        page.locator('#end').click();expect(page.locator('#stats')).to_contain_text('0 / 16');assert not errors,errors;browser.close()
finally:
    proc.terminate();proc.wait(timeout=10)
