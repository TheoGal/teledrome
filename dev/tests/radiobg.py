import asyncio
from playwright.async_api import async_playwright
from common import APP_URL, CHROME
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME); pg = await b.new_page(viewport={'width':1920,'height':1080})
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(APP_URL)
        await pg.evaluate("localStorage.clear();localStorage.setItem('teledrome.accounts', JSON.stringify([{id:'t1',server:'http://localhost:4533',user:'ted',pass:'pw'}]));localStorage.setItem('teledrome.current', JSON.stringify('t1'))")
        await pg.reload(); await pg.wait_for_timeout(1800)
        print('sidebar:', await pg.evaluate("[...document.querySelectorAll('.nav-item')].map(n=>n.textContent.trim()).join(', ')"))
        await pg.evaluate("document.querySelector('.nav-item[data-v=radio]').click()"); await pg.wait_for_timeout(1200)
        print('page title:', await pg.evaluate("document.querySelector('.page h1, .page-title').textContent"))
        await pg.evaluate("document.querySelector('[data-act=play-radio]').click()"); await pg.wait_for_timeout(800)
        await pg.evaluate("document.querySelector('[data-act=open-np], [data-act=now-playing]').click()"); await pg.wait_for_timeout(800)
        print('np bg:', await pg.evaluate("getComputedStyle(document.querySelector('.np-ov')).backgroundColor"), 'theme bg:', await pg.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--bg')"))
        await pg.screenshot(path='/tmp/teledrome-shots/radiobg.png')
        await pg.evaluate("document.dispatchEvent(new KeyboardEvent('keydown',{keyCode:461,bubbles:true}))"); await pg.wait_for_timeout(500)
        await pg.evaluate("document.querySelector('.nav-item[data-v=settings]').click()"); await pg.wait_for_timeout(1000)
        await pg.evaluate("document.querySelector('[data-k=showFolders][data-v=false]').click()"); await pg.wait_for_timeout(800)
        print('sidebar w/o folders:', await pg.evaluate("[...document.querySelectorAll('.nav-item')].map(n=>n.textContent.trim()).join(', ')"))
        print('accent White:', await pg.evaluate("[...document.querySelectorAll('[data-k=accent]')].filter(e=>e.textContent.includes('White')).map(e=>e.dataset.v).join()"))
        print(errs or 'no errors'); await b.close()
asyncio.run(main())
