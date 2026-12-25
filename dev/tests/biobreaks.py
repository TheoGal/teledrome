import asyncio
from playwright.async_api import async_playwright
from common import APP_URL, CHROME
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME)
        pg = await b.new_page(viewport={'width':1920,'height':1080})
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(APP_URL)
        await pg.evaluate("localStorage.clear();localStorage.setItem('teledrome.accounts', JSON.stringify([{id:'t1',server:'http://localhost:4533',user:'ted',pass:'pw'}]));localStorage.setItem('teledrome.current', JSON.stringify('t1'))")
        await pg.reload(); await pg.wait_for_timeout(1500)
        await pg.evaluate("document.querySelector('.nav-item[data-v=artists]').click()"); await pg.wait_for_timeout(1200)
        await pg.evaluate("document.querySelector('#view .card.artist').click()"); await pg.wait_for_timeout(2000)
        st = """()=>{const d=document.querySelector('#bio'),m=document.querySelector('#view [data-act=desc-more]');
            return {txt:d.textContent, lines:Math.round(d.clientHeight/parseFloat(getComputedStyle(d).lineHeight)), more:m&&m.textContent,
            kind:(document.querySelector('#view .dh-kind')||{}).textContent, art:document.querySelector('#view .dh-art').getBoundingClientRect().top,
            txtTop:document.querySelector('#view .dh-txt').getBoundingClientRect().top, play:document.querySelector('#view .play-btn').getBoundingClientRect().top,
            scroll:document.getElementById('main').scrollTop, ov:!!document.querySelector('.overlay, .bio-ov')}}"""
        c = await pg.evaluate(st); print('closed', {k:v for k,v in c.items() if k!='txt'})
        await pg.screenshot(path='/tmp/bio-1.png')
        await pg.evaluate("document.querySelector('#view [data-act=desc-more]').click()"); await pg.wait_for_timeout(400)
        o = await pg.evaluate(st); print('open', {k:v for k,v in o.items() if k!='txt'})
        await pg.screenshot(path='/tmp/bio-2.png')
        ok = c['kind'] == 'Artist' and c['lines'] == 3 and c['more'] == 'More' and abs(c['txtTop'] - c['art']) < 2 and 'London.\n\nSource: Wikipedia' in c['txt'] and 'Last.fm' not in c['txt']
        ok &= o['more'] == 'Less' and o['lines'] > 3 and not o['ov'] and o['play'] > c['play'] + 40 and abs(o['art'] - c['art']) < 1
        # scroll down to Less and press it: back to the top, More again
        await pg.evaluate("document.getElementById('main').scrollTop = 300"); await pg.wait_for_timeout(200)
        await pg.evaluate("document.querySelector('#view [data-act=desc-more]').click()"); await pg.wait_for_timeout(400)
        z = await pg.evaluate(st); print('less', {k:v for k,v in z.items() if k!='txt'})
        ok &= z['more'] == 'More' and z['lines'] == 3 and z['scroll'] == 0
        print('OK' if ok else 'FAIL'); print(errs or 'no errors'); await b.close()
asyncio.run(main())
