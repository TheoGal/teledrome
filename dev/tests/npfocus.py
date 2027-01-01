# Now playing: picking a track in Up next or a station keeps focus on what was picked
import asyncio
from playwright.async_api import async_playwright
from common import APP_URL, CHROME
FOC = "(()=>{const a=document.activeElement;return a?[a.getAttribute('data-act'),a.getAttribute('data-i'),a.getAttribute('data-id'),(a.textContent||'').trim().slice(0,30)]:null})()"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--autoplay-policy=no-user-gesture-required'])
        pg = await b.new_page(viewport={'width':1920,'height':1080})
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(APP_URL)
        await pg.evaluate("localStorage.clear();localStorage.setItem('teledrome.accounts', JSON.stringify([{id:'t1',server:'http://localhost:4533',user:'ted',pass:'pw'}]));localStorage.setItem('teledrome.current', JSON.stringify('t1'))")
        await pg.reload(); await pg.wait_for_timeout(1500)
        await pg.evaluate("document.querySelector('.nav-item[data-v=albums]').click()"); await pg.wait_for_timeout(1200)
        await pg.evaluate("document.querySelector('#view .card[data-id=al25]').click()"); await pg.wait_for_timeout(1500)
        await pg.evaluate("document.querySelector('#view .play-btn').click()"); await pg.wait_for_timeout(800)
        await pg.evaluate("document.querySelector('#pb-play').click()"); await pg.wait_for_timeout(300)  # pause, so tracks don't run on
        await pg.evaluate("document.querySelector('#pb-art, .pb-art, [data-act=open-np]').click()"); await pg.wait_for_timeout(1200)
        ok = True
        # D-pad down to the 4th row, OK
        row = await pg.evaluate("(()=>{const r=document.querySelector('#np-panel [data-act=q-go][data-i=\"3\"]'); Nav.focus(r); return !!r})()")
        await pg.keyboard.press('Enter'); await pg.wait_for_timeout(1200)
        f = await pg.evaluate(FOC); idx = await pg.evaluate("Player.index"); print('queue pick', f, 'index', idx)
        ok &= row and f and f[0] == 'q-go' and f[1] == '3' and idx == 3
        # far down the queue: focus and scroll stay where they were
        n = await pg.evaluate("Player.queue.length"); k = n - 2
        await pg.evaluate("k=>{const p=document.getElementById('np-panel'); p.scrollTop=k*76-300; UI.vRefresh();}", k); await pg.wait_for_timeout(300)
        await pg.evaluate("k=>Nav.focus(document.querySelector('#np-panel [data-act=q-go][data-i=\"'+k+'\"]'))", k); await pg.wait_for_timeout(300)
        t0 = await pg.evaluate("document.getElementById('np-panel').scrollTop")
        await pg.keyboard.press('Enter'); await pg.wait_for_timeout(1200)
        f = await pg.evaluate(FOC); t1 = await pg.evaluate("document.getElementById('np-panel').scrollTop"); print('deep pick', n, k, f, t0, t1)
        ok &= f and f[1] == str(k) and abs(t1 - t0) < 80
        # stations: play a station from the Radio page, then pick another in Now playing's Stations
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(600)
        await pg.evaluate("document.querySelector('.nav-item[data-v=radio]').click()"); await pg.wait_for_timeout(1500)
        await pg.evaluate("Nav.focus(document.querySelectorAll('#view [data-act=play-radio]')[1])")
        before = await pg.evaluate(FOC)
        await pg.keyboard.press('Enter'); await pg.wait_for_timeout(1500)
        f = await pg.evaluate(FOC); print('radio page', before, '->', f, 'np open', await pg.evaluate("!!document.querySelector('.np')"))
        radio_page = f
        if await pg.evaluate("!!document.querySelector('.np')"):
            ok &= f and f[2] == before[2]
        else:
            ok &= f == before
        if not await pg.evaluate("!!document.querySelector('.np')"):
            await pg.evaluate("document.querySelector('#pb-art, .pb-art, [data-act=open-np]').click()"); await pg.wait_for_timeout(1500)
        await pg.evaluate("Nav.focus(document.querySelector('#np-panel [data-act=play-radio][data-id=rs2]'))")
        b2 = await pg.evaluate(FOC)
        await pg.keyboard.press('Enter'); await pg.wait_for_timeout(1500)
        f = await pg.evaluate(FOC); print('np stations', b2, '->', f)
        ok &= f and b2 and f[2] == b2[2]
        print('OK' if ok else 'FAIL'); print(errs or 'no errors'); await b.close()
asyncio.run(main())
