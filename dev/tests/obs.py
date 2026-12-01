import asyncio
from playwright.async_api import async_playwright
from common import APP_URL, CHROME
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--autoplay-policy=no-user-gesture-required']); pg = await b.new_page(viewport={'width':1920,'height':1080})
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(APP_URL)
        await pg.evaluate("localStorage.clear();localStorage.setItem('teledrome.accounts', JSON.stringify([{id:'t1',server:'http://localhost:4533',user:'ted',pass:'pw'}]));localStorage.setItem('teledrome.current', JSON.stringify('t1'))")
        await pg.reload(); await pg.wait_for_timeout(1800)
        cur = "(()=>{const a=document.activeElement;return (a.dataset.act||a.className.split(' ')[0])+(a.dataset.i!=null?' #'+a.dataset.i:'')+(a.closest('.row')?' in '+a.closest('.row').querySelector('h2').textContent:'')})()"
        # 1 focus style
        await pg.evaluate("Nav.focus(document.querySelector('[data-act=hero-play]'))"); await pg.wait_for_timeout(300)
        print('1 focused Play bg:', await pg.evaluate("getComputedStyle(document.activeElement).backgroundColor"), '| surface-2:', await pg.evaluate("getComputedStyle(document.body).getPropertyValue('--surface-2')"), '| ring:', await pg.evaluate("getComputedStyle(document.activeElement).boxShadow.slice(0,40)"))
        # 2 down from hero play
        await pg.keyboard.press('ArrowDown'); await pg.wait_for_timeout(400); print('2 Down from Play ->', await pg.evaluate(cur))
        await pg.keyboard.press('ArrowDown'); await pg.wait_for_timeout(400); print('  Down again ->', await pg.evaluate(cur))
        # a held key moves focus only as fast as the (speed capped) row can follow: keep pressing until the end tile
        for i in range(60):
            if await pg.evaluate("document.activeElement.classList.contains('more-tile')"): break
            await pg.keyboard.press('ArrowRight'); await pg.wait_for_timeout(120)
        await pg.wait_for_timeout(500); print('  Right to end ->', await pg.evaluate(cur))
        await pg.keyboard.press('Enter'); await pg.wait_for_timeout(1200); print('  OK on tile ->', await pg.evaluate("document.querySelector('[data-act=sort-menu]').textContent.trim()+' | '+document.querySelector('.page-sub').textContent"))
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(1200)
        print('  header View all links:', await pg.evaluate("document.querySelectorAll('.row-head .link').length"))
        # 3 arrows in pointer mode
        await pg.evaluate("document.dispatchEvent(new CustomEvent('cursorStateChange',{detail:{visibility:true}}))")
        box = await pg.evaluate("(()=>{const r=document.querySelectorAll('.hs-wrap')[1].getBoundingClientRect();return [r.x+r.width/2,r.y+60]})()")
        await pg.mouse.move(box[0], box[1]); await pg.wait_for_timeout(300)
        print('3 arrows shown (l,r):', await pg.evaluate("[...document.querySelectorAll('.hs-wrap')[1].querySelectorAll('.hs-arrow')].map(a=>getComputedStyle(a).display).join(',')"))
        rb = await pg.evaluate("(()=>{const r=document.querySelectorAll('.hs-wrap')[1].querySelector('.hs-arrow.r').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()")
        await pg.mouse.move(rb[0], rb[1]); await pg.wait_for_timeout(700)
        print('  hover right arrow scrolled:', await pg.evaluate("document.querySelectorAll('.hscroll')[1].scrollLeft"))
        # 4 round card buttons
        cb = await pg.evaluate("(()=>{const r=document.querySelectorAll('.hs-wrap')[1].querySelector('.card .card-art').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()")
        await pg.mouse.move(cb[0]-5, cb[1]-80); await pg.wait_for_timeout(200); await pg.mouse.move(cb[0], cb[1]); await pg.wait_for_timeout(400)
        print('4 card buttons w x h:', await pg.evaluate("[...document.activeElement.querySelectorAll('.ca')].slice(0,3).map(c=>c.offsetWidth+'x'+c.offsetHeight).join(' ')"))
        await pg.screenshot(path='/tmp/teledrome-shots/obs-home.png')
        await pg.evaluate("document.dispatchEvent(new CustomEvent('cursorStateChange',{detail:{visibility:false}}))")
        await pg.mouse.move(5,5)
        # 5 album page buttons
        await pg.evaluate("document.querySelector('.nav-item[data-v=albums]').click()"); await pg.wait_for_timeout(1200)
        await pg.evaluate("Nav.focus(document.querySelector('#view .card'))"); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(1200)
        print('5 album header:', await pg.evaluate("[...document.querySelectorAll('.detail-head .f')].map(b=>b.dataset.act).join(', ')"))
        await pg.evaluate("Player.clear(); document.querySelector('[data-act=play-ctx]').click()"); await pg.wait_for_timeout(600)
        n0 = await pg.evaluate("Player.queue.length")
        await pg.evaluate("document.querySelector('[data-act=last-ctx]').click()"); await pg.wait_for_timeout(300)
        print('  queue', n0, '-> after Add to queue', await pg.evaluate("Player.queue.length"))
        await pg.screenshot(path='/tmp/teledrome-shots/obs-album.png')
        # 6 tracks top rated
        await pg.evaluate("localStorage.setItem('teledrome.sorts', JSON.stringify({tracks:{sort:'rating'}}))")
        await pg.evaluate("document.querySelector('.nav-item[data-v=tracks]').click()"); await pg.wait_for_timeout(1300)
        print('6 tracks:', await pg.evaluate("document.querySelector('[data-act=sort-menu]').textContent.trim()+' | '+document.querySelector('.page-sub').textContent"))
        # 7/8 queue
        await pg.evaluate("Player.next(); Player.next()"); await pg.wait_for_timeout(500)
        await pg.evaluate("document.querySelector('[data-act=open-np]').click(); setTimeout(()=>document.querySelector('.np-tabs [data-v=queue]').click(),300)"); await pg.wait_for_timeout(900)
        print('7 queue button ->', await pg.evaluate("UI.hasOverlay('np-ov')+' tab '+document.querySelector('.np-tabs .tab.on').textContent+' | bar: '+document.querySelector('#np-qbar').innerText.replace(/\\n/g,' ')+' | past rows '+document.querySelectorAll('#np-panel .q-item.past').length+' | focus '+document.activeElement.dataset.act+' #'+document.activeElement.dataset.i"))
        await pg.screenshot(path='/tmp/teledrome-shots/obs-np.png')
        t = await pg.evaluate("Player.current.title")
        await pg.evaluate("document.querySelector('[data-act=q-clear]').click()"); await pg.wait_for_timeout(600)
        print('8 after Clear:', await pg.evaluate("Player.queue.length+' track, current same: '+(Player.current.title==="+repr(t)+")+', still open: '+UI.hasOverlay('np-ov')+' | '+document.querySelector('#np-qcount').textContent"))
        await pg.evaluate("document.querySelector('.np-tabs [data-v=lyrics]').click()"); await pg.wait_for_timeout(300)
        print('  bar hidden on Lyrics:', await pg.evaluate("document.querySelector('#np-qbar').hidden"))
        print('9 NP play bg:', await pg.evaluate("getComputedStyle(document.querySelector('.np-play')).backgroundColor"), '| fill:', await pg.evaluate("getComputedStyle(document.body).getPropertyValue('--fill')"))
        print(errs or 'no errors'); await b.close()
asyncio.run(main())
