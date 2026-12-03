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
        await pg.evaluate("document.querySelector('.nav-item[data-v=tracks]').click()"); await pg.wait_for_timeout(1300)
        await pg.evaluate("document.querySelector('[data-act=filter-open]').click()"); await pg.wait_for_timeout(500)
        await pg.fill('.fl-text input[data-k=title]', 'Reprise'); await pg.wait_for_timeout(200)
        await pg.evaluate("document.querySelector('[data-act=fl-done]').click()"); await pg.wait_for_timeout(1500)
        print('rows:', await pg.evaluate("document.querySelectorAll('#view .tr').length"), 'late night rows:', await pg.evaluate("[...document.querySelectorAll('#view .tr .c-a')].filter(x=>x.textContent.includes('Late Night')).length"))
        info = await pg.evaluate("""(()=>{const c=[...document.querySelectorAll('#view .tr .c-a')].find(x=>x.textContent.includes('Late Night'));const r=c.closest('.tr');return {cell:c.offsetHeight, scroll:c.scrollHeight, row:r.offsetHeight, short:document.querySelector('#view .tr .c-a').offsetHeight}})()""")
        print(info)
        await pg.evaluate("[...document.querySelectorAll('#view .tr .c-a')].find(x=>x.textContent.includes('Late Night')).scrollIntoView({block:'center'})"); await pg.wait_for_timeout(500)
        await pg.screenshot(path='/tmp/teledrome-shots/clamp.png')
        print(errs or 'no errors'); await b.close()
asyncio.run(main())
