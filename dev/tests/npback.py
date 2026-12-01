import asyncio
from playwright.async_api import async_playwright
from common import APP_URL, CHROME
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--autoplay-policy=no-user-gesture-required']); pg = await b.new_page(viewport={'width':1920,'height':1080})
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(APP_URL)
        await pg.evaluate("localStorage.clear();localStorage.setItem('teledrome.accounts', JSON.stringify([{id:'t1',server:'http://localhost:4533',user:'ted',pass:'pw'}]));localStorage.setItem('teledrome.current', JSON.stringify('t1'))")
        await pg.reload(); await pg.wait_for_timeout(1500)
        await pg.evaluate("document.querySelector('[data-act=hero-play]').click()"); await pg.wait_for_timeout(800)
        await pg.evaluate("document.querySelector('[data-act=open-np]').click()"); await pg.wait_for_timeout(900)
        seq=[]
        for i in range(7): await pg.keyboard.press('ArrowUp'); await pg.wait_for_timeout(150); seq.append(await pg.evaluate('document.activeElement.dataset.act'))
        print('Up presses:', seq)
        print('Up from controls ->', await pg.evaluate("document.activeElement.dataset.act"))
        await pg.screenshot(path='/tmp/teledrome-shots/npback.png')
        await pg.keyboard.press('Enter'); await pg.wait_for_timeout(500)
        print('after Back button: NP open', await pg.evaluate("UI.hasOverlay('np-ov')"))
        print(errs or 'no errors'); await b.close()
asyncio.run(main())
