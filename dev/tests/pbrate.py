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
        vis = "getComputedStyle(document.querySelector('#pb-rate')).visibility"
        print('nothing playing, stars:', await pg.evaluate(vis))
        await pg.evaluate("document.querySelector('.nav-item[data-v=tracks]').click()"); await pg.wait_for_timeout(1200)
        await pg.evaluate("document.querySelector('[data-act=play-track]').click()"); await pg.wait_for_timeout(800)
        on = "document.querySelectorAll('#pb-rate .st.on').length"
        print('playing, stars:', await pg.evaluate(vis), 'rid set:', await pg.evaluate("!!document.querySelector('#pb-rate').dataset.rid"), 'on:', await pg.evaluate(on))
        print('layout: rate right', await pg.evaluate("Math.round(document.querySelector('#pb-rate').getBoundingClientRect().right)"), 'heart left', await pg.evaluate("Math.round(document.querySelector('#pb-fav').getBoundingClientRect().left)"), 'progress right', await pg.evaluate("Math.round(document.querySelector('.pb-center').getBoundingClientRect().right)"), 'rate left', await pg.evaluate("Math.round(document.querySelector('#pb-rate').getBoundingClientRect().left)"))
        await pg.evaluate("document.querySelector('#pb-rate').focus()")
        async def key(c):
            await pg.evaluate(f"document.dispatchEvent(new KeyboardEvent('keydown',{{keyCode:{c},bubbles:true}}))"); await pg.wait_for_timeout(300)
        await key(13); print('picker open:', await pg.evaluate("!!document.querySelector('.rate-big')"))
        for _ in range(4): await key(39)
        await key(13); await pg.wait_for_timeout(500)
        print('after D-pad rate, on:', await pg.evaluate(on), 'row stars:', await pg.evaluate("(()=>{const id=document.querySelector('#pb-rate').dataset.rid;const r=document.querySelector('.tt .rate[data-rid=\"'+id+'\"], .rate[data-rid=\"'+id+'\"]:not(#pb-rate)');return r?r.querySelectorAll('.st.on').length:'n/a'})()"))
        await pg.evaluate("document.querySelectorAll('#pb-rate .st')[1].click()"); await pg.wait_for_timeout(500)
        print('after pointer click 2nd star, on:', await pg.evaluate(on))
        await pg.screenshot(path='/tmp/teledrome-shots/pbrate.png', clip={'x':0,'y':900,'width':1920,'height':180})
        print(errs or 'no errors'); await b.close()
asyncio.run(main())
