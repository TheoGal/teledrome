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
        await pg.evaluate("document.querySelector('.nav-item[data-v=playlists]').click()"); await pg.wait_for_timeout(1300)
        print('playlists:', await pg.evaluate("document.querySelector('.page-sub').textContent"))
        await pg.evaluate("document.querySelector('[data-act=filter-open]').click()"); await pg.wait_for_timeout(600)
        print('filters:', await pg.evaluate("[...document.querySelectorAll('.fl-label')].map(e=>e.textContent).join(', ')"))
        await pg.evaluate("document.querySelector('.fl-row[data-k=smart]').click()"); await pg.wait_for_timeout(200)
        await pg.evaluate("document.querySelector('[data-act=fl-done]').click()"); await pg.wait_for_timeout(1200)
        print('smart only:', await pg.evaluate("document.querySelector('.page-sub').textContent"))
        print(errs or 'no errors'); await b.close()
asyncio.run(main())
