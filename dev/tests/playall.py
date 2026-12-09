import asyncio, json
from playwright.async_api import async_playwright
from common import APP_URL, CHROME
Q = "(()=>{const q=Player.queue;return {n:q.length, albums:[...new Set(q.map(s=>s.albumId))].slice(0,4), firstTracks:q.slice(0,4).map(s=>(s.discNumber||1)+'.'+s.track)}})()"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME); pg = await b.new_page(viewport={'width':1920,'height':1080})
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(APP_URL)
        await pg.evaluate("localStorage.clear();localStorage.setItem('teledrome.accounts', JSON.stringify([{id:'t1',server:'http://localhost:4533',user:'ted',pass:'pw'}]));localStorage.setItem('teledrome.current', JSON.stringify('t1'))")
        # Albums filtered to rated, sorted by name; Artists default (Album Artists)
        await pg.evaluate("localStorage.setItem('teledrome.sorts', JSON.stringify({albums:{sort:'name',dir:'asc',filters:{has_rating:'true'}}}))")
        await pg.reload(); await pg.wait_for_timeout(1500)
        async def run(nav, label, tab=None):
            await pg.evaluate("Player.clearQueue ? Player.clearQueue() : 0")
            await pg.evaluate(f"document.querySelector('.nav-item[data-v={nav}]').click()"); await pg.wait_for_timeout(1500)
            if tab: await pg.evaluate(f"document.querySelector('#view .tab[data-v={tab}]').click()"); await pg.wait_for_timeout(1300)
            btn = await pg.evaluate("(document.querySelector('#view [data-act=play-list]')||{}).textContent")
            shown = await pg.evaluate("[...document.querySelectorAll('#view .card')].slice(0,3).map(c=>c.dataset.id)")
            await pg.evaluate("document.querySelector('#view [data-act=play-list]').click()"); await pg.wait_for_timeout(2500)
            print(f'{label:22s} button={btn!r} list starts {shown} -> queue', await pg.evaluate(Q))
        await run('albums', 'Albums (rated, A-Z)')
        await run('artists', 'Artists')
        await run('tracks', 'Tracks')
        await run('favorites', 'Favorites > Albums', 'albums')
        await run('favorites', 'Favorites > Artists', 'artists')
        await run('favorites', 'Favorites > Tracks', 'tracks')
        await run('toprated', 'Top rated > Albums', 'albums')
        await run('toprated', 'Top rated > Artists', 'artists')
        # albums play album by album, in disc / track order
        await pg.evaluate("document.querySelector('.nav-item[data-v=albums]').click()"); await pg.wait_for_timeout(1500)
        await pg.evaluate("document.querySelector('#view [data-act=play-list]').click()"); await pg.wait_for_timeout(2500)
        ok = await pg.evaluate("""(()=>{const q=Player.queue, ids=[...document.querySelectorAll('#view .card')].map(c=>c.dataset.id), order=[...new Set(q.map(s=>s.albumId))];
          const inOrder = order.every((a,i)=>ids.indexOf(a)>=0 && (i===0||ids.indexOf(a)>ids.indexOf(order[i-1])));
          const tracksOk = order.every(a=>{const t=q.filter(s=>s.albumId===a).map(s=>(s.discNumber||1)*1000+s.track);return t.every((x,i)=>i===0||x>t[i-1])});
          return {albumsInListOrder:inOrder, tracksInOrder:tracksOk}})()""")
        print('order check:', ok)
        print(errs or 'no errors'); await b.close()
asyncio.run(main())
