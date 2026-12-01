import asyncio, json, urllib.request
from playwright.async_api import async_playwright
from common import APP_URL, CHROME
def last():
    r=urllib.request.Request('http://localhost:4533/api/_artistlog',headers={'x-nd-authorization':'Bearer tok1'}); return json.load(urllib.request.urlopen(r))[-1]
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME); pg = await b.new_page(viewport={'width':1920,'height':1080})
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(APP_URL)
        await pg.evaluate("localStorage.clear();localStorage.setItem('teledrome.accounts', JSON.stringify([{id:'t1',server:'http://localhost:4533',user:'ted',pass:'pw'}]));localStorage.setItem('teledrome.current', JSON.stringify('t1'))")
        await pg.reload(); await pg.wait_for_timeout(1500)
        print('sidebar:', await pg.evaluate("[...document.querySelectorAll('#sidebar nav .nav-item span')].map(s=>s.textContent).join(', ')"))
        sub = "document.querySelector('.page-sub').textContent+' | filter btn: '+document.querySelector('[data-act=filter-open]').textContent"
        await pg.evaluate("document.querySelector('.nav-item[data-v=artists]').click()"); await pg.wait_for_timeout(1200)
        print('default:', await pg.evaluate(sub), '|', last())
        async def pick(label):
            await pg.evaluate("document.querySelector('[data-act=filter-open]').click()"); await pg.wait_for_timeout(500)
            await pg.evaluate("Nav.focus(document.querySelector('.fl-row[data-k=role]'))"); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(500)
            items = await pg.evaluate("[...document.querySelectorAll('.pick-list .menu-item span')].map(s=>s.textContent)")
            await pg.evaluate(f"[...document.querySelectorAll('.pick-list .menu-item')].find(b=>b.textContent.trim()==='{label}').click()"); await pg.wait_for_timeout(300)
            row = await pg.evaluate("document.querySelector('.fl-row[data-k=role] .fl-val').textContent")
            await pg.keyboard.press('Escape'); await pg.wait_for_timeout(1200)
            return items, row
        items, row = await pick('Composers'); print('role list:', ', '.join(items)); print('picked:', row, '| page:', await pg.evaluate(sub), '|', last())
        items, row = await pick('All'); print('all:', await pg.evaluate(sub), '|', last())
        await pg.screenshot(path='/tmp/teledrome-shots/role.png')
        await pg.evaluate("document.querySelector('[data-act=filter-open]').click()"); await pg.wait_for_timeout(400)
        await pg.evaluate("document.querySelector('[data-act=fl-clear]').click()"); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(1200)
        print('cleared:', await pg.evaluate(sub), '|', last())
        print(errs or 'no errors'); await b.close()
asyncio.run(main())
