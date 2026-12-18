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
        await pg.evaluate("document.querySelector('#view [data-act=filter-open]').click()"); await pg.wait_for_timeout(500)
        await pg.evaluate("document.querySelector('.fl-row[data-k=tag]').click()"); await pg.wait_for_timeout(800)
        names = await pg.evaluate("[...document.querySelectorAll('.ov:last-child .pk-item .pk-l, .ov:last-child [data-act] .lbl, .picker .item-l')].map(e=>e.textContent)")
        if not names:
            names = await pg.evaluate("[...document.querySelectorAll('.overlay, .ov')].pop().innerText.split('\\n')")
        print('tags:', names)
        want = ['Mood', 'My Custom Tag', 'Record Label', 'Release Country', 'Release Type']
        ok = all(any(w == n.strip() for n in names) for w in want) and not any(n.strip() in ('recordlabel','releasetype') for n in names)
        print('OK' if ok else 'FAIL'); print(errs or 'no errors'); await b.close()
asyncio.run(main())
