import asyncio
from playwright.async_api import async_playwright
from common import APP_URL, CHROME
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME); pg = await b.new_page(viewport={'width':1920,'height':1080})
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(APP_URL)
        await pg.evaluate("localStorage.clear();localStorage.setItem('teledrome.accounts', JSON.stringify([{id:'t1',server:'http://localhost:4533',user:'ted',pass:'pw'}]));localStorage.setItem('teledrome.current', JSON.stringify('t1'))")
        await pg.evaluate("localStorage.setItem('teledrome.sorts', JSON.stringify({artists:{sort:'name',dir:'asc',filters:{role:'composer'}}}))")
        await pg.reload(); await pg.wait_for_timeout(1500)
        await pg.evaluate("document.querySelector('.nav-item[data-v=artists]').click()"); await pg.wait_for_timeout(1500)
        print('Composers list:', await pg.evaluate("[...document.querySelectorAll('#view .card, #view .ir')].map(c=>c.dataset.id)"), '|', await pg.evaluate("(document.querySelector('#view .sub')||{}).textContent"))
        await pg.evaluate("document.querySelector('#view [data-act=play-list]').click()"); await pg.wait_for_timeout(2500)
        q = await pg.evaluate("Player.queue.map(s=>s.albumId+' #'+s.track+' '+s.artist+' (composer: '+((s.participants||{}).composer||[]).map(p=>p.name).join(',')+')')")
        print('Play all queue (%d):' % len(q)); [print('  ', x) for x in q]
        # All roles: unchanged path (artists_id)
        await pg.evaluate("Player.clear && Player.clear()")
        print(errs or 'no errors'); await b.close()
asyncio.run(main())
