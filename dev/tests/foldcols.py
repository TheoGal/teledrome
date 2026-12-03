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
        head = "(()=>{const h=document.querySelector('#view .tt-head .tt-hm');return h?[...h.children].map(c=>c.textContent||'⏱').join(' | '):'-'})()"
        await pg.evaluate("document.querySelector('.nav-item[data-v=tracks]').click()"); await pg.wait_for_timeout(1400)
        print('open sidebar  :', await pg.evaluate(head))
        await pg.evaluate("document.querySelector('#sidebar .logo').click()"); await pg.wait_for_timeout(1200)
        print('folded        :', await pg.evaluate(head), '| focus:', await pg.evaluate("document.activeElement.dataset.act"), '| stars/hearts still shown:', await pg.evaluate("!!document.querySelector('#view .tr .rate') && !!document.querySelector('#view .tr .fav')"))
        await pg.screenshot(path='/tmp/teledrome-shots/fold-tracks.png')
        await pg.evaluate("document.querySelector('.nav-item[data-v=albums]').click()"); await pg.wait_for_timeout(1400)
        await pg.evaluate("document.querySelector('#view [data-act=view-toggle]').click()"); await pg.wait_for_timeout(1400)
        print('albums folded :', await pg.evaluate(head))
        await pg.evaluate("document.querySelector('[data-act=play-ctx], #view .ir-main').focus()")
        await pg.evaluate("document.querySelector('.nav-item[data-v=tracks]').click()"); await pg.wait_for_timeout(1200)
        await pg.evaluate("document.querySelector('[data-act=play-all-tracks]').click()"); await pg.wait_for_timeout(1000); await pg.evaluate("Player.toggle()")
        await pg.evaluate("document.querySelector('[data-act=open-np]').click()"); await pg.wait_for_timeout(700)
        await pg.evaluate("document.querySelector('[data-act=np-tab][data-v=related]').click()"); await pg.wait_for_timeout(1000)
        print('related folded:', await pg.evaluate("[...document.querySelector('#np-panel .tr-main').children].map(c=>c.textContent.trim().slice(0,20)).join(' | ')"))
        await pg.evaluate("document.dispatchEvent(new KeyboardEvent('keydown',{keyCode:461,bubbles:true}))"); await pg.wait_for_timeout(500)
        await pg.evaluate("document.querySelector('#sidebar .logo').click()"); await pg.wait_for_timeout(1200)
        print('unfolded again:', await pg.evaluate(head))
        print(errs or 'no errors'); await b.close()
asyncio.run(main())
