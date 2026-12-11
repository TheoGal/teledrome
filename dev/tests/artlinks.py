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
        await pg.evaluate("document.querySelector('.nav-item[data-v=albums]').click()"); await pg.wait_for_timeout(1200)
        for _ in range(20):
            if await pg.evaluate("!!document.querySelector('#view .card[data-id=al20]')"): break
            await pg.evaluate("document.querySelector('#main').scrollTop+=800"); await pg.wait_for_timeout(300)
        await pg.evaluate("document.querySelector('#view .card[data-id=al20]').click()"); await pg.wait_for_timeout(1300)
        await pg.evaluate("document.querySelector('#view .tr-main, #view [data-act=play-song], #view .ir-main').click()"); await pg.wait_for_timeout(1200)
        bar=await pg.evaluate("[...document.querySelectorAll('#pb-artist > *')].map(e=>e.tagName+':'+e.textContent+(e.dataset.id?'@'+e.dataset.id:'')).join(' | ')")
        print('player bar:', bar)
        ok1 = bar.count('BUTTON')==2 and ' & ' in bar
        await pg.evaluate("[...document.querySelectorAll('#pb-artist button')].pop().click()"); await pg.wait_for_timeout(1200)
        h=await pg.evaluate("(document.querySelector('#view h1, #view .ph-t')||{}).textContent||''"); print('guest link opens:', h.strip()[:40])
        print('OK' if ok1 and h else 'FAIL'); print(errs or 'no errors'); await b.close()
asyncio.run(main())
