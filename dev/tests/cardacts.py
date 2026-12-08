import asyncio
from playwright.async_api import async_playwright
from common import APP_URL, CHROME
ST = "(()=>{const c=document.querySelector('.card.acts');const a=document.activeElement;return {open:!!c,on:c?(c.querySelector('.ca.on')||{}).title:null,focus:[...a.parentNode.children].indexOf(a)+':'+(a.dataset.id||''),view:App&&location.hash, title:(document.querySelector('#view h1')||{}).textContent}})()"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--autoplay-policy=no-user-gesture-required']); pg = await b.new_page(viewport={'width':1920,'height':1080})
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(APP_URL)
        await pg.evaluate("localStorage.clear();localStorage.setItem('teledrome.accounts', JSON.stringify([{id:'t1',server:'http://localhost:4533',user:'ted',pass:'pw'}]));localStorage.setItem('teledrome.current', JSON.stringify('t1'))")
        await pg.reload(); await pg.wait_for_timeout(1500)
        await pg.evaluate("document.querySelector('.nav-item[data-v=albums]').click()"); await pg.wait_for_timeout(1500)
        await pg.evaluate("Nav.focus(document.querySelector('#view .card'))"); await pg.wait_for_timeout(300)
        k = pg.keyboard
        async def hold():
            await k.down('Enter'); await pg.wait_for_timeout(250); await k.down('Enter'); await pg.wait_for_timeout(350); await k.up('Enter'); await pg.wait_for_timeout(200)
        await hold(); print('hold OK        :', await pg.evaluate(ST))
        await k.press('ArrowRight'); await pg.wait_for_timeout(200); print('right          :', await pg.evaluate(ST))
        await k.press('ArrowRight'); await pg.wait_for_timeout(400); print('right past end :', await pg.evaluate(ST))
        await hold(); await k.press('ArrowLeft'); await pg.wait_for_timeout(200); print('hold, left     :', await pg.evaluate(ST))
        q0 = await pg.evaluate("Player.queue ? Player.queue.length : 0")
        await k.press('Enter'); await pg.wait_for_timeout(1200)
        print('OK on Play next: closed', not (await pg.evaluate(ST))['open'], '| queue', q0, '->', await pg.evaluate("Player.queue ? Player.queue.length : 0"))
        await hold(); await k.press('Escape'); await pg.wait_for_timeout(300); print('hold, Back     :', await pg.evaluate(ST))
        await hold(); await k.press('ArrowDown'); await pg.wait_for_timeout(400); print('hold, Down     :', await pg.evaluate(ST))
        await pg.evaluate("Nav.focus(document.querySelector('#view .card'))"); await pg.wait_for_timeout(200)
        await hold(); await k.press('Enter'); await pg.wait_for_timeout(1200)
        print('OK on Play     : playing', await pg.evaluate("Player.current && Player.current.title"), '| still on Albums', await pg.evaluate("!!document.querySelector('#view .card')"))
        await pg.evaluate("Nav.focus(document.querySelector('#view .card'))"); await pg.wait_for_timeout(200)
        await k.press('Enter'); await pg.wait_for_timeout(1500); print('short OK       : opened', await pg.evaluate("(document.querySelector('#view h1')||{}).textContent"))
        print(errs or 'no errors'); await b.close()
asyncio.run(main())
