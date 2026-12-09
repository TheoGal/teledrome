import asyncio
from playwright.async_api import async_playwright
from common import APP_URL, CHROME
MENU="(()=>{const t=[...document.querySelectorAll('.menu .menu-item')].map(x=>x.textContent.trim());return t.join(' | ')})()"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME)
        pg = await b.new_page(viewport={'width':1920,'height':1080})
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(APP_URL)
        await pg.evaluate("localStorage.clear();localStorage.setItem('teledrome.accounts', JSON.stringify([{id:'t1',server:'http://localhost:4533',user:'ted',pass:'pw'}]));localStorage.setItem('teledrome.current', JSON.stringify('t1'))")
        await pg.reload(); await pg.wait_for_timeout(1500)
        FIND="(id)=>document.querySelector('#view .card[data-id='+id+']')"
        await pg.evaluate("document.querySelector('.nav-item[data-v=albums]').click()"); await pg.wait_for_timeout(1200)
        for _ in range(20):
            if await pg.evaluate("!!(%s)('al20')"%FIND): break
            await pg.evaluate("document.querySelector('#main').scrollTop+=800"); await pg.wait_for_timeout(300)
        await pg.evaluate("(%s)('al20').click()"%FIND); await pg.wait_for_timeout(1300)
        await pg.evaluate("document.querySelector('#view [data-act=menu-song]').click()"); await pg.wait_for_timeout(400)
        t=await pg.evaluate(MENU); print('track with guest:', t)
        ok1 = t.count('Go to ')==3 and 'Go to artist' not in t
        await pg.evaluate("[...document.querySelectorAll('.menu .menu-item')].pop().click()"); await pg.wait_for_timeout(1200)
        h=await pg.evaluate("document.querySelector('#view h1, #view .ph-t').textContent.trim()"); print('went to:', h)
        await pg.evaluate("document.querySelector('.nav-item[data-v=albums]').click()"); await pg.wait_for_timeout(1200)
        await pg.evaluate("localStorage.setItem('teledrome.sorts', JSON.stringify({albums:{view:'list'}}))"); await pg.reload(); await pg.wait_for_timeout(1500)
        await pg.evaluate("document.querySelector('.nav-item[data-v=albums]').click()"); await pg.wait_for_timeout(1200)
        await pg.evaluate("[...document.querySelectorAll('#view [data-act=menu-item]')].find(b=>{const x=UI.list(b.dataset.list)[+b.dataset.i];return x&&x.id==='al3'}).click()"); await pg.wait_for_timeout(400)
        t2=await pg.evaluate(MENU); print('album with 2 album artists:', t2)
        ok2 = t2.count('Go to ')==2
        print('OK' if ok1 and ok2 and h else 'FAIL'); print(errs or 'no errors'); await b.close()
asyncio.run(main())
