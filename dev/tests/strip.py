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
        await pg.evaluate("document.dispatchEvent(new CustomEvent('cursorStateChange',{detail:{visibility:true}}))")
        await pg.mouse.move(900, 500); await pg.wait_for_timeout(300); await pg.mouse.move(950, 520); await pg.wait_for_timeout(300)
        W = "document.querySelectorAll('.hs-wrap')[0]"; SL = "document.querySelectorAll('.hscroll')[0].scrollLeft"
        info = await pg.evaluate(f"(()=>{{const w={W}.getBoundingClientRect(),c={W}.querySelector('.card-art').getBoundingClientRect(),s=[...{W}.querySelectorAll('.hs-arrow')].map(a=>{{const r=a.getBoundingClientRect();return [getComputedStyle(a).display,Math.round(r.width),Math.round(r.height),Math.round(r.left-w.left),Math.round(w.right-r.right)]}});return {{cover:[Math.round(c.width),Math.round(c.height)],strips:s,visible:getComputedStyle({W}.querySelector('.hs-arrow')).backgroundColor}}}})()")
        print('cover w,h:', info['cover'], '| strips [display,w,h,gap left,gap right]:', info['strips'], '| bg:', info['visible'])
        rb = await pg.evaluate(f"(()=>{{const r={W}.querySelector('.hs-arrow.r').getBoundingClientRect();return [r.x+50,r.y+116]}})()")
        await pg.mouse.move(rb[0], rb[1]); await pg.wait_for_timeout(700)
        a = await pg.evaluate(SL); await pg.wait_for_timeout(300); print('hover right strip: scrolling', a, '->', await pg.evaluate(SL))
        print('left strip now active:', await pg.evaluate(f"getComputedStyle({W}.querySelector('.hs-arrow.l')).display"))
        await pg.mouse.move(rb[0]-300, rb[1]); await pg.wait_for_timeout(200); a = await pg.evaluate(SL); await pg.wait_for_timeout(300)
        print('pointer moved inward: stopped', a == await pg.evaluate(SL))
        await pg.mouse.move(rb[0], rb[1]); await pg.wait_for_timeout(5000)
        print('held to the end: right strip', await pg.evaluate(f"getComputedStyle({W}.querySelector('.hs-arrow.r')).display"), '| element under pointer:', await pg.evaluate(f"document.elementFromPoint({rb[0]},{rb[1]}).className"))
        lb = await pg.evaluate(f"(()=>{{const r={W}.querySelector('.hs-arrow.l').getBoundingClientRect();return [r.x+50,r.y+116]}})()")
        await pg.mouse.move(lb[0], lb[1]); await pg.wait_for_timeout(600); print('hover left strip: scrollLeft', await pg.evaluate(SL))
        await pg.screenshot(path='/tmp/teledrome-shots/strip.png')
        print(errs or 'no errors'); await b.close()
asyncio.run(main())
