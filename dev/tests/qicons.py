import asyncio
from playwright.async_api import async_playwright
from common import APP_URL, CHROME
NEXT_OURS = 'M21 5h-6'; NEXT_FS = 'm15 14 5-5-5-5'; LAST_OURS = 'M21 19h-6'; LAST_FS = 'M17 6v12'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME)
        pg = await b.new_page(viewport={'width':1920,'height':1080})
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(APP_URL)
        await pg.evaluate("localStorage.clear();localStorage.setItem('teledrome.accounts', JSON.stringify([{id:'t1',server:'http://localhost:4533',user:'ted',pass:'pw'}]));localStorage.setItem('teledrome.current', JSON.stringify('t1'))")
        await pg.reload(); await pg.wait_for_timeout(1500)
        async def album_btns():
            await pg.evaluate("document.querySelector('.nav-item[data-v=albums]').click()"); await pg.wait_for_timeout(1200)
            card = await pg.evaluate("document.querySelector('#view .card [data-act=card-next]').innerHTML + '|' + document.querySelector('#view .card [data-act=card-last]').innerHTML")
            await pg.evaluate("document.querySelector('#view .card[data-id=al25]').click()"); await pg.wait_for_timeout(1500)
            btns = await pg.evaluate("[...document.querySelectorAll('#view button')].filter(b=>/Play next|Add to queue/.test(b.textContent)).map(b=>b.innerHTML).join('|')")
            return card, btns
        ok = True
        c, bt = await album_btns(); print('default', NEXT_OURS in c, LAST_OURS in c, NEXT_OURS in bt, LAST_OURS in bt)
        ok &= NEXT_OURS in c and LAST_OURS in c and NEXT_OURS in bt and LAST_OURS in bt and NEXT_FS not in c + bt
        await pg.evaluate("document.querySelector('.nav-item[data-v=settings]').click()"); await pg.wait_for_timeout(1500)
        chips = await pg.evaluate("[...document.querySelectorAll('#view [data-k=queueIcons]')].map(c=>[c.dataset.v, c.classList.contains('on'), c.innerHTML])")
        print('chips', [(x[0], x[1]) for x in chips])
        ok &= chips[0][:2] == ['teledrome', True] and chips[1][:2] == ['feishin', False] and NEXT_OURS in chips[0][2] and NEXT_FS in chips[1][2]
        await pg.evaluate("document.querySelector('#view [data-k=queueIcons][data-v=feishin]').click()"); await pg.wait_for_timeout(800)
        chips = await pg.evaluate("[...document.querySelectorAll('#view [data-k=queueIcons]')].map(c=>[c.dataset.v, c.classList.contains('on'), c.innerHTML])")
        print('after pick', [(x[0], x[1]) for x in chips], 'focus', await pg.evaluate("document.activeElement.dataset.v"))
        ok &= chips[1][1] and not chips[0][1] and NEXT_OURS in chips[0][2] and NEXT_FS in chips[1][2]
        sv = await pg.evaluate("JSON.parse(localStorage.getItem('teledrome.settings')||'{}').queueIcons"); print('saved', sv); ok &= sv == 'feishin'
        await pg.screenshot(path='/tmp/qi-set.png')
        c, bt = await album_btns(); print('feishin', NEXT_FS in c, LAST_FS in c, NEXT_FS in bt, LAST_FS in bt)
        print('ours left', NEXT_OURS in c + bt, LAST_OURS in c + bt); ok &= NEXT_FS in c and LAST_FS in c and NEXT_FS in bt and LAST_FS in bt and NEXT_OURS not in c + bt
        await pg.screenshot(path='/tmp/qi-album.png')
        # survives a restart
        await pg.reload(); await pg.wait_for_timeout(1500)
        c, bt = await album_btns(); print('after reload', NEXT_FS in bt); ok &= NEXT_FS in bt
        print('OK' if ok else 'FAIL', ok); print(errs or 'no errors'); await b.close()
asyncio.run(main())
