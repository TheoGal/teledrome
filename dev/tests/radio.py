import asyncio
from playwright.async_api import async_playwright
from common import APP_URL, CHROME
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--autoplay-policy=no-user-gesture-required']); pg = await b.new_page(viewport={'width':1920,'height':1080})
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(APP_URL)
        await pg.evaluate("localStorage.clear();localStorage.setItem('teledrome.accounts', JSON.stringify([{id:'t1',server:'http://localhost:4533',user:'ted',pass:'pw'}]));localStorage.setItem('teledrome.current', JSON.stringify('t1'))")
        await pg.reload(); await pg.wait_for_timeout(1500)
        # queue something first, it must survive radio
        await pg.evaluate("document.querySelector('.nav-item[data-v=albums]').click()"); await pg.wait_for_timeout(1000)
        await pg.evaluate("Nav.focus(document.querySelector('#view .card'))"); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(1000)
        await pg.evaluate("document.querySelector('[data-act=play-ctx]').click()"); await pg.wait_for_timeout(800)
        q = await pg.evaluate("Player.queue.length+' @'+Player.index+' '+Player.current.title"); print('queue before radio:', q)
        await pg.evaluate("document.querySelector('.nav-item[data-v=radio]').click()"); await pg.wait_for_timeout(1000)
        print('radio page:', await pg.evaluate("document.querySelector('.page-head').innerText.replace(/\\n/g,' | ')"), '| rows', await pg.evaluate("[...document.querySelectorAll('.ir .t1')].map(e=>e.textContent).join(', ')"))
        await pg.evaluate("Nav.focus(document.querySelector('#view .ir-main'))"); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(1200)
        print('playing:', await pg.evaluate("Player.current.title+' radio='+Player.current.radio+' paused='+Player.paused"), '| bar:', await pg.evaluate("document.querySelector('#pb-title').textContent+' / '+document.querySelector('#pb-artist').textContent+' / '+document.querySelector('#pb-d').textContent"), '| row marked:', await pg.evaluate("!!document.querySelector('.ir-main.playing')"))
        await pg.screenshot(path='/tmp/teledrome-shots/radio-page.png')
        print('hidden controls:', await pg.evaluate("['#pb-shuffle','#pb-slider','#pb-fav'].map(s=>getComputedStyle(document.querySelector(s)).visibility).join(',')"))
        await pg.evaluate("Player.next(); Player.seekBy(30)"); print('next/seek ignored:', await pg.evaluate("Player.current.title"))
        await pg.keyboard.press('F1'); await pg.evaluate("App && document.querySelector('[data-act=open-np]').click()"); await pg.wait_for_timeout(1000)
        print('NP:', await pg.evaluate("document.querySelector('.np-title').textContent"), '| stations', await pg.evaluate("document.querySelectorAll('#np-panel .ir-main').length"), '| focus', await pg.evaluate("document.activeElement.dataset.act"))
        await pg.screenshot(path='/tmp/teledrome-shots/radio-np.png')
        await pg.evaluate("document.querySelectorAll('#np-panel .ir-main')[2].click()"); await pg.wait_for_timeout(1500)
        print('broken station:', await pg.evaluate("Player.current.title"), '| toast', await pg.evaluate("document.querySelector('#toast').textContent"))
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(500)
        await pg.evaluate("document.querySelector('[data-act=open-np]').click(); setTimeout(()=>document.querySelector('.np-tabs [data-v=queue]').click(),300)"); await pg.wait_for_timeout(800)
        await pg.evaluate("document.querySelector('#np-panel [data-act=q-go]').click()"); await pg.wait_for_timeout(1000)
        print('back to queue:', await pg.evaluate("Player.queue.length+' @'+Player.index+' '+Player.current.title+' radio='+!!Player.current.radio"), '| body radio-on', await pg.evaluate("document.body.classList.contains('radio-on')"))
        print(errs or 'no errors'); await b.close()
asyncio.run(main())
