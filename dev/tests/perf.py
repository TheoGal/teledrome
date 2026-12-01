import asyncio, sys
from playwright.async_api import async_playwright
from common import APP_URL, CHROME
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME)
        pg = await b.new_page(viewport={'width':1920,'height':1080})
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        reqs=[]; pg.on('request', lambda r: reqs.append(r.url) if 'localhost:4533' in r.url else None)
        await pg.goto(APP_URL)
        await pg.evaluate("localStorage.clear();localStorage.setItem('teledrome.accounts', JSON.stringify([{id:'t1',server:'http://localhost:4533',user:'ted',pass:'pw'}]));localStorage.setItem('teledrome.current', JSON.stringify('t1'))")
        await pg.reload(); await pg.wait_for_timeout(1500)
        async def visit(label, js):
            reqs.clear(); await pg.evaluate(js); await pg.wait_for_timeout(1200)
            api=[u for u in reqs if 'getCoverArt' not in u]; img=[u for u in reqs if 'getCoverArt' in u]
            print(f'{label}: {len(api)} data requests, {len(img)} image requests')
        await visit('Albums (first time)', "document.querySelector('.nav-item[data-v=albums]').click()")
        await visit('Open album', "document.querySelector('#view .card').click()")
        await visit('Back to Albums', "() => { const e=new KeyboardEvent('keydown',{bubbles:true});Object.defineProperty(e,'keyCode',{get:()=>461});document.activeElement.dispatchEvent(e) }")
        await visit('Artists', "document.querySelector('.nav-item[data-v=artists]').click()")
        await visit('Albums again', "document.querySelector('.nav-item[data-v=albums]').click()")
        urls = await pg.evaluate("[API.coverUrl('al-1',300), API.coverUrl('al-1',300)]")
        print('same cover URL twice:', urls[0]==urls[1])
        print(errs or 'no errors')
        await b.close()
asyncio.run(main())
