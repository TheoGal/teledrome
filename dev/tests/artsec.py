import asyncio
from playwright.async_api import async_playwright
from common import APP_URL, CHROME
S = "[...document.querySelectorAll('#view .detail-body h2')].map(h=>h.textContent+'('+(h.closest('section').querySelectorAll('.card,.tr').length)+')').join(' | ')"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME); pg = await b.new_page(viewport={'width':1920,'height':1080})
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(APP_URL)
        await pg.evaluate("localStorage.clear();localStorage.setItem('teledrome.accounts', JSON.stringify([{id:'t1',server:'http://localhost:4533',user:'ted',pass:'pw'}]));localStorage.setItem('teledrome.current', JSON.stringify('t1'))")
        await pg.reload(); await pg.wait_for_timeout(1800)
        go = "(()=>{const b=document.createElement('button');b.dataset.act='open-artist';b.dataset.id='ar4';document.body.appendChild(b);b.click();b.remove()})()"
        await pg.evaluate(go); await pg.wait_for_timeout(2000)
        print('sections:', await pg.evaluate(S))
        print('row albums:', await pg.evaluate("[...document.querySelectorAll('#releases section')].map(s=>s.querySelector('h2').textContent+': '+[...s.querySelectorAll('.card')].map(c=>c.dataset.id).join(',')).join(' | ')"))
        await pg.screenshot(path='/tmp/teledrome-shots/artsec.png')
        # hearts hidden -> rated only; both hidden -> no Favorite tracks
        for cls,label in [("no-hearts","stars only"),("no-stars","no hearts no stars")]:
            await pg.evaluate(f"document.body.classList.add('{cls}')"); await pg.evaluate("history.back&&0"); await pg.evaluate(go); await pg.wait_for_timeout(1500)
            print(label+':', await pg.evaluate(S))
        print(errs or 'no errors'); await b.close()
asyncio.run(main())
