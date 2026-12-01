import asyncio
from playwright.async_api import async_playwright
from common import APP_URL, CHROME
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME); pg = await b.new_page(viewport={'width':1920,'height':1080})
        await pg.goto(APP_URL)
        await pg.evaluate("localStorage.clear();localStorage.setItem('teledrome.accounts', JSON.stringify([{id:'t1',server:'http://localhost:4533',user:'ted',pass:'pw'}]));localStorage.setItem('teledrome.current', JSON.stringify('t1'))")
        await pg.reload(); await pg.wait_for_timeout(1800)
        await pg.evaluate("document.querySelector('#main').scrollTop=520"); await pg.wait_for_timeout(300)
        await pg.evaluate("document.dispatchEvent(new CustomEvent('cursorStateChange',{detail:{visibility:true}}))")
        cb = await pg.evaluate("(()=>{const r=document.querySelectorAll('.hs-wrap')[0].querySelectorAll('.card .card-art')[1].getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()")
        await pg.mouse.move(cb[0], cb[1]-30); await pg.wait_for_timeout(150); await pg.mouse.move(cb[0], cb[1]+60); await pg.wait_for_timeout(500)
        await pg.screenshot(path='/tmp/teledrome-shots/obs2.png', clip={'x':300,'y':0,'width':1620,'height':700})
        await b.close()
asyncio.run(main())
