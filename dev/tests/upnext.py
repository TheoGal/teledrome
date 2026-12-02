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
        await pg.evaluate("document.querySelector('.nav-item[data-v=tracks]').click()"); await pg.wait_for_timeout(1200)
        await pg.evaluate("document.querySelector('[data-act=play-all-tracks]').click()"); await pg.wait_for_timeout(1500)
        await pg.evaluate("Player.toggle()"); await pg.evaluate("Player.go(5, false)"); await pg.wait_for_timeout(500)
        print('song menu items:', await pg.evaluate("(()=>{document.querySelector('#view [data-act=menu-song]').click();const t=[...document.querySelectorAll('.menu-list .f, .overlay .f')].map(x=>x.textContent.trim()).filter(Boolean);UI.closeOverlay();return t.join(' | ')})()"))
        await pg.wait_for_timeout(300)
        await pg.evaluate("document.querySelector('[data-act=open-np]').click()"); await pg.wait_for_timeout(800)
        await pg.evaluate("document.querySelector('[data-act=np-tab][data-v=queue]').click()"); await pg.wait_for_timeout(800)
        info = await pg.evaluate("""(()=>{const p=document.querySelector('#np-panel');const rows=[...p.querySelectorAll('.tr')];const r=rows.find(x=>x.firstElementChild.dataset.i=='7');
          return {header:!!p.querySelector('.tt-head'),virtual:p.querySelector('.tt').hasAttribute('data-virtual'),queue:Player.queue.length,drawn:rows.length,
          playing:rows.filter(x=>x.classList.contains('playing')).map(x=>x.firstElementChild.dataset.i).join(),past:rows.filter(x=>x.classList.contains('past')).length,
          buttons:r?[...r.querySelectorAll('.c-x [data-act]')].map(x=>x.dataset.act).join(','):'-', scrollTop:Math.round(p.scrollTop)}})()""")
        print('up next:', info)
        await pg.screenshot(path='/tmp/teledrome-shots/upnext.png')
        # scroll to the end of the queue: rows drawn there?
        await pg.evaluate("document.querySelector('#np-panel').scrollTop=1e6"); await pg.wait_for_timeout(500)
        print('scrolled to end, last row drawn:', await pg.evaluate("(()=>{const r=[...document.querySelectorAll('#np-panel .tr-main')].map(x=>+x.dataset.i);return Math.max(...r)+' of '+(Player.queue.length-1)})()"))
        # queue menu on row 20
        await pg.evaluate("document.querySelector('#np-panel').scrollTop=0"); await pg.wait_for_timeout(400)
        t20 = await pg.evaluate("Player.queue[20].title")
        await pg.evaluate("Nav.focus(document.querySelector('#np-panel [data-act=menu-q][data-i=\"20\"]') || (document.querySelector('#np-panel').scrollTop=20*76, document.querySelector('#np-panel [data-act=menu-q]')))")
        await pg.wait_for_timeout(300)
        await pg.evaluate("UI.vRefresh()"); await pg.wait_for_timeout(200)
        el = await pg.evaluate("!!document.querySelector('#np-panel [data-act=menu-q][data-i=\"20\"]')")
        if el:
            await pg.evaluate("document.querySelector('#np-panel [data-act=menu-q][data-i=\"20\"]').click()"); await pg.wait_for_timeout(400)
            print('queue menu:', await pg.evaluate("[...document.querySelectorAll('.overlay .f')].map(x=>x.textContent.trim()).filter(Boolean).slice(-4).join(' | ')"))
            await pg.evaluate("[...document.querySelectorAll('.overlay .f')].find(x=>x.textContent.includes('Play next')).click()"); await pg.wait_for_timeout(500)
            print('Play next moved row 20 to after current:', await pg.evaluate("Player.queue[Player.index+1].title") == t20, '| queue length same:', await pg.evaluate("Player.queue.length"))
        # X removes
        n = await pg.evaluate("Player.queue.length")
        await pg.evaluate("document.querySelector('#np-panel').scrollTop=0"); await pg.wait_for_timeout(300)
        await pg.evaluate("document.querySelector('#np-panel [data-act=q-remove][data-i=\"8\"]').click()"); await pg.wait_for_timeout(400)
        print('X removed one:', await pg.evaluate("Player.queue.length") == n-1)
        # select a row jumps
        await pg.evaluate("document.querySelector('#np-panel [data-act=q-go][data-i=\"9\"]').click()"); await pg.wait_for_timeout(500)
        print('select row 9 -> index', await pg.evaluate("Player.index"), '| queue length', await pg.evaluate("Player.queue.length"))
        # related has no header
        await pg.evaluate("document.querySelector('[data-act=np-tab][data-v=related]').click()"); await pg.wait_for_timeout(1000)
        print('related header:', await pg.evaluate("!!document.querySelector('#np-panel .tt-head')"))
        print(errs or 'no errors'); await b.close()
asyncio.run(main())
