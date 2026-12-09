"""Optional browser smoke test (Python Playwright + Chromium)."""
import os, subprocess, re, time, json, urllib.request, urllib.error
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
server=subprocess.Popen(['node','web/server.mjs','--demo'],cwd=root,env={**os.environ,'PORT':'18822'},stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True,bufsize=1)
try:
    out=''
    while 'Demo password:' not in out:
        line=server.stdout.readline()
        if not line and server.poll() is not None: raise RuntimeError(out)
        out+=line
    password=re.search(r'Demo password: (\w+)',out).group(1)
    base='http://127.0.0.1:18822'
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--disable-dev-shm-usage','--no-proxy-server'])
        page=browser.new_page(viewport={'width':1440,'height':1000})
        errors=[];page.on('pageerror',lambda error: errors.append(str(error)))
        page.goto(base,wait_until='domcontentloaded',timeout=10000)
        page.locator('input[name=email]').fill('admin@example.test');page.locator('input[name=password]').fill(password);page.get_by_role('button',name='Đăng nhập').click();page.get_by_role('heading',name='Studio · giám sát từ xa').wait_for(timeout=10000)
        page.screenshot(path='/mnt/data/build-v3/admin.png',full_page=True)
        page.get_by_role('button',name='Vòng đấu & xếp cặp').click();page.get_by_role('button',name='Vòng tiếp').click();page.get_by_text('4 / 7',exact=True).wait_for(timeout=5000)
        page.get_by_role('button',name='Gán bàn đấu').click();page.locator('input[name=boards1]').fill('1, 2, 3, 4');page.get_by_role('button',name='Lưu sơ đồ bàn').click();page.get_by_text('Đã lưu.',exact=True).wait_for(timeout=5000)
        page.get_by_role('button',name='Hiệu chỉnh vùng zoom').click();page.locator('#zoom-camera').select_option('4');page.locator('#zoom-board').select_option('14');page.locator('input[name=w]').fill('50');page.locator('input[name=h]').fill('70');page.get_by_role('button',name='Lưu vùng zoom').click();page.get_by_text('Đã lưu.',exact=True).wait_for(timeout=5000)
        phone=browser.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True);phone.on('pageerror',lambda error: errors.append(str(error)));phone.goto(base,wait_until='domcontentloaded',timeout=10000);phone.locator('input[name=email]').fill('parent@example.test');phone.locator('input[name=password]').fill(password);phone.get_by_role('button',name='Đăng nhập').click();phone.get_by_role('heading',name='Giải cờ vua thử nghiệm').wait_for(timeout=10000);phone.get_by_text('Camera 04',exact=True).wait_for(timeout=5000);assert 'Bàn 14' in phone.locator('body').inner_text();phone.screenshot(path='/mnt/data/build-v3/parent.png',full_page=True);assert phone.evaluate('document.documentElement.scrollWidth <= innerWidth');assert not errors,errors
        print('PASS browser: admin login, round change, mapping, zoom, mobile parent sees Camera 04/board 14, no page JS errors')
        browser.close()
finally:
    server.terminate();server.wait(timeout=5)
