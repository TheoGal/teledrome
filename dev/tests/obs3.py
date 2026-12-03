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
        # pointer: glide row 0 with its right strip, then move to a card in row 1 -> row 0 back to start
        await pg.mouse.move(900, 500); await pg.wait_for_timeout(300); await pg.mouse.move(910, 510); await pg.wait_for_timeout(300)
        rb = await pg.evaluate("(()=>{const r=document.querySelectorAll('.hs-wrap')[0].querySelector('.hs-arrow.r').getBoundingClientRect();return [r.x+25,r.y+104]})()")
        await pg.mouse.move(rb[0], rb[1]); await pg.wait_for_timeout(900)
        sl = "document.querySelectorAll('.hscroll')[0].scrollLeft"
        print('row 0 glided to', await pg.evaluate(sl))
        await pg.mouse.move(rb[0]-400, rb[1]); await pg.wait_for_timeout(300)
        print('pointer still in row 0 -> stays', await pg.evaluate(sl))
        await pg.evaluate("document.querySelectorAll('.hs-wrap')[1].scrollIntoView({block:'center'})"); await pg.wait_for_timeout(400)
        c = await pg.evaluate("(()=>{const r=document.querySelectorAll('.hs-wrap')[1].querySelector('.card').getBoundingClientRect();return [r.x+100,r.y+100]})()")
        await pg.mouse.move(c[0], c[1]); await pg.wait_for_timeout(400)
        print('pointer moved to row 1 -> row 0 scrollLeft', await pg.evaluate(sl))
        # list views: stars + heart
        await pg.evaluate("document.querySelector('.nav-item[data-v=albums]').click()"); await pg.wait_for_timeout(1300)
        await pg.evaluate("document.querySelector('[data-act=view-toggle]') && document.querySelector('[data-act=view-toggle]').click()"); await pg.wait_for_timeout(1300)
        print('albums list row extras:', await pg.evaluate("[...document.querySelectorAll('#view .ir')[0].querySelectorAll('.ir-x [data-act]')].map(x=>x.dataset.act).join(',')"))
        await pg.evaluate("document.querySelector('#view .ir [data-act=star-item]').click()"); await pg.wait_for_timeout(500)
        print('heart click ->', await pg.evaluate("document.getElementById('toast').textContent"), await pg.evaluate("document.querySelector('#view .ir [data-act=star-item]').classList.contains('on')"))
        await pg.evaluate("Nav.focus(document.querySelectorAll('#view .ir-main')[1])"); await pg.wait_for_timeout(300)
        await pg.screenshot(path='/tmp/teledrome-shots/albums-list.png')
        await pg.evaluate("document.querySelector('.nav-item[data-v=artists]').click()"); await pg.wait_for_timeout(1300)
        print('artists list row extras:', await pg.evaluate("(()=>{const r=document.querySelector('#view .ir');return r?[...r.querySelectorAll('.ir-x [data-act]')].map(x=>x.dataset.act).join(','):'grid view'})()"))
        print(errs or 'no errors'); await b.close()
asyncio.run(main())
