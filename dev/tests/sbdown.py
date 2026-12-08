import asyncio
from playwright.async_api import async_playwright
from common import APP_URL, CHROME
F = "(()=>{const e=document.activeElement;return (e.closest('[data-region]')||{}).getAttribute?.('data-region')+' '+(e.dataset.v||e.dataset.act||e.textContent.trim().slice(0,20))})()"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME); pg = await b.new_page(viewport={'width':1920,'height':1080})
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(APP_URL)
        await pg.evaluate("localStorage.clear();localStorage.setItem('teledrome.accounts', JSON.stringify([{id:'t1',server:'http://localhost:4533',user:'ted',pass:'pw'}]));localStorage.setItem('teledrome.current', JSON.stringify('t1'))")
        await pg.reload(); await pg.wait_for_timeout(1800)
        await pg.evaluate("Player.playRadio({id:'rs1',name:'Radio Paradise',streamUrl:'http://localhost:4533/rest/stream.view?id=radio1'})"); await pg.wait_for_timeout(500)
        await pg.keyboard.press('ArrowLeft'); await pg.wait_for_timeout(200)
        for i in range(20): await pg.keyboard.press('ArrowDown'); await pg.wait_for_timeout(120)
        print('after Down x20 in sidebar:', await pg.evaluate(F))
        await pg.keyboard.press('ArrowRight'); await pg.wait_for_timeout(200)
        print('Right ->', await pg.evaluate(F))
        for i in range(30): await pg.keyboard.press('ArrowDown'); await pg.wait_for_timeout(100)
        print('main Down to the end ->', await pg.evaluate(F))
        print(errs or 'no errors'); await b.close()
asyncio.run(main())
