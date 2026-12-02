import asyncio
from playwright.async_api import async_playwright
from common import APP_URL, CHROME
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME); pg = await b.new_page(viewport={'width':1920,'height':1080})
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(APP_URL)
        await pg.evaluate("localStorage.clear();localStorage.setItem('teledrome.accounts', JSON.stringify([{id:'t1',server:'http://localhost:4533',user:'ted',pass:'pw'}]));localStorage.setItem('teledrome.current', JSON.stringify('t1'))")
        await pg.reload(); await pg.wait_for_timeout(2000)
        print('rows:', await pg.evaluate("[...document.querySelectorAll('.row h2')].map(h=>h.textContent).join(' | ')"))
        R = "[...document.querySelectorAll('.row')].find(r=>r.querySelector('h2').textContent=='Top rated tracks')"
        info = await pg.evaluate(f"(()=>{{const r={R};if(!r)return 'no row';const c=[...r.querySelectorAll('.card[data-play=song]')];return c.length+' cards; first: '+c[0].querySelector('.card-title').textContent+' / '+c[0].querySelector('.card-sub').textContent+' | img '+!!c[0].querySelector('img')+' | view all '+!!r.querySelector('.more-tile')}})()")
        print('top rated tracks:', info)
        await pg.evaluate(f"{R}.scrollIntoView()"); await pg.wait_for_timeout(400)
        await pg.screenshot(path='/tmp/teledrome-shots/toptracks.png')
        # queue something first, then select a track card: plays only that track, inserted after current
        await pg.evaluate("document.querySelector('.row .card[data-play=album]').click()"); await pg.wait_for_timeout(1000)
        await pg.evaluate("document.querySelector('[data-act=play-ctx]').click()"); await pg.wait_for_timeout(600)
        n = await pg.evaluate("Player.queue.length")
        await pg.evaluate("document.querySelector('[data-act=go-back]').click()"); await pg.wait_for_timeout(1500)
        t = await pg.evaluate(f"{R}.querySelector('.card').querySelector('.card-title').textContent")
        await pg.evaluate(f"{R}.querySelector('.card').click()"); await pg.wait_for_timeout(500)
        print('select card: playing', await pg.evaluate("Player.current.title") == t, '| queue', n, '->', await pg.evaluate("Player.queue.length"))
        await pg.evaluate(f"{R}.querySelectorAll('.card')[1].querySelector('[data-act=card-play]').click()"); await pg.wait_for_timeout(500)
        print('hover play button: single track, queue +1:', await pg.evaluate("Player.queue.length") == n+2)
        await pg.evaluate(f"{R}.querySelector('.more-tile').click()"); await pg.wait_for_timeout(1500)
        print('view all ->', await pg.evaluate("document.querySelector('.page h1').textContent"), '| sort:', await pg.evaluate("(document.querySelector('[data-act=sort-menu]')||{}).textContent"))
        print(errs or 'no errors'); await b.close()
asyncio.run(main())
