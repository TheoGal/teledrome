# Issue #1: reopening with a paused track past half must not scrobble it again
import asyncio, json
from urllib.parse import urlparse, parse_qs
from playwright.async_api import async_playwright
from common import APP_URL, CHROME
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--autoplay-policy=no-user-gesture-required'])
        pg = await b.new_page(viewport={'width':1920,'height':1080})
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        subs=[]
        def onreq(r):
            if '/rest/scrobble' in r.url:
                q = parse_qs(urlparse(r.url).query)
                if q.get('submission', ['true'])[0] == 'true': subs.append(q['id'][0])
        pg.on('request', onreq)
        await pg.goto(APP_URL)
        await pg.evaluate("localStorage.clear();localStorage.setItem('teledrome.accounts', JSON.stringify([{id:'t1',server:'http://localhost:4533',user:'ted',pass:'pw'}]));localStorage.setItem('teledrome.current', JSON.stringify('t1'))")
        await pg.reload(); await pg.wait_for_timeout(1500)
        await pg.evaluate("document.querySelector('.nav-item[data-v=albums]').click()"); await pg.wait_for_timeout(1200)
        await pg.evaluate("document.querySelector('#view .card[data-id=al25]').click()"); await pg.wait_for_timeout(1500)
        await pg.evaluate("document.querySelector('#view .play-btn').click()"); await pg.wait_for_timeout(1500)
        await pg.evaluate("document.querySelector('audio') ? document.querySelector('audio').pause() : null")
        await pg.wait_for_timeout(1200)
        saved = json.loads(await pg.evaluate("localStorage.getItem('teledrome.queue.t1')"))
        tid = saved['queue'][saved['index']]['id']
        print('playing scrobbled', subs, 'saved flag', saved.get('scrobbled'))
        ok = 'scrobbled' in saved
        async def reopen(state):
            subs.clear()
            # the app saves its queue again while leaving; stop that so the reopen sees exactly this state
            await pg.evaluate("s=>{Storage.prototype.setItem.call(localStorage, 'teledrome.queue.t1', s); Storage.prototype.setItem = function(){};}", json.dumps(state))
            await pg.reload(); await pg.wait_for_timeout(2500)
        # A: already scrobbled, paused past half: nothing on reopen, nothing on Play either
        st = dict(saved, time=1.5, scrobbled=True); await reopen(st)
        a1 = [x for x in subs if x == tid]
        await pg.evaluate("document.querySelector('#pb-play').click()"); await pg.wait_for_timeout(900)
        a2 = [x for x in subs if x == tid]; pt = await pg.evaluate("document.querySelector('audio').currentTime"); print('A reopen', a1, 'after play', a2, 'played to', pt)
        ok &= not a1 and not a2
        await pg.evaluate("document.querySelector('#pb-play').click()"); await pg.wait_for_timeout(300)
        # B: not scrobbled yet, paused past half: nothing on reopen, one scrobble once it plays
        st = dict(saved, time=1.5, scrobbled=False); await reopen(st)
        b1 = [x for x in subs if x == tid]; print('B at', await pg.evaluate("document.querySelector('audio').currentTime"), await pg.evaluate("document.querySelector('audio').duration"))
        await pg.evaluate("document.querySelector('#pb-play').click()"); await pg.wait_for_timeout(900)
        b2 = [x for x in subs if x == tid]; print('B reopen', b1, 'after play', b2, 'all', subs)
        ok &= not b1 and len(b2) == 1
        print('OK' if ok else 'FAIL'); print(errs or 'no errors'); await b.close()
asyncio.run(main())
