import asyncio
from playwright.async_api import async_playwright
from common import APP_URL, CHROME
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--autoplay-policy=no-user-gesture-required']); pg = await b.new_page(viewport={'width':1920,'height':1080})
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(APP_URL)
        await pg.evaluate("localStorage.clear();localStorage.setItem('teledrome.auth', JSON.stringify({server:'http://localhost:4533',user:'ted',pass:'pw'}))")
        await pg.reload(); await pg.wait_for_timeout(1500)
        print('player bar buttons:', await pg.evaluate("[...document.querySelectorAll('.pb-right .f, #pb .f')].map(b=>b.dataset.act).join(',')"))
        print('header View all links:', await pg.evaluate("document.querySelectorAll('.row-head .link, .row-head button').length"), '| tiles:', await pg.evaluate("document.querySelectorAll('.more-tile').length"))
        await pg.evaluate("document.querySelector('.nav-item[data-v=albums]').click()"); await pg.wait_for_timeout(1000)
        await pg.evaluate("Nav.focus(document.querySelector('#view .card'))"); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(1200)
        await pg.evaluate("document.querySelector('[data-act=shuffle-ctx]').click()"); await pg.wait_for_timeout(600)
        print('album Shuffle -> shuffle mode:', await pg.evaluate("Player.shuffle"), '| queue', await pg.evaluate("Player.queue.length"))
        await pg.evaluate("document.querySelector('.nav-item[data-v=tracks]').click()"); await pg.wait_for_timeout(1300)
        await pg.evaluate("Player.clearOthers()")
        names = await pg.evaluate("UI.list(document.querySelector('[data-list]').dataset.list).slice(4,8).map(s=>s.title)")
        await pg.evaluate("document.querySelectorAll('#view [data-act=play-track]')[4].click()"); await pg.wait_for_timeout(600)
        print('play track #4 ->', await pg.evaluate("Player.current.title"), '| next in queue:', await pg.evaluate("Player.queue.slice(Player.index+1, Player.index+4).map(s=>s.title)"), '| list order:', names[1:4])
        await pg.evaluate("document.querySelector('[data-act=open-np]').click()"); await pg.wait_for_timeout(800)
        await pg.evaluate("document.querySelector('.np-tabs [data-v=queue]').click()"); await pg.wait_for_timeout(400)
        before = await pg.evaluate("Player.queue.map(s=>s.id).join()"); bi = await pg.evaluate("Player.index")
        await pg.evaluate("document.querySelector('[data-act=q-shuffle]').click()"); await pg.wait_for_timeout(400)
        print('queue Shuffle: mode', await pg.evaluate("Player.shuffle"), '| current kept', await pg.evaluate("Player.current.title"), '| order changed', before != await pg.evaluate("Player.queue.map(s=>s.id).join()"), '| index', bi, '->', await pg.evaluate("Player.index"), '| prefix kept', await pg.evaluate("Player.queue.slice(0,Player.index+1).map(s=>s.id).join()") == ','.join(before.split(',')[:bi+1]))
        # old saved state with shuffle on -> reset once
        await pg.evaluate("const k='teledrome.queue.'+API.cfg.id;const s=JSON.parse(localStorage.getItem(k));s.shuffle=true;delete s.v2;localStorage.setItem(k,JSON.stringify(s))")
        await pg.reload(); await pg.wait_for_timeout(1500)
        print('old saved shuffle -> after update:', await pg.evaluate("Player.shuffle"))
        print(errs or 'no errors'); await b.close()
asyncio.run(main())
