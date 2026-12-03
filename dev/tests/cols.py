import asyncio, json
from playwright.async_api import async_playwright
from common import APP_URL, CHROME
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME); pg = await b.new_page(viewport={'width':1920,'height':1080})
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(APP_URL)
        async def setup(stars, hearts):
            await pg.evaluate(f"localStorage.clear();localStorage.setItem('teledrome.accounts', JSON.stringify([{{id:'t1',server:'http://localhost:4533',user:'ted',pass:'pw'}}]));localStorage.setItem('teledrome.current', JSON.stringify('t1'));localStorage.setItem('teledrome.settings', JSON.stringify({{showStars:{str(stars).lower()},showHearts:{str(hearts).lower()}}}))")
            await pg.reload(); await pg.wait_for_timeout(1800)
        head = "(()=>{const h=document.querySelector('#view .tt-head .tt-hm');return h?[...h.children].map(c=>c.textContent||'⏱').join(' | '):'-'})()"
        row1 = "(()=>{const r=document.querySelector('#view .tr-main, #view .ir-main');return r?[...r.children].map(c=>c.textContent.trim().slice(0,22)).join(' | '):'-'})()"
        ext = "(()=>{const r=document.querySelector('#view .tr .c-x, #view .ir-x');return r?[...r.querySelectorAll('[data-act]')].filter(x=>x.offsetParent).map(x=>x.dataset.act).filter((v,i,a)=>a.indexOf(v)==i).join(','):'-'})()"
        async def nav(v):
            await pg.evaluate(f"document.querySelector('.nav-item[data-v={v}]').click()"); await pg.wait_for_timeout(1400)
        async def listview():
            if await pg.evaluate("!!document.querySelector('#view [data-act=view-toggle][data-v=grid]')"):
                await pg.evaluate("document.querySelector('#view [data-act=view-toggle]').click()"); await pg.wait_for_timeout(1400)
        for mode in [(True,True),(True,False),(False,True),(False,False)]:
            await setup(*mode)
            print(f"\n=== stars {'on' if mode[0] else 'off'}, hearts {'on' if mode[1] else 'off'}")
            await nav('tracks'); print('Tracks       :', await pg.evaluate(head), '||', await pg.evaluate(ext))
            await nav('genres'); await pg.evaluate("document.querySelector('#view [data-act=open-genre]').click()"); await pg.wait_for_timeout(1300)
            await pg.evaluate("document.querySelector('[data-act=genre-tab][data-v=tracks]').click()"); await pg.wait_for_timeout(1300)
            print('Genre tracks :', await pg.evaluate(head))
            await nav('albums'); await pg.evaluate("document.querySelector('#view .card, #view .ir-main').click()"); await pg.wait_for_timeout(1300)
            print('Album page   :', await pg.evaluate(head))
            await nav('albums'); await listview(); print('Albums list  :', await pg.evaluate(head), '||', await pg.evaluate(ext))
            await nav('artists'); await listview(); print('Artists list :', await pg.evaluate(head), '||', await pg.evaluate(ext))
            await nav('playlists'); await listview(); print('Playlists    :', await pg.evaluate(head), '||', await pg.evaluate(ext), '|| row:', await pg.evaluate(row1))
            if mode == (False, False):
                await nav('tracks'); await pg.screenshot(path='/tmp/teledrome-shots/cols-tracks-none.png')
                await nav('playlists'); await pg.screenshot(path='/tmp/teledrome-shots/cols-playlists.png')
        # menu on an album row
        await nav('albums'); await listview()
        await pg.evaluate("document.querySelector('#view [data-act=menu-item]').click()"); await pg.wait_for_timeout(400)
        print('\nalbum ⋯ menu:', await pg.evaluate("[...document.querySelectorAll('.overlay .f')].map(x=>x.textContent.trim()).filter(Boolean).join(' | ')"))
        await pg.evaluate("[...document.querySelectorAll('.overlay .f')].find(x=>x.textContent.trim()=='Play').click()"); await pg.wait_for_timeout(1200)
        print('Play from menu -> queue', await pg.evaluate("Player.queue.length"))
        print(errs or 'no errors'); await b.close()
asyncio.run(main())
