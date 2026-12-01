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
        reqs=[]; pg.on('request', lambda r: reqs.append(r.url) if 'localhost:4533' in r.url else None)
        await pg.goto(APP_URL)
        await pg.evaluate("localStorage.clear();localStorage.setItem('teledrome.accounts', JSON.stringify([{id:'t1',server:'http://localhost:4533',user:'ted',pass:'pw'}]));localStorage.setItem('teledrome.current', JSON.stringify('t1'))")
        await pg.reload(); await pg.wait_for_timeout(1500)
        reqs.clear()
        t0=time.time()
        await pg.evaluate("document.querySelector('.nav-item[data-v=tracks]').click()")
        await pg.wait_for_selector('.tr'); t1=time.time()
        await pg.wait_for_timeout(1000)
        st = "(()=>{const t=document.querySelector('.tt[data-virtual]');return 'loaded '+UI.list(t.dataset.list).length+', rows in page '+t.querySelectorAll('.tr').length+', window '+t._v.first+'-'+t._v.last})()"
        print('first list in %.0f ms' % ((t1-t0)*1000), '|', await pg.evaluate(st), '| cover requests', len([u for u in reqs if 'getCoverArt' in u]), '| song requests', len([u for u in reqs if '/api/song' in u]))
        # hold Down through 300 rows with the remote, fast
        await pg.evaluate("document.querySelector('.tr-main').focus()")
        for i in range(300):
            await pg.keyboard.press('ArrowDown')
        await pg.wait_for_timeout(1500)
        print('after 300 downs: focus row', await pg.evaluate("document.activeElement.dataset.i"), '|', await pg.evaluate(st), '| visible:', await pg.evaluate("(()=>{const r=document.activeElement.getBoundingClientRect();return r.top>0&&r.bottom<960})()"))
        # rate in the virtual list
        await pg.keyboard.press('ArrowRight'); print('right ->', await pg.evaluate("document.activeElement.className"))
        await key(pg, 13); await pg.wait_for_timeout(200); await key(pg, 39); await key(pg, 39); await key(pg, 13); await pg.wait_for_timeout(600)
        print('rate:', await pg.evaluate("document.querySelector('#toast').textContent"))
        await pg.keyboard.press('ArrowLeft')
        # open the row's album, then Back restores the same row
        idx = await pg.evaluate("document.activeElement.dataset.i")
        await key(pg, 13); await pg.wait_for_timeout(500)
        await pg.evaluate("document.querySelector('[data-act=pb-album]').click()"); await pg.wait_for_timeout(1200)
        await key(pg, 461); await pg.wait_for_timeout(1500)
        print('back: focused row', await pg.evaluate("document.activeElement.dataset.i"), '(was', idx, ')', await pg.evaluate("document.activeElement.className"))
        # pointer-style big scroll
        await pg.evaluate("document.querySelector('#main').scrollTop = 76*700"); await pg.wait_for_timeout(1500)
        print('scrolled to row ~700:', await pg.evaluate(st))
        await pg.evaluate("document.querySelector('#main').scrollTop = document.querySelector('#main').scrollHeight"); await pg.wait_for_timeout(2500)
        print('scrolled to end:', await pg.evaluate(st), '| sub', await pg.evaluate("document.querySelector('.page-sub').textContent"))
        await pg.screenshot(path='/tmp/teledrome-shots/v1-end.png')
        print(errs or 'no errors')
        await b.close()
asyncio.run(main())
