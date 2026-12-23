import asyncio
from playwright.async_api import async_playwright
from common import APP_URL, CHROME
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME)
        pg = await b.new_page(viewport={'width':1920,'height':1080})
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(APP_URL)
        await pg.evaluate("localStorage.clear();localStorage.setItem('teledrome.accounts', JSON.stringify([{id:'t1',server:'http://localhost:4533',user:'ted',pass:'pw'}]));localStorage.setItem('teledrome.current', JSON.stringify('t1'))")
        await pg.reload(); await pg.wait_for_timeout(1500)
        await pg.evaluate("document.querySelector('.nav-item[data-v=artists]').click()"); await pg.wait_for_timeout(1200)
        await pg.evaluate("document.querySelector('#view .card.artist').click()"); await pg.wait_for_timeout(2000)
        head = await pg.evaluate("document.querySelector('#bio').innerText")
        print('header:', repr(head[-90:]))
        await pg.screenshot(path='/tmp/bio-head.png', clip={'x':300,'y':0,'width':1620,'height':560})
        await pg.evaluate("document.querySelector('.more-btn').click()"); await pg.wait_for_timeout(600)
        ps = await pg.evaluate("[...document.querySelectorAll('.bio-full p')].map(p=>p.textContent)")
        print('More paragraphs:', len(ps), [x[:40] for x in ps])
        await pg.screenshot(path='/tmp/bio-more.png')
        ok = ('decades. Second' in head or 'decades.  Second' in head or 'decades.\nSecond' not in head) and 'decades.Second' not in head and 'London.Source' not in head \
             and len(ps) == 3 and ps[-1] == 'Source: Wikipedia'
        print('OK' if ok else 'FAIL'); print(errs or 'no errors'); await b.close()
asyncio.run(main())
