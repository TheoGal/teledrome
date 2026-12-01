import asyncio
from playwright.async_api import async_playwright
from common import APP_URL, CHROME
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--autoplay-policy=no-user-gesture-required']); pg = await b.new_page(viewport={'width':1920,'height':1080})
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(APP_URL)
        await pg.evaluate("localStorage.clear();localStorage.setItem('teledrome.accounts', JSON.stringify([{id:'t1',server:'http://localhost:4533',user:'ted',pass:'pw'}]));localStorage.setItem('teledrome.current', JSON.stringify('t1'))")
        await pg.reload(); await pg.wait_for_timeout(1500)
        await pg.evaluate("document.querySelector('[data-act=hero-play]').click()"); await pg.wait_for_timeout(500)
        await pg.evaluate("document.querySelector('#pb-shuffle').click(); document.querySelector('#pb-repeat').click()"); await pg.wait_for_timeout(300)
        for th, acc in [('green',''),('blue',''),('light',''),('dark','#ffffff')]:
            await pg.evaluate(f"App.settings.theme='{th}'; App.settings.accent='{acc}'; applyTheme('{th}','{acc}')"); await pg.wait_for_timeout(200)
            await pg.evaluate("Nav.focus(document.querySelector('.nav-item'))"); await pg.wait_for_timeout(200)
            info = await pg.evaluate("['[data-act=hero-play]','#pb-shuffle','#pb-repeat'].map(s=>{const e=document.querySelector(s),c=getComputedStyle(e);return s+': '+c.backgroundColor+' / '+c.color}).join(' | ')")
            print(th, acc or 'theme accent', '->', info)
            await pg.screenshot(path=f'/tmp/teledrome-shots/accent-{th}.png')
        await pg.evaluate("document.querySelector('.nav-item[data-v=settings]').click()"); await pg.wait_for_timeout(900)
        print('accent choices:', await pg.evaluate("[...document.querySelectorAll('[data-k=accent]')].map(b=>b.textContent.trim()||b.title||b.dataset.v).join(', ')"))
        print(errs or 'no errors'); await b.close()
asyncio.run(main())
