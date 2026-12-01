import asyncio, json
from playwright.async_api import async_playwright
from common import APP_URL, CHROME
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME); pg = await b.new_page(viewport={'width':1920,'height':1080})
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(APP_URL)
        await pg.evaluate("localStorage.clear();localStorage.setItem('teledrome.accounts', JSON.stringify([{id:'t1',server:'http://localhost:4533',user:'ted',pass:'pw'}]));localStorage.setItem('teledrome.current', JSON.stringify('t1'))")
        await pg.reload(); await pg.wait_for_timeout(1500)
        for page, sorts in [('albums', ['name','rating','play_date','play_count']), ('artists', ['name','tracks','rating'])]:
            for s in sorts:
                await pg.evaluate(f"localStorage.setItem('teledrome.sorts', JSON.stringify({{'{page}':{{sort:'{s}'}}}}))")
                await pg.evaluate("document.querySelector('.nav-item[data-v=home]').click()"); await pg.wait_for_timeout(400)
                await pg.evaluate(f"document.querySelector('.nav-item[data-v={page}]').click()"); await pg.wait_for_timeout(1100)
                info = await pg.evaluate("(()=>{const g=document.querySelector('[data-list]');const l=g?UI.list(g.dataset.list):[];return document.querySelector('[data-act=sort-menu]').textContent.trim()+' | '+document.querySelector('.page-sub').textContent+' | first: '+l.slice(0,4).map(x=>x.name+(x.userRating?' ★'+x.userRating:'')).join(', ')})()")
                print(page, s, '->', info)
        print(errs or 'no errors'); await b.close()
asyncio.run(main())
