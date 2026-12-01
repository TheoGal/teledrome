import asyncio
from playwright.async_api import async_playwright
from common import APP_URL, CHROME
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME); pg = await b.new_page(viewport={'width':1920,'height':1080})
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(APP_URL)
        await pg.evaluate("localStorage.clear();localStorage.setItem('teledrome.accounts', JSON.stringify([{id:'t1',server:'http://localhost:4533',user:'ted',pass:'pw'}]));localStorage.setItem('teledrome.current', JSON.stringify('t1'))")
        await pg.reload(); await pg.wait_for_timeout(1500)
        g = "document.querySelector('.page-sub').textContent+' | '+UI.list(document.querySelector('[data-list]').dataset.list).slice(0,3).map(x=>x.name+' '+x.albumCount+'/'+x.songCount).join(', ')"
        await pg.evaluate("document.querySelector('.nav-item[data-v=genres]').click()"); await pg.wait_for_timeout(1200)
        print('all libraries:', await pg.evaluate(g))
        await pg.evaluate("API.setLibs(['2'])")
        await pg.evaluate("document.querySelector('.nav-item[data-v=home]').click()"); await pg.wait_for_timeout(800)
        await pg.evaluate("document.querySelector('.nav-item[data-v=genres]').click()"); await pg.wait_for_timeout(1200)
        print('Classical only:', await pg.evaluate(g))
        await pg.evaluate("document.querySelector('#view [data-act=open-genre]').click()"); await pg.wait_for_timeout(1300)
        print('genre page:', await pg.evaluate("document.querySelector('.page-head h1').textContent+' | '+document.querySelectorAll('#view .card').length+' albums'"))
        print(errs or 'no errors'); await b.close()
asyncio.run(main())
