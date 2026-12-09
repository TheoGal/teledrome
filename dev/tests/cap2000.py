import asyncio, time
from playwright.async_api import async_playwright
from common import APP_URL, CHROME
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME); pg = await b.new_page(viewport={'width':1920,'height':1080})
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(APP_URL)
        await pg.evaluate("localStorage.clear();localStorage.setItem('teledrome.accounts', JSON.stringify([{id:'t1',server:'http://localhost:4533',user:'ted',pass:'pw'}]));localStorage.setItem('teledrome.current', JSON.stringify('t1'))")
        await pg.reload(); await pg.wait_for_timeout(1500)
        total = await pg.evaluate("API.ndSongs('title','ASC',0,1).then(r=>r.total)")
        await pg.evaluate("document.querySelector('.nav-item[data-v=tracks]').click()"); await pg.wait_for_timeout(1500)
        t0 = time.time(); await pg.evaluate("document.querySelector('#view [data-act=play-list]').click()")
        await pg.wait_for_function("Player.queue.length > 0", timeout=20000)
        print('Tracks Play all: library', total, 'tracks -> queue', await pg.evaluate("Player.queue.length"), '(%.1fs)' % (time.time()-t0))
        await pg.evaluate("document.querySelector('.nav-item[data-v=albums]').click()"); await pg.wait_for_timeout(1500)
        t0 = time.time(); await pg.evaluate("Player.clear(); document.querySelector('#view [data-act=play-list]').click()")
        await pg.wait_for_function("Player.queue.length > 0", timeout=30000); await pg.wait_for_timeout(500)
        print('Albums Play all: queue', await pg.evaluate("Player.queue.length"), '(%.1fs)' % (time.time()-t0))
        # open Now playing > Up next with the long queue: rows drawn (virtual), scrolling to the end works
        await pg.evaluate("document.querySelector('#pb-art').click()"); await pg.wait_for_timeout(1200)
        print('Up next rows in the page:', await pg.evaluate("document.querySelectorAll('.q-table .tr, #np-ov .tr').length"))
        size = await pg.evaluate("Object.keys(localStorage).filter(k=>k.indexOf('queue')>=0).map(k=>localStorage.getItem(k).length)")
        await pg.reload(); await pg.wait_for_timeout(2000)
        print('saved queue size (chars):', size, '| after restart:', await pg.evaluate("Player.queue.length"))
        print(errs or 'no errors'); await b.close()
asyncio.run(main())
