import asyncio
from playwright.async_api import async_playwright
from common import APP_URL, CHROME
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME); pg = await b.new_page(viewport={'width':1920,'height':1080})
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(APP_URL)
        await pg.evaluate("localStorage.clear();localStorage.setItem('teledrome.accounts', JSON.stringify([{id:'t1',server:'http://localhost:4533',user:'ted',pass:'pw'}]));localStorage.setItem('teledrome.current', JSON.stringify('t1'))")
        await pg.reload(); await pg.wait_for_timeout(1500)
        for page,sel,n in [('albums','.card',14),('tracks','.tr-main',40),('artists','.card',25)]:
            await pg.evaluate(f"document.querySelector('.nav-item[data-v={page}]').click()"); await pg.wait_for_timeout(1500)
            await pg.evaluate(f"document.querySelector('#view {sel}').focus()")
            for _ in range(n):
                await pg.evaluate("document.dispatchEvent(new KeyboardEvent('keydown',{keyCode:40,bubbles:true}))"); await pg.wait_for_timeout(80)
            t=0
            while await pg.evaluate("!!document.querySelector('#main')._glide") and t<20000: await pg.wait_for_timeout(100); t+=100
            r = await pg.evaluate("(()=>{const r=document.activeElement.getBoundingClientRect();return [Math.round(r.top),Math.round(r.bottom),document.activeElement.closest('#view')?'in list':document.activeElement.className]})()")
            print(page, 'held', n, 'presses; settled', t, 'ms after release; focus at', r, 'visible:', r[0]>=0 and r[1]<=1080)
        # pointer arrows: inside the row, no click action
        await pg.evaluate("document.querySelector('.nav-item[data-v=home]').click()"); await pg.wait_for_timeout(1500)
        print('arrows:', await pg.evaluate("(()=>{const w=document.querySelector('.hs-wrap').getBoundingClientRect();const l=document.querySelector('.hs-arrow.l'),r=document.querySelector('.hs-arrow.r');return {wrapLeft:Math.round(w.left),wrapRight:Math.round(w.right),leftArrowAt:getComputedStyle(l).left,rightArrowAt:getComputedStyle(r).right,clickAction:l.getAttribute('data-act')}})()"))
        print(errs or 'no errors'); await b.close()
asyncio.run(main())
