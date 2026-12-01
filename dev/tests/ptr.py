import asyncio
from playwright.async_api import async_playwright
from common import APP_URL, CHROME
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME); pg = await b.new_page(viewport={'width':1920,'height':1080})
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(APP_URL)
        await pg.evaluate("localStorage.clear();localStorage.setItem('teledrome.accounts', JSON.stringify([{id:'t1',server:'http://localhost:4533',user:'ted',pass:'pw'}]));localStorage.setItem('teledrome.current', JSON.stringify('t1'))")
        await pg.reload(); await pg.wait_for_timeout(1500)
        cur = "(()=>{const a=document.activeElement;return a===document.body?'NOTHING':(a.dataset.i!=null?(a.dataset.act+' #'+a.dataset.i):(a.dataset.act||a.id||a.tagName)+(a.dataset.v?' '+a.dataset.v:''))})()"
        ptr = lambda v: pg.evaluate(f"document.dispatchEvent(new CustomEvent('cursorStateChange',{{detail:{{visibility:{v}}}}}))")
        await pg.evaluate("document.querySelector('.nav-item[data-v=albums]').click()"); await pg.wait_for_timeout(1200)
        await pg.evaluate("Nav.focus(document.querySelectorAll('#view .card')[2])")
        print('1 keyboard focus:', await pg.evaluate(cur))
        await ptr('true'); print('2 pointer shows:', await pg.evaluate(cur), '| body.pointer', await pg.evaluate("document.body.classList.contains('pointer')"))
        box = await pg.evaluate("(()=>{const r=document.querySelectorAll('#view .card')[6].getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/3]})()")
        await pg.mouse.move(box[0], box[1]); await pg.wait_for_timeout(100); print('3 hover card 6:', await pg.evaluate(cur))
        await pg.mouse.move(1000, 120); await pg.wait_for_timeout(100); print('4 pointer on empty header:', await pg.evaluate(cur))
        await ptr('false'); print('5 pointer hides:', await pg.evaluate(cur))
        await pg.wait_for_timeout(300); await pg.keyboard.press('ArrowRight'); print('6 Right later:', await pg.evaluate(cur))
        await ptr('true'); await pg.mouse.move(box[0], box[1]); await pg.wait_for_timeout(100)
        await pg.keyboard.press('ArrowDown'); print('7 Down while pointer shown (no hide event):', await pg.evaluate(cur))
        await ptr('true'); await pg.mouse.move(box[0], box[1]); await pg.wait_for_timeout(100)
        await ptr('false'); await pg.keyboard.press('ArrowDown'); print('8 hide + instant Down:', await pg.evaluate(cur))
        await pg.wait_for_timeout(300); await pg.keyboard.press('ArrowDown'); print('9 next Down:', await pg.evaluate(cur))
        # click with pointer -> album page, nothing shown until pointer hides
        await ptr('true'); await pg.mouse.move(box[0], box[1]); await pg.mouse.click(box[0], box[1]); await pg.wait_for_timeout(1300)
        print('10 album opened by click:', await pg.evaluate("document.querySelector('.page-title, h1').textContent"), '| focus', await pg.evaluate(cur))
        await pg.mouse.move(1000, 1040); await pg.wait_for_timeout(50); await pg.mouse.move(1900, 700); await pg.wait_for_timeout(100)
        await ptr('false'); print('11 pointer hides on album page:', await pg.evaluate(cur))
        # Back with keyboard: lands on card 6?
        await pg.evaluate("document.activeElement.dispatchEvent(Object.assign(new KeyboardEvent('keydown',{bubbles:true}),{}))")
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(1300); print('12 back:', await pg.evaluate(cur))
        # search input keeps focus with pointer
        await pg.evaluate("document.querySelector('.nav-item[data-v=search]').click()"); await pg.wait_for_timeout(900)
        await pg.evaluate("Nav.focus(document.querySelector('#q'))"); await ptr('true'); print('13 search input w/ pointer:', await pg.evaluate(cur))
        await pg.mouse.move(1000, 600); await pg.wait_for_timeout(100); print('14 pointer moves around:', await pg.evaluate(cur)); await ptr('false')
        print('settings sidebar playlist option gone:', await pg.evaluate("(document.querySelector('.nav-item[data-v=settings]').click(), new Promise(r=>setTimeout(()=>r(!document.body.innerHTML.includes('Playlists in sidebar') && !document.querySelector('#sb-pl')),900)))"))
        print(errs or 'no errors'); await b.close()
asyncio.run(main())
