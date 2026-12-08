import asyncio, time
from playwright.async_api import async_playwright
from common import APP_URL, CHROME
ACC = "localStorage.clear();localStorage.setItem('teledrome.accounts', JSON.stringify([{id:'t1',server:'%s',user:'ted',pass:'pw'}]));localStorage.setItem('teledrome.current', JSON.stringify('t1'))"
STATE = "({boot: !!document.querySelector('.boot'), bootText: (document.querySelector('.boot p')||{}).textContent, login: !!document.querySelector('.login'), err: (document.querySelector('.login-err')||{}).textContent, home: !!document.querySelector('#view .sec, #view .hero, #view .row'), sidebar: document.querySelectorAll('#sidebar .nav-item').length})"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME)
        errs=[]
        # 1. normal start: connecting screen, then Home
        pg = await b.new_page(viewport={'width':1920,'height':1080}); pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(APP_URL); await pg.evaluate(ACC % 'http://localhost:4533')
        async def slow(route):
            await asyncio.sleep(1.5); await route.continue_()
        await pg.route('**/auth/login', slow)
        await pg.reload(); await pg.wait_for_timeout(500)
        s = await pg.evaluate(STATE); print('normal, while logging in:', s['boot'], repr(s['bootText']))
        await pg.screenshot(path='/tmp/teledrome-shots/boot.png')
        await pg.wait_for_timeout(2500)
        s = await pg.evaluate(STATE); print('normal, after:', 'boot gone' if not s['boot'] else 'BOOT STILL', '| home' if s['home'] else '| NO HOME', '| sidebar items', s['sidebar'])
        await pg.close()
        # 2. server never answers: login screen after 15s
        pg = await b.new_page(viewport={'width':1920,'height':1080}); pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(APP_URL); await pg.evaluate(ACC % 'http://localhost:4599')
        hung = []
        await pg.route('http://localhost:4599/**', lambda route: hung.append(route))  # never answered
        t0 = time.time(); await pg.reload()
        await pg.wait_for_timeout(5000); s = await pg.evaluate(STATE); print('hanging, at 5s: boot', s['boot'], '| login', s['login'])
        await pg.wait_for_selector('.login', timeout=20000)
        s = await pg.evaluate(STATE); print('hanging, after %.0fs: login %s | error %r | boot gone %s' % (time.time()-t0, s['login'], s['err'], not s['boot']))
        print('  server field kept:', await pg.evaluate("document.getElementById('lg-server').value"))
        await pg.close()
        # 3. error while building the first screen: shown with Retry
        pg = await b.new_page(viewport={'width':1920,'height':1080})
        await pg.add_init_script("Object.defineProperty(window,'Player',{configurable:true,set(v){v.restore=function(){throw new Error('test boom')};this._P=v},get(){return this._P}})")
        await pg.goto(APP_URL); await pg.evaluate(ACC % 'http://localhost:4533'); await pg.reload(); await pg.wait_for_timeout(2000)
        s = await pg.evaluate(STATE); print('start error: screen', s['login'], '| message', repr(s['err']), '| retry', await pg.evaluate("!!document.getElementById('st-retry')"), '| focus', await pg.evaluate("document.activeElement.id"))
        await pg.screenshot(path='/tmp/teledrome-shots/boot-err.png')
        print(errs or 'no errors'); await b.close()
asyncio.run(main())
