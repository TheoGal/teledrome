import asyncio, json, urllib.request
from playwright.async_api import async_playwright
from common import APP_URL, CHROME
def log():
    r=urllib.request.Request('http://localhost:4533/api/_artistlog',headers={'x-nd-authorization':'Bearer tok1'}); return json.load(urllib.request.urlopen(r))
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME); pg = await b.new_page(viewport={'width':1920,'height':1080})
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(APP_URL)
        await pg.evaluate("localStorage.clear();localStorage.setItem('teledrome.auth', JSON.stringify({server:'http://localhost:4533',user:'ted',pass:'pw'}))")
        await pg.reload(); await pg.wait_for_timeout(1500)
        print('sidebar:', await pg.evaluate("[...document.querySelectorAll('#sidebar .nav-item span')].map(s=>s.textContent).join(', ')"))
        for v in ['album-artists','artists']:
            await pg.evaluate(f"document.querySelector('.nav-item[data-v=\"{v}\"]').click()"); await pg.wait_for_timeout(1200)
            print(v, '|', await pg.evaluate("document.querySelector('.page-title, h1').textContent"), '|', await pg.evaluate("document.querySelector('.page-sub').textContent"), '| on:', await pg.evaluate("document.querySelector('#sidebar .nav-item.on').dataset.v"), '|', log()[-1])
        # sort desc on Artists only, check Album artists keeps its own prefs
        await pg.evaluate("document.querySelector('[data-act=sort-dir]').click()"); await pg.wait_for_timeout(900)
        print('artists desc first:', await pg.evaluate("document.querySelector('#view .card, #view .ir').textContent.trim().slice(0,30)"))
        await pg.evaluate("document.querySelector('.nav-item[data-v=\"album-artists\"]').click()"); await pg.wait_for_timeout(1000)
        print('album-artists dir:', await pg.evaluate("document.querySelector('[data-act=sort-dir]').dataset.v"))
        await pg.evaluate("document.querySelector('#view .card').click()"); await pg.wait_for_timeout(1000)
        print('opened:', await pg.evaluate("document.querySelector('.page-title, h1').textContent"))
        await pg.screenshot(path='/tmp/teledrome-shots/aa.png')
        print(errs or 'no errors'); await b.close()
asyncio.run(main())
