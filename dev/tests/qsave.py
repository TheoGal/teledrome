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
        await pg.evaluate("document.querySelector('#pb-shuffle').click()"); await pg.wait_for_timeout(300)
        await pg.evaluate("document.querySelector('.nav-item[data-v=tracks]').click()"); await pg.wait_for_timeout(1200)
        await pg.evaluate("document.querySelector('[data-act=play-all-tracks]').click()"); await pg.wait_for_timeout(2500)
        info = await pg.evaluate("(()=>{const v=localStorage.getItem('teledrome.queue.t1');const o=JSON.parse(v);return {kb:Math.round(v.length/1024),queue:o.queue.length,original:o.original&&o.original.length,fields:Object.keys(o.queue[0]).join(',')}})()")
        print('saved:', info)
        full = await pg.evaluate("Math.round(JSON.stringify({q:Player.queue,o:Player.queue}).length/1024)")
        print('full objects would be ~', full, 'KB')
        await pg.evaluate("Player.paused || Player.toggle()"); await pg.wait_for_timeout(800)
        cur = await pg.evaluate("Player.current.title"); print("before restart:", cur, await pg.evaluate("Player.index"))
        await pg.reload(); await pg.wait_for_timeout(1800)
        print('after restart: queue', await pg.evaluate("Player.queue.length"), 'current same:', await pg.evaluate("Player.current.title") == cur, 'shuffle', await pg.evaluate("Player.shuffle"))
        await pg.evaluate("document.querySelector('[data-act=open-np]').click()"); await pg.wait_for_timeout(1000)
        print('np meta:', await pg.evaluate("document.querySelector('.np-meta').innerText.replace(/\\n+/g,' | ')"))
        await pg.evaluate("document.dispatchEvent(new KeyboardEvent('keydown',{keyCode:461,bubbles:true}))"); await pg.wait_for_timeout(400)
        await pg.evaluate("document.querySelector('#pb-shuffle').click()"); await pg.wait_for_timeout(400)
        print('unshuffle after restart: queue', await pg.evaluate("Player.queue.length"), 'current same:', await pg.evaluate("Player.current.title") == cur)
        print(errs or 'no errors'); await b.close()
asyncio.run(main())
