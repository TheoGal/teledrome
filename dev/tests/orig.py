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
        go = lambda aid: pg.evaluate(f"(()=>{{const b=document.createElement('button');b.dataset.act='open-album';b.dataset.id='{aid}';document.body.appendChild(b);b.click();b.remove()}})()")
        for aid in ['al5','al3','al4']:
            await go(aid); await pg.wait_for_timeout(1300)
            print(aid, 'header:', await pg.evaluate("document.querySelector('#view .dh-meta').textContent"))
        await pg.evaluate("document.querySelector('.nav-item[data-v=albums]').click()"); await pg.wait_for_timeout(1300)
        await pg.evaluate("document.querySelector('[data-act=filter-open]').click()"); await pg.wait_for_timeout(400)
        await pg.evaluate("document.querySelector('[data-act=fl-clear]').click()"); await pg.wait_for_timeout(200)
        await pg.fill('.fl-text input[data-k=name]', 'Παράθυρα'); await pg.wait_for_timeout(200)
        await pg.evaluate("document.querySelector('[data-act=fl-done]').click()"); await pg.wait_for_timeout(1500)
        print('Albums page card:', await pg.evaluate("[...document.querySelectorAll('#view .card-sub')].map(e=>e.textContent).join(' | ')"))
        await go('al5'); await pg.wait_for_timeout(1300)
        print('album page track years:', await pg.evaluate("[...new Set(App.ctxSongs.map(s=>s.year))].join()"))
        print(errs or 'no errors'); await b.close()
asyncio.run(main())
