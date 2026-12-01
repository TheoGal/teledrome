import asyncio
from playwright.async_api import async_playwright
from common import APP_URL, CHROME
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME); pg = await b.new_page(viewport={'width':1920,'height':1080})
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(APP_URL)
        await pg.evaluate("localStorage.clear();localStorage.setItem('teledrome.accounts', JSON.stringify([{id:'t1',server:'http://localhost:4533',user:'ted',pass:'pw'}]));localStorage.setItem('teledrome.current', JSON.stringify('t1'));localStorage.setItem('teledrome.sorts', JSON.stringify({albums:{sort:'name',filters:{year:'1997'}}}))")
        await pg.reload(); await pg.wait_for_timeout(1800)
        rows = await pg.evaluate("[...document.querySelectorAll('#view h2')].map(h=>h.closest('section')).filter(Boolean).map(s=>s.querySelector('h2').textContent+' ('+s.querySelectorAll('.card').length+')')")
        print('rows:', rows)
        for act in ['random','highest','newest','recent','frequent']:
            await pg.evaluate("document.querySelector('.nav-item[data-v=home]').click()"); await pg.wait_for_timeout(1200)
            await pg.evaluate(f"document.querySelector('[data-act=goto-albums-{act}]').click()"); await pg.wait_for_timeout(1200)
            print(act, '->', await pg.evaluate("document.querySelector('[data-act=sort-menu]').textContent.trim()+' / '+document.querySelector('[data-act=filter-open]').textContent.trim()+' | '+document.querySelector('.page-sub').textContent"))
        await pg.evaluate("document.querySelector('.nav-item[data-v=albums]').click()"); await pg.wait_for_timeout(1200)
        print('own Albums prefs untouched:', await pg.evaluate("document.querySelector('[data-act=sort-menu]').textContent.trim()+' / '+document.querySelector('[data-act=filter-open]').textContent.trim()"))
        print(errs or 'no errors'); await b.close()
asyncio.run(main())
