import asyncio
from playwright.async_api import async_playwright
from common import APP_URL, CHROME
async def key(pg, code):
    await pg.evaluate("c=>{const e=new KeyboardEvent('keydown',{bubbles:true,cancelable:true});Object.defineProperty(e,'keyCode',{get:()=>c});document.activeElement.dispatchEvent(e)}", code)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME)
        pg = await b.new_page(viewport={'width':1920,'height':1080})
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type=='error' else None)
        await pg.goto(APP_URL)
        await pg.evaluate("localStorage.clear();localStorage.setItem('teledrome.accounts', JSON.stringify([{id:'t1',server:'http://localhost:4533',user:'ted',pass:'pw'}]));localStorage.setItem('teledrome.current', JSON.stringify('t1'))")
        await pg.reload(); await pg.wait_for_timeout(1500)
        btns = "[...document.querySelectorAll('.head-actions .pill')].map(e=>e.textContent.trim()).join(' | ')"
        sub = "(document.querySelector('.page-sub')||{}).textContent"
        async def go(page):
            await pg.evaluate(f"document.querySelector('.nav-item[data-v={page}]').click()"); await pg.wait_for_timeout(1200)
        async def openf():
            await pg.evaluate("document.querySelector('[data-act=filter-open]').focus()"); await key(pg, 13); await pg.wait_for_timeout(400)
        async def row(k, times=1):
            for _ in range(times):
                await pg.evaluate(f"document.querySelector('.fl-row[data-k={k}]').focus()"); await key(pg, 13); await pg.wait_for_timeout(250)
        async def pick(label):
            await pg.wait_for_timeout(600)
            ok = await pg.evaluate(f"(()=>{{const b=[...document.querySelectorAll('.pick-ov .menu-item')].find(m=>m.textContent.trim().startsWith({label!r}));if(!b)return false;b.focus();return true}})()")
            if ok: await key(pg, 13); await pg.wait_for_timeout(500)
            return ok
        async def done():
            await pg.evaluate("document.querySelector('[data-act=fl-done]').focus()"); await key(pg, 13); await pg.wait_for_timeout(1200)

        # ---- tracks
        await go('tracks'); print('tracks buttons:', await pg.evaluate(btns), '|', await pg.evaluate(sub))
        await openf(); await pg.screenshot(path='/tmp/teledrome-shots/f1-panel.png')
        await row('starred'); await row('has_rating')
        print('rows:', await pg.evaluate("[...document.querySelectorAll('.fl-row')].map(r=>r.querySelector('.fl-label').textContent+'='+(r.querySelector('.fl-val')?r.querySelector('.fl-val').textContent:r.querySelector('input').value)).join(', ')"))
        await done(); print('fav+rated:', await pg.evaluate(btns), '|', await pg.evaluate(sub))
        await openf(); await row('starred'); await row('has_rating', 2)
        await row('genre_id'); print('genre picker:', await pick('Jazz'))
        await row('artists_id'); await pg.wait_for_timeout(500)
        await pg.evaluate("(()=>{const i=document.querySelector('.pick-ov input');i.focus();i.value='bon';i.dispatchEvent(new Event('input'))})()"); await pg.wait_for_timeout(1200)
        print('artist search results:', await pg.evaluate("[...document.querySelectorAll('.pick-ov .menu-item')].map(m=>m.textContent.trim()).join(', ')"))
        await pick('Bonobo')
        await done(); print('genre+artist:', await pg.evaluate(btns), '|', await pg.evaluate(sub), '|', await pg.evaluate("[...document.querySelectorAll('.tr')].slice(0,2).map(r=>r.querySelector('.t2').textContent+'/'+r.querySelector('.c-g').textContent).join(', ')"))
        await openf(); await pg.evaluate("document.querySelector('[data-act=fl-clear]').click()"); await row('tag'); await pick('mood'); await pg.screenshot(path='/tmp/teledrome-shots/f2-tag.png'); await pick('Dreamy')
        await done(); print('tag:', await pg.evaluate(btns), '|', await pg.evaluate(sub))
        await openf(); await pg.evaluate("document.querySelector('[data-act=fl-clear]').click()")
        await pg.evaluate("(()=>{const i=document.querySelector('.fl-text input');i.value='glue';i.dispatchEvent(new Event('input'))})()")
        await done(); print('name contains glue:', await pg.evaluate(sub))
        await pg.screenshot(path='/tmp/teledrome-shots/f3-tracks.png')
        # ---- albums
        await go('albums'); print('albums buttons:', await pg.evaluate(btns))
        await openf(); await row('played', 2); await row('compilation'); await row('year'); await pick('1990s'); await pick('1997')
        print('album rows:', await pg.evaluate("[...document.querySelectorAll('.fl-row .fl-val')].map(v=>v.textContent).join(', ')"))
        await done(); print('never played + comp + 1997:', await pg.evaluate(sub), await pg.evaluate("document.querySelectorAll('#view .card, #view .ir').length"))
        # ---- artists / playlists / genres (local)
        await go('artists'); await openf(); await row('has_rating'); await done(); print('artists rated:', await pg.evaluate(sub))
        await go('playlists'); await openf(); await row('smart'); await done(); print('playlists smart:', await pg.evaluate(sub))
        # remembered after restart
        await pg.reload(); await pg.wait_for_timeout(1500); await go('albums'); print('albums after restart:', await pg.evaluate(btns))
        # ---- ratings: album page, artist page, now playing; list shows read-only
        await pg.evaluate("document.querySelector('[data-act=filter-open]').focus()"); await key(pg,13); await pg.wait_for_timeout(300); await pg.evaluate("document.querySelector('[data-act=fl-clear]').click()"); await done()
        await pg.evaluate("document.querySelector('#view .card, #view .ir-main').click()"); await pg.wait_for_timeout(1300)
        print('track rows focusable stars:', await pg.evaluate("document.querySelectorAll('.tr .rate.f').length"), 'read-only stars:', await pg.evaluate("document.querySelectorAll('.tr .rate-ro').length"))
        await pg.evaluate("document.querySelector('.dh-rate .rate').focus()"); await key(pg, 13); await pg.wait_for_timeout(300)
        await key(pg, 39); await key(pg, 39); await key(pg, 39); await pg.screenshot(path='/tmp/teledrome-shots/f4-rate.png')
        await key(pg, 13); await pg.wait_for_timeout(600)
        print('album rated:', await pg.evaluate("document.querySelectorAll('.dh-rate .st.on').length"), await pg.evaluate("document.querySelector('#toast').textContent"))
        await pg.evaluate("document.querySelector('.dh-rate .rate .st:nth-child(5)').click()"); await pg.wait_for_timeout(600)
        print('pointer 5 stars:', await pg.evaluate("document.querySelectorAll('.dh-rate .st.on').length"))
        await pg.evaluate("document.querySelector('.tr-main').click()"); await pg.wait_for_timeout(500)
        await key(pg, 406); await pg.wait_for_timeout(1000)
        await pg.evaluate("document.querySelector('.np .rate').focus()"); await key(pg, 13); await pg.wait_for_timeout(300); await key(pg, 39); await key(pg, 13); await pg.wait_for_timeout(600)
        print('now playing rated:', await pg.evaluate("document.querySelector('#toast').textContent"))
        await pg.screenshot(path='/tmp/teledrome-shots/f5-np.png')
        await key(pg, 461); await pg.wait_for_timeout(300)
        await pg.evaluate("document.querySelector('.nav-item[data-v=artists]').click()"); await pg.wait_for_timeout(900)
        await pg.evaluate("document.querySelector('#view .card, #view .ir-main').click()"); await pg.wait_for_timeout(1300)
        print('artist rate button:', await pg.evaluate("!!document.querySelector('.dh-meta .rate')"))
        # tracks sort by rating
        await go('tracks')
        await pg.evaluate("document.querySelector('[data-act=sort-menu]').focus()"); await key(pg,13); await pg.wait_for_timeout(300)
        await pg.evaluate("[...document.querySelectorAll('.menu-item')].find(m=>m.textContent.includes('Top rated')).focus()"); await key(pg,13); await pg.wait_for_timeout(1200)
        print('sort rating first rows:', await pg.evaluate("[...document.querySelectorAll('.tr')].slice(0,3).map(r=>r.querySelectorAll('.rate-ro .st.on').length).join(',')"))
        await pg.screenshot(path='/tmp/teledrome-shots/f6-tracks-rating.png')
        print(errs or 'no errors')
        await b.close()
asyncio.run(main())
