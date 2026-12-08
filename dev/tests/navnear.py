import asyncio
from playwright.async_api import async_playwright
from common import APP_URL, CHROME
FOC = "(()=>{const a=document.activeElement,r=a.getBoundingClientRect(),row=a.closest('.hscroll');return (a.closest('#sidebar')?'sidebar '+(a.dataset.v||a.className):row?'row'+[...document.querySelectorAll('#view .hscroll')].indexOf(row)+' #'+[...row.querySelectorAll('.card')].indexOf(a.closest('.card')):a.className)+' x='+Math.round(r.left+r.width/2)+' y='+Math.round(r.top+r.height/2)})()"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME); pg = await b.new_page(viewport={'width':1920,'height':1080})
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(APP_URL)
        await pg.evaluate("localStorage.clear();localStorage.setItem('teledrome.accounts', JSON.stringify([{id:'t1',server:'http://localhost:4533',user:'ted',pass:'pw'}]));localStorage.setItem('teledrome.current', JSON.stringify('t1'))")
        await pg.reload(); await pg.wait_for_timeout(2500)
        k = lambda key: pg.keyboard.press(key)
        await pg.evaluate("Nav.focus(document.querySelectorAll('#view .hscroll')[0].querySelector('.f'))"); await pg.wait_for_timeout(300)
        for i in range(4): await k('ArrowRight'); await pg.wait_for_timeout(200)
        print('row0, 5th cover :', await pg.evaluate(FOC))
        await k('ArrowDown'); await pg.wait_for_timeout(700); print('down -> nearest :', await pg.evaluate(FOC))
        await k('ArrowDown'); await pg.wait_for_timeout(700); print('down -> nearest :', await pg.evaluate(FOC))
        # go to the first cover of this (lower) row, then Left into the sidebar
        for i in range(8): await k('ArrowLeft'); await pg.wait_for_timeout(150)
        await pg.wait_for_timeout(300); print('row start       :', await pg.evaluate(FOC))
        await k('ArrowLeft'); await pg.wait_for_timeout(400); print('left -> sidebar :', await pg.evaluate(FOC))
        await k('ArrowRight'); await pg.wait_for_timeout(500); print('right -> main   :', await pg.evaluate(FOC))
        # from the top of the sidebar, Right goes to the top of the page
        await k('ArrowLeft'); await pg.wait_for_timeout(300)
        await pg.evaluate("Nav.focus(document.querySelector('#sidebar .nav-item[data-v=search]'))"); await pg.wait_for_timeout(200)
        await k('ArrowRight'); await pg.wait_for_timeout(600); print('Search -> right :', await pg.evaluate(FOC))
        print(errs or 'no errors'); await b.close()
asyncio.run(main())
