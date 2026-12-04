import asyncio
from playwright.async_api import async_playwright
from common import APP_URL, CHROME
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME); pg = await b.new_page(viewport={'width':1920,'height':1080})
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(APP_URL)
        for th in ['nord','tokyonight','rosepine']:
            await pg.evaluate(f"localStorage.clear();localStorage.setItem('teledrome.accounts', JSON.stringify([{{id:'t1',server:'http://localhost:4533',user:'ted',pass:'pw'}}]));localStorage.setItem('teledrome.current', JSON.stringify('t1'));localStorage.setItem('teledrome.settings', JSON.stringify({{theme:'{th}'}}))")
            await pg.reload(); await pg.wait_for_timeout(1800)
            await pg.evaluate("document.querySelector('.nav-item[data-v=tracks]').click()"); await pg.wait_for_timeout(1300)
            await pg.evaluate("document.querySelectorAll('#view .tr-main')[2].focus()"); await pg.wait_for_timeout(300)
            await pg.screenshot(path=f'/tmp/teledrome-shots/theme-{th}.png')
        await pg.evaluate("document.querySelector('.nav-item[data-v=settings]').click()"); await pg.wait_for_timeout(1300)
        print('theme chips:', await pg.evaluate("[...document.querySelectorAll('#view [data-k=theme]')].map(e=>e.textContent.trim()).join(' | ')"))
        await pg.evaluate("document.querySelector('#view [data-k=theme]').scrollIntoView({block:'center'})"); await pg.wait_for_timeout(300)
        await pg.screenshot(path='/tmp/teledrome-shots/theme-settings.png')
        print(errs or 'no errors'); await b.close()
asyncio.run(main())
