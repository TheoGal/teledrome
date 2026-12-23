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
        go = lambda aid: pg.evaluate(f"(()=>{{const b=document.createElement('button');b.dataset.act='open-album';b.dataset.id='{aid}';document.body.appendChild(b);b.click();b.remove()}})()")
        for aid in ['al4','al3','al6','al0']:
            await go(aid); await pg.wait_for_timeout(1200)
            print(aid, 'label:', await pg.evaluate("document.querySelector('#view .dh-meta span').textContent"))
        # radio
        await pg.evaluate("document.querySelector('.nav-item[data-v=radio]').click()"); await pg.wait_for_timeout(1300)
        await pg.evaluate("document.querySelector('#view [data-act=play-radio], #view .card .f, #view .tr-main').click()"); await pg.wait_for_timeout(1500)
        print('radio playing:', await pg.evaluate("!!(Player.current&&Player.current.radio)"))
        print('player bar disabled:', await pg.evaluate("[...document.querySelectorAll('#playerbar .dis')].map(e=>e.dataset.act||e.id).join(', ')"))
        print('times:', repr(await pg.evaluate("document.getElementById('pb-t').textContent")), repr(await pg.evaluate("document.getElementById('pb-d').textContent")))
        await pg.evaluate("document.getElementById('pb-play').focus()")
        for k in [37,37,39,39,39,39]:
            await pg.evaluate(f"document.dispatchEvent(new KeyboardEvent('keydown',{{keyCode:{k},bubbles:true}}))"); await pg.wait_for_timeout(250)
        print('left/right in player bar stays on:', await pg.evaluate("document.activeElement.dataset.act||document.activeElement.id"))
        q0 = await pg.evaluate("Player.current.id")
        await pg.mouse.click(*(await pg.evaluate("(()=>{const r=document.querySelector('#playerbar [data-act=next]').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()")))
        await pg.wait_for_timeout(400)
        print('clicking greyed Next changes nothing:', await pg.evaluate("Player.current.id")==q0)
        await pg.screenshot(path='/tmp/teledrome-shots/radio-pb.png', clip={'x':0,'y':930,'width':1920,'height':150})
        await pg.evaluate("document.querySelector('[data-act=open-np]').click()"); await pg.wait_for_timeout(1200)
        print('NP controls:', await pg.evaluate("[...document.querySelectorAll('.np-ctl button')].map(b=>b.dataset.act+(b.disabled?'(off)':'')).join(' ')"), '| LIVE text:', await pg.evaluate("document.body.innerText.includes('LIVE')"))
        await pg.evaluate("Player.toggle()"); await pg.wait_for_timeout(300); await pg.evaluate("Player.toggle()"); await pg.wait_for_timeout(300)
        await pg.screenshot(path='/tmp/teledrome-shots/radio-np.png')
        print(errs or 'no errors'); await b.close()
asyncio.run(main())
