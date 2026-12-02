import asyncio
from playwright.async_api import async_playwright
from common import APP_URL, CHROME
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME); pg = await b.new_page(viewport={'width':1920,'height':1080})
        await pg.goto(APP_URL)
        await pg.evaluate("localStorage.clear();localStorage.setItem('teledrome.accounts', JSON.stringify([{id:'t1',server:'http://localhost:4533',user:'ted',pass:'pw'}]));localStorage.setItem('teledrome.current', JSON.stringify('t1'))")
        await pg.reload(); await pg.wait_for_timeout(1500)
        await pg.evaluate("document.querySelector('.nav-item[data-v=settings]').click()"); await pg.wait_for_timeout(900)
        await pg.evaluate("Nav.focus(document.querySelector('[data-act=nav-show][data-v=radio]'))"); await pg.wait_for_timeout(800)
        print('before', await pg.evaluate("document.querySelector('#main').scrollTop"))
        await pg.keyboard.press('Enter'); await pg.wait_for_timeout(1000)
        print('after', await pg.evaluate("document.querySelector('#main').scrollTop"), await pg.evaluate("document.activeElement.dataset.k+'='+document.activeElement.dataset.v"))
        await pg.evaluate("Nav.focus(document.querySelector('[data-act=nav-move][data-v=tracks][data-d=\"1\"]'))"); await pg.wait_for_timeout(800)
        await pg.keyboard.press('Enter'); await pg.wait_for_timeout(1000)
        print('after move', await pg.evaluate("document.querySelector('#main').scrollTop"))
        await pg.screenshot(path='/tmp/teledrome-shots/navset2.png'); await b.close()
asyncio.run(main())
