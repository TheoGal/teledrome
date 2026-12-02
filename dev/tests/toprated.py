import asyncio
from playwright.async_api import async_playwright
from common import APP_URL, CHROME
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME); pg = await b.new_page(viewport={'width':1920,'height':1080})
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(APP_URL)
        await pg.evaluate("localStorage.clear();localStorage.setItem('teledrome.accounts', JSON.stringify([{id:'t1',server:'http://localhost:4533',user:'ted',pass:'pw'}]));localStorage.setItem('teledrome.current', JSON.stringify('t1'))")
        await pg.reload(); await pg.wait_for_timeout(2000)
        print('sidebar:', await pg.evaluate("[...document.querySelectorAll('#sidebar .nav-item')].map(n=>n.textContent).join(', ')"))
        print('home rows:', await pg.evaluate("[...document.querySelectorAll('.row h2')].map(h=>h.textContent).join(' | ')"))
        await pg.evaluate("document.querySelector('.nav-item[data-v=toprated]').click()"); await pg.wait_for_timeout(1500)
        for tab in ['albums','artists','tracks']:
            await pg.evaluate(f"document.querySelector('[data-act=top-tab][data-v={tab}]').click()"); await pg.wait_for_timeout(1500)
            info = await pg.evaluate("""(()=>{const v=document.querySelector('#view');const items=[...v.querySelectorAll('[data-list][data-i].card, .tr-main, .ir-main')];
              const sort=(v.querySelector('[data-act=sort-menu]')||{}).textContent;return items.length+' items | '+sort.trim()+' | grid toggle: '+!!v.querySelector('[data-act=view-toggle], [data-act=toggle-view]')})()""")
            print(tab, '->', info)
        # ratings from the shown tracks are all >0 and descending
        print('tracks rated & sorted:', await pg.evaluate("(()=>{const l=App && 0;const rows=[...document.querySelectorAll('#view .tr')].map(r=>r.querySelectorAll('.rate .st.on').length);return rows.slice(0,12).join(',')})()"))
        await pg.screenshot(path='/tmp/teledrome-shots/toprated.png')
        # hide stars, then hearts
        await pg.evaluate("document.querySelector('.nav-item[data-v=settings]').click()"); await pg.wait_for_timeout(1000)
        print('settings sections:', await pg.evaluate("[...document.querySelectorAll('.set h3')].map(h=>h.textContent).join(' | ')"))
        await pg.evaluate("document.querySelector('[data-k=showStars][data-v=false]').click()"); await pg.wait_for_timeout(400)
        await pg.evaluate("document.querySelector('[data-k=showHearts][data-v=false]').click()"); await pg.wait_for_timeout(400)
        await pg.evaluate("document.querySelector('.nav-item[data-v=tracks]').click()"); await pg.wait_for_timeout(1500)
        await pg.evaluate("document.querySelector('#view .tr-main').click()"); await pg.wait_for_timeout(500)
        vis = "[...document.querySelectorAll('.rate, .fav')].filter(e=>e.offsetParent!==null).length"
        print('visible stars/hearts with both hidden:', await pg.evaluate(vis), '| c-x width:', await pg.evaluate("document.querySelector('.tr .c-x').getBoundingClientRect().width"), '| sort menu still has Top rated:', 'Top rated' in await pg.evaluate("(()=>{document.querySelector('[data-act=sort-menu]').click();const t=[...document.querySelectorAll('.overlay .f')].map(x=>x.textContent).join('|');UI.closeOverlay();return t})()"))
        await pg.screenshot(path='/tmp/teledrome-shots/nostars.png')
        await pg.evaluate("document.querySelector('[data-act=open-np]').click()"); await pg.wait_for_timeout(800)
        print('now playing visible stars/hearts:', await pg.evaluate(vis))
        await pg.reload(); await pg.wait_for_timeout(1800)
        print('after restart body classes:', await pg.evaluate("document.body.className"))
        print(errs or 'no errors'); await b.close()
asyncio.run(main())
