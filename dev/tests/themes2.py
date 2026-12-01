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
        await pg.evaluate("document.querySelector('.nav-item[data-v=settings]').click()"); await pg.wait_for_timeout(700)
        await pg.screenshot(path='/tmp/teledrome-shots/b0-picker.png', clip={'x':300,'y':0,'width':1620,'height':420})
        res=[]
        for i in range(6):
            await pg.evaluate(f"document.querySelectorAll('.theme')[{i}].focus()"); await pg.keyboard.press('ArrowDown'); await pg.wait_for_timeout(400)
            res.append(await pg.evaluate("document.activeElement.textContent.trim().slice(0,10)"))
        print('down from each theme:', res)
        for t in ['light','green']:
            await pg.evaluate(f"document.querySelector('.theme[data-v={t}]').click()")
            await pg.evaluate("document.querySelector('.nav-item[data-v=home]').click()"); await pg.wait_for_timeout(1300)
            await pg.screenshot(path=f'/tmp/teledrome-shots/b-{t}.png')
            await pg.evaluate("document.querySelector('.nav-item[data-v=settings]').click()"); await pg.wait_for_timeout(500)
        print(errs or 'no errors')
        await b.close()
asyncio.run(main())
