import asyncio
from playwright.async_api import async_playwright
from common import APP_URL, CHROME
MENU = "({open: UI.hasOverlay(), title: (document.querySelector('.menu-title, .menu h2, .ov-card h2')||{}).textContent})"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--autoplay-policy=no-user-gesture-required']); pg = await b.new_page(viewport={'width':1920,'height':1080})
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(APP_URL)
        await pg.evaluate("localStorage.clear();localStorage.setItem('teledrome.accounts', JSON.stringify([{id:'t1',server:'http://localhost:4533',user:'ted',pass:'pw'}]));localStorage.setItem('teledrome.current', JSON.stringify('t1'))")
        await pg.reload(); await pg.wait_for_timeout(1500)
        k = pg.keyboard
        async def hold():
            await k.down('Enter'); await pg.wait_for_timeout(250); await k.down('Enter'); await pg.wait_for_timeout(350); await k.up('Enter'); await pg.wait_for_timeout(400)
        # Tracks: hold OK on a row -> its menu; short OK -> plays
        await pg.evaluate("document.querySelector('.nav-item[data-v=tracks]').click()"); await pg.wait_for_timeout(1500)
        await pg.evaluate("Nav.focus(document.querySelector('#view .tr-main'))"); await pg.wait_for_timeout(200)
        title = await pg.evaluate("document.querySelector('#view .tr-main .t1').textContent")
        await hold(); print('track row hold :', await pg.evaluate(MENU), '| track', repr(title), '| playing', await pg.evaluate("!!Player.current"))
        await k.press('Escape'); await pg.wait_for_timeout(400); print('Back closes    :', await pg.evaluate(MENU))
        await k.press('Enter'); await pg.wait_for_timeout(1000); print('short OK plays :', await pg.evaluate("Player.current && Player.current.title"))
        # Albums in list view: hold -> album menu
        await pg.evaluate("document.querySelector('.nav-item[data-v=albums]').click()"); await pg.wait_for_timeout(1500)
        await pg.evaluate("document.querySelector('#view [data-act=view-toggle]').click()"); await pg.wait_for_timeout(1500)
        await pg.evaluate("Nav.focus(document.querySelector('#view .ir-main'))"); await pg.wait_for_timeout(200)
        await hold(); print('album row hold :', await pg.evaluate(MENU))
        await k.press('Escape'); await pg.wait_for_timeout(400)
        # Genre page: Play all
        await pg.evaluate("document.querySelector('.nav-item[data-v=genres]').click()"); await pg.wait_for_timeout(1500)
        await pg.evaluate("document.querySelector('#view [data-act=open-genre], #view .card, #view .ir-main').click()"); await pg.wait_for_timeout(2000)
        print('genre button   :', await pg.evaluate("(document.querySelector('#view [data-act=play-list]')||{}).textContent"))
        await pg.evaluate("document.querySelector('#view [data-act=play-list]').click()"); await pg.wait_for_timeout(2500)
        print('genre Play all :', await pg.evaluate("Player.queue.length"), 'tracks, genres', await pg.evaluate("[...new Set(Player.queue.map(s=>s.genre))]"))
        print(errs or 'no errors'); await b.close()
asyncio.run(main())
