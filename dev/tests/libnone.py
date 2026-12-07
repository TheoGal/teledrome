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
        st = "[...document.querySelectorAll('#view [data-group=set-lib] .chip')].map(c=>c.textContent+(c.classList.contains('on')?'*':'')).join(' | ')"
        async def settings():
            await pg.evaluate("document.querySelector('.nav-item[data-v=settings]').click()"); await pg.wait_for_timeout(1500)
        await settings(); print('start      :', await pg.evaluate(st), '| libs', await pg.evaluate("API.libs"))
        for i in range(await pg.evaluate("document.querySelectorAll('#view [data-act=lib-toggle]').length")):
            await pg.evaluate(f"document.querySelectorAll('#view [data-act=lib-toggle]')[{i}].click()"); await pg.wait_for_timeout(900)
            print('pick', i+1, '    :', await pg.evaluate(st), '| libs', await pg.evaluate("API.libs"))
        await pg.evaluate("document.querySelector('#view [data-act=lib-all]').click()"); await pg.wait_for_timeout(900)
        print('None       :', await pg.evaluate(st), '| libs', await pg.evaluate("API.libs"))
        print(errs or 'no errors'); await b.close()
asyncio.run(main())
