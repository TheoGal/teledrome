import asyncio
from playwright.async_api import async_playwright
from common import APP_URL, CHROME
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME); pg = await b.new_page(viewport={'width':1920,'height':1080})
        await pg.goto(APP_URL)
        await pg.evaluate("localStorage.clear();localStorage.setItem('teledrome.accounts', JSON.stringify([{id:'t1',server:'http://localhost:4533',user:'ted',pass:'pw'}]));localStorage.setItem('teledrome.current', JSON.stringify('t1'))")
        await pg.reload(); await pg.wait_for_timeout(1600)
        print('cover top vs tile top:', await pg.evaluate("(()=>{const w=document.querySelectorAll('.hscroll')[1];const a=w.querySelector('.card:not(.more-tile) .card-art').getBoundingClientRect(),t=w.querySelector('.more-tile .card-art').getBoundingClientRect();return Math.round(a.top)+' / '+Math.round(t.top)+', heights '+Math.round(a.height)+' / '+Math.round(t.height)})()"))
        await pg.evaluate("const w=document.querySelectorAll('.hscroll')[1]; w.scrollLeft=w.scrollWidth; document.querySelector('#main').scrollTop=500"); await pg.wait_for_timeout(500)
        await pg.screenshot(path='/tmp/teledrome-shots/tile.png', clip={'x':300,'y':0,'width':1620,'height':640})
        await b.close()
asyncio.run(main())
