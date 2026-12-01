import asyncio, json, urllib.request
from playwright.async_api import async_playwright
from common import APP_URL, CHROME
def log():
    r=urllib.request.Request('http://localhost:4533/api/_artistlog',headers={'x-nd-authorization':'Bearer tok1'}); return json.load(urllib.request.urlopen(r))
async def key(pg, code):
    await pg.evaluate("c=>{const e=new KeyboardEvent('keydown',{bubbles:true,cancelable:true});Object.defineProperty(e,'keyCode',{get:()=>c});document.activeElement.dispatchEvent(e)}", code)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME)
        pg = await b.new_page(viewport={'width':1920,'height':1080})
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(APP_URL)
        await pg.evaluate("localStorage.clear();localStorage.setItem('teledrome.accounts', JSON.stringify([{id:'t1',server:'http://localhost:4533',user:'ted',pass:'pw'}]));localStorage.setItem('teledrome.current', JSON.stringify('t1'))")
        await pg.reload(); await pg.wait_for_timeout(1500)
        st="(()=>{const g=document.querySelector('#artists');return g?('loaded '+UI.list(g.dataset.list).length+', in page '+g.querySelectorAll('.card,.ir').length+' | '+document.querySelector('.page-sub').textContent+' | first '+UI.list(g.dataset.list)[0].name):'none'})()"
        await pg.evaluate("document.querySelector('.nav-item[data-v=artists]').click()"); await pg.wait_for_timeout(1200)
        print('artists:', await pg.evaluate(st)); print('requests:', log()[-1:])
        await pg.evaluate("document.querySelector('#view .card').focus()")
        for i in range(30): await pg.keyboard.press('ArrowDown'); await pg.wait_for_timeout(300)
        await pg.wait_for_timeout(1500); print('after down x30:', await pg.evaluate(st), 'focus', await pg.evaluate("document.activeElement.dataset.i"))
        # sort by most albums desc
        await pg.evaluate("localStorage.setItem('teledrome.sorts', JSON.stringify({artists:{sort:'albums',dir:'desc',view:'list',filters:{name:'test'}}}))")
        await pg.reload(); await pg.wait_for_timeout(1200)
        await pg.evaluate("document.querySelector('.nav-item[data-v=artists]').click()"); await pg.wait_for_timeout(1200)
        print('albums desc, list, name~test:', await pg.evaluate(st)); print('requests:', log()[-1:])
        await pg.screenshot(path='/tmp/teledrome-shots/va.png')
        print(errs or 'no errors'); await b.close()
asyncio.run(main())
