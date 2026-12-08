import asyncio
from playwright.async_api import async_playwright
from common import APP_URL, CHROME
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--autoplay-policy=no-user-gesture-required']); pg = await b.new_page(viewport={'width':1920,'height':1080})
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(APP_URL)
        await pg.evaluate("localStorage.clear();localStorage.setItem('teledrome.accounts', JSON.stringify([{id:'t1',server:'http://localhost:4533',user:'ted',pass:'pw'}]));localStorage.setItem('teledrome.current', JSON.stringify('t1'))")
        await pg.reload(); await pg.wait_for_timeout(1800)
        key = lambda c: pg.evaluate(f"document.dispatchEvent(new KeyboardEvent('keydown',{{keyCode:{c},bubbles:true}}))")
        await key(415); await pg.wait_for_timeout(400)
        print('Play with nothing loaded -> current:', await pg.evaluate("Player.current && Player.current.title"))
        await pg.evaluate("document.getElementById('audio').loop=true; API.ndSongs('title','ASC',0,5).then(r=>Player.playList(r.songs,0))"); await pg.wait_for_timeout(1000)
        # focus a card: Play must not start it, just toggle what plays
        await pg.evaluate("document.querySelector('.nav-item[data-v=albums]').click()"); await pg.wait_for_timeout(1500)
        await pg.evaluate("Nav.focus(document.querySelector('#view .card'))")
        t0 = await pg.evaluate("Player.current.id")
        res=[]
        for c in (415, 415, 19, 19, 10252, 10252, 403):
            await key(c); await pg.wait_for_timeout(250); res.append(f"{c}:{'paused' if await pg.evaluate('Player.paused') else 'playing'}")
        print(' '.join(res), '| same track:', await pg.evaluate("Player.current.id") == t0)
        print('Settings mentions Play key:', await pg.evaluate("document.querySelector('.nav-item[data-v=settings]').click(), new Promise(r=>setTimeout(()=>r(/Play<\\/b>/.test(document.querySelector('#view').innerHTML)),1200))"))
        print(errs or 'no errors'); await b.close()
asyncio.run(main())
