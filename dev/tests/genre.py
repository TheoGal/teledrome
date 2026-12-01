import asyncio
from playwright.async_api import async_playwright
from common import APP_URL, CHROME
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME)
        pg = await b.new_page(viewport={'width':1920,'height':1080})
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(APP_URL)
        await pg.evaluate("localStorage.clear();localStorage.setItem('teledrome.accounts', JSON.stringify([{id:'t1',server:'http://localhost:4533',user:'ted',pass:'pw'}]));localStorage.setItem('teledrome.current', JSON.stringify('t1'));localStorage.setItem('teledrome.settings', JSON.stringify({theme:'light'}))")
        await pg.reload(); await pg.wait_for_timeout(1500)
        head="[...document.querySelectorAll('.tt-head')].map(h=>h.textContent.trim()).join(' / ')"
        await pg.evaluate("document.querySelector('.nav-item[data-v=tracks]').click()"); await pg.wait_for_timeout(1200)
        print('tracks:', await pg.evaluate(head), '| genre cell:', await pg.evaluate("document.querySelector('.tr .c-g').textContent"))
        await pg.evaluate("(()=>{const s=document.querySelector('#main');s.scrollTop=76*40;})()"); await pg.wait_for_timeout(1000)
        print('loaded after scroll:', await pg.evaluate("UI.list(document.querySelector('.tt').dataset.list).length"))
        await pg.evaluate("document.querySelector('#main').scrollTop=0; document.querySelectorAll('.tr-main')[1].focus()"); await pg.wait_for_timeout(500)
        await pg.screenshot(path='/tmp/teledrome-shots/c1-tracks-light.png')
        await pg.evaluate("document.querySelector('.nav-item[data-v=albums]').click()"); await pg.wait_for_timeout(900)
        await pg.evaluate("document.querySelector('#view .card').click()"); await pg.wait_for_timeout(1300)
        print('album:', await pg.evaluate(head))
        await pg.screenshot(path='/tmp/teledrome-shots/c2-album-light.png')
        await pg.evaluate("document.querySelector('.nav-item[data-v=playlists]').click()"); await pg.wait_for_timeout(900)
        await pg.evaluate("document.querySelector('#view .card').click()"); await pg.wait_for_timeout(1300)
        print('playlist:', await pg.evaluate(head))
        print(errs or 'no errors')
        await b.close()
asyncio.run(main())
