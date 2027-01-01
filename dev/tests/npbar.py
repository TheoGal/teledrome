# Now playing's top bar: tabs and Clear / All on one line; Right from Related to Clear, Down to the playing track, Up to the selected tab
import asyncio
from playwright.async_api import async_playwright
from common import APP_URL, CHROME
FOC = "(()=>{const a=document.activeElement;if(!a||a===document.body)return 'none';const r=a.getBoundingClientRect(),p=document.querySelector('#np-panel').getBoundingClientRect();return (a.getAttribute('data-act')||a.className)+':'+(a.getAttribute('data-v')||a.getAttribute('data-i')||a.getAttribute('data-id')||'')+(a.closest('#np-panel')?(r.top>=p.top-1&&r.bottom<=p.bottom+1?' in view':' OUT'):'')})()"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--autoplay-policy=no-user-gesture-required'])
        pg = await b.new_page(viewport={'width':1920,'height':1080})
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(APP_URL)
        await pg.evaluate("localStorage.clear();localStorage.setItem('teledrome.accounts', JSON.stringify([{id:'t1',server:'http://localhost:4533',user:'ted',pass:'pw'}]));localStorage.setItem('teledrome.current', JSON.stringify('t1'))")
        await pg.reload(); await pg.wait_for_timeout(1500)
        ok = True
        async def press(k, w=150): await pg.keyboard.press(k); await pg.wait_for_timeout(w); return await pg.evaluate(FOC)
        async def foc(s): await pg.evaluate("s=>Nav.focus(document.querySelector(s))", s); await pg.wait_for_timeout(200)
        def check(name, got, want):
            nonlocal ok; good = got == want; ok &= good; print('ok ' if good else 'BAD', name, '->', got, '' if good else '(want %s)' % want)
        # a long queue (300), playing 150
        await pg.evaluate("API.album('al25').then(a=>{let q=[];for(let i=0;i<300;i++)q.push(Object.assign({},a.song[i%a.song.length]));Player.playList(q,150)})"); await pg.wait_for_timeout(900)
        await pg.evaluate("document.querySelector('audio').pause()"); await pg.wait_for_timeout(300)
        await pg.evaluate("Player.index!==150&&Player.go(150,false)"); await pg.wait_for_timeout(300)
        await pg.evaluate("document.querySelector('audio').pause()")
        await pg.evaluate("document.querySelector('#pb-art').click()"); await pg.wait_for_timeout(1200)
        i = str(await pg.evaluate("Player.index")); print('playing', i)
        for t in ['[data-v=queue]', '[data-v=lyrics]', '[data-v=related]']:
            await foc('.np-tabs ' + t); check('Down from tab ' + t, await press('ArrowDown'), 'q-go:%s in view' % i)
        await foc('.np-tabs [data-v=related]'); check('Right from Related', await press('ArrowRight'), 'q-clear:')
        check('Right from Clear', await press('ArrowRight'), 'q-clear:'); check('Up from Clear', await press('ArrowUp'), 'q-clear:')
        check('Down from Clear', await press('ArrowDown'), 'q-go:%s in view' % i)
        for top in [0, 20000]:
            await pg.evaluate("t=>{document.querySelector('#np-panel').scrollTop=t}", top); await pg.wait_for_timeout(300)
            await foc('[data-act=q-clear]'); check('Down, list scrolled to %d' % top, await press('ArrowDown', 700), 'q-go:%s in view' % i)
        await pg.evaluate("document.querySelector('#np-panel').scrollTop=0"); await pg.wait_for_timeout(300)
        for el in ['q-go', 'rate-open', 'q-remove']:
            s = '#np-panel [data-act=%s][data-i="0"]' % el
            if await pg.evaluate("s=>!!document.querySelector(s)", s): await foc(s); check('Up from first row ' + el, await press('ArrowUp'), 'np-tab:queue')
        # held Right stops at the last tab, a new press goes on
        await foc('.np-tabs [data-v=queue]')
        await pg.evaluate("for(let k=0;k<8;k++)document.activeElement.dispatchEvent(Object.defineProperty(new KeyboardEvent('keydown',{bubbles:true,cancelable:true,repeat:k>0}),'keyCode',{value:39}))"); await pg.wait_for_timeout(300)
        check('held Right', await pg.evaluate(FOC), 'np-tab:related'); check('then Right', await press('ArrowRight'), 'q-clear:')
        for w in ['np-tab:related', 'np-tab:lyrics', 'np-tab:queue', 'close-overlay:']: check('Left', await press('ArrowLeft'), w)
        fit = "(()=>{const t=document.querySelector('.np-top'),tr=t.getBoundingClientRect(),e=[...t.querySelectorAll('button,.muted')].filter(x=>x.offsetWidth).map(x=>x.getBoundingClientRect());return tr.height<=57&&e.every((r,i)=>r.right<=tr.right+1&&(!i||r.left>=e[i-1].right+4)&&Math.abs(r.top+r.height/2-tr.top-tr.height/2)<3)+' gap '+Math.round(e[3].left-e[2].right)})()"
        f = await pg.evaluate(fit); print('fits, Up next:', f); ok &= f.startswith('true') or f.startswith('NaN') is False and 'false' not in f
        await pg.screenshot(path='/tmp/np-queue.png')
        # Related
        await foc('.np-tabs [data-v=related]'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(900)
        f = await pg.evaluate(fit); print('fits, Related:', f); ok &= 'false' not in f
        await pg.screenshot(path='/tmp/np-related.png')
        for w in ['rel-play:', 'rel-next:', 'rel-queue:', 'rel-queue:']: check('Related, Right', await press('ArrowRight'), w)
        d = await press('ArrowDown'); print('Related, Down ->', d); ok &= d.endswith('in view')
        await foc('#np-panel .tr-main'); check('Related, Up', await press('ArrowUp'), 'np-tab:related')
        # Lyrics
        await foc('.np-tabs [data-v=lyrics]'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(600)
        check('Lyrics, Down', await press('ArrowDown'), 'np-tab:lyrics')
        # Clear keeps the playing track
        await foc('.np-tabs [data-v=queue]'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(300)
        await foc('[data-act=q-clear]'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(500); print('after Clear', await pg.evaluate(FOC))
        check('Down after Clear', await press('ArrowDown'), 'q-go:0 in view')
        # radio
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(500)
        await pg.evaluate("document.querySelector('.nav-item[data-v=radio]').click()"); await pg.wait_for_timeout(1500)
        await foc('#view [data-act=play-radio][data-id=rs2]'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(1200)
        await pg.evaluate("document.querySelector('#pb-art').click()"); await pg.wait_for_timeout(1500)
        await foc('.np-tabs [data-v=stations]'); d = await press('ArrowDown'); print('Stations, Down ->', d, await pg.evaluate("document.activeElement.getAttribute('data-id')")); ok &= await pg.evaluate("document.activeElement.getAttribute('data-id')") == 'rs2'
        await foc('.np-tabs [data-v=queue]'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(500)
        check('radio Up next, Right', await press('ArrowRight'), 'q-clear:'); check('radio Up next, Down', await press('ArrowDown'), 'q-go:0 in view')
        print('OK' if ok else 'FAIL'); print(errs or 'no errors'); await b.close()
asyncio.run(main())
