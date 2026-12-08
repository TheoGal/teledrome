import asyncio
from playwright.async_api import async_playwright
from common import APP_URL, CHROME
ROWS = "[...document.querySelectorAll('#view .hscroll')].map(r=>Math.round(r.scrollLeft))"
FOC = "(()=>{const a=document.activeElement,r=a.closest('.hscroll');return r?[...document.querySelectorAll('#view .hscroll')].indexOf(r)+':'+[...r.querySelectorAll('.card')].indexOf(a.closest('.card')||a):a.className})()"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME); pg = await b.new_page(viewport={'width':1920,'height':1080})
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(APP_URL)
        await pg.evaluate("localStorage.clear();localStorage.setItem('teledrome.accounts', JSON.stringify([{id:'t1',server:'http://localhost:4533',user:'ted',pass:'pw'}]));localStorage.setItem('teledrome.current', JSON.stringify('t1'))")
        await pg.reload(); await pg.wait_for_timeout(2500)
        await pg.evaluate("Nav.focus(document.querySelector('#view .hscroll .card .f, #view .hscroll .f'))"); await pg.wait_for_timeout(300)
        print('start      :', await pg.evaluate(FOC), await pg.evaluate(ROWS))
        for i in range(9): await pg.keyboard.press('ArrowRight'); await pg.wait_for_timeout(250)
        await pg.wait_for_timeout(500)
        print('right x9   :', await pg.evaluate(FOC), await pg.evaluate(ROWS))
        await pg.keyboard.press('ArrowDown'); await pg.wait_for_timeout(800)
        print('down       :', await pg.evaluate(FOC), await pg.evaluate(ROWS), '(row 0 keeps its scroll)')
        await pg.keyboard.press('ArrowUp'); await pg.wait_for_timeout(800)
        print('up again   :', await pg.evaluate(FOC), await pg.evaluate(ROWS), '(back on the same cover, no jump)')
        # pointer moving to another row doesn't reset it either
        await pg.evaluate("document.body.classList.add('pointer')")
        box = await pg.evaluate("(()=>{const r=document.querySelectorAll('#view .hscroll')[2].getBoundingClientRect();return [r.left+200,r.top+100]})()")
        await pg.mouse.move(box[0], box[1]); await pg.wait_for_timeout(300); await pg.mouse.move(box[0]+40, box[1]+10); await pg.wait_for_timeout(600)
        print('pointer away:', await pg.evaluate(ROWS))
        await pg.evaluate("document.body.classList.remove('pointer')")
        # leave Home and come back: all rows from the start
        await pg.evaluate("document.querySelector('.nav-item[data-v=albums]').click()"); await pg.wait_for_timeout(1200)
        await pg.evaluate("document.querySelector('.nav-item[data-v=home]').click()"); await pg.wait_for_timeout(2500)
        print('revisit    :', await pg.evaluate(ROWS))
        print(errs or 'no errors'); await b.close()
asyncio.run(main())
