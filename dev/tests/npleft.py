# Now playing D-pad: Left from the list or the top bars -> Back, Right from Back -> the Up next tab,
# Right from the rest of the left half (controls, album / artist links, stars) -> the playing row
import asyncio
from playwright.async_api import async_playwright
from common import APP_URL, CHROME
FOC = "(()=>{const a=document.activeElement;return a?[a.getAttribute('data-act')||a.className,a.getAttribute('data-i'),a.getAttribute('data-id'),(a.textContent||'').trim().slice(0,14)]:null})()"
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
        await pg.evaluate("document.querySelector('#view .play-btn').click()"); await pg.wait_for_timeout(600)
        await pg.evaluate("Player.go(4, false)"); await pg.wait_for_timeout(300)
        await pg.evaluate("document.querySelector('audio').pause()"); await pg.wait_for_timeout(300)  # the test tracks are 2 s: keep track 4 playing
        await pg.evaluate("document.querySelector('#pb-art').click()"); await pg.wait_for_timeout(1200)
        playing = await pg.evaluate("Player.index"); print('playing index', playing)
        ok = True
        async def press(k, n=1):
            for _ in range(n): await pg.keyboard.press(k); await pg.wait_for_timeout(150)
            return await pg.evaluate(FOC)
        for r in ['0', '6', '10']:
            await pg.evaluate("r=>Nav.focus(document.querySelector('#np-panel [data-act=q-go][data-i=\"'+r+'\"]'))", r)
            l = await press('ArrowLeft'); rr = await press('ArrowRight'); print('row', r, 'Left', l[0], 'then Right', rr[0], rr[3]); ok &= l[0] == 'close-overlay' and rr[0] == 'np-tab' and rr[3] == 'Up next'
        now = await pg.evaluate('Player.index')
        for sel in ['.np .np-play', '.np [data-act=np-album]', '.np [data-act=rate-open]', '.np [data-act=next]']:
            await pg.evaluate("s=>Nav.focus(document.querySelector(s))", sel)
            path = []
            for _ in range(5):
                f = await press('ArrowRight'); path.append(f[0] + (':' + f[1] if f[1] else ''))
                if f[0] == 'q-go': break
            print(sel, 'Right...', ' '.join(path)); ok &= f[0] == 'q-go' and f[1] == str(now)
            if 'rate-open' in sel: ok &= len(path) == 1  # the stars go straight to the playing track
        await pg.evaluate("Nav.focus(document.querySelector('.np [data-act=np-tab][data-v=related]'))")
        f1 = await press('ArrowLeft'); f2 = await press('ArrowLeft'); f3 = await press('ArrowLeft'); print('tabs Left', f1[3], f2[3], f3[0])
        ok &= f1[3] == 'Lyrics' and f2[3] == 'Up next' and f3[0] == 'close-overlay'
        await pg.evaluate("Nav.focus(document.querySelector('.np [data-act=q-clear]'))")
        f = await press('ArrowLeft'); print('Clear Left', f[3]); ok &= f[3] == 'Related'  # one line with the tabs
        # radio: Stations list
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(500)
        await pg.evaluate("document.querySelector('.nav-item[data-v=radio]').click()"); await pg.wait_for_timeout(1500)
        await pg.evaluate("Nav.focus(document.querySelector('#view [data-act=play-radio][data-id=rs2]'))"); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(1200)
        await pg.evaluate("document.querySelector('#pb-art').click()"); await pg.wait_for_timeout(1500)
        await pg.evaluate("Nav.focus(document.querySelector('#np-panel [data-act=play-radio][data-id=rs1]'))")
        l = await press('ArrowLeft'); await pg.evaluate("Nav.focus(document.querySelector('.np .np-play'))"); path = []
        for _ in range(4):
            f = await press('ArrowRight'); path.append(f[0])
            if f[0] == 'play-radio': break
        print('station Left', l[0], 'Right...', path, f[2]); ok &= l[0] == 'close-overlay' and f[0] == 'play-radio' and f[2] == 'rs2'
        await pg.evaluate("Nav.focus(document.querySelector('.np [data-act=np-tab][data-v=queue]'))")
        f1 = await press('ArrowLeft'); f2 = await press('ArrowLeft'); print('radio tabs Left', f1[3], f2[0]); ok &= f1[3] == 'Stations' and f2[0] == 'close-overlay'
        print('OK' if ok else 'FAIL'); print(errs or 'no errors'); await b.close()
asyncio.run(main())
