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
        print('player bar buttons:', await pg.evaluate("[...document.querySelectorAll('.playerbar .f, [data-region=playerbar] .f')].map(b=>b.dataset.act).join(',')"))
        shuffles = "[...document.querySelectorAll('#view [data-act]')].filter(b=>/shuffle/i.test(b.dataset.act+b.textContent)).length"
        for v in ['albums','tracks','favorites','genres','folders']:
            await pg.evaluate(f"document.querySelector('.nav-item[data-v={v}]').click()"); await pg.wait_for_timeout(1100)
            if v in ('albums','genres','folders'):
                await pg.evaluate("Nav.focus(document.querySelector('#view .card, #view .ir-main'))"); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(1200)
            print(v, 'shuffle buttons on page:', await pg.evaluate(shuffles), '| header:', await pg.evaluate("[...document.querySelectorAll('#view .head-actions .f, #view .detail-head .f')].map(b=>b.dataset.act).join(',')"))
        # album Play with shuffle mode off / on
        await pg.evaluate("document.querySelector('.nav-item[data-v=albums]').click()"); await pg.wait_for_timeout(1000)
        await pg.evaluate("Nav.focus(document.querySelector('#view .card'))"); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(1200)
        await pg.evaluate("document.querySelector('[data-act=play-ctx]').click()"); await pg.wait_for_timeout(400)
        print('Play, mode off:', await pg.evaluate("Player.queue.map(s=>s.track).join(',')"))
        await pg.evaluate("document.querySelector('[data-act=shuffle]').click()"); await pg.wait_for_timeout(300)
        await pg.evaluate("document.querySelector('[data-act=play-ctx]').click()"); await pg.wait_for_timeout(400)
        print('Play, mode on: ', await pg.evaluate("Player.queue.map(s=>s.track).join(',')"), '| mode', await pg.evaluate("Player.shuffle"))
        await pg.evaluate("document.querySelector('[data-act=shuffle]').click()"); await pg.wait_for_timeout(300)
        print('mode off again -> original order:', await pg.evaluate("Player.queue.map(s=>s.track).join(',')"))
        await pg.evaluate("document.querySelector('.nav-item[data-v=tracks]').click()"); await pg.wait_for_timeout(1200)
        await pg.evaluate("document.querySelector('[data-act=play-all-tracks]').click()"); await pg.wait_for_timeout(800)
        print('Tracks Play all:', await pg.evaluate("Player.queue.length+' tracks, first '+Player.current.title"))
        await pg.evaluate("document.querySelector('[data-act=open-np]').click()"); await pg.wait_for_timeout(800)
        await pg.evaluate("document.querySelector('.np-tabs [data-v=queue]').click()"); await pg.wait_for_timeout(300)
        print('queue bar:', await pg.evaluate("document.querySelector('#np-qbar').innerText.replace(/\\n/g,' ')"))
        print(errs or 'no errors'); await b.close()
asyncio.run(main())
