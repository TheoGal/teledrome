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
        sortmenu = "(()=>{document.querySelector('#view [data-act=sort-menu]').click();const t=[...document.querySelectorAll('.overlay .f')].map(x=>x.textContent.trim());UI.closeOverlay();return t.join(', ')})()"
        filt = "(document.querySelector('#view [data-act=filter-open]')||{}).textContent"
        for v in ['albums','artists','tracks']:
            await pg.evaluate(f"document.querySelector('.nav-item[data-v={v}]').click()"); await pg.wait_for_timeout(1300)
            print(v, 'sorts:', await pg.evaluate(sortmenu)); await pg.wait_for_timeout(300)
        # Albums: pick Recently favorited -> filter shows Favorites only, list only favorites
        await pg.evaluate("document.querySelector('.nav-item[data-v=albums]').click()"); await pg.wait_for_timeout(1300)
        async def pick(label):
            await pg.evaluate("document.querySelector('#view [data-act=sort-menu]').click()"); await pg.wait_for_timeout(300)
            await pg.evaluate(f"[...document.querySelectorAll('.overlay .f')].find(x=>x.textContent.trim()=='{label}').click()"); await pg.wait_for_timeout(1300)
        await pick('Recently favorited')
        print('albums Recently favorited ->', await pg.evaluate(filt), '|', await pg.evaluate("document.querySelector('.page-sub, .page h1 + div').textContent"))
        await pick('Top rated')
        print('albums Top rated ->', await pg.evaluate(filt))
        await pg.evaluate("document.querySelector('#view [data-act=filter-open]').click()"); await pg.wait_for_timeout(500)
        print('  panel:', await pg.evaluate("[...document.querySelectorAll('.fl-row')].slice(0,3).map(r=>r.innerText.replace(/\\n/g,': ')).join(' | ')"))
        # change Rating to Unrated -> sort goes back to Name
        for _ in range(2):
            await pg.evaluate("document.querySelector('.fl-row[data-k=has_rating]').click()"); await pg.wait_for_timeout(250)
        print('  rating now:', await pg.evaluate("document.querySelector('.fl-row[data-k=has_rating] .fl-val').textContent"))
        await pg.evaluate("UI.closeOverlay()"); await pg.wait_for_timeout(1400)
        print('  after Unrated:', await pg.evaluate("document.querySelector('#view [data-act=sort-menu]').textContent"), '|', await pg.evaluate(filt))
        await pick('Name')
        print('albums Name ->', await pg.evaluate(filt))
        # settings tick boxes
        await pg.evaluate("document.querySelector('.nav-item[data-v=settings]').click()"); await pg.wait_for_timeout(1000)
        rows = "[...document.querySelectorAll('.no-row')].map(r=>(r.querySelector('.chk')?(r.querySelector('.chk.on')?'[x] ':'[ ] '):'    ')+r.querySelector('span:not(.chk-none)').textContent).join(', ')"
        print('order:', await pg.evaluate(rows))
        print('old show/hide pairs left:', await pg.evaluate("[...document.querySelectorAll('[data-k^=show]')].map(x=>x.dataset.k).filter(k=>!['showStars','showHearts'].includes(k)).length"))
        await pg.evaluate("document.querySelector('[data-act=nav-show][data-v=genres]').click()"); await pg.wait_for_timeout(500)
        print('untick Genres -> sidebar:', await pg.evaluate("[...document.querySelectorAll('#sidebar .nav-item span')].map(n=>n.textContent).join(', ')"), '| focus kept:', await pg.evaluate("document.activeElement.dataset.v"))
        await pg.wait_for_timeout(500); await pg.screenshot(path='/tmp/teledrome-shots/ticks.png')
        await pg.evaluate("document.querySelector('[data-act=nav-show][data-v=genres]').click()"); await pg.wait_for_timeout(500)
        # genres card height
        await pg.evaluate("document.querySelector('.nav-item[data-v=genres]').click()"); await pg.wait_for_timeout(1300)
        print('genre card h:', await pg.evaluate("document.querySelector('.genre').getBoundingClientRect().height"))
        # album header
        await pg.evaluate("document.querySelector('.nav-item[data-v=albums]').click()"); await pg.wait_for_timeout(1300)
        await pg.evaluate("document.querySelector('#view .card').click()"); await pg.wait_for_timeout(1500)
        print('album header rows:', await pg.evaluate("[...document.querySelector('.dh-txt').children].map(c=>c.className+'='+Math.round(parseFloat(getComputedStyle(c).fontSize))).join(' | ')"))
        await pg.screenshot(path='/tmp/teledrome-shots/albumhead.png', clip={'x':300,'y':0,'width':1620,'height':620})
        print(errs or 'no errors'); await b.close()
asyncio.run(main())
