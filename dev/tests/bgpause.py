import asyncio
from playwright.async_api import async_playwright
from common import APP_URL, CHROME
HIDE = "Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});document.dispatchEvent(new Event('visibilitychange'))"
SHOW = "Object.defineProperty(document,'hidden',{configurable:true,get:()=>false});document.dispatchEvent(new Event('visibilitychange'))"
A = "document.querySelector('audio')"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--autoplay-policy=no-user-gesture-required']); pg = await b.new_page(viewport={'width':1920,'height':1080})
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(APP_URL)
        await pg.evaluate("localStorage.clear();localStorage.setItem('teledrome.accounts', JSON.stringify([{id:'t1',server:'http://localhost:4533',user:'ted',pass:'pw'}]));localStorage.setItem('teledrome.current', JSON.stringify('t1'))")
        await pg.reload(); await pg.wait_for_timeout(1800)
        print('audio element found:', await pg.evaluate(f"!!{A}"))
        # a track
        await pg.evaluate("(()=>{const b=document.createElement('button');b.dataset.act='open-album';b.dataset.id='al4';document.body.appendChild(b);b.click();b.remove()})()"); await pg.wait_for_timeout(1500)
        await pg.evaluate("document.querySelector('#view .play-btn').click()"); await pg.wait_for_timeout(500)
        print('track playing:', await pg.evaluate("!Player.paused"))
        await pg.evaluate(HIDE); await pg.wait_for_timeout(1000)
        t = await pg.evaluate(f"{A}.currentTime")
        print('left the app -> paused:', await pg.evaluate("Player.paused"), '| position kept:', t > 0.2)
        await pg.evaluate(SHOW); await pg.wait_for_timeout(500)
        await pg.evaluate("document.dispatchEvent(new Event('webOSRelaunch')); document.getElementById('audio').play()"); await pg.wait_for_timeout(300)
        print('back in the app -> still paused:', await pg.evaluate("Player.paused"))
        # radio
        await pg.evaluate("document.querySelector('.nav-item[data-v=radio]').click()"); await pg.wait_for_timeout(1300)
        await pg.evaluate("Player.playRadio({id:'rs1',radio:true,title:'Radio Paradise',streamUrl:'http://localhost:4533/rest/stream.view?id=radio1'})"); await pg.wait_for_timeout(1200)
        print('radio src set:', await pg.evaluate(f"!!{A}.getAttribute('src')"))
        await pg.evaluate(HIDE); await pg.wait_for_timeout(500)
        print('left the app -> radio paused:', await pg.evaluate("Player.paused"), '| stream cut (no src):', await pg.evaluate(f"!{A}.getAttribute('src')"))
        await pg.evaluate(SHOW); await pg.wait_for_timeout(300)
        await pg.evaluate("Player.toggle()"); await pg.wait_for_timeout(400)
        print('Play again -> reconnected:', await pg.evaluate(f"{A}.getAttribute('src')===Player.current.streamUrl"))
        await pg.evaluate("Player.toggle()"); await pg.wait_for_timeout(100)
        print('pause in the app -> stream cut too:', await pg.evaluate(f"!{A}.getAttribute('src')"))
        print(errs or 'no errors'); await b.close()
asyncio.run(main())
