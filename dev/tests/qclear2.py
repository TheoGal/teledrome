import asyncio
from playwright.async_api import async_playwright
from common import APP_URL, CHROME
ST = "({q: Player.queue.length, cur: Player.current && Player.current.title, bar: document.getElementById('pb-title').textContent, rows: document.querySelectorAll('#q-ov .tr, .q-list .tr').length})"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--autoplay-policy=no-user-gesture-required']); pg = await b.new_page(viewport={'width':1920,'height':1080})
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(APP_URL)
        await pg.evaluate("localStorage.clear();localStorage.setItem('teledrome.accounts', JSON.stringify([{id:'t1',server:'http://localhost:4533',user:'ted',pass:'pw'}]));localStorage.setItem('teledrome.current', JSON.stringify('t1'))")
        await pg.reload(); await pg.wait_for_timeout(1500)
        await pg.evaluate("document.getElementById('audio').loop=true; API.ndSongs('title','ASC',0,6).then(r=>Player.playList(r.songs,2))"); await pg.wait_for_timeout(1000)
        print('playing 6     :', await pg.evaluate(ST))
        await pg.evaluate("document.querySelector('[data-act=open-queue], #playerbar [data-act=queue]') && document.querySelector('[data-act=open-queue], #playerbar [data-act=queue]').click()"); await pg.wait_for_timeout(800)
        clear = "document.querySelector('[data-act=q-clear]').click()"
        has = await pg.evaluate("!!document.querySelector('[data-act=q-clear]')")
        if not has: await pg.evaluate("Player.clearOthers()")
        else: await pg.evaluate(clear)
        await pg.wait_for_timeout(600); print('1st Clear     :', await pg.evaluate(ST))
        if has: await pg.evaluate(clear)
        else: await pg.evaluate("Player.clearOthers()")
        await pg.wait_for_timeout(600); print('2nd Clear     :', await pg.evaluate(ST), '| paused', await pg.evaluate("Player.paused"))
        await pg.reload(); await pg.wait_for_timeout(1800); print('after restart :', await pg.evaluate(ST))
        # radio with an empty queue: Clear stops it
        await pg.evaluate("Player.playRadio({id:'rs1',name:'Radio Paradise',streamUrl:'http://localhost:4533/rest/stream.view?id=radio1'})"); await pg.wait_for_timeout(800)
        print('radio         :', await pg.evaluate(ST))
        await pg.evaluate("Player.clearOthers()"); await pg.wait_for_timeout(600); print('Clear (radio) :', await pg.evaluate(ST), '| src', await pg.evaluate("!!document.getElementById('audio').getAttribute('src')"))
        print('queue button present:', has, '|', errs or 'no errors'); await b.close()
asyncio.run(main())
