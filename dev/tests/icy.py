import asyncio
from playwright.async_api import async_playwright
from common import APP_URL, CHROME
PB = "[...document.querySelectorAll('#playerbar .pb-txt > *')].filter(e=>getComputedStyle(e).display!=='none').map(e=>e.textContent).join(' / ')"
NP = "(document.getElementById('np-radio-meta')||{}).innerText"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--autoplay-policy=no-user-gesture-required']); pg = await b.new_page(viewport={'width':1920,'height':1080})
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(APP_URL)
        await pg.evaluate("localStorage.clear();localStorage.setItem('teledrome.accounts', JSON.stringify([{id:'t1',server:'http://localhost:4533',user:'ted',pass:'pw'}]));localStorage.setItem('teledrome.current', JSON.stringify('t1'))")
        await pg.reload(); await pg.wait_for_timeout(1800)
        # keep the 2s mock stream "playing" for the test
        await pg.evaluate("document.getElementById('audio').loop=true")
        await pg.evaluate("Player.playRadio({id:'rs1',name:'Radio Paradise',streamUrl:'http://localhost:4533/rest/stream.view?id=radio1',homePageUrl:'https://radioparadise.com'})")
        print('at start  :', await pg.evaluate(PB))
        await pg.wait_for_timeout(2500)
        print('with ICY  :', await pg.evaluate(PB), '| meta', await pg.evaluate("JSON.stringify(Player.radioMeta)"))
        await pg.screenshot(path='/tmp/teledrome-shots/icy-pb.png', clip={'x':0,'y':960,'width':900,'height':120})
        await pg.evaluate("document.querySelector('#pb-art').click()"); await pg.wait_for_timeout(1200)
        print('NP        :', repr(await pg.evaluate(NP)))
        await pg.screenshot(path='/tmp/teledrome-shots/icy-np.png')
        await pg.evaluate("document.querySelector('[data-act=close-overlay]').click()"); await pg.wait_for_timeout(600)
        await pg.evaluate("Player.playRadio({id:'rs2',name:'Trito',streamUrl:'http://localhost:4533/rest/stream.view?id=radio2'})"); await pg.wait_for_timeout(2500)
        print('no ICY    :', await pg.evaluate(PB), '| meta', await pg.evaluate("JSON.stringify(Player.radioMeta)"))
        await pg.evaluate("Player.playRadio({id:'rs1',name:'Radio Paradise',streamUrl:'http://localhost:4533/rest/stream.view?id=radio1'})"); await pg.wait_for_timeout(2500)
        await pg.evaluate("(()=>{const b=document.createElement('button');b.dataset.act='open-album';b.dataset.id='al4';document.body.appendChild(b);b.click();b.remove()})()"); await pg.wait_for_timeout(1200)
        await pg.evaluate("document.querySelector('#view .play-btn').click()"); await pg.wait_for_timeout(800)
        print('track     :', await pg.evaluate(PB), '| meta', await pg.evaluate("JSON.stringify(Player.radioMeta)"), '| radio-meta class', await pg.evaluate("document.body.classList.contains('radio-meta')"))
        print(errs or 'no errors'); await b.close()
asyncio.run(main())
