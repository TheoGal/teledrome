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
        for v in ['tracks','albums-list','artists-list']:
            name = v.split('-')[0]
            await pg.evaluate(f"document.querySelector('.nav-item[data-v={name}]').click()"); await pg.wait_for_timeout(1500)
            if v.endswith('list') and await pg.evaluate("!!document.querySelector('[data-act=view-toggle][data-v=grid]')"):
                await pg.evaluate("document.querySelector('[data-act=view-toggle]').click()"); await pg.wait_for_timeout(1500)
            # count row changes and check the screen is always covered by drawn rows while the bottom strip glides
            await pg.evaluate("""window._chg=0;window._gap=0;const t=document.querySelector('#view [data-virtual]');window._mo=new MutationObserver(m=>{_chg++});_mo.observe(t.querySelector('.tt-body'),{childList:true});
              (function chk(){const b=t.querySelector('.tt-body');const rows=[...b.children].slice(1,-1);if(rows.length){const r0=rows[0].getBoundingClientRect(),r1=rows[rows.length-1].getBoundingClientRect();const bb=b.getBoundingClientRect();if((bb.top<130&&r0.top>130)||(bb.bottom>930&&r1.bottom<930))_gap++;}if(!window._stop)requestAnimationFrame(chk)})()""")
            await pg.mouse.move(1000, 500); await pg.wait_for_timeout(300); await pg.mouse.move(1010, 510); await pg.wait_for_timeout(300)
            await pg.mouse.move(1100, 1080-120-15); await pg.wait_for_timeout(4000)
            st = await pg.evaluate("document.querySelector('#main').scrollTop")
            await pg.mouse.move(1100, 500); await pg.evaluate("window._stop=1"); await pg.wait_for_timeout(300)
            print(v, '| scrolled', st, 'px in ~3.7s | row changes:', await pg.evaluate("_chg"), '| frames with uncovered screen:', await pg.evaluate("_gap"))
            await pg.evaluate("window._stop=0; _mo.disconnect()")
        print(errs or 'no errors'); await b.close()
asyncio.run(main())
