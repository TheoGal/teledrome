import asyncio
from playwright.async_api import async_playwright
from common import APP_URL, CHROME
ST = "(()=>{const w=document.querySelector('#view .pa');return {open:w.classList.contains('acts'), on:(w.querySelector('.ca.on')||{}).title||null, focus:document.activeElement.dataset.act||document.activeElement.className, q:Player.queue.length}})()"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--autoplay-policy=no-user-gesture-required']); pg = await b.new_page(viewport={'width':1920,'height':1080})
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(APP_URL)
        await pg.evaluate("localStorage.clear();localStorage.setItem('teledrome.accounts', JSON.stringify([{id:'t1',server:'http://localhost:4533',user:'ted',pass:'pw'}]));localStorage.setItem('teledrome.current', JSON.stringify('t1'))")
        await pg.evaluate("localStorage.setItem('teledrome.sorts', JSON.stringify({albums:{sort:'name',dir:'asc',filters:{has_rating:'true'}}}))")
        await pg.reload(); await pg.wait_for_timeout(1500)
        await pg.evaluate("document.querySelector('.nav-item[data-v=albums]').click()"); await pg.wait_for_timeout(1500)
        print('button text:', repr(await pg.evaluate("document.querySelector('#view .pa-btn').textContent")))
        await pg.evaluate("Nav.focus(document.querySelector('#view .pa-btn'))"); await pg.wait_for_timeout(200)
        k = pg.keyboard
        await k.press('Enter'); await pg.wait_for_timeout(300); print('OK        :', await pg.evaluate(ST))
        await pg.screenshot(path='/tmp/teledrome-shots/playpop.png', clip={'x':300,'y':0,'width':1620,'height':300})
        await k.press('ArrowLeft'); await pg.wait_for_timeout(200); print('Left      :', await pg.evaluate(ST))
        await k.press('Enter'); await pg.wait_for_timeout(1500); print('OK (next) :', await pg.evaluate(ST))
        await pg.evaluate("Nav.focus(document.querySelector('#view .pa-btn'))"); await k.press('Enter'); await pg.wait_for_timeout(200)
        await k.press('Enter'); await pg.wait_for_timeout(1500); print('OK (play) :', await pg.evaluate(ST), 'albums', await pg.evaluate("[...new Set(Player.queue.map(s=>s.albumId))].length"))
        await pg.evaluate("Nav.focus(document.querySelector('#view .pa-btn'))"); await k.press('Enter'); await pg.wait_for_timeout(200)
        await k.press('ArrowRight'); await k.press('Enter'); await pg.wait_for_timeout(1500); print('OK (last) :', await pg.evaluate(ST))
        await pg.evaluate("Nav.focus(document.querySelector('#view .pa-btn'))"); await k.press('Enter'); await pg.wait_for_timeout(200)
        await k.press('Escape'); await pg.wait_for_timeout(300); print('Back      :', await pg.evaluate(ST), '| still Albums', await pg.evaluate("!!document.querySelector('#view .pa')"))
        await k.press('Enter'); await pg.wait_for_timeout(200); await k.press('ArrowDown'); await pg.wait_for_timeout(400); print('Down      :', await pg.evaluate(ST))
        await pg.evaluate("Nav.focus(document.querySelector('#view .pa-btn'))"); await k.press('Enter'); await pg.wait_for_timeout(200)
        await k.press('ArrowRight'); await k.press('ArrowRight'); await pg.wait_for_timeout(300); print('Right past:', await pg.evaluate(ST))
        # pointer: click opens, click the big play
        await pg.evaluate("document.body.classList.add('pointer')")
        bb = await pg.evaluate("(()=>{const r=document.querySelector('#view .pa-btn').getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]})()")
        await pg.mouse.click(bb[0], bb[1]); await pg.wait_for_timeout(300); print('ptr click :', await pg.evaluate(ST))
        pb = await pg.evaluate("(()=>{const r=document.querySelector('#view .pa .ca.big').getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]})()")
        await pg.mouse.click(pb[0], pb[1]); await pg.wait_for_timeout(1500); print('ptr play  :', await pg.evaluate(ST))
        await pg.mouse.click(bb[0], bb[1]); await pg.wait_for_timeout(300); await pg.mouse.click(900, 600); await pg.wait_for_timeout(300); print('ptr away  :', await pg.evaluate("document.querySelector('#view .pa') ? document.querySelector('#view .pa').classList.contains('acts') : 'left page'"))
        print(errs or 'no errors'); await b.close()
asyncio.run(main())
