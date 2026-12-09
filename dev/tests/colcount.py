import asyncio, json
from playwright.async_api import async_playwright
from common import APP_URL, CHROME
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME); pg = await b.new_page(viewport={'width':1920,'height':1080})
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(APP_URL)
        cols = [{'id':'r1','name':'Rated','page':'albums','sort':'name','dir':'asc','filters':{'has_rating':'true'},'view':'grid'},
                {'id':'f1','name':'Faves','page':'albums','sort':'name','dir':'asc','filters':{'starred':'true'},'view':'grid'},
                {'id':'all','name':'Everything','page':'albums','sort':'name','dir':'asc','filters':{},'view':'grid'}]
        await pg.evaluate("localStorage.clear();localStorage.setItem('teledrome.accounts', JSON.stringify([{id:'t1',server:'http://localhost:4533',user:'ted',pass:'pw'}]));localStorage.setItem('teledrome.current', JSON.stringify('t1'))")
        await pg.evaluate(f"localStorage.setItem('teledrome.collections.t1', {json.dumps(json.dumps(cols))})")
        # the Albums page itself filtered differently (unrated): must not leak into the collections' counts
        await pg.evaluate("localStorage.setItem('teledrome.sorts', JSON.stringify({albums:{sort:'name',dir:'asc',filters:{has_rating:'false'}}}))")
        await pg.reload(); await pg.wait_for_timeout(1500)
        await pg.evaluate("document.querySelector('.nav-item[data-v=collections]').click()"); await pg.wait_for_timeout(2000)
        grid = await pg.evaluate("Object.fromEntries([...document.querySelectorAll('[data-count]')].map(n=>[n.dataset.count,n.textContent]))")
        print('collections page counts:', grid)
        for cid in ('r1','f1','all'):
            await pg.evaluate(f"(()=>{{const b=document.createElement('button');b.dataset.act='open-collection';b.dataset.id='{cid}';document.body.appendChild(b);b.click();b.remove()}})()"); await pg.wait_for_timeout(1800)
            print(' ', cid, 'page shows:', await pg.evaluate("(document.querySelector('#view .sub, #view .count, #view h1 + *')||{}).textContent"), '| cards', await pg.evaluate("document.querySelectorAll('#view .card').length"))
        print(errs or 'no errors'); await b.close()
asyncio.run(main())
