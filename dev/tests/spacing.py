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
        gaps = """(()=>{const r=document.querySelector('.tr'); const d=r.querySelector('.c-d').getBoundingClientRect(), st=r.querySelector('.rate .st').getBoundingClientRect(), fav=r.querySelector('.fav').getBoundingClientRect(), rate=r.querySelector('.rate').getBoundingClientRect();
          const h=document.querySelector('.tt-head .c-x').getBoundingClientRect(), hd=document.querySelector('.tt-head .c-d').getBoundingClientRect();
          return 'duration->stars '+Math.round(st.left-d.right)+'px, stars->heart '+Math.round(fav.left-rate.right)+'px, head Rating x '+Math.round(h.left+10)+' vs first star '+Math.round(st.left)+', head duration right '+Math.round(hd.right)+' vs row '+Math.round(d.right)})()"""
        for page in ['tracks']:
            await pg.evaluate(f"document.querySelector('.nav-item[data-v={page}]').click()"); await pg.wait_for_timeout(1200)
            await pg.evaluate("document.querySelectorAll('.tr-main')[1].focus()"); await pg.wait_for_timeout(300)
            print(page, await pg.evaluate(gaps)); await pg.screenshot(path='/tmp/teledrome-shots/h1-tracks.png')
        await pg.evaluate("document.querySelector('.nav-item[data-v=albums]').click()"); await pg.wait_for_timeout(1000)
        await pg.evaluate("document.querySelector('#view .card, #view .ir-main').click()"); await pg.wait_for_timeout(1300)
        await pg.evaluate("document.querySelectorAll('.tr-main')[1].focus()"); await pg.wait_for_timeout(300)
        print('album page', await pg.evaluate(gaps)); await pg.screenshot(path='/tmp/teledrome-shots/h2-album.png')
        await pg.evaluate("document.querySelector('.nav-item[data-v=albums]').click()"); await pg.wait_for_timeout(1000)
        if await pg.evaluate("document.querySelector('[data-act=view-toggle]').dataset.v")!='list':
            await pg.evaluate("document.querySelector('[data-act=view-toggle]').click()"); await pg.wait_for_timeout(1000)
        await pg.evaluate("document.querySelectorAll('.ir-main')[1].focus()"); await pg.wait_for_timeout(300)
        print('album list', await pg.evaluate("""(()=>{const r=document.querySelectorAll('.ir')[1];const c=r.querySelectorAll('.c-i');const d=c[c.length-1].getBoundingClientRect(), st=r.querySelector('.rate .st').getBoundingClientRect();return 'duration->stars '+Math.round(st.left-d.right)+'px'})()"""))
        await pg.screenshot(path='/tmp/teledrome-shots/h3-list.png')
        await pg.evaluate("API.ndSongs('title','ASC',0,5,{}).then(r=>Player.playList(r.songs,0))"); await pg.wait_for_timeout(600)
        await pg.evaluate("document.querySelector('[data-act=open-np]').click()"); await pg.wait_for_timeout(800)
        await pg.evaluate("document.querySelector('.tab[data-v=related]').click()"); await pg.wait_for_timeout(1000)
        await pg.screenshot(path='/tmp/teledrome-shots/h4-np-related.png')
        print(errs or 'no errors')
        await b.close()
asyncio.run(main())
