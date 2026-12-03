import asyncio
from playwright.async_api import async_playwright
from common import APP_URL, CHROME
# samples every animation frame during a track change: background canvas present + drawn, and the big cover showing an image
WATCH = """new Promise(r=>{const out=[];let t0=performance.now();function f(){const cv=document.querySelector('.np-bgl canvas');const im=document.querySelector('.np .np-art img');
out.push((cv&&cv.width===64?'B':'-')+(im&&im.complete&&im.naturalWidth?'A':'-'));if(performance.now()-t0<1500)requestAnimationFrame(f);else r(out)}requestAnimationFrame(f)})"""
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
        print('cover ids differ per track:', await pg.evaluate("Player.queue[0].coverArt!==Player.queue[1].coverArt"))
        await pg.evaluate("window._cv=document.querySelector('.np-bgl canvas')")
        w = pg.evaluate(WATCH); await pg.evaluate("Player.next()"); fr = await w
        bad=[x for x in fr if x!='BA']
        print('same album: frames', len(fr), 'without bg or cover:', len(bad), '| bg canvas untouched:', await pg.evaluate("document.querySelector('.np-bgl canvas')===_cv"))
        await pg.evaluate("window._f=API.ndSongs('title','ASC',0,60,{}).then(r=>r.songs.find(x=>x.albumId!==Player.current.albumId))"); 
        w = pg.evaluate(WATCH); await pg.evaluate("_f.then(o=>Player.playNow(o))"); fr = await w
        bad=[x for x in fr if x!='BA']
        print('other album: frames', len(fr), 'without bg or cover:', len(bad), '| album now', await pg.evaluate("Player.current.albumId"))
        await pg.wait_for_timeout(800)
        print('cover shown is the new track\'s:', await pg.evaluate("decodeURIComponent(document.querySelector('.np .np-art img').src).includes('id='+Player.current.coverArt)"))
        print(errs or 'no errors'); await b.close()
asyncio.run(main())
