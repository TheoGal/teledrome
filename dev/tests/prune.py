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
        home = await pg.evaluate("document.querySelector('#view [data-list]').dataset.list")
        for v in ['albums','tracks','artists','home']:
            await pg.evaluate(f"document.querySelector('.nav-item[data-v={v}]').click()"); await pg.wait_for_timeout(1300)
        print('first Home list after leaving:', len(await pg.evaluate(f"UI.list('{home}')")), '(0 = dropped)')
        lid = await pg.evaluate("document.querySelector('#view [data-list]').dataset.list")
        print('current Home list kept:', len(await pg.evaluate(f"UI.list('{lid}')")))
        await pg.evaluate("document.querySelector('#view .card').click()"); await pg.wait_for_timeout(1300)
        await pg.evaluate("document.querySelector('[data-act=go-back]').click()"); await pg.wait_for_timeout(1300)
        await pg.evaluate("document.querySelector('#view .hscroll .card [data-act=card-play]').click()"); await pg.wait_for_timeout(1000)
        print('play card after back -> queue', await pg.evaluate("Player.queue.length"))
        print(errs or 'no errors'); await b.close()
asyncio.run(main())
