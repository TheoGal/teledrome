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
        await pg.evaluate("document.querySelector('.nav-item[data-v=albums]').click()"); await pg.wait_for_timeout(1200)
        await pg.evaluate("document.querySelector('#view .card').click()"); await pg.wait_for_timeout(1200)
        await pg.evaluate("document.querySelector('[data-act=play-ctx]').click()"); await pg.wait_for_timeout(800)
        await pg.evaluate("Player.toggle(); document.querySelector('#pb-shuffle').click(); document.querySelector('#pb-repeat').click()"); await pg.wait_for_timeout(300)
        before = await pg.evaluate("Player.queue.map(s=>s.id).join()")
        await pg.evaluate("Player.go(Player.queue.length-1, false)"); await pg.wait_for_timeout(300)
        last = await pg.evaluate("Player.current.id")
        await pg.evaluate("Player.next()"); await pg.wait_for_timeout(400)
        after = await pg.evaluate("Player.queue.map(s=>s.id).join()")
        print('tracks', len(before.split(',')), '| new round reshuffled:', before != after, '| same set:', sorted(before.split(',')) == sorted(after.split(',')), '| index', await pg.evaluate("Player.index"), '| did not repeat last track first:', await pg.evaluate("Player.current.id") != last)
        # start radio with nothing similar keeps the queue
        q = await pg.evaluate("Player.queue.length")
        await pg.evaluate("API.similarSongs = () => Promise.resolve([])")
        await pg.evaluate("document.querySelector('#view [data-act=menu-song]').click()"); await pg.wait_for_timeout(300)
        await pg.evaluate("[...document.querySelectorAll('.overlay .f')].find(x=>x.textContent.includes('Start radio')).click()"); await pg.wait_for_timeout(500)
        print('radio with nothing similar: queue kept', await pg.evaluate("Player.queue.length") == q, '| toast:', await pg.evaluate("document.getElementById('toast').textContent"))
        print(errs or 'no errors'); await b.close()
asyncio.run(main())
