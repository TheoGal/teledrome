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
        go = lambda aid: pg.evaluate(f"(()=>{{const b=document.createElement('button');b.dataset.act='open-album';b.dataset.id='{aid}';document.body.appendChild(b);b.click();b.remove()}})()")
        key = lambda code, rep: pg.evaluate(f"document.dispatchEvent(new KeyboardEvent('keydown',{{keyCode:{code},repeat:{str(rep).lower()},bubbles:true}}))")
        where = "(()=>{const a=document.activeElement;return (a.dataset.act||a.className)+(a.closest('.tr')?' row '+a.closest('.tr').querySelector('.num').textContent:'')})()"
        # multi-disc album al11: hold Down from the first track all the way
        await go('al11'); await pg.wait_for_timeout(1500)
        await pg.evaluate("document.querySelector('#view .tr-main').focus()")
        for i in range(40): await key(40, i>0); await pg.wait_for_timeout(30)
        print('album, held Down to the end ->', await pg.evaluate(where), '| crossed into disc 2:', await pg.evaluate("[...document.querySelectorAll('#view .tt')].indexOf(document.activeElement.closest('.tt'))"))
        await pg.wait_for_timeout(300); await key(40, False); await pg.wait_for_timeout(300)
        print('then a single press ->', await pg.evaluate(where))
        # Now playing Up next: hold Down to the end, then hold Up back
        await pg.evaluate("document.querySelector('#view .play-btn').click()"); await pg.wait_for_timeout(1200)
        await pg.evaluate("document.querySelector('[data-act=open-np]').click()"); await pg.wait_for_timeout(1500)
        await pg.evaluate("document.querySelector('#np-panel .tr-main').focus()")
        for i in range(30): await key(40, i>0); await pg.wait_for_timeout(30)
        print('NP Up next, held Down ->', await pg.evaluate(where))
        for i in range(30): await key(38, i>0); await pg.wait_for_timeout(30)
        print('NP Up next, held Up   ->', await pg.evaluate(where))
        await pg.wait_for_timeout(300); await key(38, False); await pg.wait_for_timeout(300)
        print('then a single Up ->', await pg.evaluate(where))
        print('NP subtitle:', await pg.evaluate("document.querySelector('.np-sub').textContent"), '| Up next row:', await pg.evaluate("document.querySelector('#np-panel .t2').textContent"))
        print(errs or 'no errors'); await b.close()
asyncio.run(main())
