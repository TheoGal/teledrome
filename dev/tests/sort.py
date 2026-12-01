import asyncio
from playwright.async_api import async_playwright
from common import APP_URL, CHROME
async def key(pg, code):
    await pg.evaluate("c=>{const e=new KeyboardEvent('keydown',{bubbles:true,cancelable:true});Object.defineProperty(e,'keyCode',{get:()=>c});document.activeElement.dispatchEvent(e)}", code)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME)
        pg = await b.new_page(viewport={'width':1920,'height':1080})
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(APP_URL)
        await pg.evaluate("localStorage.clear();localStorage.setItem('teledrome.accounts', JSON.stringify([{id:'t1',server:'http://localhost:4533',user:'ted',pass:'pw'}]));localStorage.setItem('teledrome.current', JSON.stringify('t1'))")
        await pg.reload(); await pg.wait_for_timeout(1500)
        for page,first in [('albums','#view .card .card-title'),('artists','#view .card .card-title'),('tracks','.tr .t1'),('playlists','#view .card .card-title'),('genres','.g-name')]:
            await pg.evaluate(f"document.querySelector('.nav-item[data-v={page}]').click()"); await pg.wait_for_timeout(1100)
            btn = await pg.evaluate("document.querySelector('[data-act=sort-menu]').textContent")
            firsts = await pg.evaluate(f"[...document.querySelectorAll('{first}')].slice(0,3).map(e=>e.textContent).join(', ')")
            print(page, '|', btn, '|', firsts)
        # open menu on genres, pick 'Most tracks' with keys
        await pg.evaluate("document.querySelector('[data-act=sort-menu]').focus()")
        await key(pg, 13); await pg.wait_for_timeout(300)
        print('menu:', await pg.evaluate("[...document.querySelectorAll('.menu-item')].map(m=>(m.querySelector('path,polyline')?'✓':'')+m.textContent).join(' | ')"))
        await pg.screenshot(path='/tmp/teledrome-shots/d1-sortmenu.png')
        print('menu opens on:', await pg.evaluate("document.activeElement.textContent"))
        await pg.keyboard.press('ArrowDown'); await pg.keyboard.press('ArrowDown'); await key(pg, 13); await pg.wait_for_timeout(900)
        print('after pick:', await pg.evaluate("document.querySelector('[data-act=sort-menu]').textContent"), '| focus:', await pg.evaluate("document.activeElement.dataset.act"), '|', await pg.evaluate("[...document.querySelectorAll('.g-sub')].slice(0,2).map(e=>e.textContent).join(' ; ')"))
        await pg.reload(); await pg.wait_for_timeout(1500)
        await pg.evaluate("document.querySelector('.nav-item[data-v=genres]').click()"); await pg.wait_for_timeout(900)
        print('remembered after restart:', await pg.evaluate("document.querySelector('[data-act=sort-menu]').textContent"))
        # green/yellow
        await pg.evaluate("document.querySelector('.nav-item[data-v=albums]').click()"); await pg.wait_for_timeout(1000)
        await pg.evaluate("document.querySelector('#view .card').focus()")
        await key(pg, 405); await pg.wait_for_timeout(600); print('yellow on album -> queue', await pg.evaluate("Player.queue.length"))
        await pg.evaluate("document.querySelectorAll('#view .card')[1].focus()")
        await key(pg, 404); await pg.wait_for_timeout(600); print('green -> queue', await pg.evaluate("Player.queue.length"), 'toast:', await pg.evaluate("document.querySelector('#toast').textContent"))
        await pg.evaluate("document.querySelector('.nav-item.on').focus()")
        await key(pg, 404); await pg.wait_for_timeout(300); print('green on sidebar:', await pg.evaluate("document.querySelector('#toast').textContent"))
        print(errs or 'no errors')
        await b.close()
asyncio.run(main())
