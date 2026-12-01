import asyncio
from playwright.async_api import async_playwright
from common import APP_URL, CHROME
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME); pg = await b.new_page(viewport={'width':1920,'height':1080})
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(APP_URL)
        await pg.evaluate("localStorage.clear();localStorage.setItem('teledrome.accounts', JSON.stringify([{id:'t1',server:'http://localhost:4533',user:'ted',pass:'pw'}]));localStorage.setItem('teledrome.current', JSON.stringify('t1'))")
        await pg.reload(); await pg.wait_for_timeout(1500)
        st = "[...document.querySelectorAll('#view .tab')].map(t=>(t.classList.contains('on')?'*':'')+t.textContent).join(' | ')+' || '+document.querySelector('.page-sub').textContent+' | '+[...document.querySelectorAll('#view .head-actions .pill')].map(b=>b.textContent.trim()).join(',')+' || cards '+document.querySelectorAll('#view .card').length+', rows '+document.querySelectorAll('#view .tr').length+' | focus '+(document.activeElement.dataset.act||'')+' '+(document.activeElement.dataset.v||'')"
        await pg.evaluate("document.querySelector('.nav-item[data-v=favorites]').click()"); await pg.wait_for_timeout(1200)
        print('open:', await pg.evaluate(st))
        await pg.evaluate("Nav.focus(document.querySelector('#view .tab[data-v=tracks]'))"); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(900)
        print('tracks:', await pg.evaluate(st))
        await pg.screenshot(path='/tmp/teledrome-shots/favs.png')
        await pg.keyboard.press('ArrowLeft'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(900)
        print('artists:', await pg.evaluate(st))
        await pg.evaluate("document.querySelector('.nav-item[data-v=home]').click()"); await pg.wait_for_timeout(800)
        await pg.evaluate("document.querySelector('.nav-item[data-v=favorites]').click()"); await pg.wait_for_timeout(1200)
        print('remembered:', await pg.evaluate(st))
        await pg.evaluate("document.querySelector('[data-act=play-favs]').click()"); await pg.wait_for_timeout(600)
        print('play tracks:', await pg.evaluate("Player.queue.length"))
        tog = "(document.querySelector('#view [data-act=view-toggle]')||{}).textContent||'no toggle'"
        for t in ['albums','tracks','artists']:
            await pg.evaluate(f"document.querySelector('#view .tab[data-v={t}]').click()"); await pg.wait_for_timeout(700)
            print(t, 'toggle:', await pg.evaluate(tog))
        await pg.evaluate("document.querySelector('#view [data-act=view-toggle]').click()"); await pg.wait_for_timeout(700)
        print('artists after toggle:', await pg.evaluate(tog), '| rows', await pg.evaluate("document.querySelectorAll('#view .ir').length"), 'cards', await pg.evaluate("document.querySelectorAll('#view .card').length"))
        await pg.evaluate("document.querySelector('#view .tab[data-v=albums]').click()"); await pg.wait_for_timeout(700)
        print('albums still:', await pg.evaluate(tog))
        await pg.evaluate("document.querySelector('#view .tab[data-v=artists]').click()"); await pg.wait_for_timeout(700)
        print('artists remembered:', await pg.evaluate(tog))
        print(errs or 'no errors'); await b.close()
asyncio.run(main())
