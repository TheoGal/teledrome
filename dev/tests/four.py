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
        key = lambda code, rep: pg.evaluate(f"document.dispatchEvent(new KeyboardEvent('keydown',{{keyCode:{code},repeat:{str(rep).lower()},bubbles:true}}))")
        where = "(()=>{const a=document.activeElement;return (a.dataset.act||a.className).slice(0,30)+(a.closest('[data-region]')?' @'+a.closest('[data-region]').dataset.region:'')})()"
        # 2. Home row: from the 3rd cover, hold Left
        await pg.evaluate("document.querySelectorAll('#view .hscroll')[0].querySelectorAll('.card .f, .card.f')[2].focus()")
        for i in range(8): await key(37, i>0); await pg.wait_for_timeout(40)
        print('held Left on a Home row ->', await pg.evaluate(where))
        await pg.wait_for_timeout(300); await key(37, False); await pg.wait_for_timeout(300)
        print('then a single Left ->', await pg.evaluate(where))
        # 3. into the player bar from different places
        for sel in ["#view .hscroll .card .f, #view .hscroll .card.f", ".nav-item"]:
            await pg.evaluate(f"(()=>{{const l=[...document.querySelectorAll('{sel}')];l[l.length-1].focus()}})()")
            for i in range(25):
                if await pg.evaluate("!!document.activeElement.closest('#playerbar')"): break
                await key(40, False); await pg.wait_for_timeout(200)
            print('Down into player bar from', sel.split(',')[0], '->', await pg.evaluate(where))
            await key(39, False); await pg.wait_for_timeout(200); await key(38, False); await pg.wait_for_timeout(300)
        # 1. player bar cover: no empty frame on track change
        await pg.evaluate("(()=>{const b=document.createElement('button');b.dataset.act='open-album';b.dataset.id='al4';document.body.appendChild(b);b.click();b.remove()})()"); await pg.wait_for_timeout(1500)
        await pg.evaluate("document.querySelector('#view .play-btn').click()"); await pg.wait_for_timeout(1500)
        W = """new Promise(r=>{const o=[];const t0=performance.now();(function f(){const im=document.querySelector('#pb-art img');o.push(im&&im.complete&&im.naturalWidth?1:0);if(performance.now()-t0<1200)requestAnimationFrame(f);else r(o)})()})"""
        w = pg.evaluate(W); await pg.evaluate("Player.next()"); fr = await w
        print('player bar cover: frames', len(fr), 'empty', fr.count(0), '| shows new track cover:', await pg.evaluate("decodeURIComponent(document.querySelector('#pb-art img').src).includes('id='+Player.current.coverArt)"))
        # 4. Related bar
        await pg.evaluate("document.querySelector('[data-act=open-np]').click()"); await pg.wait_for_timeout(1200)
        print('Up next: rbar hidden', await pg.evaluate("document.getElementById('np-rbar').hidden"))
        await pg.evaluate("document.querySelector('[data-act=np-tab][data-v=related]').click()"); await pg.wait_for_timeout(1200)
        print('Related bar:', await pg.evaluate("document.getElementById('np-rbar').hidden?'hidden':document.getElementById('np-rbar').textContent"), '| qbar hidden', await pg.evaluate("document.getElementById('np-qbar').hidden"))
        print('Related row sub:', await pg.evaluate("document.querySelector('#np-panel .t2').textContent"))
        n0 = await pg.evaluate("Player.queue.length")
        await pg.evaluate("document.querySelector('[data-act=rel-queue]').click()"); await pg.wait_for_timeout(300)
        n1 = await pg.evaluate("Player.queue.length")
        await pg.evaluate("document.querySelector('[data-act=rel-next]').click()"); await pg.wait_for_timeout(300)
        print('queue', n0, '-> add all', n1, '-> next all', await pg.evaluate("Player.queue.length"), '| next up is related[0]:', await pg.evaluate("Player.queue[Player.index+1].id"), )
        await pg.evaluate("document.querySelector('[data-act=rel-play]').click()"); await pg.wait_for_timeout(500)
        print('play all -> queue', await pg.evaluate("Player.queue.length"), 'index', await pg.evaluate("Player.index"))
        await pg.screenshot(path='/tmp/teledrome-shots/related.png')
        print(errs or 'no errors'); await b.close()
asyncio.run(main())
