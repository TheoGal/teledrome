import asyncio
from playwright.async_api import async_playwright
from common import APP_URL, CHROME
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME); pg = await b.new_page(viewport={'width':1920,'height':1080})
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(APP_URL)
        cols = [{'id':'a1','name':'Newest years','page':'albums','sort':'max_year','dir':'desc','filters':{},'view':'grid'},
                {'id':'a2','name':'All tracks','page':'tracks','sort':'title','dir':'asc','filters':{},'view':'grid'},
                {'id':'a3','name':'Ambient albums','page':'genre-albums','genre':'Ambient','sort':'name','dir':'asc','filters':{},'view':'grid'}]
        import json
        await pg.evaluate(f"localStorage.clear();localStorage.setItem('teledrome.accounts', JSON.stringify([{{id:'t1',server:'http://localhost:4533',user:'ted',pass:'pw'}}]));localStorage.setItem('teledrome.current', JSON.stringify('t1'));localStorage.setItem('teledrome.collections.t1', {json.dumps(json.dumps(cols))})")
        await pg.reload(); await pg.wait_for_timeout(1800)
        await pg.evaluate("document.querySelector('.nav-item[data-v=collections]').click()"); await pg.wait_for_timeout(1800)
        print('grid subs:', await pg.evaluate("[...document.querySelectorAll('#collections .card-sub')].map(e=>e.textContent).join(' | ')"))
        await pg.evaluate("document.querySelector('[data-act=view-toggle]').click()"); await pg.wait_for_timeout(1800)
        print('list rows:', await pg.evaluate("[...document.querySelectorAll('#collections .ir-main')].map(r=>[...r.children].map(c=>c.textContent.trim()).join(' / ')).join('  ||  ')"))
        print('mosaics in list:', await pg.evaluate("document.querySelectorAll('#collections .mosaic').length"))
        await pg.screenshot(path='/tmp/teledrome-shots/collections-list.png')
        await pg.reload(); await pg.wait_for_timeout(1800)
        await pg.evaluate("document.querySelector('.nav-item[data-v=collections]').click()"); await pg.wait_for_timeout(1500)
        print('view remembered:', await pg.evaluate("document.querySelector('[data-act=view-toggle]').dataset.v"))
        await pg.evaluate("document.querySelector('#collections .ir-main').click()"); await pg.wait_for_timeout(1500)
        print('opens:', await pg.evaluate("document.querySelector('#view h1').textContent"))
        print(errs or 'no errors'); await b.close()
asyncio.run(main())
