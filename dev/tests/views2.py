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
        names = "[...document.querySelectorAll('#view .card-title, #view .ir .t1, #view .tr .t1, #view .g-name')].slice(0,3).map(e=>e.textContent.trim()).join(', ')"
        btns = "[...document.querySelectorAll('.head-actions .pill')].map(e=>e.textContent.trim()).join(' | ')"
        for page in ['albums','artists','tracks','playlists','genres']:
            await pg.evaluate(f"document.querySelector('.nav-item[data-v={page}]').click()"); await pg.wait_for_timeout(1100)
            line=[page, await pg.evaluate(btns), await pg.evaluate(names)]
            await pg.evaluate("document.querySelector('[data-act=sort-dir]').focus()"); await key(pg, 13); await pg.wait_for_timeout(900)
            line.append('DESC: '+await pg.evaluate(names)+' focus='+str(await pg.evaluate("document.activeElement.dataset.act")))
            if await pg.evaluate("!!document.querySelector('[data-act=view-toggle]')"):
                await pg.evaluate("document.querySelector('[data-act=view-toggle]').focus()"); await key(pg, 13); await pg.wait_for_timeout(900)
                line.append('LIST rows='+str(await pg.evaluate("document.querySelectorAll('#view .ir').length"))+' '+await pg.evaluate(names)+' focus='+str(await pg.evaluate("document.activeElement.dataset.act")))
                await pg.screenshot(path=f'/tmp/teledrome-shots/e-{page}-list.png')
            print(' || '.join(line))
        # paging in list view for albums
        await pg.evaluate("document.querySelector('.nav-item[data-v=albums]').click()"); await pg.wait_for_timeout(1100)
        await pg.evaluate("document.querySelector('#main').scrollTop=84*45"); await pg.wait_for_timeout(1200)
        print('albums list loaded after scrolling:', await pg.evaluate("UI.list(document.querySelector('#albums').dataset.list).length"), 'rows in page:', await pg.evaluate("document.querySelectorAll('#view .ir').length"))
        await pg.evaluate("document.querySelector('#main').scrollTop=0"); await pg.wait_for_timeout(400)
        # sort change resets direction to natural
        await pg.evaluate("document.querySelector('[data-act=sort-menu]').focus()"); await key(pg, 13); await pg.wait_for_timeout(300)
        await pg.evaluate("[...document.querySelectorAll('.menu-item')].find(m=>m.textContent.includes('Most played')).focus()"); await key(pg, 13); await pg.wait_for_timeout(900)
        print('after Most played:', await pg.evaluate(btns))
        # random hides direction
        await pg.evaluate("document.querySelector('[data-act=sort-menu]').focus()"); await key(pg, 13); await pg.wait_for_timeout(300)
        await pg.evaluate("[...document.querySelectorAll('.menu-item')].find(m=>m.textContent.includes('Random')).focus()"); await key(pg, 13); await pg.wait_for_timeout(900)
        print('random:', await pg.evaluate(btns))
        # Enter on a list row opens album; Play/Green on list row
        await pg.evaluate("document.querySelector('#view .ir-main').focus()"); await key(pg, 404); await pg.wait_for_timeout(600)
        print('green on list row:', await pg.evaluate("document.querySelector('#toast').textContent"))
        await key(pg, 13); await pg.wait_for_timeout(1000); print('enter opens:', await pg.evaluate("!!document.querySelector('.detail-head')"))
        await pg.reload(); await pg.wait_for_timeout(1500)
        await pg.evaluate("document.querySelector('.nav-item[data-v=albums]').click()"); await pg.wait_for_timeout(1100)
        print('remembered:', await pg.evaluate(btns))
        print(errs or 'no errors')
        await b.close()
asyncio.run(main())
