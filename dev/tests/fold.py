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
        async def key(c):
            await pg.evaluate(f"document.dispatchEvent(new KeyboardEvent('keydown',{{keyCode:{c},bubbles:true}}))"); await pg.wait_for_timeout(300)
        await pg.evaluate("document.querySelector('.nav-item[data-v=albums]').click()"); await pg.wait_for_timeout(1500)
        cols = "getComputedStyle(document.querySelector('#view .grid')).gridTemplateColumns.split(' ').length"
        sw = "Math.round(document.querySelector('#sidebar').getBoundingClientRect().width)"
        print('open: sidebar', await pg.evaluate(sw), 'grid cols', await pg.evaluate(cols))
        await pg.evaluate("Nav.focus(document.querySelector('.nav-item[data-v=home]'))")
        await key(38)
        foc = "(()=>{const a=document.activeElement;return a.dataset.act+' chevron shown:'+(getComputedStyle(a.querySelector('.ch')).display!='none')+' logo shown:'+(getComputedStyle(a.querySelector('.lg')).display!='none')})()"
        print('Up from Home ->', await pg.evaluate(foc))
        await pg.screenshot(path='/tmp/teledrome-shots/fold-focus.png', clip={'x':0,'y':0,'width':700,'height':300})
        await key(13); await pg.wait_for_timeout(500)
        print('after OK: sidebar', await pg.evaluate(sw), 'grid cols', await pg.evaluate(cols), '| focus', await pg.evaluate(foc), '| saved', await pg.evaluate("JSON.parse(localStorage.getItem('teledrome.settings')).sideMini"))
        print('cards drawn / focus ok:', await pg.evaluate("document.querySelectorAll('#view .grid .card').length"))
        await key(40); await key(40); await key(40)
        tag = "(()=>{const s=document.activeElement.querySelector('span');if(!s)return 'none';const r=s.getBoundingClientRect(),st=getComputedStyle(s);return document.activeElement.dataset.v+': tag '+st.display+' \"'+s.textContent+'\" at x '+Math.round(r.left)+' w '+Math.round(r.width)})()"
        print('Down x3 ->', await pg.evaluate(tag))
        await pg.screenshot(path='/tmp/teledrome-shots/fold-mini.png')
        await key(39); await pg.wait_for_timeout(300)
        print('Right into page ->', await pg.evaluate("document.activeElement.closest('#view')?'in page':document.activeElement.className"), '| tags visible:', await pg.evaluate("[...document.querySelectorAll('#sidebar .nav-item span')].filter(s=>getComputedStyle(s).display!='none').length"))
        await pg.reload(); await pg.wait_for_timeout(1800)
        print('after restart: folded', await pg.evaluate("document.body.classList.contains('side-mini')"), 'sidebar', await pg.evaluate(sw))
        await pg.evaluate("document.querySelector('#sidebar .logo').click()"); await pg.wait_for_timeout(500)
        print('click logo: folded', await pg.evaluate("document.body.classList.contains('side-mini')"), 'sidebar', await pg.evaluate(sw))
        print(errs or 'no errors'); await b.close()
asyncio.run(main())
