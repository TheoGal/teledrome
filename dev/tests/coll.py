import asyncio
from playwright.async_api import async_playwright
from common import APP_URL, CHROME
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME); pg = await b.new_page(viewport={'width':1920,'height':1080})
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(APP_URL)
        await pg.evaluate("localStorage.clear();localStorage.setItem('teledrome.accounts', JSON.stringify([{id:'t1',server:'http://localhost:4533',user:'ted',pass:'pw'}]));localStorage.setItem('teledrome.current', JSON.stringify('t1'))")
        await pg.reload(); await pg.wait_for_timeout(1800)
        async def nav(v): await pg.evaluate(f"document.querySelector('.nav-item[data-v={v}]').click()"); await pg.wait_for_timeout(1400)
        sub = "document.querySelector('#view .page-sub') ? document.querySelector('#view .page-sub').textContent : '-'"
        await nav('collections'); print('empty:', await pg.evaluate("document.querySelector('#view .empty, #view .empty-state') ? document.querySelector('#view .empty, #view .empty-state').textContent : document.getElementById('view').innerText.slice(0,80)"))
        # Albums: sort by year desc, then save
        await nav('albums')
        await pg.evaluate("document.querySelector('[data-act=sort-menu]').click()"); await pg.wait_for_timeout(400)
        await pg.evaluate("[...document.querySelectorAll('.menu-item')].find(m=>m.textContent==='Year').click()"); await pg.wait_for_timeout(1300)
        albumsBefore = await pg.evaluate(sub)
        await pg.evaluate("document.querySelector('[data-act=col-save]').click()"); await pg.wait_for_timeout(500)
        print('name card default:', await pg.evaluate("document.getElementById('ask-name').value"))
        await pg.fill('#ask-name', 'Newest years'); await pg.evaluate("document.getElementById('ask-ok').click()"); await pg.wait_for_timeout(500)
        # Tracks with a filter: favorites only via genre page instead: save genre tracks
        await nav('tracks')
        await pg.evaluate("document.querySelector('[data-act=col-save]').click()"); await pg.wait_for_timeout(500)
        await pg.evaluate("document.getElementById('ask-ok').click()"); await pg.wait_for_timeout(500)
        await nav('genres')
        await pg.evaluate("document.querySelector('#view [data-act=open-genre]').click()"); await pg.wait_for_timeout(1500)
        await pg.evaluate("document.querySelector('[data-act=col-save]').click()"); await pg.wait_for_timeout(500)
        await pg.evaluate("document.getElementById('ask-ok').click()"); await pg.wait_for_timeout(500)
        print('saved:', await pg.evaluate("API.collections().map(c=>c.name+' ['+c.page+(c.genre?':'+c.genre:'')+', '+c.sort+' '+c.dir+']').join(' | ')"))
        await nav('collections'); await pg.wait_for_timeout(1500)
        print('collections page:', await pg.evaluate(sub), '|', await pg.evaluate("[...document.querySelectorAll('#collections .card')].map(c=>c.querySelector('.card-title').textContent+' / '+c.querySelector('.card-sub').textContent+' / tiles '+c.querySelectorAll('.mosaic img').length).join(' | ')"))
        await pg.screenshot(path='/tmp/teledrome-shots/collections.png')
        # open the first and change its sort: the collection changes, the Albums page doesn't
        await pg.evaluate("document.querySelector('#collections .card').click()"); await pg.wait_for_timeout(1500)
        print('collection page:', await pg.evaluate("document.querySelector('#view h1').textContent"), '|', await pg.evaluate(sub), '(Albums page had', albumsBefore, ')')
        await pg.evaluate("document.querySelector('[data-act=sort-dir]').click()"); await pg.wait_for_timeout(1200)
        print('collection dir now:', await pg.evaluate("API.collections()[0].dir"), '| albums page prefs:', await pg.evaluate("JSON.parse(localStorage.getItem('teledrome.sorts')||'{}').albums"))
        await pg.evaluate("document.querySelector('[data-act=col-rename]').click()"); await pg.wait_for_timeout(400)
        await pg.fill('#ask-name', 'Oldest years'); await pg.evaluate("document.getElementById('ask-ok').click()"); await pg.wait_for_timeout(1200)
        print('renamed:', await pg.evaluate("document.querySelector('#view h1').textContent"))
        # tracks collection Play all
        await nav('collections'); await pg.evaluate("document.querySelectorAll('#collections .card')[1].click()"); await pg.wait_for_timeout(1500)
        await pg.evaluate("document.querySelector('[data-act=play-list]').click()"); await pg.wait_for_timeout(800)
        print('play all -> queue', await pg.evaluate("Player.queue.length"))
        await pg.evaluate("document.querySelector('[data-act=col-delete]').click()"); await pg.wait_for_timeout(400)
        await pg.evaluate("[...document.querySelectorAll('.menu-item')].find(m=>m.textContent.includes('Delete')).click()"); await pg.wait_for_timeout(1200)
        print('after delete:', await pg.evaluate("API.collections().length"), 'left | page:', await pg.evaluate("document.body.dataset.view"))
        print('settings sidebar has Collections eye:', await pg.evaluate("(async()=>{document.querySelector('.nav-item[data-v=settings]').click();await new Promise(r=>setTimeout(r,1300));return !!document.querySelector('#view [data-act=nav-show][data-v=collections]')})()"))
        print(errs or 'no errors'); await b.close()
asyncio.run(main())
