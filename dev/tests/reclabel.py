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
        res = {}
        for al in ('al11', 'al25', 'al39'):
            await pg.evaluate("document.querySelector('.nav-item[data-v=albums]').click()"); await pg.wait_for_timeout(1200)
            await pg.evaluate("document.querySelector('#view .card[data-id=%s]').click()" % al); await pg.wait_for_timeout(1300)
            res[al] = await pg.evaluate("(document.querySelector('#view .dh-label')||{}).textContent||''")
            if al == 'al25': await pg.screenshot(path='/tmp/reclabel.png', clip={'x':0,'y':0,'width':1920,'height':560})
        print(res)
        ok = res['al11'] == 'LABEL: Warp Records' and res['al25'] == 'LABEL: Hyperdub, Kode9' and res['al39'] == ''
        print('OK' if ok else 'FAIL'); print(errs or 'no errors'); await b.close()
asyncio.run(main())
