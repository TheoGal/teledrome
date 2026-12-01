import asyncio, time
from playwright.async_api import async_playwright
from common import APP_URL, CHROME
async def key(pg, code):
    await pg.evaluate("c=>{const e=new KeyboardEvent('keydown',{bubbles:true,cancelable:true});Object.defineProperty(e,'keyCode',{get:()=>c});document.activeElement.dispatchEvent(e)}", code)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME)
        pg = await b.new_page(viewport={'width':1920,'height':1080})
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type=='error' else None)
        await pg.goto(APP_URL)
        await pg.evaluate("localStorage.clear();localStorage.setItem('teledrome.accounts', JSON.stringify([{id:'t1',server:'http://localhost:4533',user:'ted',pass:'pw'}]));localStorage.setItem('teledrome.current', JSON.stringify('t1'))")
        await pg.reload(); await pg.wait_for_timeout(1500)
        st = "(()=>{const g=document.querySelector('#view .grid[data-virtual]');if(!g)return 'no virtual grid';return 'loaded '+UI.list(g.dataset.list).length+', cards in page '+g.children.length+', window '+g._v.first+'-'+g._v.last+', cols '+(g._m&&g._m.cols)+', rowH '+(g._m&&g._m.rowH)})()"
        await pg.evaluate("document.querySelector('.nav-item[data-v=albums]').click()"); await pg.wait_for_timeout(1300)
        print('albums:', await pg.evaluate(st))
        await pg.evaluate("document.querySelector('#view .card').focus()")
        seq=[]
        for i in range(12):
            await pg.keyboard.press('ArrowDown'); await pg.wait_for_timeout(450)
            if i%4==3: seq.append(await pg.evaluate("(document.activeElement.dataset.i||document.activeElement.className.slice(0,10))"))
        await pg.wait_for_timeout(1200)
        print('down x25, focus by step:', seq, '|', await pg.evaluate(st))
        await pg.keyboard.press('ArrowRight'); await pg.keyboard.press('ArrowRight'); print('right x2 ->', await pg.evaluate("document.activeElement.dataset.i"))
        vis = await pg.evaluate("(()=>{const r=document.activeElement.getBoundingClientRect();return r.top>=0&&r.bottom<=960})()"); print('focused card on screen:', vis)
        await pg.wait_for_timeout(600); await pg.screenshot(path='/tmp/teledrome-shots/vg1.png'); print('focused-looking cards:', await pg.evaluate("[...document.querySelectorAll('#view .card')].filter(c=>getComputedStyle(c.querySelector('.card-acts')).opacity>0.5).map(c=>c.dataset.i)"))
        i0 = await pg.evaluate("document.activeElement.dataset.i")
        await key(pg, 13); await pg.wait_for_timeout(1200); await key(pg, 461); await pg.wait_for_timeout(1500)
        print('back: focus', await pg.evaluate("document.activeElement.dataset.i"), '(was', i0, ')')
        for i in range(12): await pg.keyboard.press('ArrowUp'); await pg.wait_for_timeout(450)
        await pg.wait_for_timeout(1000); print('up x25 ->', await pg.evaluate("document.activeElement.dataset.i||document.activeElement.dataset.act"), '|', await pg.evaluate(st))
        # artists: all at once
        await pg.evaluate("document.querySelector('.nav-item[data-v=artists]').click()"); await pg.wait_for_timeout(1200)
        print('artists:', await pg.evaluate(st), '| sub', await pg.evaluate("document.querySelector('.page-sub').textContent"))
        # pointer scroll in albums grid
        await pg.evaluate("document.querySelector('.nav-item[data-v=albums]').click()"); await pg.wait_for_timeout(1200)
        await pg.evaluate("document.querySelector('#main').scrollTop=2000"); await pg.wait_for_timeout(800)
        print('albums after scroll 2000px:', await pg.evaluate(st), '| top card on screen:', await pg.evaluate("(()=>{const c=[...document.querySelectorAll('#view .card')].find(c=>c.getBoundingClientRect().top>0);return c&&c.dataset.i})()"))
        await pg.screenshot(path='/tmp/teledrome-shots/vg2.png')
        print(errs or 'no errors')
        await b.close()
asyncio.run(main())
