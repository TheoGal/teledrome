import asyncio
from playwright.async_api import async_playwright
from common import APP_URL, CHROME
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME); pg = await b.new_page(viewport={'width':1920,'height':1080})
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(APP_URL)
        await pg.evaluate("localStorage.clear();localStorage.setItem('teledrome.accounts', JSON.stringify([{id:'t1',server:'http://localhost:4533',user:'ted',pass:'pw'}]));localStorage.setItem('teledrome.current', JSON.stringify('t1'))")
        await pg.reload(); await pg.wait_for_timeout(2000)
        async def key(c, n=1):
            for _ in range(n):
                await pg.evaluate(f"document.dispatchEvent(new KeyboardEvent('keydown',{{keyCode:{c},bubbles:true}}))"); await pg.wait_for_timeout(250)
        where = """(()=>{const a=document.activeElement;const s=a.closest('section');const h=s&&s.querySelector('h2');const row=a.closest('.hscroll');
          const i=row?[...row.querySelectorAll('.f')].filter(x=>!x.closest('.card-acts')||x===a).indexOf(a):-1;
          return (h?h.textContent:'-')+' #'+i+' '+(a.className.includes('more-tile')?'MORE':(a.className))+' sl='+(row?row.scrollLeft:'')})()"""
        await pg.evaluate("document.querySelector('#view .f').focus()")
        for i in range(6):
            await key(40); print('down', await pg.evaluate(where))
        await key(39, 12); print('right x12', await pg.evaluate(where))
        await key(40); print('down', await pg.evaluate(where))
        await key(38); print('up', await pg.evaluate(where))
        for i in range(5):
            await key(38); print('up', await pg.evaluate(where))
        await key(39, 8); print('right x8', await pg.evaluate(where))
        await key(40); print('down', await pg.evaluate(where), 'explore sl=', await pg.wait_for_timeout(800) or await pg.evaluate("document.querySelector('.hscroll').scrollLeft"))
        await key(39, 21); print('right x21', await pg.evaluate(where))
        await key(38); print('up', await pg.evaluate(where), 'top rated sl=', await pg.evaluate("document.querySelectorAll('.hscroll')[1].scrollLeft"))
        await key(38); print('up', await pg.evaluate(where))
        print(errs or 'no errors'); await b.close()
asyncio.run(main())
