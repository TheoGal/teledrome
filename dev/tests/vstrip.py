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
        await pg.evaluate("document.dispatchEvent(new CustomEvent('cursorStateChange',{detail:{visibility:true}}))")
        ST = "document.querySelector('#main').scrollTop"
        strips = "[...document.querySelectorAll('.vs-strip')].map(s=>{const r=s.getBoundingClientRect();return getComputedStyle(s).display+' '+Math.round(r.left)+','+Math.round(r.top)+' '+Math.round(r.width)+'x'+Math.round(r.height)}).join(' | ')"
        print('row strip width:', await pg.evaluate("(()=>{const a=[...document.querySelectorAll('.hs-arrow')].find(x=>getComputedStyle(x).display!='none');return a?a.getBoundingClientRect().width:'none shown'})()"))
        for v in ['home','albums','artists','tracks','genres']:
            await pg.evaluate(f"document.querySelector('.nav-item[data-v={v}]').click()"); await pg.wait_for_timeout(1500)
            await pg.mouse.move(1000, 500); await pg.wait_for_timeout(300); await pg.mouse.move(1010, 510); await pg.wait_for_timeout(300)
            s0 = await pg.evaluate(strips)
            await pg.mouse.move(1100, 1080-120-15); await pg.wait_for_timeout(400); early = await pg.evaluate(ST); await pg.wait_for_timeout(600)
            down = await pg.evaluate(ST)
            await pg.mouse.move(1100, 500); await pg.wait_for_timeout(300); a = await pg.evaluate(ST); await pg.wait_for_timeout(300); stopped = a == await pg.evaluate(ST)
            await pg.mouse.move(1100, 15); await pg.wait_for_timeout(900)
            up = await pg.evaluate(ST)
            print(f"{v}: strips at start [{s0}] | after 400ms still {early} | hover bottom -> scrollTop {down} | moved away stops {stopped} | hover top -> {up}")
        await pg.evaluate("document.querySelector('#main').scrollTop=0"); await pg.mouse.move(1100,500); await pg.wait_for_timeout(300)
        await pg.mouse.move(1100, 945); await pg.wait_for_timeout(200); await pg.mouse.move(1100, 1000); await pg.wait_for_timeout(700)
        print('passing over the bottom strip for 200ms into the player bar: scrollTop', await pg.evaluate(ST))
        print(errs or 'no errors'); await b.close()
asyncio.run(main())
