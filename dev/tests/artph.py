import asyncio
from playwright.async_api import async_playwright
from common import APP_URL, CHROME
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME); pg = await b.new_page(viewport={'width':1920,'height':1080})
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(APP_URL)
        await pg.evaluate("localStorage.clear();localStorage.setItem('teledrome.accounts', JSON.stringify([{id:'t1',server:'http://localhost:4533',user:'ted',pass:'pw'}]));localStorage.setItem('teledrome.current', JSON.stringify('t1'));localStorage.setItem('teledrome.settings', JSON.stringify({theme:'dark'}))")
        await pg.reload(); await pg.wait_for_timeout(1800)
        await pg.evaluate("document.querySelector('.nav-item[data-v=artists]').click()"); await pg.wait_for_timeout(1800)
        print('artist cards with photo / placeholder:', await pg.evaluate("(()=>{const c=[...document.querySelectorAll('.card-art.round .ph')];return c.filter(x=>x.querySelector('img')).length+' / '+c.filter(x=>!x.querySelector('img')).length})()"))
        await pg.screenshot(path='/tmp/teledrome-shots/artph.png')
        # open an artist with no image
        await pg.evaluate("[...document.querySelectorAll('.card')].find(c=>!c.querySelector('.card-art.round img')).click()"); await pg.wait_for_timeout(1500)
        print('artist page: art img', await pg.evaluate("!!document.querySelector('.dh-art img')"), 'blurred bg', await pg.evaluate("!!document.querySelector('.dh-bg')"))
        await pg.screenshot(path='/tmp/teledrome-shots/artph2.png')
        await pg.evaluate("history.back ? 0 : 0"); 
        print(errs or 'no errors'); await b.close()
asyncio.run(main())
