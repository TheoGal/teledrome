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
        sw = "(()=>{const b=document.querySelector('#sidebar .lib-btn');return b?b.textContent.trim():'no switcher'})()"
        count = "document.querySelector('#view .page-sub') ? document.querySelector('#view .page-sub').textContent : '-'"
        async def nav(v): await pg.evaluate(f"document.querySelector('.nav-item[data-v={v}]').click()"); await pg.wait_for_timeout(1400)
        print('None      :', await pg.evaluate(sw))
        await nav('settings')
        await pg.evaluate("document.querySelectorAll('#view [data-act=lib-toggle]')[0].click()"); await pg.wait_for_timeout(900)
        print('one picked:', await pg.evaluate(sw))
        await pg.evaluate("document.querySelectorAll('#view [data-act=lib-toggle]')[1].click()"); await pg.wait_for_timeout(1200)
        print('two picked:', await pg.evaluate(sw), '| filter', await pg.evaluate("API.libs"), 'active', await pg.evaluate("API.libActive"))
        await nav('albums'); a1 = await pg.evaluate(count)
        await pg.evaluate("document.querySelector('#sidebar .lib-btn').click()"); await pg.wait_for_timeout(500)
        print('menu:', await pg.evaluate("[...document.querySelectorAll('.menu-item')].map(m=>m.textContent).join(' | ')"))
        await pg.evaluate("document.querySelectorAll('.menu-item')[1].click()"); await pg.wait_for_timeout(1500)
        a2 = await pg.evaluate(count)
        print('albums:', a1, '->', a2, '| switcher now:', await pg.evaluate(sw), '| focus on switcher:', await pg.evaluate("document.activeElement.classList.contains('lib-btn')"))
        await pg.reload(); await pg.wait_for_timeout(1800)
        print('after restart:', await pg.evaluate(sw))
        await pg.evaluate("document.querySelector('#sidebar .logo').click()"); await pg.wait_for_timeout(800)
        await pg.evaluate("document.querySelector('#sidebar .lib-btn').focus()"); await pg.wait_for_timeout(300)
        await pg.screenshot(path='/tmp/teledrome-shots/libswitch-mini.png', clip={'x':0,'y':0,'width':700,'height':400})
        await pg.evaluate("document.querySelector('#sidebar .logo').click()"); await pg.wait_for_timeout(800)
        await pg.screenshot(path='/tmp/teledrome-shots/libswitch.png', clip={'x':0,'y':0,'width':900,'height':700})
        await nav('settings')
        await pg.evaluate("document.querySelector('#view [data-act=lib-all]').click()"); await pg.wait_for_timeout(900)
        print('None again:', await pg.evaluate(sw), '| filter', await pg.evaluate("API.libs"))
        print(errs or 'no errors'); await b.close()
asyncio.run(main())
