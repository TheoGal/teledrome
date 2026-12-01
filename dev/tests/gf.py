import asyncio
from playwright.async_api import async_playwright
from common import APP_URL, CHROME
async def key(pg, code):
    await pg.evaluate("c=>{const e=new KeyboardEvent('keydown',{bubbles:true,cancelable:true});Object.defineProperty(e,'keyCode',{get:()=>c});document.activeElement.dispatchEvent(e)}", code)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--autoplay-policy=no-user-gesture-required'])
        pg = await b.new_page(viewport={'width':1920,'height':1080})
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type=='error' else None)
        await pg.goto(APP_URL)
        await pg.evaluate("localStorage.clear();localStorage.setItem('teledrome.accounts', JSON.stringify([{id:'t1',server:'http://localhost:4533',user:'ted',pass:'pw'}]));localStorage.setItem('teledrome.current', JSON.stringify('t1'))")
        await pg.reload(); await pg.wait_for_timeout(1500)
        btns = "[...document.querySelectorAll('.head-actions .pill, .head-actions .ib')].map(e=>e.textContent.trim()||'[icon]').join(' | ')"
        sub = "(document.querySelector('.page-sub')||{}).textContent"
        # genres page: no filter
        await pg.evaluate("document.querySelector('.nav-item[data-v=genres]').click()"); await pg.wait_for_timeout(1000)
        print('genres buttons:', await pg.evaluate(btns))
        await pg.evaluate("[...document.querySelectorAll('#view .genre, #view .ir-main')].find(e=>e.textContent.includes('Jazz')).click()"); await pg.wait_for_timeout(1300)
        print('genre page:', await pg.evaluate("document.querySelector('.page-head h1').textContent"), '|', await pg.evaluate(btns), '|', await pg.evaluate(sub), '| cards', await pg.evaluate("document.querySelectorAll('#view .card').length"))
        await pg.screenshot(path='/tmp/teledrome-shots/g1-genre-albums.png')
        await pg.evaluate("document.querySelector('.tab[data-v=tracks]').focus()"); await key(pg, 13); await pg.wait_for_timeout(1300)
        print('tracks tab:', await pg.evaluate(btns), '|', await pg.evaluate(sub), '| focus', await pg.evaluate("document.activeElement.textContent"), '| genres in rows', await pg.evaluate("[...new Set([...document.querySelectorAll('.tr')].map(r=>r.dataset.song))].length"))
        await pg.evaluate("document.querySelector('[data-act=filter-open]').focus()"); await key(pg,13); await pg.wait_for_timeout(300)
        print('genre-tracks filters:', await pg.evaluate("[...document.querySelectorAll('.fl-label')].map(e=>e.textContent).join(', ')"))
        await key(pg, 461); await pg.wait_for_timeout(300)
        await pg.evaluate("document.querySelector('[data-act=genre-play]').click()"); await pg.wait_for_timeout(800)
        print('genre play queue:', await pg.evaluate("Player.queue.length"), await pg.evaluate("[...new Set(Player.queue.map(s=>s.genre))].join(',')"))
        await pg.screenshot(path='/tmp/teledrome-shots/g2-genre-tracks.png')
        # tracks filter list no Folder
        await pg.evaluate("document.querySelector('.nav-item[data-v=tracks]').click()"); await pg.wait_for_timeout(1000)
        await pg.evaluate("document.querySelector('[data-act=filter-open]').focus()"); await key(pg,13); await pg.wait_for_timeout(300)
        print('tracks filters:', await pg.evaluate("[...document.querySelectorAll('.fl-label')].map(e=>e.textContent).join(', ')"))
        await key(pg, 461); await pg.wait_for_timeout(300)
        # rate from list: focus first row stars
        await pg.evaluate("document.querySelector('.tr .rate').focus()"); await key(pg,13); await pg.wait_for_timeout(300)
        await key(pg, 39); await key(pg, 39); await key(pg,13); await pg.wait_for_timeout(600)
        print('list rate:', await pg.evaluate("document.querySelector('#toast').textContent"), await pg.evaluate("document.querySelectorAll('.tr .rate')[0].querySelectorAll('.st.on').length"))
        # D-pad reaches stars from the row
        await pg.evaluate("document.querySelectorAll('.tr-main')[1].focus()"); await pg.keyboard.press('ArrowRight'); await pg.wait_for_timeout(200)
        print('right from row ->', await pg.evaluate("document.activeElement.className"))
        # albums list view stars
        await pg.evaluate("document.querySelector('.nav-item[data-v=albums]').click()"); await pg.wait_for_timeout(1000)
        await pg.evaluate("document.querySelector('[data-act=view-toggle]').click()"); await pg.wait_for_timeout(1000)
        await pg.evaluate("document.querySelectorAll('.ir-main')[0].focus()"); await pg.keyboard.press('ArrowRight'); await pg.wait_for_timeout(200)
        print('album list right ->', await pg.evaluate("document.activeElement.className"))
        await pg.evaluate("document.querySelectorAll('.ir .rate .st')[3].click()"); await pg.wait_for_timeout(600)
        print('pointer rate album row:', await pg.evaluate("document.querySelector('#toast').textContent"))
        await pg.screenshot(path='/tmp/teledrome-shots/g3-albums-list.png')
        # folders
        await pg.evaluate("document.querySelector('.nav-item[data-v=folders]').click()"); await pg.wait_for_timeout(1100)
        print('folders top rows:', await pg.evaluate("document.querySelectorAll('#view .ir').length"), await pg.evaluate(sub))
        await pg.evaluate("document.querySelectorAll('#view .ir-main')[0].focus()"); await key(pg,13); await pg.wait_for_timeout(1000)
        print('artist folder:', await pg.evaluate("document.querySelector('.page-head h1').textContent"), '|', await pg.evaluate(sub), '| subfolders', await pg.evaluate("document.querySelectorAll('#view .ir').length"))
        await pg.evaluate("document.querySelectorAll('#view .ir-main')[0].focus()"); await key(pg,13); await pg.wait_for_timeout(1000)
        print('album folder:', await pg.evaluate(sub), '| tracks', await pg.evaluate("document.querySelectorAll('#view .tr').length"), '|', await pg.evaluate(btns))
        await pg.screenshot(path='/tmp/teledrome-shots/g4-folder.png')
        await key(pg, 461); await pg.wait_for_timeout(900)
        print('back up:', await pg.evaluate(sub))
        await pg.evaluate("document.querySelector('[data-act=folder-play]').click()"); await pg.wait_for_timeout(1500)
        print('folder play (recursive):', await pg.evaluate("Player.queue.length"))
        await pg.evaluate("document.querySelectorAll('#view .ir-main')[0].focus()"); await key(pg, 405); await pg.wait_for_timeout(1200)
        print('yellow on folder:', await pg.evaluate("document.querySelector('#toast').textContent"))
        print(errs or 'no errors')
        await b.close()
asyncio.run(main())
