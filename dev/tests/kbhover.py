import asyncio
from playwright.async_api import async_playwright
from common import APP_URL, CHROME
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME)
        pg = await b.new_page(viewport={'width':1920,'height':1080})
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(APP_URL); await pg.evaluate("localStorage.clear()"); await pg.reload(); await pg.wait_for_timeout(1500)
        act="document.activeElement.id"
        box=lambda sel: pg.evaluate("(()=>{const r=document.querySelector('%s').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()"%sel)
        x,y=await box('#lg-server'); await pg.mouse.move(x,y); await pg.mouse.click(x,y)
        await pg.evaluate("document.dispatchEvent(new CustomEvent('keyboardStateChange',{detail:{visibility:true}}))")
        for s in ['#lg-user','#lg-pass','#lg-go']:
            x,y=await box(s); await pg.mouse.move(x,y,steps=4); await pg.wait_for_timeout(100)
        f1=await pg.evaluate(act); hov=await pg.evaluate("document.querySelector('#lg-go').classList.contains('hov')")
        print('keyboard up, hovered others: focus', f1, '| Connect marked', hov, 'OK' if f1=='lg-server' and hov else 'FAIL')
        x,y=await box('#lg-user'); await pg.mouse.click(x,y); await pg.wait_for_timeout(100)
        f2=await pg.evaluate(act); print('click Username:', f2, 'OK' if f2=='lg-user' else 'FAIL')
        await pg.evaluate("document.dispatchEvent(new CustomEvent('keyboardStateChange',{detail:{visibility:false}}))")
        x,y=await box('#lg-pass'); await pg.mouse.move(x,y,steps=4); await pg.wait_for_timeout(100)
        f3=await pg.evaluate(act); left=await pg.evaluate("document.querySelectorAll('.hov').length")
        print('keyboard down, hover Password:', f3, '| marks left', left, 'OK' if f3=='lg-pass' and left==0 else 'FAIL')
        print(errs or 'no errors'); await b.close()
asyncio.run(main())
