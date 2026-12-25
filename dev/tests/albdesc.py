import asyncio
from playwright.async_api import async_playwright
from common import APP_URL, CHROME
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME)
        pg = await b.new_page(viewport={'width':1920,'height':1080})
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(APP_URL)
        await pg.evaluate("localStorage.clear();localStorage.setItem('teledrome.accounts', JSON.stringify([{id:'t1',server:'http://localhost:4533',user:'ted',pass:'pw'}]));localStorage.setItem('teledrome.current', JSON.stringify('t1'))")
        await pg.reload(); await pg.wait_for_timeout(1500)
        ok = True
        async def open(al):
            await pg.evaluate("document.querySelector('.nav-item[data-v=albums]').click()"); await pg.wait_for_timeout(1200)
            await pg.evaluate("document.querySelector('#view .card[data-id=%s]').click()" % al); await pg.wait_for_timeout(1500)
        # no notes: no description, no More, header as before (cover at its usual place)
        await open('al11')
        r = await pg.evaluate("""()=>({kind:!!document.querySelector('#view .dh-kind'), meta:document.querySelector('#view .dh-meta').textContent,
            desc:!document.querySelector('#adesc').hidden, more:!!document.querySelector('#view [data-act=desc-more]'),
            art:document.querySelector('#view .dh-art').getBoundingClientRect().top, h1:document.querySelector('#view .dh-txt').getBoundingClientRect().top})""")
        print('al11', r)
        ok &= not r['kind'] and r['meta'].startswith('Album') and not r['desc'] and not r['more'] and abs(r['art'] - 110) < 2 and abs(r['h1'] - r['art']) < 2
        await open('al25')
        st = """()=>{const d=document.querySelector('#adesc'),m=document.querySelector('#view [data-act=desc-more]');
            return {txt:d.textContent, lines:Math.round(d.clientHeight/parseFloat(getComputedStyle(d).lineHeight)), more:m&&m.textContent,
            art:document.querySelector('#view .dh-art').getBoundingClientRect().top, txtTop:document.querySelector('#view .dh-txt').getBoundingClientRect().top,
            play:document.querySelector('#view .play-btn').getBoundingClientRect().top}}"""
        c = await pg.evaluate(st); print('al25', c)
        await pg.screenshot(path='/tmp/albdesc-1.png')
        ok &= c['lines'] == 3 and c['more'] == 'More' and 'Last.fm' not in c['txt'] and 'church in Cornwall. Built' in c['txt'] and 'http' not in c['txt'] and '\n\nIt was later' in c['txt'] and abs(c['txtTop'] - c['art']) < 2
        await pg.evaluate("document.querySelector('#view [data-act=desc-more]').click()"); await pg.wait_for_timeout(300)
        o = await pg.evaluate(st); print('open', o)
        await pg.screenshot(path='/tmp/albdesc-2.png')
        ok &= o['more'] == 'Less' and o['lines'] > 4 and abs(o['art'] - c['art']) < 1 and abs(o['txtTop'] - c['txtTop']) < 1 and o['play'] > c['play'] + 60
        await pg.evaluate("document.querySelector('#view [data-act=desc-more]').click()"); await pg.wait_for_timeout(300)
        z = await pg.evaluate(st); ok &= z['more'] == 'More' and z['lines'] == 3 and abs(z['play'] - c['play']) < 1
        # artist page unchanged: kind label kept
        await pg.evaluate("document.querySelector('.nav-item[data-v=artists]').click()"); await pg.wait_for_timeout(1200)
        await pg.evaluate("document.querySelector('#view .card').click()"); await pg.wait_for_timeout(1500)
        k = await pg.evaluate("(document.querySelector('#view .dh-kind')||{}).textContent"); print('artist kind', k); ok &= k == 'Artist'
        print('OK' if ok else 'FAIL'); print(errs or 'no errors'); await b.close()
asyncio.run(main())
