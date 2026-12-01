import asyncio
from playwright.async_api import async_playwright
from common import APP_URL, CHROME
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME); pg = await b.new_page(viewport={'width':1920,'height':1080})
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(APP_URL)
        await pg.evaluate("localStorage.clear();localStorage.setItem('teledrome.auth', JSON.stringify({server:'http://localhost:4533',user:'ted',pass:'pw'}))")
        await pg.reload(); await pg.wait_for_timeout(1500)
        sb = "[...document.querySelectorAll('#sidebar nav .nav-item span')].map(s=>s.textContent).join(', ')"
        cur = "(document.activeElement.dataset.act||'')+' '+(document.activeElement.dataset.v||'')+' '+(document.activeElement.dataset.d||'')"
        print('default:', await pg.evaluate(sb))
        await pg.evaluate("document.querySelector('.nav-item[data-v=settings]').click()"); await pg.wait_for_timeout(900)
        await pg.evaluate("Nav.focus(document.querySelector('[data-act=nav-move][data-v=playlists][data-d=\"-1\"]'))")
        for i in range(3): await pg.keyboard.press('Enter'); await pg.wait_for_timeout(300)
        print('playlists up x3:', await pg.evaluate(sb), '| focus', await pg.evaluate(cur))
        await pg.evaluate("Nav.focus(document.querySelector('[data-act=nav-move][data-v=search][data-d=\"-1\"]'))"); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(300)
        print('search to top:', await pg.evaluate(sb), '| focus', await pg.evaluate(cur))
        await pg.evaluate("document.querySelector('[data-k=artistsNav][data-v=album]').click()"); await pg.wait_for_timeout(400)
        await pg.evaluate("document.querySelector('[data-k=showRadio][data-v=false]').click()"); await pg.wait_for_timeout(400)
        print('only album artists, no radio:', await pg.evaluate(sb), '| focus', await pg.evaluate(cur))
        await pg.screenshot(path='/tmp/teledrome-shots/navset.png')
        await pg.reload(); await pg.wait_for_timeout(1500); print('after relaunch:', await pg.evaluate(sb))
        await pg.evaluate("document.querySelector('.nav-item[data-v=settings]').click()"); await pg.wait_for_timeout(900)
        await pg.evaluate("document.querySelector('[data-k=artistsNav][data-v=artist]').click()"); await pg.wait_for_timeout(300)
        print('only artists:', await pg.evaluate(sb))
        await pg.evaluate("document.querySelector('[data-act=nav-reset]').click()"); await pg.wait_for_timeout(300)
        print('reset order:', await pg.evaluate(sb))
        print(errs or 'no errors'); await b.close()
asyncio.run(main())
