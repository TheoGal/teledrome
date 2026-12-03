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
        go = lambda aid: pg.evaluate(f"(()=>{{const b=document.createElement('button');b.dataset.act='open-album';b.dataset.id='{aid}';document.body.appendChild(b);b.click();b.remove()}})()")
        for aid in ['al11','al0','al4']:
            await go(aid); await pg.wait_for_timeout(1300)
            print(aid, await pg.evaluate("[...document.querySelectorAll('#view .disc')].map(e=>e.textContent.trim())"))
        await go('al11'); await pg.wait_for_timeout(1300)
        await pg.evaluate("document.querySelectorAll('#view .disc')[1].scrollIntoView({block:'center'})"); await pg.wait_for_timeout(400)
        await pg.screenshot(path='/tmp/teledrome-shots/disct.png')
        print(errs or 'no errors'); await b.close()
asyncio.run(main())
