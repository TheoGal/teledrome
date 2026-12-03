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
        await pg.evaluate("(()=>{const b=document.createElement('button');b.dataset.act='open-album';b.dataset.id='al4';document.body.appendChild(b);b.click();b.remove()})()"); await pg.wait_for_timeout(1500)
        await pg.evaluate("document.querySelector('#view .play-btn').click()"); await pg.wait_for_timeout(1200)
        await pg.evaluate("document.querySelector('[data-act=open-np]').click()"); await pg.wait_for_timeout(1500)
        await pg.evaluate("window._cv=document.querySelector('.np-bgl canvas')")
        print('bg drawn:', await pg.evaluate("!!_cv && _cv.width===64"))
        await pg.evaluate("Player.next()"); await pg.wait_for_timeout(100)
        print('same album, next track: same canvas kept =', await pg.evaluate("document.querySelector('.np-bgl canvas')===_cv"), '| canvases:', await pg.evaluate("document.querySelectorAll('.np-bgl canvas').length"))
        # a track from another album, inserted and played
        await pg.evaluate("API.ndSongs('title','ASC',0,40,{}).then(r=>{const o=r.songs.find(x=>x.albumId!==Player.current.albumId);Player.playNow(o)})"); 
        samples=[]
        for i in range(12):
            samples.append(await pg.evaluate("document.querySelectorAll('.np-bgl canvas').length")); await pg.wait_for_timeout(50)
        print('other album: canvases over time', samples, '(never 0 = no black flash)', '| replaced:', await pg.evaluate("document.querySelector('.np-bgl canvas')!==_cv"))
        print(errs or 'no errors'); await b.close()
asyncio.run(main())
